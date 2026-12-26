// Experimental departure-time proxy only. No actual task duration, publication or operational approval.
import type {Preview} from "./shift-preview";
import type {Settings} from "./roster-settings";
export type Flight={id:string;flight_number:string;airline_code:string;aircraft_code:string;origin:string;destination:string;flight_type:"CLC"|"Non-CLC";departure_at:string;complex:boolean;status:string;operational_date:string};
export type Qualification={staff_id:string;airline_code:string;aircraft_code:string;authorized:boolean;complex_authorized:boolean;certificate_expiry:string|null};
export type FlightAssignment={flight:Flight;staffId:string|null;staffName:string|null;position:"LC"|"SUP"|null;shiftCode:string|null;shiftStart:number|null;shiftEnd:number|null;reason:string;gap:number|null;minimum:number|null;shortPair:boolean;densityExceeded:boolean;preferredGapMiss:boolean};
export type FlightDay={date:string;total:number;assigned:number;unassigned:number;season:"Easy"|"Intermediate"|"Peak";eligibleLC:number;target:number|null;supervisor:number;densityExceeded:number;preferredGapMiss:number};
export type FlightPreview={start:string;end:string;assignments:FlightAssignment[];days:FlightDay[];warnings:string[];ruleVersion:number|null;total:number;assigned:number;unassigned:number;supervisor:number};
const DAY=1440;
const dayString=(m:number)=>new Date(m*60000).toISOString().slice(0,10);
export const localMinute=(iso:string)=>Date.parse(iso)/60000+420;
const opDate=(m:number)=>dayString(m-360);
const validDate=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export function flightRange(start:string,count:number,p:Pick<Preview,"start"|"end">){
 if(!validDate(start)||!Number.isInteger(count)||count<1||count>31)throw new Error("Chọn ngày hợp lệ và 1–31 ngày khai thác.");
 const end=dayString(Date.parse(start)/60000+(count-1)*DAY);
 if(start<p.start||end>p.end)throw new Error("Ngày mô phỏng phải nằm trong kỳ phân ca.");
 return {start,end,dates:Array.from({length:count},(_,i)=>dayString(Date.parse(start)/60000+i*DAY))};
}
const season=(n:number):FlightDay["season"]=>n<75?"Easy":n<=100?"Intermediate":"Peak";
const hard=(s:FlightDay["season"])=>s==="Easy"?45:s==="Intermediate"?30:15;
const preferred=(s:FlightDay["season"],v:Settings)=>s==="Easy"?v.gap_easy:s==="Intermediate"?v.gap_medium:v.gap_peak;
const density=(s:FlightDay["season"],v:Settings)=>s==="Easy"?v.density_easy:s==="Intermediate"?v.density_medium:v.density_peak;
type Timed={flight:Flight;t:number;day:string};
type Candidate={staffId:string;staffName:string;position:"LC"|"SUP";code:string;start:number;end:number;day:string};
type History={f:Timed;c:Candidate;minimum:number|null;short:boolean};
type Evaluation={ok:boolean;why:string;gap:number|null;minimum:number|null;short:boolean;densityExceeded:boolean;preferredGapMiss:boolean;score:number};
export function buildFlightPreview(preview:Preview,flights:Flight[],qualifications:Qualification[],settings:Settings,start:string,count:number, strategy=0, locks:Record<string,string|null>={}):FlightPreview{
 const range=flightRange(start,count,preview);
 // Treat input as full scheduled PQC departure population for the selected operational dates.
 const seen=new Set<string>(),timed:Timed[]=[];
 for(const f of flights){
  if(f.status!=="Scheduled"||f.origin!=="PQC")continue;
  const t=localMinute(f.departure_at);
  if(!Number.isFinite(t)||!["CLC","Non-CLC"].includes(f.flight_type)||opDate(t)!==f.operational_date)throw new Error("Dữ liệu chuyến bay không hợp lệ: "+f.flight_number);
  if(!range.dates.includes(f.operational_date))continue;
  if(seen.has(f.id))throw new Error("Trùng ID chuyến bay.");
  seen.add(f.id);timed.push({flight:f,t,day:f.operational_date});
 }
 timed.sort((a,b)=>a.t-b.t||a.flight.id.localeCompare(b.flight.id));
 const counts=new Map(range.dates.map(d=>[d,timed.filter(f=>f.day===d).length]));
 const seasons=new Map(range.dates.map(d=>[d,season(counts.get(d)!)]));
 const quals=new Map(qualifications.map(q=>[q.staff_id+"|"+q.airline_code+"|"+q.aircraft_code,q]));
 const candidates:Candidate[]=preview.rows.flatMap(r=>r.staff.classification!=="Qualified"?[]:r.cells.flatMap((c,i)=>c.kind==="shift"&&c.start!==undefined&&c.end!==undefined?[{staffId:r.staff.staff_id,staffName:r.staff.full_name,position:r.staff.position,code:c.code,start:c.start,end:c.end,day:preview.dates[i]}]:[]));
 // Index by calendar day touched by each eligible shift, including overnight.
 const byDay=new Map<string,Candidate[]>();
 for(const c of candidates)for(const d of new Set([dayString(c.start),dayString(c.end-1)])){const list=byDay.get(d)??[];list.push(c);byDay.set(d,list);}
 const timeFits=(c:Candidate,f:Timed)=>f.t>=c.start+105&&f.t<=c.end-15;
 const qualified=(c:Candidate,f:Timed)=>{
  const q=quals.get(c.staffId+"|"+f.flight.airline_code+"|"+f.flight.aircraft_code);
  return !!q?.authorized&&(!f.flight.complex||q.complex_authorized)&&!!q.certificate_expiry&&validDate(q.certificate_expiry)&&q.certificate_expiry>=dayString(f.t);
 };
 const canCover=(f:Timed)=> (byDay.get(dayString(f.t))??[]).filter(c=>timeFits(c,f));
 const eligibleByDay=new Map(range.dates.map(d=>[d,new Set<string>()]));
 for(const f of timed)for(const c of canCover(f))if(c.position==="LC"&&qualified(c,f))eligibleByDay.get(f.day)!.add(c.staffId);
 const target=(d:string)=>eligibleByDay.get(d)!.size?Math.ceil(counts.get(d)!/eligibleByDay.get(d)!.size):null;
 const histories=new Map<string,History[]>();
 const coverageOk=(d:string)=>{const c=preview.days.find(x=>x.date===d);return !!c&&c.morning>=2&&c.evening>=1&&c.night>=1&&c.overnight>=2&&c.supOff<=1;};
 function evaluate(c:Candidate,f:Timed):Evaluation{
  const rejected=(why:string):Evaluation=>({ok:false,why,gap:null,minimum:null,short:false,densityExceeded:false,preferredGapMiss:false,score:Infinity});
  const history=histories.get(c.staffId)??[];
  const last=history.at(-1);
  const shiftLoad=history.filter(h=>h.c.start===c.start).length;
  const dayLoad=history.filter(h=>h.f.day===f.day).length;
  if(c.position==="SUP"){
   // Conservative pilot: fallback only on coverage-pass days, maximum 2 in both shift and op day.
   if(!coverageOk(c.day)||!coverageOk(f.day))return rejected("SUP: độ phủ chưa đạt");
   if(shiftLoad>=2||dayLoad>=2)return rejected("SUP: đạt giới hạn 2 chuyến");
  }
  let gap:number|null=null,minimum:number|null=null,short=false,preferredGapMiss=false;
  if(last){
   gap=f.t-last.f.t;
   const mixed=f.flight.flight_type!=="CLC"||last.f.flight.flight_type!=="CLC";
   minimum=mixed?60:Math.max(hard(seasons.get(last.f.day)!),hard(seasons.get(f.day)!));
   if(gap<minimum)return rejected("Khoảng cách tối thiểu");
   short=gap===minimum;
   if(short){
    // One minimum-gap pair per shift AND per operational date, treating cross-date pairs as using both dates.
    const relevantDates=new Set([last.f.day,f.day]);
    const relevantShifts=new Set([last.c.start,c.start]);
    for(let i=1;i<history.length;i++){
     if(!history[i].short)continue;
     if(relevantDates.has(history[i].f.day)||relevantDates.has(history[i-1].f.day)||relevantShifts.has(history[i].c.start)||relevantShifts.has(history[i-1].c.start))return rejected("Đã dùng cặp khoảng cách tối thiểu");
    }
   }
   const pref=mixed?settings.gap_non_clc:Math.max(preferred(seasons.get(last.f.day)!,settings),preferred(seasons.get(f.day)!,settings));
   preferredGapMiss=gap<pref;
  }
  // Rolling half-open 60-minute window. Across operational days, use stricter target.
  const recent=history.filter(h=>h.f.flight.flight_type==="CLC"&&f.t-h.f.t<60);
  const cap=Math.min(density(seasons.get(f.day)!,settings),...recent.map(h=>density(seasons.get(h.f.day)!,settings)));
  const densityExceeded=f.flight.flight_type==="CLC"&&recent.length+1>cap;
  // Explicit heuristic not normalized weighted optimization; workload target is soft.
  const aboveTarget=Math.max(0,dayLoad+1-(target(f.day)??dayLoad+1));
  const score=strategy===0?aboveTarget*100+dayLoad*6+shiftLoad*3+(densityExceeded?20:0)+(preferredGapMiss?10:0):
    settings.weight_fairness*(dayLoad+1)/Math.max(1,target(f.day)??1)+settings.weight_distribution*(shiftLoad+1)/Math.max(1,target(f.day)??1)+settings.weight_density*Number(densityExceeded)+settings.weight_interval*Number(preferredGapMiss)+((strategy*17+c.staffId.split("").reduce((n,ch)=>Math.imul(n,31)+ch.charCodeAt(0),0))>>>0)%13/100;
  return {ok:true,why:"",gap,minimum,short,densityExceeded,preferredGapMiss,score};
 }
 const assignments:FlightAssignment[]=[];
 for(const f of timed){
  const matching=canCover(f),approved=matching.filter(c=>qualified(c,f));
  const results=approved.map(c=>({c,e:evaluate(c,f)}));
  const sort=(a:typeof results[number],b:typeof results[number])=>a.e.score-b.e.score||a.c.staffId.localeCompare(b.c.staffId)||a.c.start-b.c.start;
  const lc=results.filter(x=>x.c.position==="LC"&&x.e.ok).sort(sort),sup=results.filter(x=>x.c.position==="SUP"&&x.e.ok).sort(sort);
  const locked=Object.hasOwn(locks,f.flight.id);
  const best=locked?(locks[f.flight.id]===null?undefined:[...lc,...(lc.length?[]:sup)].find(x=>x.c.staffId===locks[f.flight.id])):lc[0]??sup[0];
  if(locked&&locks[f.flight.id]!==null&&!best)throw new Error("Khóa phân chuyến không khả thi: "+f.flight.flight_number);
  if(!best){
   const reason=locked?"Giữ chưa phân công theo điều chỉnh":!matching.length?"Không có ca trong cửa sổ 105/15":!approved.length?"Thiếu năng lực hoặc chứng chỉ hợp lệ":[...new Set(results.map(x=>x.e.why))].filter(Boolean).join(" · ")||"Không tìm được người phù hợp";
   assignments.push({flight:f.flight,staffId:null,staffName:null,position:null,shiftCode:null,shiftStart:null,shiftEnd:null,reason,gap:null,minimum:null,shortPair:false,densityExceeded:false,preferredGapMiss:false});
   continue;
  }
  const {c,e}=best;
  const history=histories.get(c.staffId)??[];history.push({f,c,minimum:e.minimum,short:e.short});histories.set(c.staffId,history);
  assignments.push({flight:f.flight,staffId:c.staffId,staffName:c.staffName,position:c.position,shiftCode:c.code,shiftStart:c.start,shiftEnd:c.end,reason:locked?"Đã khóa điều chỉnh"+(c.position==="SUP"?" · SUP dự phòng":""):c.position==="SUP"?"SUP dự phòng":"",gap:e.gap,minimum:e.minimum,shortPair:e.short,densityExceeded:e.densityExceeded,preferredGapMiss:e.preferredGapMiss});
 }
 for(const id of Object.keys(locks))if(!seen.has(id))throw new Error("Chuyến đã khóa không còn trong nguồn: "+id);
 const days=range.dates.map(date=>{
  const rows=assignments.filter(a=>a.flight.operational_date===date),assigned=rows.filter(a=>a.staffId).length;
  return {date,total:rows.length,assigned,unassigned:rows.length-assigned,season:seasons.get(date)!,eligibleLC:eligibleByDay.get(date)!.size,target:target(date),supervisor:rows.filter(a=>a.position==="SUP").length,densityExceeded:rows.filter(a=>a.densityExceeded).length,preferredGapMiss:rows.filter(a=>a.preferredGapMiss).length};
 });
 const assigned=assignments.filter(a=>a.staffId).length;
 return {start:range.start,end:range.end,assignments,days,total:assignments.length,assigned,unassigned:assignments.length-assigned,supervisor:assignments.filter(a=>a.position==="SUP").length,ruleVersion:preview.ruleVersion,warnings:[
  "Chỉ dùng giờ khởi hành làm mốc đại diện cho chuyến và áp dụng 105/15; chưa biết thời điểm kết thúc nhiệm vụ thực tế, thời lượng xử lý hoặc giao việc khác. Không phải lịch khai thác.",
  "Chỉ chuyến đi từ PQC, trạng thái Scheduled, ngày khai thác 06:00–05:59; tính cả CLC/Non-CLC. Không xác minh đầy đủ chuyến ngoài khoảng mô phỏng hoặc ca ngoài kỳ.",
  "Điều kiện năng lực: đúng hãng/loại tàu bay, được duyệt, chứng chỉ có ngày hết hạn còn hiệu lực, phê duyệt chuyến phức tạp. Chưa chốt chính sách chứng chỉ trống.",
  "Mỗi người tối đa một cặp đúng khoảng cách cứng trong mỗi ca và ngày khai thác; cặp qua ranh giới dùng cả hai ngày/ca (giả định bảo thủ).",
  "SUP chỉ dự phòng khi không còn LC phù hợp, độ phủ ngày bắt đầu ca và ngày khai thác đạt; tối đa 2 chuyến theo cả ca và ngày. Chưa xác nhận khả dụng nhiệm vụ giám sát.",
  "Nhân viên đào tạo/học việc chưa được phân chuyến; sẽ bổ sung đồng hành trong bước sau.",
  "Mỗi phương án dùng phân chuyến theo thời gian và mục tiêu tải động; kết quả không đảm bảo tối ưu toàn cục. Tối ưu so sánh các phương án theo báo cáo riêng.",
  "Chỉ lưu bản nháp thử nghiệm nếu được yêu cầu; không phát hành khai thác. Dữ liệu TEST và thật chưa có cờ phân biệt."
 ]};
}
export function demoFlights(preview:Preview,start:string,count:number){
 const range=flightRange(start,count,preview),flights:Flight[]=[],qualifications:Qualification[]=[];
 const volumes=[60,85,105,60,90],airlines=["ZZ","ZX"],aircraft=["A320","B738"];
 // All identifiers and schedules in this fixture are invented for testing.
 for(let di=0;di<range.dates.length;di++){
  const date=range.dates[di],volume=volumes[di%volumes.length],base=Date.parse(date)/60000+360;
  for(let i=0;i<volume;i++){
   const t=base+Math.floor(i*1440/volume);
   const airline=airlines[i%2],type=aircraft[Math.floor(i/2)%2];
   flights.push({id:"demo-"+date+"-"+i,flight_number:airline+String(1000+di*200+i),airline_code:airline,aircraft_code:type,origin:"PQC",destination:["SGN","HAN","DAD"][i%3],flight_type:i%5===0?"Non-CLC":"CLC",departure_at:new Date((t-420)*60000).toISOString(),complex:i%11===0,status:"Scheduled",operational_date:date});
  }
 }
 preview.rows.forEach((r,i)=>{
  if(r.staff.classification!=="Qualified")return;
  for(const a of airlines)for(const t of aircraft)qualifications.push({staff_id:r.staff.staff_id,airline_code:a,aircraft_code:t,authorized:!(i%5===0&&a==="ZX"),complex_authorized:i%3!==0&&!(i%5===0&&a==="ZX"),certificate_expiry:"2099-12-31"});
 });
 return {flights,qualifications};
}
