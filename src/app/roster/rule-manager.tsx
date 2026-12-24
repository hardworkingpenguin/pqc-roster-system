"use client";
import {useEffect,useState} from "react";
import {hardRules,softRules,pendingRules,catalogRevision,type Rule} from "@/lib/roster-catalog";
import {fields,defaults,validateSettings,type RuleVersion} from "@/lib/roster-settings";
const panel="rounded-xl border border-slate-800 bg-slate-900 p-5";
const input="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100";
const button="rounded-lg border border-slate-700 px-4 py-2 hover:border-sky-500 disabled:opacity-50";
const draftOf=(s:RuleVersion["settings"])=>Object.fromEntries(Object.entries(s).map(([k,v])=>[k,String(v)]));
async function loadVersions():Promise<RuleVersion[]>{
 const res=await fetch("/api/roster/settings",{cache:"no-store"});const j=await res.json();
 if(!res.ok||!j.success)throw new Error(j.message||"Không thể tải cấu hình.");return j.data;
}
function RuleList({rules,query}:{rules:Rule[],query:string}){
 const normalized=query.toLocaleLowerCase("vi").trim();
 const shown=rules.filter(r=>(r.id+" "+r.name+" "+r.condition+" "+r.group).toLocaleLowerCase("vi").includes(normalized));
 return <div className="space-y-4">{[...new Set(shown.map(r=>r.group))].map(group=><section key={group} className={panel}><h2 className="mb-3 text-lg font-semibold">{group}</h2><div className="divide-y divide-slate-800">{shown.filter(r=>r.group===group).map(r=><div key={r.id} className="grid gap-2 py-3 sm:grid-cols-[3rem_1fr]"><span className="font-mono text-sm text-sky-400">{r.id}</span><div><div className="font-medium">{r.name}{r.review&&<span className="ml-2 text-xs text-amber-300">Cần xác nhận</span>}</div><p className="mt-1 text-sm text-slate-300">{r.condition}</p></div></div>)}</div></section>)}{shown.length===0&&<p className="text-slate-400">Không tìm thấy điều kiện.</p>}</div>;
}
export default function RuleManager(){
 const [tab,setTab]=useState("hard"),[query,setQuery]=useState("");
 const [versions,setVersions]=useState<RuleVersion[]>([]),[draft,setDraft]=useState<Record<string,string>>(draftOf(defaults)),[notes,setNotes]=useState<Record<string,string>>({}),[reason,setReason]=useState("");
 const [error,setError]=useState(""),[info,setInfo]=useState(""),[busy,setBusy]=useState(true);
 const current=versions[0];
 useEffect(()=>{let live=true;loadVersions().then(v=>{if(live){setVersions(v);setDraft(draftOf(v[0].settings));setNotes(v[0].review_notes);}}).catch(e=>{if(live)setError(e.message);}).finally(()=>{if(live)setBusy(false);});return()=>{live=false;};},[]);
 async function reload(){if(current&&!window.confirm("Tải lại sẽ bỏ các thay đổi chưa lưu. Tiếp tục?"))return;setBusy(true);setError("");setInfo("");try{const v=await loadVersions();setVersions(v);setDraft(draftOf(v[0].settings));setNotes(v[0].review_notes);setReason("");}catch(e){setError(e instanceof Error?e.message:"Không thể tải.");}finally{setBusy(false);}}
 async function save(){
  if(!current)return;
  setError("");setInfo("");
  try{
   if(fields.some(f=>!/^\d+$/.test(draft[f.key]??"")))throw new Error("Điền đầy đủ các tham số bằng số nguyên.");
   const settings=validateSettings(Object.fromEntries(fields.map(f=>[f.key,Number(draft[f.key])])));
   if(!reason.trim())throw new Error("Nhập lý do thay đổi.");
   setBusy(true);
   const res=await fetch("/api/roster/settings",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({expectedVersion:current.version,settings,notes,reason})});
   const j=await res.json();if(!res.ok||!j.success)throw new Error(j.message||"Không thể lưu.");
   const v=j.data as RuleVersion;setVersions(old=>[v,...old].slice(0,30));setDraft(draftOf(v.settings));setNotes(v.review_notes);setReason("");setInfo("Đã lưu bản nháp phiên bản "+v.version+".");
  }catch(e){setError(e instanceof Error?e.message:"Không thể lưu.");}finally{setBusy(false);}
 }
 const total=fields.filter(f=>f.key.startsWith("weight_")).reduce((n,f)=>n+Number(draft[f.key]||0),0);
 return <main className="space-y-6 p-6 md:p-10">
  <header><h1 className="text-3xl font-bold">Thiết lập điều kiện xếp lịch</h1><p className="mt-2 text-slate-400">Danh mục quy tắc của PQC · {catalogRevision}</p></header>
  <div className="rounded-lg border border-amber-800 bg-amber-950/40 p-4 text-sm text-amber-200">Bản nháp nghiệp vụ. Chưa xây dựng bộ máy xếp lịch, chưa xác nhận tuân thủ và không dùng để phân công khai thác thực tế.</div>
  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[[hardRules.length,"Điều kiện cứng"],[softRules.length,"Điều kiện mềm"],[pendingRules.length,"Cần xác nhận"],[current?.version??"—","Phiên bản cấu hình"]].map(([n,l])=><div key={l} className={panel}><p className="text-sm text-slate-400">{l}</p><p className="mt-2 text-3xl font-semibold">{n}</p></div>)}</div>
  <div className="flex flex-wrap gap-2">{[["hard","Điều kiện cứng"],["soft","Điều kiện mềm"],["pending","Cần xác nhận"],["history","Lịch sử phiên bản"]].map(([k,l])=><button key={k} className={button+(tab===k?" bg-sky-700 border-sky-600":"")} onClick={()=>{setTab(k);setQuery("");}}>{l}</button>)}</div>
  {error&&<p role="alert" className="rounded-lg border border-red-800 p-3 text-red-300">{error}</p>}
  {info&&<p role="status" className="text-emerald-400">{info}</p>}
  {busy&&<p className="text-slate-400">Đang xử lý...</p>}
  {tab==="hard"&&<><p className="text-sm text-slate-400">Chỉ đọc. Các điều kiện cứng được khóa chỉnh sửa; toàn bộ danh mục đang chờ rà soát.</p><input aria-label="Tìm điều kiện" className={input} placeholder="Tìm mã hoặc nội dung điều kiện" value={query} onChange={e=>setQuery(e.target.value)}/><RuleList rules={hardRules} query={query}/></>}
  {tab==="soft"&&<>
   <section className={panel}><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-semibold">Tham số có thể điều chỉnh</h2><button className={button} disabled={busy||!current} onClick={()=>setDraft(draftOf(defaults))}>Dùng giá trị đề xuất</button></div><p className="mt-2 text-sm text-slate-400">Chỉ 12 tham số có thể lưu; các quy tắc định tính bên dưới dùng để tham chiếu.</p>
   {[...new Set(fields.map(f=>f.group))].map(group=><div key={group} className="mt-5"><h3 className="mb-3 font-semibold">{group}</h3><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{fields.filter(f=>f.group===group).map(f=><label key={f.key} className="space-y-1 text-sm"><span>{f.label}</span><input type="number" step="1" min={f.min} max={f.max} className={input} disabled={busy||!current} value={draft[f.key]??""} onChange={e=>setDraft(d=>({...d,[f.key]:e.target.value}))}/><span className="block text-xs text-slate-400">{f.min}–{f.max} · Đề xuất: {f.default}</span></label>)}</div></div>)}
   <p className={"mt-4 text-sm "+(total===100?"text-emerald-400":"text-amber-300")}>Tổng trọng số: {total}% / 100%</p></section>
   <input aria-label="Tìm điều kiện mềm" className={input} placeholder="Tìm quy tắc tham chiếu" value={query} onChange={e=>setQuery(e.target.value)}/><RuleList rules={softRules} query={query}/>
  </>}
  {tab==="pending"&&<div className="space-y-3"><p className="text-sm text-slate-400">Ghi chú quyết định dự kiến, không tự động phê duyệt hay thay đổi quy tắc cứng.</p>{pendingRules.map(r=><section className={panel} key={r.id}><h3 className="font-semibold"><span className="mr-2 text-sky-400">{r.id}</span>{r.name}</h3><p className="my-2 text-sm text-slate-300">{r.condition}</p><textarea aria-label={"Ghi chú "+r.id} maxLength={500} rows={2} className={input} disabled={busy||!current} placeholder="Ghi chú cần xác nhận..." value={notes[r.id]??""} onChange={e=>setNotes(n=>({...n,[r.id]:e.target.value}))}/></section>)}</div>}
  {tab==="history"&&<section className={panel}><h2 className="text-xl font-semibold">30 phiên bản gần nhất</h2><div className="mt-4 space-y-3">{versions.map(v=><details key={v.version} className="rounded-lg border border-slate-700 p-4"><summary className="cursor-pointer font-medium">Phiên bản {v.version} · {v.reason} <span className="text-slate-400 text-sm">{new Date(v.created_at).toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"})}</span></summary><p className="mt-2 break-all text-xs text-slate-400">Người lưu: {v.created_by??"Khởi tạo"}</p><div className="mt-3 grid gap-2 sm:grid-cols-2">{fields.map(f=><p key={f.key} className="text-sm">{f.group} — {f.label}: <strong>{v.settings[f.key]}</strong></p>)}</div>{Object.entries(v.review_notes).map(([k,n])=><p className="mt-2 break-words text-sm" key={k}>{k}: {n}</p>)}</details>)}</div></section>}
  <section className={panel}><label className="block text-sm">Lý do lưu phiên bản mới<input className={input+" mt-2"} maxLength={300} value={reason} disabled={!current||busy} onChange={e=>setReason(e.target.value)} placeholder="Ví dụ: điều chỉnh tham số thử nghiệm"/></label><div className="mt-3 flex flex-wrap gap-3"><button className={button+" bg-sky-700"} disabled={busy||!current} onClick={save}>Lưu phiên bản mới</button><button className={button} disabled={busy} onClick={reload}>Tải lại</button></div></section>
 </main>;
}
