"use client";
import Link from "next/link";
import {useState} from "react";
import {cycle,type Staff} from "@/lib/shift-preview";
import type {DraftResult,Locks} from "@/lib/roster-integrated";
import DraftWorkbench from "./draft-workbench";
const panel="rounded-xl border border-slate-800 bg-slate-900 p-5";
const input="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2";
const action="rounded-lg border border-slate-700 px-4 py-2 hover:border-sky-500 disabled:opacity-50";
type Recipe={month:string;anchor:string;source:"demo"|"selected";staffIds:string[];confirm:boolean;flight:{start:string;count:number}|null;optimize:boolean;strategy?:number;locks:Locks};
export default function PreviewManager({initialMonth}:{initialMonth:string}){
 const [month,setMonth]=useState(initialMonth),[anchor,setAnchor]=useState(initialMonth),[source,setSource]=useState<"demo"|"selected">("demo");
 const [flightEnabled,setFlightEnabled]=useState(true),[flightStart,setFlightStart]=useState(initialMonth+"-26"),[flightCount,setFlightCount]=useState(5),[optimize,setOptimize]=useState(true);
 const [staff,setStaff]=useState<Staff[]>([]),[selected,setSelected]=useState<string[]>([]),[confirmed,setConfirmed]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[draft,setDraft]=useState<DraftResult|null>(null),[recipe,setRecipe]=useState<Recipe|null>(null),[fingerprint,setFingerprint]=useState(""),[filter,setFilter]=useState("");
 function reset(){setDraft(null);setRecipe(null);setFingerprint("");setError("");setNotice("");}
 async function selectSource(value:"demo"|"selected"){
  setSource(value);reset();setSelected([]);setConfirmed(false);
  if(value==="selected"){setBusy(true);try{const res=await fetch("/api/roster/preview",{cache:"no-store"});const j=await res.json();if(!res.ok||!j.success)throw new Error(j.message);setStaff(j.staff);}catch(e){setError(e instanceof Error?e.message:"Không thể tải nhân viên.");}finally{setBusy(false);}}
 }
 async function run(next:Recipe,saveName?:string){
  setBusy(true);setError("");setNotice("");
  try{
   const res=await fetch("/api/roster/preview",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...next,...(saveName?{save:{name:saveName,fingerprint}}:{})})});
   const j=await res.json();if(!res.ok||!j.success)throw new Error(j.message||"Không thể tạo bản nháp.");
   setDraft(j);setRecipe(next);setFingerprint(j.fingerprint);
   if(j.saved)setNotice("Đã lưu phiên bản: "+j.saved.name+". Mở Kho bản nháp để xem hoặc rà soát.");
   else setNotice("Đã kiểm tra phương án "+j.chosen+".");
  }catch(e){setError(e instanceof Error?e.message:"Lỗi mô phỏng. Kết quả cũ không thay đổi.");}finally{setBusy(false);}
 }
 function newRun(){run({month,anchor,source,staffIds:selected,confirm:confirmed,flight:flightEnabled?{start:flightStart,count:flightCount}:null,optimize,locks:{shifts:[],flights:[]}});}
 function fullPeriod(){try{const p=cycle(month);setFlightStart(p.start);setFlightCount(p.dates.length);reset();}catch{setError("Chọn tháng hợp lệ.");}}
 return <main className="space-y-5 p-6 md:p-10">
  <div className="flex flex-wrap gap-4 text-sm text-sky-400"><Link href="/roster">← Thiết lập điều kiện</Link><Link href="/roster/drafts">Kho bản nháp và rà soát →</Link></div>
  <header><h1 className="text-3xl font-bold">Lập lịch và tối ưu thử nghiệm</h1><p className="mt-2 text-slate-400">Mô phỏng bảng ca 26–25, phân chuyến, so sánh phương án và rà soát.</p></header>
  <div className="rounded-lg border border-amber-800 bg-amber-950/40 p-4 text-amber-200 text-sm">Bản nháp thử nghiệm. Không dùng cho khai thác và không phát hành. Chỉ lưu khi bạn bấm Lưu phiên bản mới.</div>
  <section className={panel}>
   <h2 className="text-lg font-semibold">Dữ liệu và kỳ mô phỏng</h2>
   <div className="mt-4 grid gap-4 md:grid-cols-3">
    <label className="space-y-2 text-sm">Tháng bắt đầu kỳ (26)<input type="month" className={input} value={month} disabled={busy} onChange={e=>{setMonth(e.target.value);setFlightStart(e.target.value+"-26");setFlightCount(5);reset();}}/></label>
    <label className="space-y-2 text-sm">Kỳ tham chiếu nhóm và ngày nghỉ<input type="month" className={input} value={anchor} disabled={busy} onChange={e=>{setAnchor(e.target.value);reset();}}/></label>
    <label className="space-y-2 text-sm">Nguồn dữ liệu<select className={input} value={source} disabled={busy} onChange={e=>selectSource(e.target.value as "demo"|"selected")}><option value="demo">Dữ liệu mẫu (18 nhân viên giả lập)</option><option value="selected">Chọn nhân viên từ hệ thống</option></select></label>
   </div>
   {source==="selected"&&<div className="mt-4 space-y-3">
    <p className="text-sm text-amber-200">Chỉ dùng dữ liệu được phép thử nghiệm. Chưa có cờ tách dữ liệu TEST khỏi dữ liệu thật.</p>
    <div className="flex gap-2"><input className={input} placeholder="Tìm nhân viên" value={filter} onChange={e=>setFilter(e.target.value)}/><button className={action} disabled={busy} onClick={()=>{setSelected([]);reset();}}>Bỏ chọn</button></div>
    <div className="max-h-52 overflow-y-auto divide-y divide-slate-800">{staff.filter(s=>(s.staff_id+" "+s.full_name).toLowerCase().includes(filter.toLowerCase())).map(s=><label key={s.staff_id} className="flex gap-3 py-2 text-sm"><input type="checkbox" disabled={busy} checked={selected.includes(s.staff_id)} onChange={e=>{setSelected(old=>e.target.checked?[...old,s.staff_id]:old.filter(k=>k!==s.staff_id));reset();}}/>{s.staff_id} — {s.full_name} ({s.position})</label>)}</div>
    <p className="text-sm text-slate-400">Đã chọn {selected.length} / tối đa 150</p>
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} disabled={busy} onChange={e=>{setConfirmed(e.target.checked);reset();}}/>Tôi xác nhận chỉ sử dụng kết quả để thử nghiệm.</label>
   </div>}
   <div className="mt-5 border-t border-slate-700 pt-4 space-y-3">
    <label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={flightEnabled} disabled={busy} onChange={e=>{setFlightEnabled(e.target.checked);reset();}}/>Mô phỏng phân công chuyến bay</label>
    {flightEnabled&&<><div className="grid gap-3 sm:grid-cols-3 items-end"><label className="space-y-1 text-sm">Ngày khai thác bắt đầu<input type="date" className={input} value={flightStart} disabled={busy} onChange={e=>{setFlightStart(e.target.value);reset();}}/></label><label className="space-y-1 text-sm">Số ngày (1–31)<input type="number" min={1} max={31} step={1} className={input} disabled={busy} value={flightCount} onChange={e=>{setFlightCount(Number(e.target.value));reset();}}/></label><button className={action} disabled={busy} onClick={fullPeriod}>Toàn bộ kỳ 26–25</button></div><p className="text-xs text-slate-400">Giới hạn 5.000 chuyến và 5.000 bản ghi năng lực. Ngày khai thác 06:00–05:59.</p></>}
    <label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={optimize} disabled={busy} onChange={e=>{setOptimize(e.target.checked);reset();}}/>So sánh và tối ưu 12 phương án</label>
   </div>
   <button className={action+" mt-4 bg-sky-700 font-medium"} disabled={busy||!month||!anchor||(flightEnabled&&(!flightStart||flightCount<1||flightCount>31||!Number.isInteger(flightCount)))||(source==="selected"&&(!confirmed||!selected.length||selected.length>150))} onClick={newRun}>{busy?"Đang xử lý…":"Tạo lịch thử nghiệm mới"}</button>
   {draft&&<p className="mt-2 text-xs text-slate-400">Tạo mới sẽ bỏ khóa hiện tại. Dùng nút so sánh lại trong kết quả để giữ khóa.</p>}
  </section>
  {error&&<p role="alert" className="rounded-lg border border-red-800 bg-red-950 p-3 text-red-200">{error}</p>}
  {notice&&<p role="status" className="rounded-lg border border-emerald-800 bg-emerald-950 p-3 text-emerald-200">{notice}</p>}
  {draft&&recipe&&<DraftWorkbench draft={draft} busy={busy} onStrategy={strategy=>run({...recipe,strategy,optimize:strategy===undefined})} onLocks={locks=>run({...recipe,locks,strategy:draft.chosen,optimize:false})} onSave={name=>run(recipe,name)}/>}
 </main>;
}
