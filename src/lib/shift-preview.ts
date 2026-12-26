// Draft-only simulator. All timestamps are integer minutes on a VN-local calendar axis;
// adding/subtracting these numbers is independent of the server/browser timezone.
export type Staff={staff_id:string;full_name:string;position:"LC"|"SUP";classification:"Qualified"|"Training"|"Apprentice";batch:"Morning"|"Evening";off_day:string};
export type Shift={code:string;start_time:string;category:"Morning"|"Evening"|"Night"};
export type Req={id:string;staff_id:string;request_type:string;start_date:string;end_date:string;partner_staff_id:string|null;partner_date:string|null;shift_code:string|null};
export type Cell={kind:"shift"|"off"|"leave"|"hold"|"gap";code:string;start?:number;end?:number;category?:Shift["category"];note?:string;batchDeviation?:boolean};
export type DaySummary={date:string;morning:number;evening:number;night:number;overnight:number;supOff:number;gaps:number};
export type Preview={start:string;end:string;anchor:string;dates:string[];rows:{staff:Staff;cells:Cell[];hours:number;offCount:number;offTarget:number}[];days:DaySummary[];warnings:string[];ruleVersion:number|null;source:"demo"|"selected";createdAt:string};
const DAY=1440,WEEK=7*DAY;
export const weekdays=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
export const dateMinute=(s:string)=>Date.parse(s+"T00:00:00Z")/60000;
export const minuteDate=(m:number)=>new Date(m*60000).toISOString().slice(0,10);
const weekday=(m:number)=>new Date(m*60000).getUTCDay();
const monday=(m:number)=>Math.floor(m/DAY)*DAY-((weekday(m)+6)%7)*DAY;
const dateAt=(m:number)=>minuteDate(m);
const monthIndex=(s:string)=>Number(s.slice(0,4))*12+Number(s.slice(5,7))-1;
export function cycle(month:string){
 if(!/^20\d\d-(0[1-9]|1[0-2])$/.test(month))throw new Error("Kỳ lập lịch không hợp lệ (2000–2099).");
 const start=month+"-26",first=dateMinute(start),next=new Date(first*60000);
 next.setUTCMonth(next.getUTCMonth()+1);
 const last=next.getTime()/60000-DAY,dates:string[]=[];
 for(let x=first;x<=last;x+=DAY)dates.push(dateAt(x));
 return {start,end:dateAt(last),dates,first,last};
}
export function shiftMinute(s:Shift){const [h,m]=s.start_time.split(":").map(Number);return h*60+m;}
function properShift(s:Shift){
 const m=shiftMinute(s);
 return Number.isInteger(m)&&((s.category==="Morning"&&m>=240&&m<=690)||(s.category==="Evening"&&m>=720&&m<=990)||(s.category==="Night"&&m>=1020&&m<=1320));
}
function overlap(a:number,b:number,c:number,d:number){return Math.max(0,Math.min(b,d)-Math.max(a,c));}
export function validHours(prior:Cell[],start:number,end:number){
 // Provisional, conservative: both hours by actual calendar overlap and 8h per shift-start week.
 const cells=[...prior.filter(c=>c.kind==="shift"),{start,end}];
 for(let w=monday(start);w<=monday(end-1);w+=WEEK){
  const actual=cells.reduce((n,c)=>n+overlap(c.start!,c.end!,w,w+WEEK),0);
  const byStart=cells.filter(c=>c.start!>=w&&c.start!<w+WEEK).length*480;
  if(actual>2880||byStart>2880)return false;
 }
 return true;
}
export function validRest(staff:Staff,prior:Cell[],start:number){
 const prev=prior.slice().reverse().find(c=>c.kind==="shift");
 if(!prev)return true;
 const exception=staff.position!=="SUP"&&weekday(prev.start!)===0&&prev.start!%DAY===1320&&weekday(start)===1&&Math.floor(start/DAY)===Math.floor(prev.end!/DAY);
 return start-prev.end! >= (exception?600:720);
}
type Block={start:number;end:number;kind:"leave"|"hold";note:string};
function blocksFor(staff:Staff,requests:Req[]){
 const blocks:Block[]=[];
 for(const r of requests){
  if(r.staff_id===staff.staff_id){
   if(["annual_leave","personal_leave"].includes(r.request_type))blocks.push({start:dateMinute(r.start_date),end:dateMinute(r.end_date)+DAY,kind:"leave",note:"Nghỉ đã duyệt"});
   else if(r.request_type!=="preferred_shift")blocks.push({start:dateMinute(r.start_date),end:dateMinute(r.end_date)+DAY,kind:"hold",note:"Yêu cầu cần xử lý thủ công"});
  }
  if(r.partner_staff_id===staff.staff_id&&r.partner_date)blocks.push({start:dateMinute(r.partner_date),end:dateMinute(r.partner_date)+DAY,kind:"hold",note:"Đổi ca/ngày nghỉ cần đối chiếu"});
 }
 return blocks;
}
export function buildPreview(month:string,anchor:string,staff:Staff[],shifts:Shift[],requests:Req[],ruleVersion:number|null,source:Preview["source"],strategy=0):Preview{
 const tie=(key:string)=>{let h=strategy*137;for(const c of key)h=(Math.imul(h,31)+c.charCodeAt(0))|0;return (h>>>0)%997;};
 const period=cycle(month),base=cycle(anchor),delta=monthIndex(month)-monthIndex(anchor);
 if(delta<0)throw new Error("Kỳ tham chiếu không được sau kỳ lập lịch.");
 if(!staff.length)throw new Error("Chọn ít nhất một nhân viên.");
 if(staff.length>150)throw new Error("Giới hạn thử nghiệm: 150 nhân viên.");
 if(new Set(staff.map(s=>s.staff_id)).size!==staff.length)throw new Error("Trùng mã nhân viên.");
 const codes=shifts.filter(properShift).sort((a,b)=>shiftMinute(a)-shiftMinute(b)||a.code.localeCompare(b.code));
 if(!codes.length)throw new Error("Chưa có mã ca hoạt động hợp lệ.");
 const target=period.dates.filter(d=>weekday(dateMinute(d))===0).length;
 const warnings:string[]=[
  "Chỉ mô phỏng, chưa dùng cho khai thác; không có dữ liệu ca trước/sau kỳ để xác minh nghỉ liên ca và giờ tuần tại biên.",
  "Giả định: kỳ 26–25; số ngày nghỉ bằng số Chủ Nhật trong kỳ; nếu thừa ngày cố định thì lấy các ngày xuất hiện sớm nhất, nếu thiếu sẽ cảnh báo.",
  "Ngày nghỉ cố định tính theo ngày bắt đầu ca; nghỉ phép/yêu cầu cần xử lý chặn cả ca qua đêm giao với ngày đó.",
  "Giờ tuần kiểm tra đồng thời theo giờ thực tế giao tuần và số ca bắt đầu trong tuần (giả định bảo thủ); không kiểm tra pháp lý.",
  "Độ phủ thử nghiệm: 2 SUP sáng, 1 SUP 14:00, 1 SUP 22:00; tối thiểu 2 người đã đạt năng lực làm 22:00–06:00, tính cả SUP. Chưa xác nhận thành phần.",
  "Mỗi phương án phân ca theo mã ca, nhóm, nghỉ và giờ tuần; so sánh sau phân chuyến dựa trên năng lực, độ phủ và điểm phạt. Không tối ưu toàn cục."
 ];
 if(requests.some(r=>!["annual_leave","personal_leave","preferred_shift"].includes(r.request_type)))warnings.push("Yêu cầu đổi ca/đổi ngày nghỉ hoặc yêu cầu khác chưa tự động thực thi; các ngày liên quan bị giữ để xử lý thủ công.");
 const state=staff.slice().sort((a,b)=>a.staff_id.localeCompare(b.staff_id)).map(s=>{
  const offIndex=weekdays.indexOf(s.off_day);
  if(offIndex<0)throw new Error("Ngày nghỉ không hợp lệ: "+s.staff_id);
  const offDays=period.dates.filter(d=>weekday(dateMinute(d))===(offIndex+delta)%7).slice(0,target);
  if(offDays.length<target)warnings.push(s.staff_id+": thiếu "+(target-offDays.length)+" ngày nghỉ cố định; cần bố trí bổ sung.");
  return {staff:s,cells:[] as Cell[],offDays:new Set(offDays),blocks:blocksFor(s,requests),hours:0,offCount:0,offTarget:target};
 });
 const days:DaySummary[]=[];
 const approvedPreference=(s:Staff,date:string)=>requests.filter(r=>r.staff_id===s.staff_id&&r.request_type==="preferred_shift"&&r.start_date<=date&&r.end_date>=date).map(r=>r.shift_code);
 for(const date of period.dates){
  const day=dateMinute(date),index=days.length,weekDiff=Math.floor((monday(day)-monday(base.first))/WEEK);
  const batch=(s:Staff)=>weekDiff%2===0?s.batch:s.batch==="Morning"?"Evening":"Morning";
  const onBatch=(s:Staff,c:Shift)=>batch(s)==="Morning"?c.category==="Morning":c.category!=="Morning";
  const assigned=new Map<string,Cell>();
  for(const row of state){
   const block=row.blocks.find(b=>overlap(day,day+DAY,b.start,b.end)>0);
   if(block)assigned.set(row.staff.staff_id,{kind:block.kind,code:block.kind==="leave"?"NP":"CHỜ",note:block.note});
   else if(row.offDays.has(date))assigned.set(row.staff.staff_id,{kind:"off",code:"OFF"});
  }
  function possible(row:typeof state[number],code:Shift){
   if(assigned.has(row.staff.staff_id))return false;
   const start=day+shiftMinute(code),end=start+480;
   return !row.blocks.some(b=>overlap(start,end,b.start,b.end)>0)&&validRest(row.staff,row.cells,start)&&validHours(row.cells,start,end);
  }
  function assign(row:typeof state[number],code:Shift){
   const start=day+shiftMinute(code);
   assigned.set(row.staff.staff_id,{kind:"shift",code:code.code,start,end:start+480,category:code.category,batchDeviation:!onBatch(row.staff,code)});
  }
  function bestCandidates(position:"SUP"|"LC",available:Shift[],qualified=true){
   return state.flatMap(row=>{
    if(row.staff.position!==position||(qualified&&row.staff.classification!=="Qualified"))return [];
    const prefs=approvedPreference(row.staff,date);
    return available.filter(c=>possible(row,c)).map(code=>({row,code,score:(onBatch(row.staff,code)?0:10000)+(prefs.length&&!prefs.includes(code.code)?1000:0)+row.hours*10+(strategy>0&&strategy<8?tie(row.staff.staff_id+date+code.code)/1000:row.cells[index-1]?.kind==="shift"&&row.cells[index-1].code===code.code?0:1)}));
   }).sort((a,b)=>a.score-b.score||a.row.staff.staff_id.localeCompare(b.row.staff.staff_id)||shiftMinute(a.code)-shiftMinute(b.code));
  }
  const night=codes.filter(c=>shiftMinute(c)===1320),evening=codes.filter(c=>shiftMinute(c)===840),morning=codes.filter(c=>c.category==="Morning");
  // Prioritize scarce exact shifts, then morning. This is a greedy heuristic, no guarantee of global feasibility.
  for(const pool of [night,evening,morning,morning]){
   const candidate=bestCandidates("SUP",pool)[0];if(candidate)assign(candidate.row,candidate.code);
  }
  const nightCount=()=>state.filter(r=>r.staff.classification==="Qualified"&&assigned.get(r.staff.staff_id)?.kind==="shift"&&assigned.get(r.staff.staff_id)?.start===day+1320).length;
  while(nightCount()<2){
   const candidate=bestCandidates("LC",night)[0];if(!candidate)break;assign(candidate.row,candidate.code);
  }
  for(const row of state){
   if(assigned.has(row.staff.staff_id))continue;
   const pref=approvedPreference(row.staff,date);
   const possibleCodes=codes.filter(c=>possible(row,c)&&(onBatch(row.staff,c)||(strategy>=5&&strategy<=7||strategy>=10)&&row.staff.position==="LC")).sort((a,b)=>Number(onBatch(row.staff,b))-Number(onBatch(row.staff,a))||Number(pref.includes(b.code))-Number(pref.includes(a.code))||(strategy>0&&strategy<8?tie(row.staff.staff_id+date+a.code)-tie(row.staff.staff_id+date+b.code):((strategy===9||strategy===11)&&row.staff.position==="LC"&&tie(row.staff.staff_id)%4===0)?shiftMinute(b)-shiftMinute(a):Number(row.cells[index-1]?.code===b.code)-Number(row.cells[index-1]?.code===a.code)||shiftMinute(a)-shiftMinute(b)));
   if(possibleCodes.length)assign(row,possibleCodes[0]);
   else assigned.set(row.staff.staff_id,{kind:"gap",code:"—",note:"Không có mã ca phù hợp với nhóm, khoảng nghỉ, giờ tuần hoặc yêu cầu đã duyệt."});
  }
  for(const row of state){
   const cell=assigned.get(row.staff.staff_id)!;
   if(cell.kind==="shift"){row.hours+=8;const pref=approvedPreference(row.staff,date);if(pref.length&&!pref.includes(cell.code))cell.note="Chưa đáp ứng nguyện vọng ca đã duyệt";}
   if(cell.kind==="off")row.offCount++;
   row.cells.push(cell);
  }
  const sup=state.filter(r=>r.staff.position==="SUP"&&r.staff.classification==="Qualified");
  const count=(test:(c:Cell)=>boolean)=>sup.filter(r=>{const c=assigned.get(r.staff.staff_id)!;return c.kind==="shift"&&test(c);}).length;
  const summary={date,morning:count(c=>c.category==="Morning"),evening:count(c=>c.start===day+840),night:count(c=>c.start===day+1320),overnight:nightCount(),supOff:state.filter(r=>r.staff.position==="SUP"&&assigned.get(r.staff.staff_id)?.kind==="off").length,gaps:[...assigned.values()].filter(c=>c.kind==="gap"||c.kind==="hold").length};
  days.push(summary);
 }
 for(const row of state)if(row.offCount<row.offTarget&&row.offDays.size===row.offTarget)warnings.push(row.staff.staff_id+": ngày nghỉ cố định trùng yêu cầu; chưa đủ "+row.offTarget+" ô OFF, cần đối chiếu.");
 const shortage=days.filter(d=>d.morning<2||d.evening<1||d.night<1||d.overnight<2||d.supOff>1).length;
 if(shortage)warnings.push(shortage+" ngày có thiếu độ phủ hoặc quá một SUP nghỉ cố định. Không được phát hành.");
 return {start:period.start,end:period.end,anchor,dates:period.dates,rows:state.map(({staff,cells,hours,offCount,offTarget})=>({staff,cells,hours,offCount,offTarget})),days,warnings,ruleVersion,source,createdAt:new Date().toISOString()};
}
export function demoInputs(month:string){
 const staff:Staff[]=Array.from({length:18},(_,i)=>({staff_id:"TEST"+(i<6?"SUP":"LC")+String(i+1).padStart(2,"0"),full_name:"Nhân viên mẫu "+String(i+1).padStart(2,"0"),position:i<6?"SUP":"LC",classification:"Qualified",batch:i%2?"Morning":"Evening",off_day:weekdays[i%7]}));
 const shifts:Shift[]=[{code:"S04",start_time:"04:00",category:"Morning"},{code:"S08",start_time:"08:00",category:"Morning"},{code:"C14",start_time:"14:00",category:"Evening"},{code:"D22",start_time:"22:00",category:"Night"}];
 const date=cycle(month).dates[2];
 const requests:Req[]=[{id:"demo-leave",staff_id:staff[8].staff_id,request_type:"annual_leave",start_date:date,end_date:date,partner_staff_id:null,partner_date:null,shift_code:null}];
 return {staff,shifts,requests};
}
