import Link from "next/link";
import { getAccess } from "@/lib/supabase";

export default async function Home() {
  const access = await getAccess();
  if (!access?.profile) return null;
  const { count } = await access.db.from("employees").select("*",{count:"exact",head:true});
  const { count: active } = await access.db.from("employees").select("*",{count:"exact",head:true}).eq("active",true);
  return <main className="p-6 md:p-10">
    <h1 className="text-3xl font-bold">Operations dashboard</h1>
    <p className="mt-2 text-slate-400">PQC Roster Management</p>
    <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Link href="/employees" className="rounded-xl border border-slate-800 bg-slate-900 p-5 hover:border-sky-600"><p className="text-slate-400">Visible employee records</p><div className="mt-3 text-4xl font-bold">{count ?? "—"}</div></Link>
      <Link href="/employees" className="rounded-xl border border-slate-800 bg-slate-900 p-5 hover:border-sky-600"><p className="text-slate-400">Active records</p><div className="mt-3 text-4xl font-bold text-emerald-400">{active ?? "—"}</div></Link>
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-5"><p className="text-slate-400">Your access role</p><div className="mt-3 text-2xl font-semibold capitalize">{access.profile.role}</div></div>
    </div>
    <section className="mt-8 rounded-xl border border-slate-800 bg-slate-900 p-6">
      <h2 className="text-xl font-semibold">Roster workflow</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      { [["Employees","/employees",true],["Qualifications","/qualifications",false],["Shift codes","/shifts",false],["Requests","/requests",false],["Flights","/flights",false],["Roster generation","/roster",false]].map(([name,href,ready])=><Link key={String(href)} href={String(href)} className="rounded-lg border border-slate-700 p-4 hover:border-sky-600"><div className="font-medium">{name}</div><div className={"mt-1 text-xs "+(ready?"text-emerald-400":"text-slate-400")}>{ready?"Configured module":"Not implemented yet"}</div></Link>)}
      </div>
    </section>
  </main>;
}
