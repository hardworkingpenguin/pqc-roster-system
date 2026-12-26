"use client";
import Link from "next/link";
import {useState} from "react";
import type {DraftResult} from "@/lib/roster-integrated";
import DraftWorkbench from "../preview/draft-workbench";
type Meta={id:string;name:string;period_start:string;period_end:string;source:string;rule_version:number;created_at:string};
type Stored=Meta&{snapshot:DraftResult};
type Review={id:string;decision:string;note:string;created_by:string;created_at:string};
const panel="rounded-xl border border-slate-800 bg-slate-900 p-5";
const btn="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:border-sky-500 disabled:opacity-50";
const fmt=(s:string)=>new Date(s).toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"});
function complete(d:DraftResult){return !!d?.data&&Array.isArray(d.data.rows)&&Array.isArray(d.data.days)&&Array.isArray(d.data.dates)&&Array.isArray(d.comparison)&&!!d.validation&&Array.isArray(d.validation.findings)&&!!d.locks&&Array.isArray(d.locks.shifts)&&Array.isArray(d.locks.flights)&&!!d.settings&&Array.isArray(d.shiftCodes);}
export default function DraftArchive(){
 const [list,setList]=useState<Meta[]>([]),[loaded,setLoaded]=useState(false),[draft,setDraft]=useState<Stored|null>(null),[reviews,setReviews]=useState<Review[]>([]),[compareId,setCompareId]=useState(""),[other,setOther]=useState<Stored|null>(null),[note,setNote]=useState(""),[decision,setDecision]=useState("reviewed"),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function fetchData(id?:string){
  setBusy(true);setError("");
  try{const r=await fetch("/api/roster/drafts"+(id?"?id="+encodeURIComponent(id):""),{cache:"no-store"});const j=await r.json();if(!r.ok||!j.success)throw new Error(j.message);
   if(id){if(!complete(j.draft?.snapshot))throw new Error("Bản nháp không tương thích.");setDraft(j.draft);setReviews(j.reviews);setNote("");setOther(null);setCompareId("");}
   else{setList(j.drafts);setLoaded(true);}
  }catch(e){setError(e instanceof Error?e.message:"Không tải được.");}finally{setBusy(false);}
 }
 async function compare(){
  if(!draft||!compareId)return;setBusy(true);setError("");
  try{const r=await fetch("/api/roster/drafts?id="+encodeURIComponent(compareId),{cache:"no-store"});const j=await r.json();if(!r.ok||!j.success||!complete(j.draft?.snapshot))throw new Error(j.message||"Không tải được bản so sánh.");setOther(j.draft);}
  catch(e){setError(e instanceof Error?e.message:"Không tải được.");}finally{setBusy(false);}
 }
 async function review(){
  if(!draft)return;setBusy(true);setError("");
  try{const r=await fetch("/api/roster/drafts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:draft.id,decision,note})});const j=await r.json();if(!r.ok||!j.success)throw new Error(j.message);await fetchData(draft.id);}
  catch(e){setError(e instanceof Error?e.message:"Không lưu được.");}finally{setBusy(false);}
 }
 return <main className="p-6 md:p-10 space-y-5">
  <Link href="/roster/preview" className="text-sky-400 text-sm">← Lập lịch thử nghiệm</Link>
  <header><h1 className="text-3xl font-bold">Kho bản nháp và rà soát</h1><p className="mt-2 text-slate-400">Lịch sử phiên bản bất biến, tối đa 100 bản gần nhất. Xem và xuất lại bản đã lưu; không phải lịch phát hành.</p></header>
  {error&&<p role="alert" className="text-red-300">{error}</p>}
  <section className={panel}><div className="flex justify-between items-center"><h2 className="font-semibold">Bản nháp đã lưu</h2><button className={btn} disabled={busy} onClick={()=>fetchData()}>{busy?"Đang tải…":"Tải danh sách"}</button></div>
   {loaded&&<div className="mt-3 overflow-auto"><table className="w-full text-sm"><thead><tr>{["Tên","Kỳ","Nguồn","Điều kiện","Thời điểm lưu","Thao tác"].map(h=><th className="p-2 text-left" key={h}>{h}</th>)}</tr></thead><tbody>{list.map(d=><tr className="border-t border-slate-800" key={d.id}><td className="p-2">{d.name}</td><td className="p-2">{d.period_start} – {d.period_end}</td><td className="p-2">{d.source==="demo"?"Mẫu":"Đã chọn"}</td><td className="p-2">{d.rule_version}</td><td className="p-2">{fmt(d.created_at)}</td><td className="p-2"><button className={btn} disabled={busy} onClick={()=>fetchData(d.id)}>Mở bản lưu</button></td></tr>)}</tbody></table>{!list.length&&<p className="p-3 text-slate-400">Chưa có bản nháp.</p>}</div>}
  </section>
  {draft&&<><section className={panel}><h2 className="text-xl font-bold">{draft.name}</h2><p className="text-sm text-amber-200 mt-2">Bản lưu lịch sử — chỉ đọc. Không xác minh dữ liệu nguồn hiện tại. Nhận xét dưới đây không phê duyệt khai thác.</p><div className="mt-4 space-y-3"><label className="block text-sm">Kết quả rà soát<select className="block w-full bg-slate-950 rounded p-2 border border-slate-700" value={decision} onChange={e=>setDecision(e.target.value)}><option value="reviewed">Đã rà soát thử nghiệm</option><option value="changes_requested">Yêu cầu chỉnh sửa</option></select></label><textarea aria-label="Nhận xét" placeholder="Nhận xét (1–500 ký tự)" maxLength={500} className="w-full bg-slate-950 rounded p-2 border border-slate-700" value={note} onChange={e=>setNote(e.target.value)}/><button className={btn+" bg-sky-700"} onClick={review} disabled={busy||!note.trim()}>Lưu nhận xét</button></div><div className="mt-4 divide-y divide-slate-800">{reviews.map(r=><div className="py-3" key={r.id}><p className="font-medium">{r.decision==="reviewed"?"Đã rà soát thử nghiệm":"Yêu cầu chỉnh sửa"}</p><p className="text-sm text-slate-400">{fmt(r.created_at)} · {r.created_by}</p><p className="whitespace-pre-wrap">{r.note}</p></div>)}</div></section><section className={panel}><h3 className="font-semibold">So sánh phiên bản đã lưu</h3><div className="mt-3 flex gap-2"><select aria-label="Bản nháp đối chiếu" className="flex-1 rounded border border-slate-700 bg-slate-950 p-2" value={compareId} onChange={e=>{setCompareId(e.target.value);setOther(null);}}><option value="">Chọn bản khác</option>{list.filter(d=>d.id!==draft.id).map(d=><option key={d.id} value={d.id}>{d.name} · {d.period_start}</option>)}</select><button className={btn} disabled={busy||!compareId} onClick={compare}>Đối chiếu</button></div>{other&&<><p className="text-xs text-amber-200 mt-2">Chỉ so sánh số liệu lịch sử; nếu kỳ, nguồn, điều kiện hoặc chuyến khác nhau, không dùng để kết luận cải thiện.</p><div className="mt-2 overflow-auto"><table className="w-full text-sm"><thead><tr><th className="p-2 text-left">Chỉ số</th><th className="p-2 text-left">{draft.name}</th><th className="p-2 text-left">{other.name}</th></tr></thead><tbody>{[["Kỳ",draft.period_start+" – "+draft.period_end,other.period_start+" – "+other.period_end],["Điều kiện",draft.rule_version,other.rule_version],["Nguồn",draft.source==="demo"?"Mẫu":"Đã chọn",other.source==="demo"?"Mẫu":"Đã chọn"],["Tổng chuyến",draft.snapshot.flights?.total??"—",other.snapshot.flights?.total??"—"],["Chưa phân chuyến",draft.snapshot.flights?.unassigned??"—",other.snapshot.flights?.unassigned??"—"],["Ngày thiếu độ phủ",draft.snapshot.validation.coverageDays,other.snapshot.validation.coverageDays],["Vi phạm cứng",draft.snapshot.validation.counts.hard,other.snapshot.validation.counts.hard],["Ô chưa xếp",draft.snapshot.validation.unassignedCells,other.snapshot.validation.unassignedCells]].map(([name,a,b])=><tr className="border-t border-slate-800" key={name}><td className="p-2">{name}</td><td className="p-2">{a}</td><td className="p-2">{b}</td></tr>)}</tbody></table></div></>}</section><DraftWorkbench key={draft.id} draft={draft.snapshot}/></>}
 </main>;
}
