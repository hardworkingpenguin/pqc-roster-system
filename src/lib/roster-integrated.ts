// Bounded deterministic comparison; not a globally optimal or operationally certified solver.
import {buildPreview,dateMinute,shiftMinute,type Staff,type Shift,type Req,type Preview} from "./shift-preview.ts";
import {buildFlightPreview,localMinute,type Flight,type Qualification,type FlightPreview} from "./flight-preview.ts";
import {validateRoster,type ValidationReport} from "./roster-validation.ts";
import type {Settings} from "./roster-settings.ts";
export type ShiftLock={staffId:string;date:string;code:string};
export type FlightLock={flightId:string;staffId:string|null};
export type Locks={shifts:ShiftLock[];flights:FlightLock[]};
export type Penalties={density:number;distribution:number;fairness:number;interval:number;meal:number;weighted:number};
export type Comparison={strategy:number;hard:number;coverage:number;unassigned:number;cells:number;supervisor:number;penalties:Penalties|null;batch:number};
export type DraftResult={data:Preview;flights:FlightPreview|null;validation:ValidationReport;comparison:Comparison[];chosen:number;locks:Locks;settings:Settings;shiftCodes:Shift[]};
export type Inputs={month:string;anchor:string;staff:Staff[];shifts:Shift[];requests:Req[];ruleVersion:number;source:Preview["source"];settings:Settings;flight?:{start:string;count:number;flights:Flight[];qualifications:Qualification[]};locks:Locks;optimize:boolean;strategy?:number};
const clamp=(n:number)=>Math.min(1,Math.max(0,n));
const mean=(nums:number[])=>nums.length?nums.reduce((a,b)=>a+b,0)/nums.length:0;
const round=(n:number)=>Math.round(n*10000)/100;
export function penalties(p:Preview,r:FlightPreview,q:Qualification[],s:Settings):Penalties{
 const assigned=r.assignments.filter(a=>a.staffId),groups=new Map<string,typeof assigned>(),loads=new Map<string,number>(),eligible=new Map<string,Set<string>>();
 const quals=new Map(q.map(x=>[x.staff_id+"|"+x.airline_code+"|"+x.aircraft_code,x]));
 const shiftsByDay=new Map<string,{staffId:string;start:number;end:number}[]>();
 for(const row of p.rows)if(row.staff.position==="LC"&&row.staff.classification==="Qualified")for(const c of row.cells)if(c.kind==="shift"){
  const item={staffId:row.staff.staff_id,start:c.start!,end:c.end!};
  for(const d of new Set([new Date(item.start*60000).toISOString().slice(0,10),new Date((item.end-1)*60000).toISOString().slice(0,10)])){const list=shiftsByDay.get(d)??[];list.push(item);shiftsByDay.set(d,list);}
 }
 for(const a of r.assignments){const f=a.flight,t=localMinute(f.departure_at),civil=new Date(t*60000).toISOString().slice(0,10),set=eligible.get(f.operational_date)??new Set<string>();
  for(const c of shiftsByDay.get(civil)??[]){const cert=quals.get(c.staffId+"|"+f.airline_code+"|"+f.aircraft_code);if(t>=c.start+105&&t<=c.end-15&&cert?.authorized&&cert.certificate_expiry&&cert.certificate_expiry>=civil&&(!f.complex||cert.complex_authorized))set.add(c.staffId);}
  eligible.set(f.operational_date,set);
 }
 for(const a of assigned){const key=a.staffId+"|"+a.shiftStart,list=groups.get(key)??[];list.push(a);groups.set(key,list);if(a.position==="LC"){const k=a.flight.operational_date+"|"+a.staffId;loads.set(k,(loads.get(k)??0)+1);}}
 const distribution:number[]=[],meals:number[]=[];
 for(const row of groups.values()){
  const dates=row.map(a=>localMinute(a.flight.departure_at)).sort((a,b)=>a-b),gaps=dates.slice(1).map((t,i)=>t-dates[i]);
  if(gaps.length>=2){const avg=mean(gaps);distribution.push(avg?clamp(mean(gaps.map(n=>Math.abs(n-avg)))/avg):0);}
  // Only a departure-time proxy: central four hours, with 45-minute window
  // between departure markers, not a declaration of a real break.
  const a=row[0].shiftStart!+120,b=row[0].shiftStart!+360,mid=[a,...dates.filter(t=>t>a&&t<b),b];
  const longest=Math.max(...mid.slice(1).map((t,i)=>t-mid[i]));
  meals.push(clamp((45-longest)/45));
 }
 const fairness=mean([...eligible.entries()].flatMap(([d,ids])=>{const vals=[...ids].map(id=>loads.get(d+"|"+id)??0),avg=mean(vals);return avg?[clamp(mean(vals.map(n=>Math.abs(n-avg)))/(2*avg))]:[];}));
 const density=assigned.length?assigned.filter(a=>a.densityExceeded).length/assigned.length:0;
 const interval=assigned.filter(a=>a.gap!==null).length?assigned.filter(a=>a.preferredGapMiss).length/assigned.filter(a=>a.gap!==null).length:0;
 const vals={density,distribution:mean(distribution),fairness,interval,meal:mean(meals)};
 return {...Object.fromEntries(Object.entries(vals).map(([k,v])=>[k,round(v)])),weighted:round((vals.density*s.weight_density+vals.distribution*s.weight_distribution+vals.fairness*s.weight_fairness+vals.interval*s.weight_interval+vals.meal*s.weight_meal)/100)} as Penalties;
}
export function refreshShiftSummaries(p:Preview){
 for(const r of p.rows){r.hours=r.cells.reduce((n,c)=>n+(c.kind==="shift"?(c.end!-c.start!)/60:0),0);r.offCount=r.cells.filter(c=>c.kind==="off").length;}
 p.days=p.dates.map((date,i)=>{const day=dateMinute(date),sup=p.rows.filter(r=>r.staff.position==="SUP"&&r.staff.classification==="Qualified").map(r=>r.cells[i]),count=(f:(c:typeof sup[number])=>boolean)=>sup.filter(c=>c.kind==="shift"&&f(c)).length;
 return {date,morning:count(c=>c.category==="Morning"),evening:count(c=>c.start===day+840),night:count(c=>c.start===day+1320),overnight:p.rows.filter(r=>r.staff.classification==="Qualified"&&r.cells[i].kind==="shift"&&r.cells[i].start===day+1320&&r.cells[i].end===day+1800).length,supOff:p.rows.filter(r=>r.staff.position==="SUP"&&r.cells[i].kind==="off").length,gaps:p.rows.filter(r=>["gap","hold"].includes(r.cells[i].kind)).length};});
}
function applyShifts(p:Preview,locks:ShiftLock[],codes:Shift[]){
 for(const lock of locks){
  const r=p.rows.find(r=>r.staff.staff_id===lock.staffId),i=p.dates.indexOf(lock.date),code=codes.find(c=>c.code===lock.code);
  if(!r||i<0||!code||!["shift","gap"].includes(r.cells[i].kind))throw new Error("Không thể đổi ca vào ngày nghỉ/yêu cầu hoặc mã không hợp lệ: "+lock.staffId+" "+lock.date);
  const start=dateMinute(lock.date)+shiftMinute(code);
  const week=(m:number)=>Math.floor(m/1440)*1440-((new Date(m*60000).getUTCDay()+6)%7)*1440;
  const diff=Math.floor((week(dateMinute(lock.date))-week(dateMinute(p.anchor+"-26")))/10080);
  const morning=diff%2===0?r.staff.batch==="Morning":r.staff.batch!=="Morning";
  r.cells[i]={kind:"shift",code:code.code,start,end:start+480,category:code.category,note:"Ca khóa thủ công",batchDeviation:morning!==(code.category==="Morning")};
 }
 refreshShiftSummaries(p);
}
const compare=(a:Comparison,b:Comparison)=>a.hard-b.hard||a.unassigned-b.unassigned||a.coverage-b.coverage||a.cells-b.cells||a.supervisor-b.supervisor||(a.penalties?.weighted??0)-(b.penalties?.weighted??0)||a.batch-b.batch||a.strategy-b.strategy;
export function computeDraft(x:Inputs):DraftResult{
 const results:{data:Preview;flights:FlightPreview|null;validation:ValidationReport;summary:Comparison}[]=[];
 const strategies=x.strategy!==undefined?[x.strategy]:x.optimize?[0,1,2,3,4,5,6,7,8,9,10,11]:[0];
 const flightLocks=Object.fromEntries(x.locks.flights.map(l=>[l.flightId,l.staffId]));
 let error="";
 for(const strategy of strategies){
  try{
   const data=buildPreview(x.month,x.anchor,x.staff,x.shifts,x.requests,x.ruleVersion,x.source,strategy);
   const before=x.locks.shifts.length?validateRoster(data,x.staff,x.shifts,x.requests):null;
   if(x.locks.shifts.length)applyShifts(data,x.locks.shifts,x.shifts);
   const flights=x.flight?buildFlightPreview(data,x.flight.flights,x.flight.qualifications,x.settings,x.flight.start,x.flight.count,strategy,flightLocks):null;
   if(!flights&&x.locks.flights.length)throw new Error("Bật mô phỏng phân chuyến trước khi khóa.");
   const validation=validateRoster(data,x.staff,x.shifts,x.requests,flights&&x.flight?{result:flights,flights:x.flight.flights,qualifications:x.flight.qualifications,settings:x.settings}:undefined);
   if((x.locks.shifts.length||x.locks.flights.length)&&validation.counts.hard)throw new Error(validation.findings.find(f=>f.severity==="hard")?.detail??"Vi phạm cứng.");
   if(before&&validation.findings.some(f=>f.severity==="coverage"&&!before.findings.some(b=>b.severity==="coverage"&&b.date===f.date&&b.rule===f.rule&&b.detail===f.detail)))throw new Error("Điều chỉnh làm giảm độ phủ nhân sự.");
   const summary={strategy,hard:validation.counts.hard,coverage:validation.counts.coverage,unassigned:flights?.unassigned??0,cells:validation.unassignedCells,supervisor:flights?.supervisor??0,penalties:flights&&x.flight?penalties(data,flights,x.flight.qualifications,x.settings):null,batch:validation.findings.filter(f=>f.rule==="S01/S02").length};
   results.push({data,flights,validation,summary});
  }catch(e){error=e instanceof Error?e.message:"Lỗi phương án";}
 }
 if(!results.length)throw new Error(error||"Không có phương án phù hợp.");
 const baseline=results.find(r=>r.summary.strategy===0);
 const pool=baseline?results.filter(r=>r.summary.hard<=baseline.summary.hard&&r.summary.coverage<=baseline.summary.coverage):results;
 const best=pool.slice().sort((a,b)=>compare(a.summary,b.summary))[0];
 // Summary comparison only; no candidate population is stored in client state.
 return {data:best.data,flights:best.flights,validation:best.validation,comparison:results.map(r=>r.summary),chosen:best.summary.strategy,locks:x.locks,settings:x.settings,shiftCodes:x.shifts};
}
export function parseLocks(value:unknown):Locks{
 if(value===undefined)return {shifts:[],flights:[]};
 if(!value||typeof value!=="object")throw new Error("Khóa không hợp lệ.");
 const v=value as Locks;
 if(!Array.isArray(v.shifts)||!Array.isArray(v.flights)||v.shifts.length>150||v.flights.length>300)throw new Error("Giới hạn khóa: 150 ca, 300 chuyến.");
 const str=(s:unknown,n:number)=>typeof s==="string"&&s.length>0&&s.length<=n;
 if(v.shifts.some(l=>!l||!str(l.staffId,32)||!str(l.date,10)||!str(l.code,32))||v.flights.some(l=>!l||!str(l.flightId,128)||(l.staffId!==null&&!str(l.staffId,32))))throw new Error("Khóa không hợp lệ.");
 if(new Set(v.shifts.map(l=>l.staffId+"|"+l.date)).size!==v.shifts.length||new Set(v.flights.map(l=>l.flightId)).size!==v.flights.length)throw new Error("Trùng khóa.");
 return {shifts:v.shifts.map(l=>({staffId:l.staffId,date:l.date,code:l.code})),flights:v.flights.map(l=>({flightId:l.flightId,staffId:l.staffId}))};
}
