"use client";
import { viValue } from "@/lib/vi";
import { useEffect, useState, type FormEvent } from "react";
import { type Employee, positions, classifications, batches, days } from "@/lib/employee";

const field = "mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-white";
const empty: Employee = {staff_id:"",full_name:"",position:"LC",classification:"Qualified",batch:"Morning",off_day:"Monday",sgr_code:"",acv_code:"",active:true};

export default function EmployeeManager({canEdit}: {canEdit: boolean}) {
  const [rows,setRows] = useState<Employee[]>([]);
  const [form,setForm] = useState<Employee>(empty);
  const [edit,setEdit] = useState(false);
  const [search,setSearch] = useState("");
  const [status,setStatus] = useState("all");
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [message,setMessage] = useState("");
  useEffect(() => {
    let alive = true;
    fetch("/api/employees", {cache:"no-store"}).then(async response => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Không thể tải hồ sơ nhân viên.");
      if (alive) setRows(result.data);
    }).catch(e => { if (alive) setError(e.message); }).finally(() => { if (alive) setLoading(false); });
    return () => {alive = false;};
  }, []);
  function update<K extends keyof Employee>(key: K, value: Employee[K]) {
    setForm(old => ({...old, [key]: value}));
  }
  function reset() { setForm(empty); setEdit(false); setError(""); setMessage(""); }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/employees", {method:edit?"PATCH":"POST",headers:{"Content-Type":"application/json"},body: JSON.stringify(form)});
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Không thể lưu.");
      const saved: Employee = result.data;
      setRows(old => [...old.filter(row => row.staff_id !== saved.staff_id), saved].sort((a,b)=>a.staff_id.localeCompare(b.staff_id)));
      setMessage(edit ? "Đã cập nhật nhân viên." : "Đã thêm nhân viên.");
      setForm(empty);setEdit(false);
    } catch (e) {setError(e instanceof Error ? e.message : "Không thể lưu.");}
    finally {setBusy(false);}
  }
  const filtered = rows.filter(row => (status === "all" || row.active === (status === "active")) && [row.staff_id,row.full_name,row.position,row.sgr_code,row.acv_code].join(" ").toLowerCase().includes(search.toLowerCase()));
  return <main className="p-5 md:p-10">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-3xl font-bold">{canEdit?"Quản lý nhân viên":"Hồ sơ của tôi"}</h1><p className="mt-2 text-slate-400">{canEdit?"Quản lý hồ sơ, chức danh và ngày nghỉ hằng tuần.":"Thông tin nhân viên của bạn."}</p></div>
      <div className="flex gap-3 text-sm">
        <div className="rounded-lg bg-slate-900 border border-slate-800 p-3"><span className="text-slate-400">Tổng số</span><div className="text-xl font-semibold">{rows.length}</div></div>
        <div className="rounded-lg bg-slate-900 border border-slate-800 p-3"><span className="text-slate-400">Đang hoạt động</span><div className="text-xl font-semibold text-emerald-400">{rows.filter(r=>r.active).length}</div></div>
      </div>
    </div>
    {error && <p role="alert" className="mt-5 rounded-lg border border-red-800 bg-red-950 p-3 text-red-200">{error}</p>}
    {message && <p role="status" className="mt-5 rounded-lg border border-emerald-800 bg-emerald-950 p-3 text-emerald-200">{message}</p>}
    {canEdit && <form onSubmit={save} className="mt-6 rounded-xl border border-slate-800 bg-slate-900 p-6">
      <div className="flex items-center justify-between"><h2 className="text-xl font-semibold">{edit ? "Chỉnh sửa nhân viên" : "Thêm nhân viên"}</h2>{edit && <button type="button" onClick={reset} className="text-sky-400">Hủy chỉnh sửa</button>}</div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <label>Mã nhân viên<input required maxLength={32} disabled={edit} value={form.staff_id} onChange={e=>update("staff_id",e.target.value)} placeholder="LC001" className={field+" disabled:opacity-60"}/></label>
        <label>Họ và tên<input required maxLength={100} value={form.full_name} onChange={e=>update("full_name",e.target.value)} className={field}/></label>
        <label>Chức danh<select value={form.position} onChange={e=>update("position",e.target.value)} className={field}>{positions.map(v=><option key={v} value={v}>{viValue(v)}</option>)}</select></label>
        <label>Phân loại<select value={form.classification} onChange={e=>update("classification",e.target.value)} className={field}>{classifications.map(v=><option key={v} value={v}>{viValue(v)}</option>)}</select></label>
        <label>Nhóm ca ban đầu<select value={form.batch} onChange={e=>update("batch",e.target.value)} className={field}>{batches.map(v=><option key={v} value={v}>{viValue(v)}</option>)}</select></label>
        <label>Ngày nghỉ hằng tuần<select value={form.off_day} onChange={e=>update("off_day",e.target.value)} className={field}>{days.map(v=><option key={v} value={v}>{viValue(v)}</option>)}</select></label>
        <label>Mã SGR<input maxLength={32} value={form.sgr_code} onChange={e=>update("sgr_code",e.target.value)} className={field}/></label>
        <label>Mã ACV<input maxLength={32} value={form.acv_code} onChange={e=>update("acv_code",e.target.value)} className={field}/></label>
        <label>Trạng thái<select value={String(form.active)} onChange={e=>update("active",e.target.value==="true")} className={field}><option value="true">Đang hoạt động</option><option value="false">Ngừng hoạt động</option></select></label>
      </div>
      <button disabled={busy} className="mt-6 rounded-lg bg-sky-600 px-5 py-3 font-medium disabled:opacity-50">{busy ? "Đang lưu..." : edit ? "Lưu thay đổi" : "Thêm nhân viên"}</button>
    </form>}
    <section className="mt-8">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">Danh sách nhân viên</h2><div className="flex gap-2"><input aria-label="Tìm nhân viên" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Tìm theo tên hoặc mã" className="min-w-0 rounded-lg border border-slate-700 bg-slate-900 p-2"/><select aria-label="Lọc trạng thái" value={status} onChange={e=>setStatus(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-900 p-2"><option value="all">Tất cả</option><option value="active">Đang hoạt động</option><option value="inactive">Ngừng hoạt động</option></select></div></div>
      <div className="mt-4 overflow-x-auto rounded-xl border border-slate-800">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead className="bg-slate-800 text-slate-300"><tr>{["Mã nhân viên","Họ và tên","Chức danh","Phân loại","Nhóm ca","Ngày nghỉ","SGR","ACV","Trạng thái",...(canEdit?["Thao tác"]:[])].map(t=><th key={t} className="p-3 font-medium">{t}</th>)}</tr></thead>
          <tbody>{filtered.map(row=><tr className="border-t border-slate-800" key={row.staff_id}><td className="p-3 font-semibold">{row.staff_id}</td><td className="p-3">{row.full_name}</td><td className="p-3">{viValue(row.position)}</td><td className="p-3">{viValue(row.classification)}</td><td className="p-3">{viValue(row.batch)}</td><td className="p-3">{viValue(row.off_day)}</td><td className="p-3">{row.sgr_code || "—"}</td><td className="p-3">{row.acv_code || "—"}</td><td className={"p-3 "+(row.active?"text-emerald-400":"text-slate-400")}>{row.active?"Đang hoạt động":"Ngừng hoạt động"}</td>{canEdit&&<td className="p-3"><button disabled={busy} onClick={()=>{setForm({...row});setEdit(true);setMessage("");setError("");window.scrollTo({top:0,behavior:"smooth"});}} className="text-sky-400">Sửa</button></td>}</tr>)}</tbody>
        </table>
        {loading ? <p className="p-6 text-slate-400">Đang tải hồ sơ nhân viên...</p> : filtered.length === 0 && <p className="p-6 text-slate-400">Không tìm thấy nhân viên.</p>}
      </div>
    </section>
  </main>;
}
