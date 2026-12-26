import assert from "node:assert/strict";
import {buildPreview,demoInputs,dateMinute} from "../src/lib/shift-preview.ts";
import {buildFlightPreview,demoFlights,localMinute,flightRange} from "../src/lib/flight-preview.ts";
import {defaults} from "../src/lib/roster-settings.ts";
const base="2026-12",start="2026-12-26";
const d=demoInputs(base),p=buildPreview(base,base,d.staff,d.shifts,d.requests,1,"demo");
const demo=demoFlights(p,start,5),r=buildFlightPreview(p,demo.flights,demo.qualifications,defaults,start,5);
assert.equal(r.total,400);
assert.deepEqual(r.days.map(x=>x.season),["Easy","Intermediate","Peak","Easy","Intermediate"]);
assert.equal(r.assigned+r.unassigned,r.total);assert.equal(new Set(r.assignments.map(a=>a.flight.id)).size,r.total);
assert.ok(r.unassigned>0);
const histories=new Map();
const key=(a)=>a.staffId;
const op=(a)=>a.flight.operational_date;
const day=(a)=>new Date(localMinute(a.flight.departure_at)*60000).toISOString().slice(0,10);
const minimum=(n)=>n<75?45:n<=100?30:15;
const count=new Map(r.days.map(x=>[x.date,x.total]));
for(const a of r.assignments){
 if(!a.staffId){assert.ok(a.reason);continue;}
 const t=localMinute(a.flight.departure_at);
 assert.ok(t>=a.shiftStart+105&&t<=a.shiftEnd-15);
 const row=p.rows.find(s=>s.staff.staff_id===a.staffId);
 assert.equal(row.staff.classification,"Qualified");
 assert.ok(row.cells.some(c=>c.kind==="shift"&&c.start===a.shiftStart&&c.end===a.shiftEnd));
 const q=demo.qualifications.find(q=>q.staff_id===a.staffId&&q.airline_code===a.flight.airline_code&&q.aircraft_code===a.flight.aircraft_code);
 assert.ok(q.authorized&&(!a.flight.complex||q.complex_authorized)&&q.certificate_expiry>=day(a));
 const hist=histories.get(key(a))??[],last=hist.at(-1);
 if(last){
  const gap=t-localMinute(last.flight.departure_at);
  const min=a.flight.flight_type!=="CLC"||last.flight.flight_type!=="CLC"?60:Math.max(minimum(count.get(op(a))),minimum(count.get(op(last))));
  assert.ok(gap>=min);assert.equal(a.minimum,min);
  if(gap===min){
   assert.ok(a.shortPair);
   for(let i=1;i<hist.length;i++)if(hist[i].shortPair){
    assert.ok(![op(a),op(last)].includes(op(hist[i]))&&![op(a),op(last)].includes(op(hist[i-1])));
    assert.ok(![a.shiftStart,last.shiftStart].includes(hist[i].shiftStart)&&![a.shiftStart,last.shiftStart].includes(hist[i-1].shiftStart));
   }
  }
 }
 if(a.position==="SUP"){
  assert.ok(hist.filter(h=>h.shiftStart===a.shiftStart).length<2);
  assert.ok(hist.filter(h=>op(h)===op(a)).length<2);
 }
 hist.push(a);histories.set(key(a),hist);
}
assert.throws(()=>flightRange("2026-12-25",1,p));assert.throws(()=>flightRange(start,32,p));
const m=dateMinute(start),lc={...d.staff.find(s=>s.position==="LC"),staff_id:"ONE",classification:"Qualified"};
const cell={kind:"shift",code:"S06",category:"Morning",start:m+360,end:m+840};
const single={...p,rows:[{staff:lc,cells:p.dates.map((_,i)=>i===0?cell:{kind:"off",code:"OFF"}),hours:8,offCount:30,offTarget:30}]};
const f=(i,min,type="CLC",complex=false,status="Scheduled",origin="PQC")=>({id:"f"+i,flight_number:"ZZ"+i,airline_code:"ZZ",aircraft_code:"A320",origin,destination:"SGN",flight_type:type,departure_at:new Date((m+min-420)*60000).toISOString(),complex,status,operational_date:start});
const q={staff_id:"ONE",airline_code:"ZZ",aircraft_code:"A320",authorized:true,complex_authorized:false,certificate_expiry:start};
const run=(flights,qualifications=[q],preview=single)=>buildFlightPreview(preview,flights,qualifications,defaults,start,1);
let t=run([f(1,464),f(2,465),f(3,510),f(4,555),f(5,556),f(6,825),f(7,826),f(8,600,"CLC",true),f(9,600,"CLC",false,"Cancelled"),f(10,610,"CLC",false,"Scheduled","SGN")]);
assert.equal(t.total,8);
const lookup=id=>t.assignments.find(a=>a.flight.id==="f"+id);
assert.equal(lookup(1).staffId,null);
assert.equal(lookup(2).staffId,"ONE");
assert.equal(lookup(3).shortPair,true);
assert.equal(lookup(4).staffId,null);
assert.equal(lookup(5).staffId,"ONE");
assert.equal(lookup(6).staffId,"ONE");
assert.equal(lookup(7).staffId,null);
assert.equal(lookup(8).staffId,null);
assert.equal(run([f(20,465)],[{...q,certificate_expiry:null}]).assigned,0);
assert.equal(run([f(20,465)],[{...q,certificate_expiry:"2026-12-25"}]).assigned,0);
assert.equal(run([f(20,465)],[{...q,aircraft_code:"B738"}]).assigned,0);
const mixed=run([f(21,465,"Non-CLC"),f(22,524),f(23,525)]);
assert.equal(mixed.assignments[1].staffId,null);assert.equal(mixed.assignments[2].staffId,"ONE");
const sup={...single,rows:[{...single.rows[0],staff:{...lc,position:"SUP"}}],days:single.days.map(x=>({...x,morning:2,evening:1,night:1,overnight:2,supOff:0}))};
const sr=run([f(30,465),f(31,530),f(32,600)],[q],sup);assert.equal(sr.supervisor,2);assert.equal(sr.unassigned,1);
assert.equal(run([f(30,465)],[q],{...sup,days:sup.days.map(x=>({...x,morning:0}))}).assigned,0);
assert.equal(run([f(30,465)],[q],{...single,rows:[{...single.rows[0],staff:{...lc,classification:"Training"}}]}).assigned,0);
console.log("Flight preview tests passed: 400 synthetic flights, all assigned buffer/qualification/spacing/fallback constraints, one exact-min pair, mixed gap, expiry, complex, excluded flights and range validation.");
console.log({total:r.total,assigned:r.assigned,unassigned:r.unassigned,supervisor:r.supervisor});

