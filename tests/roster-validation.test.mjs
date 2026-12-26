import assert from "node:assert/strict";
import {buildPreview,demoInputs,dateMinute} from "../src/lib/shift-preview.ts";
import {buildFlightPreview,demoFlights} from "../src/lib/flight-preview.ts";
import {defaults} from "../src/lib/roster-settings.ts";
import {validateRoster} from "../src/lib/roster-validation.ts";
const base="2026-12",start="2026-12-26";
const d=demoInputs(base),p=buildPreview(base,base,d.staff,d.shifts,d.requests,1,"demo");
const demo=demoFlights(p,start,5),r=buildFlightPreview(p,demo.flights,demo.qualifications,defaults,start,5);
const run=(preview=p,result=r,flights=demo.flights,qualifications=demo.qualifications,requests=d.requests)=>validateRoster(preview,d.staff,d.shifts,requests,{result,flights,qualifications,settings:defaults});
const before=JSON.stringify({p,r,d,demo});
const report=run();
console.log("Baseline:",report.counts,{coverageDays:report.coverageDays,unassignedCells:report.unassignedCells,unassignedFlights:report.unassignedFlights});
assert.equal(report.counts.hard,0);
assert.equal(report.coverageDays,6);
assert.equal(report.unassignedCells,36);
assert.equal(report.unassignedFlights,170);
assert.equal(report.releaseAllowed,false);
assert.equal(JSON.stringify({p,r,d,demo}),before);
assert.equal(validateRoster(p,d.staff,d.shifts,d.requests).flightChecked,false);
const has=(v,rule)=>assert.ok(v.findings.some(f=>f.severity==="hard"&&f.rule===rule),rule);
let pv=structuredClone(p);
const cell=pv.rows[0].cells.find(c=>c.kind==="shift");cell.end+=60;
has(run(pv),"H07/H22");
pv=structuredClone(p);pv.rows.push(pv.rows[0]);has(run(pv),"H13");
pv=structuredClone(p);pv.dates.pop();has(run(pv),"H01");
const a=r.assignments.find(a=>a.staffId);
const qq=demo.qualifications.filter(q=>!(q.staff_id===a.staffId&&q.airline_code===a.flight.airline_code&&q.aircraft_code===a.flight.aircraft_code));
has(run(p,r,demo.flights,qq),"H37–H39/H60");
let rr=structuredClone(r);rr.assignments.find(x=>x.flight.id===a.flight.id).shiftStart+=30;has(run(p,rr),"H35/H42/H43");
rr=structuredClone(r);rr.assignments[0].flight.departure_at="2026-12-26T00:00:00Z";has(run(p,rr),"H82");
rr=structuredClone(r);rr.assignments.push(rr.assignments[0]);has(run(p,rr),"H40/H41");
rr=structuredClone(r);rr.assignments.shift();has(run(p,rr),"H76/H82");
const row=p.rows.find(row=>row.staff.staff_id===a.staffId);
const shiftDate=p.dates[row.cells.findIndex(c=>c.kind==="shift")];
has(run(p,r,demo.flights,demo.qualifications,[...d.requests,{staff_id:a.staffId,request_type:"annual_leave",start_date:shiftDate,end_date:shiftDate}]),"H42/H64");
const staffPair=r.assignments.filter(x=>x.staffId===a.staffId);
if(staffPair.length>1){
 const f1=staffPair[0].flight,f2=staffPair[1].flight;
 const ff=structuredClone(demo.flights);rr=structuredClone(r);
 for(const f of [ff.find(x=>x.id===f2.id),rr.assignments.find(x=>x.flight.id===f2.id).flight]){
  f.departure_at=f1.departure_at;f.operational_date=f1.operational_date;
 }
 has(run(p,rr,ff),"H27–H31");
}
assert.ok(dateMinute(start)>0);
console.log("Independent validator: baseline, shift duration, duplicate staff, missing day, qualification, shift mismatch, tampered flight, duplicate/missing flight, leave and flight spacing tests passed.");
