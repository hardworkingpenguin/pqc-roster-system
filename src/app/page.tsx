import Link from "next/link";
import { viValue } from "@/lib/vi";
import { getAccess } from "@/lib/supabase";

export default async function Home() {
  const access = await getAccess();
  if (!access?.profile) return null;
  const { count } = await access.db.from("employees").select("*",{count:"exact",head:true});
  const { count: active } = await access.db.from("employees").select("*",{count:"exact",head:true}).eq("active",true);
  return <main className="p-6 md:p-10">
    <h1 className="text-3xl font-bold">Tổng quan khai thác</h1>
    <p className="mt-2 text-slate-400">Quản lý lịch làm việc PQC</p>
    <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Link href="/employees" className="rounded-xl border border-slate-800 bg-slate-900 p-5 hover:border-sky-600"><p className="text-slate-400">Hồ sơ nhân viên hiển thị</p><div className="mt-3 text-4xl font-bold">{count ?? "—"}</div></Link>
      <Link href="/employees" className="rounded-xl border border-slate-800 bg-slate-900 p-5 hover:border-sky-600"><p className="text-slate-400">Nhân viên đang hoạt động</p><div className="mt-3 text-4xl font-bold text-emerald-400">{active ?? "—"}</div></Link>
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-5"><p className="text-slate-400">Vai trò của bạn</p><div className="mt-3 text-2xl font-semibold capitalize">{viValue(access.profile.role)}</div></div>
    </div>
    <section className="mt-8 rounded-xl border border-slate-800 bg-slate-900 p-6">
      <h2 className="text-xl font-semibold">Quy trình lập lịch</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      { [["Nhân viên","/employees",true],["Năng lực","/qualifications",true],["Mã ca","/shifts",true],["Yêu cầu","/requests",true],["Chuyến bay","/flights",true],["Thiết lập điều kiện","/roster",true],["Lập lịch thử nghiệm","/roster/preview",true],["Kho bản nháp","/roster/drafts",true]].map(([name,href,ready])=><Link key={String(href)} href={String(href)} className="rounded-lg border border-slate-700 p-4 hover:border-sky-600"><div className="font-medium">{name}</div><div className={"mt-1 text-xs "+(ready?"text-emerald-400":"text-slate-400")}>{ready?"Đã thiết lập":"Chưa triển khai"}</div></Link>)}
      </div>
    </section>
  </main>;
}
