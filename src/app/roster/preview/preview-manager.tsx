"use client";
import Link from "next/link";
import {useState} from "react";
import FlightResults from "./flight-results";
import type {FlightPreview} from "@/lib/flight-preview";
import {minuteDate,type Preview,type Staff,type Cell} from "@/lib/shift-preview";
const panel="rounded-xl border border-slate-800 bg-slate-900 p-5";
const input="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2";
const action="rounded-lg border border-slate-700 px-4 py-2 hover:border-sky-500 disabled:opacity-50";
const colors:Record<Cell["kind"],string>={shift:"bg-sky-950 text-sky-200",off:"bg-slate-800 text-slate-300",leave:"bg-emerald-950 text-emerald-300",hold:"bg-amber-950 text-amber-300",gap:"bg-red-950 text-red-300"};
const catColors={Morning:"bg-sky-950 text-sky-200",Evening:"bg-orange-950 text-orange-200",Night:"bg-violet-950 text-violet-200"};
function stamp(m:number){const t=new Date(m*60000).toISOString();return t.slice(0,10)+" "+t.slice(11,16);}
function label(c:Cell){return [c.code,c.start!==undefined?stamp(c.start)+" – "+stamp(c.end!):"",c.note??"",c.batchDeviation?"Khác nhóm luân phiên":""].filter(Boolean).join(" · ");}
export default function PreviewManager({initialMonth}:{initialMonth:string}){
 const [month,setMonth]=useState(initialMonth),[anchor,setAnchor]=useState(initialMonth),[source,setSource]=useState<"demo"|"selected">("demo");
 const [flightEnabled,setFlightEnabled]=useState(true),[flightStart,setFlightStart]=useState(initialMonth+"-26"),[flightCount,setFlightCount]=useState(5),[flightResult,setFlightResult]=useState<FlightPreview|null>(null);
 const [staff,setStaff]=useState<Staff[]>([]),[selected,setSelected]=useState<string[]>([]),[confirmed,setConfirmed]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[result,setResult]=useState<Preview|null>(null),[filter,setFilter]=useState(""),[tab,setTab]=useState<"roster"|"coverage"|"flights">("roster");
 async function selectSource(value:"demo"|"selected"){
  setSource(value);setResult(null);setFlightResult(null);setSelected([]);setConfirmed(false);setError("");
  if(value==="selected"){setBusy(true);try{const res=await fetch("/api/roster/preview",{cache:"no-store"});const j=await res.json();if(!res.ok||!j.success)throw new Error(j.message);setStaff(j.staff);}catch(e){setError(e instanceof Error?e.message:"Không thể tải nhân viên.");}finally{setBusy(false);}}
 }
 async function run(){
  setBusy(true);setError("");setResult(null);setFlightResult(null);
  try{const res=await fetch("/api/roster/preview",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({month,anchor,source,staffIds:selected,confirm:confirmed,flight:flightEnabled?{start:flightStart,count:flightCount}:null})});const j=await res.json();if(!res.ok||!j.success)throw new Error(j.message);setResult(j.data);setFlightResult(j.flights??null);setTab(j.flights?"flights":"roster");}catch(e){setError(e instanceof Error?e.message:"Lỗi mô phỏng.");}finally{setBusy(false);}
 }
 const gaps=result?.days.reduce((n,d)=>n+d.gaps,0)??0,short=result?.days.filter(d=>d.morning<2||d.evening<1||d.night<1||d.overnight<2||d.supOff>1).length??0,dev=result?.rows.reduce((n,r)=>n+r.cells.filter(c=>c.batchDeviation).length,0)??0;
 return <main className="space-y-5 p-6 md:p-10">
  <Link href="/roster" className="text-sm text-sky-400">← Thiết lập điều kiện</Link>
  <header><h1 className="text-3xl font-bold">Mô phỏng phân ca tự động</h1><p className="mt-2 text-slate-400">Tạo bảng ca 26–25, kiểm tra độ phủ và mô phỏng phân chuyến.</p></header>
  <div className="rounded-lg border border-amber-800 bg-amber-950/40 p-4 text-amber-200 text-sm">Bản nháp thử nghiệm — không dùng cho khai thác. Không lưu lịch vào cơ sở dữ liệu, không phân công khai thác thực tế, không phát hành.</div>
  <section className={panel}>
   <h2 className="text-lg font-semibold">Dữ liệu và kỳ mô phỏng</h2>
   <div className="mt-4 grid gap-4 md:grid-cols-3">
    <label className="space-y-2 text-sm"><span>Tháng bắt đầu kỳ (ngày 26)</span><input type="month" className={input} value={month} disabled={busy} onChange={e=>{setMonth(e.target.value);setFlightStart(e.target.value+"-26");setResult(null);setFlightResult(null);}}/></label>
    <label className="space-y-2 text-sm"><span>Kỳ tham chiếu nhóm và ngày nghỉ</span><input type="month" className={input} value={anchor} disabled={busy} onChange={e=>{setAnchor(e.target.value);setResult(null);setFlightResult(null);}}/></label>
    <label className="space-y-2 text-sm"><span>Nguồn dữ liệu</span><select className={input} value={source} disabled={busy} onChange={e=>selectSource(e.target.value as "demo"|"selected")}><option value="demo">Dữ liệu mẫu (18 nhân viên giả lập)</option><option value="selected">Chọn nhân viên từ hệ thống</option></select></label>
   </div>
   <p className="mt-3 text-xs text-slate-400">Giả định nhóm và thứ nghỉ hiện có là của kỳ tham chiếu; tuần chứa ngày 26 là tuần đầu. Kỳ sau dịch thứ nghỉ +1, nhóm luân phiên theo tuần.</p>
   {source==="selected"&&<div className="mt-4 space-y-3">
    <p className="text-sm text-amber-200">Chỉ chọn nhân viên dùng để thử nghiệm. Yêu cầu đã duyệt của họ sẽ được đọc, không thay đổi dữ liệu. Hệ thống chưa có cờ phân biệt dữ liệu TEST.</p>
    <div className="flex gap-2"><input className={input} placeholder="Tìm nhân viên" value={filter} onChange={e=>setFilter(e.target.value)}/><button className={action} disabled={busy} onClick={()=>{setSelected([]);setResult(null);setFlightResult(null);}}>Bỏ chọn</button></div>
    <div className="max-h-52 overflow-y-auto divide-y divide-slate-800">{staff.filter(s=>(s.staff_id+" "+s.full_name).toLowerCase().includes(filter.toLowerCase())).map(s=><label key={s.staff_id} className="flex gap-3 py-2 text-sm"><input type="checkbox" disabled={busy} checked={selected.includes(s.staff_id)} onChange={e=>{setSelected(old=>e.target.checked?[...old,s.staff_id]:old.filter(k=>k!==s.staff_id));setResult(null);setFlightResult(null);}}/>{s.staff_id} — {s.full_name} ({s.position})</label>)}</div>
    <p className="text-sm text-slate-400">Đã chọn {selected.length} / tối đa 150</p>
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} disabled={busy} onChange={e=>{setConfirmed(e.target.checked);setResult(null);setFlightResult(null);}}/>Tôi xác nhận chỉ sử dụng kết quả để thử nghiệm.</label>
   </div>}
   <div className="mt-5 border-t border-slate-700 pt-4 space-y-3">
    <label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={flightEnabled} disabled={busy} onChange={e=>{setFlightEnabled(e.target.checked);setResult(null);setFlightResult(null);}}/>Mô phỏng phân công chuyến bay</label>
    {flightEnabled&&<><div className="grid gap-3 sm:grid-cols-2"><label className="space-y-1 text-sm">Ngày khai thác bắt đầu<input type="date" className={input} value={flightStart} disabled={busy} onChange={e=>{setFlightStart(e.target.value);setResult(null);setFlightResult(null);}}/></label><label className="space-y-1 text-sm">Số ngày (1–5)<select className={input} disabled={busy} value={flightCount} onChange={e=>{setFlightCount(Number(e.target.value));setResult(null);setFlightResult(null);}}>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label></div><p className="text-xs text-slate-400">{source==="demo"?"Tạo chuyến bay mẫu và chứng chỉ mẫu ở ba mức mùa; không ghi vào Supabase.":"Đọc chuyến PQC Scheduled và năng lực của nhân viên được chọn; không ghi vào Supabase. Chỉ dùng cho thử nghiệm, chưa có bộ lọc cờ TEST."}</p></>}
   </div>
   <button className={action+" mt-4 bg-sky-700 font-medium"} disabled={busy||!month||!anchor||(flightEnabled&&!flightStart)||(source==="selected"&&(!confirmed||!selected.length||selected.length>150))} onClick={run}>{busy?"Đang xử lý…":(flightEnabled?"Tạo bảng ca và phân chuyến thử nghiệm":"Tạo bảng ca thử nghiệm")}</button>
   {error&&<p role="alert" className="mt-3 text-red-300">{error}</p>}
  </section>
  {result&&<>
   <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[[result.rows.length,"Nhân viên"],[gaps,"Ô chưa xếp / giữ lại"],[short,"Ngày có vấn đề độ phủ"],[dev,"Ca khác nhóm"]].map(([n,l])=><div className={panel} key={l}><p className="text-sm text-slate-400">{l}</p><p className="mt-2 text-3xl font-semibold">{n}</p></div>)}</section>
   <section className={panel}><h2 className="font-semibold">Kỳ {result.start} – {result.end}</h2><p className="mt-1 text-sm text-slate-400">{result.source==="demo"?"Dữ liệu giả lập":"Nhân viên đã chọn"} · Tham chiếu phiên bản điều kiện {result.ruleVersion} (chưa áp dụng trọng số)</p>
    <div className="mt-4 flex flex-wrap gap-2"><button className={action+(tab==="roster"?" bg-sky-700":"")} onClick={()=>setTab("roster")}>Bảng ca</button><button className={action+(tab==="coverage"?" bg-sky-700":"")} onClick={()=>setTab("coverage")}>Độ phủ từng ngày</button>{flightResult&&<button className={action+(tab==="flights"?" bg-sky-700":"")} onClick={()=>setTab("flights")}>Phân công chuyến bay</button>}</div>
    {tab==="flights"&&flightResult?<div className="mt-4"><FlightResults result={flightResult}/></div>:tab==="roster"?<><p className="my-3 text-xs text-slate-300">Sáng (xanh), chiều (cam), đêm (tím), OFF (nghỉ), NP (nghỉ phép), CHỜ (yêu cầu chưa xử lý), — (chưa xếp). Dấu *: khác nhóm. Di chuột lên ô ca để xem thời gian.</p><div className="overflow-x-auto"><table className="w-full border-collapse text-sm"><thead><tr><th className="sticky left-0 bg-slate-800 p-2 text-left">Nhân viên</th>{result.dates.map(d=><th key={d} className="min-w-14 border border-slate-700 p-2 text-center"><span className="block text-xs text-slate-400">{["CN","T2","T3","T4","T5","T6","T7"][new Date(d+"T00:00:00Z").getUTCDay()]}</span>{d.slice(8)+"/"+d.slice(5,7)}</th>)}<th className="p-2 whitespace-nowrap">Giờ ca</th><th className="p-2 whitespace-nowrap">OFF</th></tr></thead><tbody>{result.rows.map(r=><tr key={r.staff.staff_id}><th className="sticky left-0 bg-slate-900 p-2 text-left min-w-36"><span className="block">{r.staff.staff_id}</span><span className="text-xs font-normal text-slate-400">{r.staff.full_name}</span></th>{r.cells.map((c,i)=><td key={i} title={label(c)} className={"border border-slate-700 p-2 text-center whitespace-nowrap "+(c.kind==="shift"&&c.category?catColors[c.category]:colors[c.kind])}>{c.code}{c.batchDeviation?"*":""}{c.note&&c.kind==="shift"?"!":""}</td>)}<td className="p-2 text-center">{r.hours}</td><td className="p-2 text-center">{r.offCount}/{r.offTarget}</td></tr>)}</tbody></table></div></>:<div className="mt-4 overflow-x-auto"><table className="w-full text-sm"><thead><tr>{["Ngày","SUP sáng ≥2","SUP 14h ≥1","SUP 22h ≥1","22h–06h ≥2","SUP OFF ≤1","Chưa xếp/giữ"].map(h=><th className="p-2 text-left" key={h}>{h}</th>)}</tr></thead><tbody>{result.days.map(d=><tr key={d.date} className="border-t border-slate-800"><td className="p-2">{d.date}</td>{[[d.morning,d.morning>=2],[d.evening,d.evening>=1],[d.night,d.night>=1],[d.overnight,d.overnight>=2],[d.supOff,d.supOff<=1],[d.gaps,d.gaps===0]].map(([n,ok],i)=><td key={i} className={"p-2 "+(ok?"text-emerald-300":"text-red-300")}>{n}</td>)}</tr>)}</tbody></table></div>}
   </section>
   <section className={panel}><h2 className="font-semibold text-amber-300">Cảnh báo và giả định phân ca</h2><ul className="mt-3 space-y-2 list-disc pl-5 text-sm text-slate-300">{result.warnings.map((w,i)=><li key={i}>{w}</li>)}</ul><p className="mt-3 text-xs text-slate-400">Giờ ca tính theo ngày bắt đầu; ca đêm cuối kỳ có thể kết thúc {minuteDate(Date.parse(result.end+"T00:00:00Z")/60000+1440)}. Chưa xác minh ca ngoài kỳ.</p></section>
  </>}
 </main>;
}
