// Run using Node 24+ (native TypeScript stripping). No database or credentials required.
import assert from "node:assert/strict";
import {buildPreview,cycle,dateMinute,minuteDate,demoInputs,validRest,validHours} from "../src/lib/shift-preview.ts";
const month="2026-12",D=1440;
assert.equal(cycle(month).end,"2027-01-25");
assert.equal(cycle("2028-02").dates.length,29);
assert.equal(cycle("2027-02").dates.length,28);
assert.throws(()=>cycle("2026-13"));
const {staff,shifts,requests}=demoInputs(month);
const preview=buildPreview(month,month,staff,shifts,requests,4,"demo");
assert.equal(preview.dates.length,31);
assert.equal(preview.rows.length,18);
assert.equal(preview.ruleVersion,4);
const weekdays=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const overlap=(a,b,c,d)=>Math.max(0,Math.min(b,d)-Math.max(a,c));
const monday=m=>Math.floor(m/D)*D-((new Date(m*60000).getUTCDay()+6)%7)*D;
for(const row of preview.rows){
 const assigned=row.cells.filter(c=>c.kind==="shift");
 assert.equal(row.hours,assigned.length*8);
 assert.equal(row.cells.length,preview.dates.length);
 assert.ok(row.offCount<=row.offTarget);
 const weeks=new Set();
 for(let i=0;i<row.cells.length;i++){
  const cell=row.cells[i],date=preview.dates[i];
  if(cell.kind==="off")assert.equal(weekdays[new Date(date+"T00:00:00Z").getUTCDay()],row.staff.off_day);
  if(cell.kind!=="shift")continue;
  assert.equal(cell.end-cell.start,480);
  assert.equal(minuteDate(cell.start),date);
  weeks.add(monday(cell.start));weeks.add(monday(cell.end-1));
  const prev=assigned[assigned.indexOf(cell)-1];
  if(prev){
   const sunday=new Date(prev.start*60000).getUTCDay()===0;
   const mondaySameDate=minuteDate(cell.start)===minuteDate(prev.end);
   const exception=row.staff.position==="LC"&&sunday&&prev.start%D===1320&&mondaySameDate;
   assert.ok(cell.start-prev.end >= (exception?600:720));
  }
 }
 for(const w of weeks){
  assert.ok(assigned.filter(c=>c.start>=w&&c.start<w+7*D).length<=6);
  assert.ok(assigned.reduce((n,c)=>n+overlap(c.start,c.end,w,w+7*D),0)<=2880);
 }
}
const leave=preview.rows.find(r=>r.staff.staff_id===requests[0].staff_id);
assert.equal(leave.cells[2].kind,"leave");
for(const cell of leave.cells.filter(c=>c.kind==="shift"))assert.equal(overlap(cell.start,cell.end,dateMinute(requests[0].start_date),dateMinute(requests[0].end_date)+D),0);
const sunday=dateMinute("2026-12-27")+1320,previous=[{kind:"shift",start:sunday,end:sunday+480}];
const mon=dateMinute("2026-12-28");
const lc=staff.find(s=>s.position==="LC"),sup=staff.find(s=>s.position==="SUP");
assert.equal(validRest(lc,previous,mon+960),true);
assert.equal(validRest(lc,previous,mon+959),false);
assert.equal(validRest(sup,previous,mon+960),false);
assert.equal(validRest(sup,previous,mon+1080),true);
const work=Array.from({length:6},(_,i)=>({kind:"shift",start:mon+i*D+240,end:mon+i*D+720}));
assert.equal(validHours(work,mon+6*D+240,mon+6*D+720),false);
const rotated=buildPreview("2027-01",month,staff,shifts,[],4,"demo");
for(const row of rotated.rows)for(let i=0;i<row.cells.length;i++)if(row.cells[i].kind==="off")assert.equal(weekdays[new Date(rotated.dates[i]+"T00:00:00Z").getUTCDay()],weekdays[(weekdays.indexOf(row.staff.off_day)+1)%7]);
const shortages=buildPreview(month,month,[lc],[shifts[0]],[],4,"demo");
assert.ok(shortages.days.every(d=>d.morning===0&&d.night===0&&d.overnight===0));
assert.ok(shortages.warnings.some(w=>w.includes("Không được phát hành")));
const swap={id:"swap",staff_id:staff[0].staff_id,request_type:"shift_swap",start_date:preview.dates[3],end_date:preview.dates[3],partner_staff_id:staff[1].staff_id,partner_date:preview.dates[4],shift_code:null};
const blocked=buildPreview(month,month,staff,shifts,[swap],4,"demo");
assert.equal(blocked.rows.find(r=>r.staff.staff_id===swap.staff_id).cells[3].kind,"hold");
assert.equal(blocked.rows.find(r=>r.staff.staff_id===swap.partner_staff_id).cells[4].kind,"hold");
assert.throws(()=>buildPreview(month,month,[],shifts,[],4,"demo"));
assert.throws(()=>buildPreview(month,"2027-01",staff,shifts,[],4,"demo"));
console.log("Shift preview tests passed: period, rotating OFF, leave overlap, swaps held, 8h shifts, 48h weekly, 12/10h rest, shortage detection, invalid inputs.");
console.log("Demo:",preview.rows.length,"staff,",preview.days.length,"days,",preview.days.filter(d=>d.morning<2||d.evening<1||d.night<1||d.overnight<2||d.supOff>1).length,"coverage issue days,",preview.days.reduce((n,d)=>n+d.gaps,0),"gaps/holds.");
