// Independent checker: inspects input records and completed draft; never calls either allocator.
import type {Preview,Staff,Shift,Req,Cell} from "./shift-preview";
import type {Flight,FlightPreview,Qualification,FlightAssignment} from "./flight-preview";
import type {Settings} from "./roster-settings";
export type Severity="hard"|"coverage"|"unassigned"|"soft"|"pending";
export type Finding={id:number;severity:Severity;phase:"shift"|"flight"|"general";rule:string;date:string;staffId:string;flight:string;detail:string;action:string};
export type ValidationReport={findings:Finding[];counts:Record<Severity,number>;coverageDays:number;unassignedCells:number;unassignedFlights:number;flightChecked:boolean;ruleVersion:number|null;releaseAllowed:false;checkedAt:string};
type FlightInput={result:FlightPreview;flights:Flight[];qualifications:Qualification[];settings:Settings};
const DAY=1440,WEEK=10080;
const wd=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const dm=(date:string)=>Date.parse(date+"T00:00:00Z")/60000;
const ds=(m:number)=>new Date(m*60000).toISOString().slice(0,10);
const dow=(m:number)=>new Date(m*60000).getUTCDay();
const mon=(m:number)=>Math.floor(m/DAY)*DAY-((dow(m)+6)%7)*DAY;
const stamp=(m:number)=>new Date(m*60000).toISOString().slice(0,16).replace("T"," ");
const validDate=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(dm(s))&&ds(dm(s))===s;
const monthIndex=(s:string)=>Number(s.slice(0,4))*12+Number(s.slice(5,7))-1;
const intersect=(a:number,b:number,c:number,d:number)=>Math.max(0,Math.min(b,d)-Math.max(a,c));
const minute=(iso:string)=>Date.parse(iso)/60000+420;
const season=(n:number)=>n<75?"easy":n<=100?"medium":"peak";
type Work={cell:Cell;date:string;staff:Staff;start:number;end:number};
export function validateRoster(preview:Preview,staff:Staff[],shifts:Shift[],requests:Req[],flightInput?:FlightInput):ValidationReport{
 const findings:Finding[]=[];
 const add=(severity:Severity,phase:Finding["phase"],rule:string,detail:string,action:string,date="",staffId="",flight="")=>findings.push({id:findings.length+1,severity,phase,rule,date,staffId,flight,detail,action});
 const hard=(phase:Finding["phase"],rule:string,detail:string,date="",staffId="",flight="")=>add("hard",phase,rule,detail,"Kiểm tra và sửa dữ liệu hoặc phân công; không bỏ qua điều kiện cứng.",date,staffId,flight);
 const staffMap=new Map(staff.map(s=>[s.staff_id,s])),shiftMap=new Map(shifts.map(s=>[s.code,s]));
 const rosterIds=new Set<string>(),workByStaff=new Map<string,Work[]>(),offByDate=new Map<string,number>();
 const expectedDates:string[]=[];
 if(validDate(preview.start)&&validDate(preview.end)&&preview.start.slice(8)==="26"&&preview.end.slice(8)==="25"&&monthIndex(preview.end)===monthIndex(preview.start)+1){
  for(let m=dm(preview.start);m<=dm(preview.end);m+=DAY)expectedDates.push(ds(m));
 }
 if(!expectedDates.length||JSON.stringify(expectedDates)!==JSON.stringify(preview.dates))hard("shift","H01","Danh sách ngày không đúng kỳ 26–25 hoặc thiếu/trùng ngày.");
 const anchorValid=/^\d{4}-(0[1-9]|1[0-2])$/.test(preview.anchor)&&validDate(preview.anchor+"-26")&&monthIndex(preview.anchor)<=monthIndex(preview.start);
 if(!anchorValid)hard("shift","H82","Kỳ tham chiếu không hợp lệ.");
 const target=expectedDates.filter(d=>dow(dm(d))===0).length;
 const dayWork=new Map(expectedDates.map(d=>[d,[] as Work[]]));
 let unassignedCells=0;
 for(const row of preview.rows){
  const id=row.staff.staff_id,s=staffMap.get(id);
  if(rosterIds.has(id)){hard("shift","H13","Nhân viên xuất hiện nhiều lần trong bảng ca.","",id);continue;}rosterIds.add(id);
  if(!s){hard("shift","H36","Nhân viên không thuộc danh sách đầu vào đang hoạt động.","",id);continue;}
  if(s.position!==row.staff.position||s.classification!==row.staff.classification||s.batch!==row.staff.batch||s.off_day!==row.staff.off_day)hard("shift","H82","Thông tin nhân viên khác dữ liệu đầu vào.","",id);
  if(row.cells.length!==preview.dates.length)hard("shift","H01","Số ô ca không khớp số ngày trong kỳ.","",id);
  const offIndex=wd.indexOf(s.off_day);
  const rotated=anchorValid&&offIndex>=0?(offIndex+monthIndex(preview.start)-monthIndex(preview.anchor))%7:-1;
  const fixed=new Set(expectedDates.filter(d=>dow(dm(d))===rotated).slice(0,target));
  const blocks:{a:number;b:number;hold:boolean}[]=requests.flatMap(r=>{
   const array:{a:number;b:number;hold:boolean}[]=[];
   if(r.staff_id===id&&r.request_type!=="preferred_shift")array.push({a:dm(r.start_date),b:dm(r.end_date)+DAY,hold:!["annual_leave","personal_leave"].includes(r.request_type)});
   if(r.partner_staff_id===id&&r.partner_date)array.push({a:dm(r.partner_date),b:dm(r.partner_date)+DAY,hold:true});
   return array;
  });
  const work:Work[]=[],starts=new Set<string>();let offCount=0;
  for(let i=0;i<row.cells.length;i++){
   const c=row.cells[i],date=preview.dates[i]??"";
   if(!validDate(date)||!expectedDates.includes(date)){hard("shift","H01","Ô ca ngoài kỳ.",date,id);continue;}
   const local=dm(date),blocked=blocks.filter(b=>intersect(local,local+DAY,b.a,b.b)>0);
   if(c.kind==="off"){
    offCount++;
    if(!fixed.has(date))add("pending","shift","H71/S28","Ngày OFF ngoài ngày nghỉ cố định đã tính thử nghiệm.","Xác nhận ngày nghỉ bổ sung hoặc đổi OFF.",date,id);
    if(s.position==="SUP")offByDate.set(date,(offByDate.get(date)??0)+1);
   }
   if(c.kind==="gap"||c.kind==="hold"){
    unassignedCells++;
    add("unassigned","shift",c.kind==="hold"?"H65–H69":"H13",c.kind==="hold"?"Ô giữ lại do yêu cầu cần xử lý.":"Ô chưa xếp ca: "+(c.note??"Chưa có ca."),c.kind==="hold"?"Đối chiếu và xử lý yêu cầu.":"Xem lại mã ca, luân phiên, thời gian nghỉ và giờ tuần.",date,id);
   }
   if(blocked.length&&c.kind!=="leave"&&c.kind!=="hold"&&c.kind!=="shift")add("pending","shift","H42/H64","Ngày có yêu cầu đã duyệt nhưng không được ghi NP/CHỜ.","Đối chiếu yêu cầu với bảng ca.",date,id);
   if(c.kind!=="shift")continue;
   if(!Number.isFinite(c.start)||!Number.isFinite(c.end)||c.end!<=c.start!){hard("shift","H06/H22","Ngày giờ bắt đầu/kết thúc không hợp lệ.",date,id);continue;}
   const start=c.start!,end=c.end!,time=start-local;
   const category=time>=240&&time<=690?"Morning":time>=720&&time<=990?"Evening":time>=1020&&time<=1320?"Night":null;
   if(ds(start)!==date||starts.has(ds(start)))hard("shift","H13","Ca sai ngày hoặc nhiều hơn một ca bắt đầu cùng ngày.",date,id);
   starts.add(ds(start));
   if(end-start!==480)hard("shift","H07/H22","Thời lượng ca "+(end-start)+" phút, yêu cầu 480 phút.",date,id);
   if(!category||category!==c.category)hard("shift","H15–H17","Giờ bắt đầu không khớp loại ca.",date,id);
   const code=shiftMap.get(c.code),parts=code?.start_time.split(":").map(Number);
   if(!code||!parts||parts[0]*60+parts[1]!==time||code.category!==c.category)hard("shift","H21","Mã ca không tồn tại trong danh mục hoạt động hoặc sai giờ.",date,id);
   if(fixed.has(date))hard("shift","H43/H64","Phân ca vào ngày OFF cố định đã tính.",date,id);
   if(blocks.some(b=>intersect(start,end,b.a,b.b)>0))hard("shift","H42/H64","Ca giao với nghỉ phép hoặc ngày yêu cầu đã duyệt cần giữ.",date,id);
   if(anchorValid&&category){
    const weeks=Math.floor((mon(local)-mon(dm(preview.anchor+"-26")))/WEEK),expected=weeks%2===0?s.batch:s.batch==="Morning"?"Evening":"Morning";
    if((expected==="Morning")!==(category==="Morning"))add("soft","shift","S01/S02","Ca "+c.code+" khác nhóm luân phiên "+(expected==="Morning"?"Sáng":"Chiều/Đêm")+".","Thử đổi sang mã ca cùng nhóm nếu giữ được độ phủ và thời gian nghỉ.",date,id);
   }
   const prefs=requests.filter(r=>r.staff_id===id&&r.request_type==="preferred_shift"&&r.start_date<=date&&r.end_date>=date);
   if(prefs.length&&!prefs.some(r=>r.shift_code===c.code))add("soft","shift","S06","Chưa đáp ứng nguyện vọng mã ca đã duyệt.","Xem lại nguyện vọng nếu khả thi.",date,id);
   const item={staff:s,cell:c,date,start,end};work.push(item);dayWork.get(date)?.push(item);
  }
  if(offCount!==target)add("pending","shift","H71","Có "+offCount+" OFF; mục tiêu thử nghiệm "+target+".","Chốt quyền lợi và bố trí ngày nghỉ bổ sung/đổi nghỉ.",preview.start,id);
  if(row.offCount!==offCount||row.hours!==work.reduce((n,w)=>n+(w.end-w.start)/60,0))hard("shift","H82","Tổng giờ hoặc OFF hiển thị không khớp các ô ca.","",id);
  work.sort((a,b)=>a.start-b.start);workByStaff.set(id,work);
  for(let i=1;i<work.length;i++){
   const prev=work[i-1],next=work[i];
   const exception=s.position==="LC"&&dow(prev.start)===0&&prev.start%DAY===1320&&prev.end-prev.start===480&&dow(next.start)===1&&ds(prev.end)===ds(next.start);
   const required=exception?600:720,gap=next.start-prev.end;
   if(gap<required)hard("shift","H09–H12","Nghỉ "+gap+"p giữa "+stamp(prev.end)+" và "+stamp(next.start)+"; cần ≥"+required+"p.",next.date,id);
  }
  const weeks=new Set(work.flatMap(w=>[mon(w.start),mon(w.end-1)]));
  for(const week of weeks){
   const actual=work.reduce((n,w)=>n+intersect(w.start,w.end,week,week+WEEK),0);
   const byStart=work.filter(w=>w.start>=week&&w.start<week+WEEK).reduce((n,w)=>n+w.end-w.start,0);
   if(actual>2880||byStart>2880)hard("shift","H08","Tuần "+ds(week)+": "+actual/60+"h giao tuần, "+byStart/60+"h tính theo ca bắt đầu; tối đa 48h.",ds(week),id);
  }
 }
 for(const s of staff)if(!rosterIds.has(s.staff_id))hard("shift","H36","Nhân viên đầu vào bị thiếu trong bảng ca.","",s.staff_id);
 const coverage=new Map<string,boolean>();let coverageDays=0;
 for(const d of expectedDates){
  const items=dayWork.get(d)??[],sup=items.filter(w=>w.staff.position==="SUP"&&w.staff.classification==="Qualified"),m=dm(d);
  const checks:[string,string,number,number,boolean][]=[
   ["H55","SUP sáng",sup.filter(w=>w.cell.category==="Morning").length,2,false],
   ["H56","SUP 14:00",sup.filter(w=>w.start===m+840).length,1,false],
   ["H57","SUP 22:00",sup.filter(w=>w.start===m+1320).length,1,false],
   ["H61/H62","Nhân sự 22:00–06:00",items.filter(w=>w.staff.classification==="Qualified"&&w.start===m+1320&&w.end===m+1800).length,2,false],
   ["H63","SUP OFF",offByDate.get(d)??0,1,true]
  ];
  let ok=true;
  for(const [rule,label,value,limit,max] of checks)if(max?value>limit:value<limit){ok=false;add("coverage","shift",rule,label+": "+value+", yêu cầu "+(max?"≤":"≥")+limit+" (mục tiêu thử nghiệm).","Điều chỉnh mã ca hoặc nhân sự; không tự bỏ qua độ phủ.",d);}
  coverage.set(d,ok);if(!ok)coverageDays++;
 }
 // Missing external context: always block operational publication, even when findings are zero.
 add("pending","general","H08–H12","Không có ca trước/sau kỳ để kiểm tra thời gian nghỉ và giờ tuần tại biên.","Nhập lịch biên trước khi sử dụng thật.");
 add("pending","general","H55–H63","Mục tiêu độ phủ và cách tính ngày nghỉ/SUP còn cần xác nhận.","Rà soát các quyết định đang mở.");
 add("pending","general","H65–H71","Chưa tự động thực hiện đổi ca/đổi OFF; quyền lợi ngày nghỉ chưa chốt.","Đối chiếu yêu cầu và điều kiện chu kỳ.");
 add("pending","general","P04/P18","Chưa xác nhận yêu cầu nghỉ ăn, quy định giờ làm và các điều kiện áp dụng.","Cần rà soát nghiệp vụ và tuân thủ.");
 let unassignedFlights=0;
 if(flightInput){
  const {result,flights,qualifications,settings}=flightInput;
  const manifest=new Map<string,Flight>();
  const dates:string[]=[];
  if(validDate(result.start)&&validDate(result.end)&&result.start>=preview.start&&result.end<=preview.end&&dm(result.end)-dm(result.start)>=0&&dm(result.end)-dm(result.start)<=30*DAY)for(let x=dm(result.start);x<=dm(result.end);x+=DAY)dates.push(ds(x));
  else hard("flight","H03/H82","Khoảng ngày phân chuyến không hợp lệ.");
  for(const f of flights){
   if(f.origin!=="PQC"||f.status!=="Scheduled"||!dates.includes(f.operational_date))continue;
   if(manifest.has(f.id)){hard("flight","H41/H82","Trùng ID chuyến trong danh sách đầu vào.",f.operational_date,"",f.flight_number);continue;}
   manifest.set(f.id,f);
  }
  const counts=new Map(dates.map(d=>[d,[...manifest.values()].filter(f=>f.operational_date===d).length]));
  const quals=new Map(qualifications.map(q=>[q.staff_id+"|"+q.airline_code+"|"+q.aircraft_code,q]));
  const seen=new Set<string>(),histories=new Map<string,{a:FlightAssignment;f:Flight;t:number;work:Work}[]>();
  for(const a of result.assignments){
   const f=manifest.get(a.flight.id);
   if(!f){hard("flight","H82","Chuyến không thuộc danh sách PQC đã lập kế hoạch.",a.flight.operational_date,a.staffId??"",a.flight.flight_number);continue;}
   const {operational_date:date,flight_number:number}=f,id=a.staffId??"";
   if(seen.has(f.id)){hard("flight","H40/H41","Một chuyến xuất hiện nhiều lần.",date,id,number);continue;}seen.add(f.id);
   if(["flight_number","airline_code","aircraft_code","departure_at","flight_type","complex","operational_date","origin","destination","status"].some(k=>a.flight[k as keyof Flight]!==f[k as keyof Flight]))hard("flight","H82","Thông tin phân chuyến không khớp dữ liệu nguồn.",date,id,number);
   const t=minute(f.departure_at);
   if(!Number.isFinite(t)||ds(t-360)!==date||!["CLC","Non-CLC"].includes(f.flight_type)){hard("flight","H03–H05","Mốc thời gian hoặc loại chuyến không hợp lệ.",date,id,number);continue;}
   if(!id){unassignedFlights++;add("unassigned","flight","H76/H77",a.reason||"Chưa phân công; thiếu lý do.","Kiểm tra cửa sổ ca, năng lực hoặc khoảng cách; thử phân bổ lại.",date,"",number);continue;}
   const s=staffMap.get(id),work=workByStaff.get(id)?.find(w=>w.start===a.shiftStart&&w.end===a.shiftEnd&&w.cell.code===a.shiftCode);
   if(!s||s.classification!=="Qualified"||s.position!==a.position)hard("flight","H36/H44–H46","Nhân viên không đủ điều kiện LC chính/SUP hoặc sai vai trò.",date,id,number);
   if(!work){hard("flight","H35/H42/H43","Không tìm thấy ca làm việc tương ứng.",date,id,number);continue;}
   if(t-work.start<105||work.end-t<15)hard("flight","H33/H34","Khởi hành ngoài cửa sổ 105/15: sau đầu ca "+(t-work.start)+"p, trước cuối ca "+(work.end-t)+"p.",date,id,number);
   const q=quals.get(id+"|"+f.airline_code+"|"+f.aircraft_code);
   if(!q?.authorized||!q.certificate_expiry||!validDate(q.certificate_expiry)||q.certificate_expiry<ds(t)||f.complex&&!q.complex_authorized)hard("flight","H37–H39/H60","Không có phê duyệt đúng hãng/tàu bay, chứng chỉ còn hạn hoặc quyền chuyến phức tạp.",date,id,number);
   if(s?.position==="SUP"&&(!coverage.get(work.date)||!coverage.get(date)))hard("flight","H58/H61","SUP dự phòng trên ngày độ phủ chưa đạt theo mô hình thử nghiệm.",date,id,number);
   const list=histories.get(id)??[];list.push({a,f,t,work});histories.set(id,list);
  }
  for(const f of manifest.values())if(!seen.has(f.id)){unassignedFlights++;hard("flight","H76/H82","Chuyến nguồn bị thiếu khỏi kết quả.",f.operational_date,"",f.flight_number);}
  if(result.total!==manifest.size||result.unassigned!==unassignedFlights||result.assigned!==manifest.size-unassignedFlights)hard("flight","H82","Tổng chuyến hiển thị không khớp dữ liệu kiểm tra.");
  for(const [id,list] of histories){
   list.sort((a,b)=>a.t-b.t||a.f.id.localeCompare(b.f.id));
   const usedDays=new Set<string>(),usedShifts=new Set<number>(),supDays=new Map<string,number>(),supShifts=new Map<number,number>();
   for(let i=0;i<list.length;i++){
    const item=list[i],f=item.f,date=f.operational_date,number=f.flight_number,key=season(counts.get(date)??0);
    if(item.work.staff.position==="SUP"){
     const dayCount=(supDays.get(date)??0)+1,shiftCount=(supShifts.get(item.work.start)??0)+1;supDays.set(date,dayCount);supShifts.set(item.work.start,shiftCount);
     if(dayCount>2||shiftCount>2)hard("flight","H59","SUP vượt 2 chuyến trong ca hoặc ngày khai thác.",date,id,number);
    }
    if(i>0){
     const prev=list[i-1],prevDate=prev.f.operational_date,prevKey=season(counts.get(prevDate)??0),mixed=f.flight_type!=="CLC"||prev.f.flight_type!=="CLC";
     const minima={easy:45,medium:30,peak:15},min=mixed?60:Math.max(minima[key],minima[prevKey]),gap=item.t-prev.t;
     if(gap<min)hard("flight","H27–H31","Khoảng cách "+gap+"p với "+prev.f.flight_number+"; cần ≥"+min+"p.",date,id,number);
     if(gap===min){
      if(usedDays.has(date)||usedDays.has(prevDate)||usedShifts.has(item.work.start)||usedShifts.has(prev.work.start))hard("flight","H32","Nhiều hơn một cặp đúng khoảng cách tối thiểu trong ca/ngày (giả định).",date,id,number);
      usedDays.add(date);usedDays.add(prevDate);usedShifts.add(item.work.start);usedShifts.add(prev.work.start);
     }
     const pref=mixed?settings.gap_non_clc:Math.max(settings["gap_"+key as keyof Settings],settings["gap_"+prevKey as keyof Settings]);
     if(gap>=min&&gap<pref)add("soft","flight","S10–S13","Khoảng cách "+gap+"p; ưu tiên "+pref+"p.","Tăng khoảng cách nếu giữ được độ phủ.",date,id,number);
    }
    if(f.flight_type==="CLC"){
     const recent=list.slice(0,i).filter(x=>x.f.flight_type==="CLC"&&item.t-x.t<60);
     const cap=Math.min(settings["density_"+key as keyof Settings],...recent.map(x=>settings["density_"+season(counts.get(x.f.operational_date)??0) as keyof Settings]));
     if(recent.length+1>cap)add("soft","flight","S14–S17",(recent.length+1)+" chuyến CLC trong cửa sổ 60 phút; ưu tiên ≤"+cap+".","Cân bằng mật độ nếu có ứng viên khác.",date,id,number);
    }
   }
  }
  add("pending","flight","H34/H35","Giờ khởi hành chỉ là mốc đại diện, chưa có thời điểm cuối nhiệm vụ thực tế.","Bổ sung thời lượng xử lý và các nhiệm vụ giao nhau.");
  add("pending","flight","H32/H58–H61","Phạm vi cặp sát tối thiểu và giới hạn SUP là giả định; chưa kiểm chứng SUP có thể thay thế và không có LC khác trên toàn bộ lịch.","Chốt phạm vi và kiểm tra lại sau tối ưu.");
  add("pending","flight","H45–H53","Chưa phân chuyến đồng hành cho đào tạo; không kiểm tra chuyến ngoài khoảng mô phỏng.","Bổ sung logic đào tạo và dữ liệu biên.");
  add("pending","flight","S18–S45","Điểm phân bố và công bằng chỉ là đại diện, chưa kiểm chứng thời lượng nhiệm vụ và cơ hội ăn thực tế. Không đảm bảo tối ưu toàn cục.","Thực hiện ở bước tối ưu.");
 }else add("pending","flight","H23–H60","Chưa chạy phân công chuyến bay trong lần mô phỏng này.","Bật mô phỏng phân chuyến để kiểm tra.");
 const counts:Record<Severity,number>={hard:0,coverage:0,unassigned:0,soft:0,pending:0};
 for(const f of findings)counts[f.severity]++;
 return {findings,counts,coverageDays,unassignedCells,unassignedFlights,flightChecked:!!flightInput,ruleVersion:preview.ruleVersion,releaseAllowed:false,checkedAt:new Date().toISOString()};
}
