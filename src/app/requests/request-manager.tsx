"use client";
import { useCallback,useEffect,useState,type FormEvent } from "react";
import { requestTypes,requestStatuses,eventLabels,isSwap,type RequestKind,type RosterRequest,type RequestStatus } from "@/lib/requests";
import { viDate,viValue } from "@/lib/vi";
import { vietnamDate } from "@/lib/operations";

const input="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-white disabled:opacity-50";
const primary="rounded-lg bg-sky-600 px-4 py-3 font-medium disabled:opacity-50";
const secondary="rounded-lg border border-slate-600 px-4 py-2 hover:bg-slate-800 disabled:opacity-50";
const statusColors:Record<RequestStatus,string>={pending:"text-amber-300",approved:"text-emerald-400",rejected:"text-red-300",cancelled:"text-slate-400"};
type Staff={staff_id:string;full_name:string};
type Shift={code:string;start_time:string;end_time:string};
type Form={staff_id:string;request_type:RequestKind;start_date:string;end_date:string;partner_staff_id:string;partner_date:string;shift_code:string;reason:string};
const blank=(staff:string,today:string):Form=>({staff_id:staff,request_type:"annual_leave",start_date:today,end_date:today,partner_staff_id:"",partner_date:today,shift_code:"",reason:""});
async function call(init?:RequestInit){
  const res=await fetch("/api/requests",{cache:"no-store",...init});
  const body=await res.json();if(!res.ok)throw new Error(body.message||"Không thể xử lý yêu cầu.");return body;
}
export default function RequestManager({actorId,staffId,role,today}:{actorId:string;staffId:string;role:string;today:string}){
  const canManage=role==="admin"||role==="supervisor";
  const [rows,setRows]=useState<RosterRequest[]>([]),[staff,setStaff]=useState<Staff[]>([]),[shifts,setShifts]=useState<Shift[]>([]);
  const [form,setForm]=useState<Form>(()=>blank(staffId,today)),[filter,setFilter]=useState("all"),[search,setSearch]=useState(""),[focus,setFocus]=useState<string|null>(null);
  const [notes,setNotes]=useState<Record<string,string>>({}),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(""),[notice,setNotice]=useState("");
  const reload=useCallback(async()=>{try{const r=await call();setRows(r.data);setStaff(r.staff);setShifts(r.shifts);}catch(e){setError(e instanceof Error?e.message:"Không thể tải dữ liệu.");}finally{setLoading(false);}},[]);
  useEffect(()=>{let alive=true;call().then(r=>{if(alive){setRows(r.data);setStaff(r.staff);setShifts(r.shifts);}}).catch(e=>{if(alive)setError(e.message);}).finally(()=>{if(alive)setLoading(false);});return()=>{alive=false;};},[]);
  const set=<K extends keyof Form>(k:K,v:Form[K])=>setForm(old=>({...old,[k]:v}));
  async function submit(e:FormEvent){
    e.preventDefault();setBusy(true);setError("");setNotice("");
    try{await call({method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(form)});setForm(blank(staffId,today));setNotice("Đã gửi yêu cầu.");await reload();}
    catch(e){setError(e instanceof Error?e.message:"Không thể gửi yêu cầu.");}finally{setBusy(false);}
  }
  async function review(row:RosterRequest,action:string){
    if(!window.confirm("Xác nhận thực hiện thao tác này?"))return;
    setBusy(true);setError("");setNotice("");
    try{await call({method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:row.id,action,note:notes[row.id]??""})});setNotice("Đã cập nhật yêu cầu.");setNotes(old=>({...old,[row.id]:""}));await reload();}
    catch(e){setError(e instanceof Error?e.message:"Không thể cập nhật.");}finally{setBusy(false);}
  }
  const swap=isSwap(form.request_type);
  const name=(id:string)=>staff.find(x=>x.staff_id===id)?.full_name??id;
  const visible=rows.filter(r=>(filter==="all"||r.status===filter)&&[r.staff_id,r.partner_staff_id??"",name(r.staff_id),requestTypes[r.request_type],r.reason].join(" ").toLocaleLowerCase("vi").includes(search.toLocaleLowerCase("vi")));
  return <main className="p-5 md:p-10">
    <h1 className="text-3xl font-bold">Yêu cầu và phê duyệt</h1>
    <p className="mt-2 text-slate-400">Quản lý yêu cầu nghỉ, đổi ca và ca mong muốn. Yêu cầu đã duyệt chưa tự động thay đổi lịch làm việc.</p>
    <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {(Object.keys(requestStatuses) as RequestStatus[]).map(s=><button key={s} onClick={()=>setFilter(filter===s?"all":s)} className={"rounded-xl border bg-slate-900 p-4 text-left "+(filter===s?"border-sky-400":"border-slate-800")}><div className="text-slate-300">{requestStatuses[s]}</div><div className={"mt-2 text-3xl font-semibold "+statusColors[s]}>{loading?"—":rows.filter(r=>r.status===s).length}</div></button>)}
    </div>
    {error&&<p role="alert" className="mt-4 rounded border border-red-800 bg-red-950 p-3 text-red-200">{error}</p>}
    {notice&&<p role="status" className="mt-4 rounded border border-emerald-800 bg-emerald-950 p-3 text-emerald-200">{notice}</p>}
    <form onSubmit={submit} className="mt-6 rounded-xl border border-slate-800 bg-slate-900 p-5 md:p-6">
      <h2 className="text-xl font-semibold">Tạo yêu cầu</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <label>Nhân viên{canManage?<select className={input} value={form.staff_id} required onChange={e=>set("staff_id",e.target.value)}><option value="">Chọn nhân viên</option>{staff.map(s=><option key={s.staff_id} value={s.staff_id}>{s.staff_id} — {s.full_name}</option>)}</select>:<input className={input} value={staffId} readOnly/>}</label>
        <label>Loại yêu cầu<select className={input} value={form.request_type} onChange={e=>setForm(old=>({...old,request_type:e.target.value as RequestKind,partner_staff_id:"",shift_code:""}))}>{Object.entries(requestTypes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
        <label>{swap?"Ngày cần đổi":"Từ ngày"}<input type="date" required className={input} value={form.start_date} onChange={e=>{const v=e.target.value;setForm(old=>({...old,start_date:v,end_date:old.end_date<v?v:old.end_date}));}}/></label>
        {!swap&&<label>Đến ngày<input type="date" required min={form.start_date} className={input} value={form.end_date} onChange={e=>set("end_date",e.target.value)}/></label>}
        {swap&&<><label>Nhân viên đổi cùng{canManage?<select required className={input} value={form.partner_staff_id} onChange={e=>set("partner_staff_id",e.target.value)}><option value="">Chọn nhân viên</option>{staff.filter(s=>s.staff_id!==form.staff_id).map(s=><option key={s.staff_id} value={s.staff_id}>{s.staff_id} — {s.full_name}</option>)}</select>:<input required placeholder="Mã nhân viên" maxLength={32} className={input} value={form.partner_staff_id} onChange={e=>set("partner_staff_id",e.target.value)}/>}</label><label>Ngày của nhân viên đổi cùng<input type="date" required className={input} value={form.partner_date} onChange={e=>set("partner_date",e.target.value)}/></label></>}
        {form.request_type==="preferred_shift"&&<label>Ca mong muốn<select required className={input} value={form.shift_code} onChange={e=>set("shift_code",e.target.value)}><option value="">Chọn mã ca</option>{shifts.map(s=><option key={s.code} value={s.code}>{s.code} ({s.start_time.slice(0,5)}–{s.end_time.slice(0,5)})</option>)}</select></label>}
        <label className="sm:col-span-2 lg:col-span-3">Lý do / nội dung<textarea required maxLength={500} rows={3} className={input} value={form.reason} onChange={e=>set("reason",e.target.value)} placeholder="Nhập nội dung yêu cầu (tối đa 500 ký tự)"/></label>
      </div>
      {swap&&<p className="mt-3 text-sm text-amber-300">Nhân viên còn lại phải xác nhận và hai tài khoản giám sát/quản trị khác nhau phải duyệt. Nội dung yêu cầu được hiển thị cho cả hai nhân viên; không nhập thông tin riêng tư.</p>}
      <button disabled={busy||loading} className={primary+" mt-4"}>{busy?"Đang xử lý...":"Gửi yêu cầu"}</button>
    </form>
    <section className="mt-8">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">Danh sách yêu cầu ({visible.length})</h2>
        <div className="flex flex-wrap gap-2"><input aria-label="Tìm kiếm" className="rounded-lg border border-slate-700 bg-slate-900 p-2" placeholder="Tìm mã hoặc nội dung" value={search} onChange={e=>setSearch(e.target.value)}/><select aria-label="Trạng thái" className="rounded-lg border border-slate-700 bg-slate-900 p-2" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Tất cả</option>{Object.entries(requestStatuses).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select><button onClick={()=>{setLoading(true);void reload();}} disabled={busy} className={secondary}>Làm mới</button></div>
      </div>
      {loading&&<p className="mt-3 text-slate-400">Đang tải...</p>}
      {!loading&&!visible.length&&<p className="mt-4 rounded-xl border border-slate-800 p-6 text-slate-400">Không có yêu cầu phù hợp.</p>}
      <div className="mt-4 grid gap-3">
      {visible.map(r=>{
        const changing=isSwap(r.request_type),pending=r.status==="pending",already=r.roster_request_events.some(e=>e.actor_id===actorId&&e.action==="approved");
        const own=!!staffId&&(staffId===r.staff_id||staffId===r.partner_staff_id);
        const canReview=canManage&&!own&&pending;
        const canConfirm=pending&&changing&&staffId===r.partner_staff_id&&!r.partner_confirmed;
        const canCancel=pending&&(canManage||staffId===r.staff_id||actorId===r.created_by);
        return <article key={r.id} className="rounded-xl border border-slate-800 bg-slate-900 p-4 md:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-semibold">{requestTypes[r.request_type]} · {r.staff_id}{name(r.staff_id)!==r.staff_id?" — "+name(r.staff_id):""}</h3><p className="mt-1 text-sm text-slate-400">{viDate(r.start_date)}{r.end_date!==r.start_date?" – "+viDate(r.end_date):""}{r.shift_code?" · "+r.shift_code:""}{changing?" · Đổi với "+r.partner_staff_id+" ("+viDate(r.partner_date??"")+")":""}</p></div><span className={"rounded-lg bg-slate-950 px-3 py-2 text-sm font-medium "+statusColors[r.status]}>{requestStatuses[r.status]}</span></div>
          <p className="mt-3 whitespace-pre-wrap break-words text-slate-200">{r.reason}</p>
          {changing&&<p className="mt-2 text-sm text-slate-400">{r.partner_confirmed?"Nhân viên đổi cùng đã đồng ý":"Chưa có xác nhận của nhân viên đổi cùng"} · {r.approval_count}/2 lượt duyệt</p>}
          <div className="mt-3 flex flex-wrap gap-2"><button onClick={()=>setFocus(focus===r.id?null:r.id)} className={secondary}>{focus===r.id?"Ẩn chi tiết":"Chi tiết / lịch sử"}</button>
          {(canReview||canConfirm||canCancel)&&focus!==r.id&&<button className={secondary} onClick={()=>setFocus(r.id)}>Xử lý</button>}</div>
          {focus===r.id&&<div className="mt-4 border-t border-slate-700 pt-4">
            <h4 className="font-medium">Lịch sử xử lý</h4>
            <div className="mt-2 space-y-2 text-sm">{[...r.roster_request_events].sort((a,b)=>a.created_at.localeCompare(b.created_at)).map(e=><div key={e.id} className="rounded bg-slate-950 p-3"><div>{eventLabels[e.action]} — {viValue(e.actor_role)} {e.actor_staff_id??""} <span className="text-slate-400">· {viDate(vietnamDate(e.created_at))}</span></div>{e.note&&<p className="mt-1 break-words whitespace-pre-wrap text-slate-300">{e.note}</p>}</div>)}</div>
            {(canReview||canConfirm||canCancel)&&<div className="mt-4"><label>Ghi chú xử lý (bắt buộc khi giám sát từ chối)<textarea rows={2} maxLength={500} className={input} value={notes[r.id]??""} onChange={e=>setNotes(old=>({...old,[r.id]:e.target.value}))}/></label>
              <div className="mt-3 flex flex-wrap gap-2">
                {canConfirm&&<><button disabled={busy} className={primary} onClick={()=>void review(r,"partner_confirm")}>Đồng ý đổi</button><button disabled={busy} className={secondary} onClick={()=>void review(r,"partner_decline")}>Không đồng ý</button></>}
                {canReview&&<><button disabled={busy||already||(changing&&!r.partner_confirmed)} className="rounded-lg bg-emerald-700 px-4 py-2 disabled:opacity-50" onClick={()=>void review(r,"approve")}>{already?"Bạn đã duyệt":"Phê duyệt"}</button><button disabled={busy||!(notes[r.id]??"").trim()} className="rounded-lg border border-red-700 px-4 py-2 text-red-300 disabled:opacity-50" onClick={()=>void review(r,"reject")}>Từ chối</button></>}
                {canCancel&&<button disabled={busy} className={secondary} onClick={()=>void review(r,"cancel")}>Hủy yêu cầu</button>}
              </div>
            </div>}
          </div>}
        </article>;
      })}
      </div>
    </section>
  </main>;
}
