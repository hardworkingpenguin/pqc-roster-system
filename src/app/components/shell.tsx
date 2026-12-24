"use client";
import Link from "next/link";
import { viValue } from "@/lib/vi";
import { usePathname } from "next/navigation";
import { logout } from "../auth-actions";

const navigation = [
  ["Tổng quan", "/"], ["Nhân viên", "/employees"], ["Yêu cầu", "/requests"],
  ["Năng lực", "/qualifications"], ["Ca làm việc", "/shifts"], ["Chuyến bay", "/flights"], ["Lịch làm việc", "/roster"],
];
export default function Shell({ children, email, role }: {children: React.ReactNode; email: string; role: string}) {
  const path = usePathname();
  return <div className="min-h-screen md:flex">
    <aside className="border-slate-800 bg-slate-900 p-5 md:sticky md:top-0 md:h-screen md:w-64 md:shrink-0 md:border-r flex flex-col">
      <Link href="/" className="text-2xl font-bold">PQC – Lịch làm việc</Link>
      <span className="mt-1 text-xs uppercase tracking-widest text-sky-400">Quản lý khai thác</span>
      <nav className="mt-8 flex flex-col gap-1">
        {navigation.map(([name, href]) => <Link key={href} href={href} aria-current={(path === href || (href !== "/" && path.startsWith(href+"/"))) ? "page" : undefined}
          className={"rounded-lg px-4 py-3 " + ((path === href || (href !== "/" && path.startsWith(href+"/"))) ? "bg-sky-700 text-white font-semibold" : "text-slate-300 hover:bg-slate-800")}>{name}</Link>)}
      </nav>
      <div className="mt-auto pt-8">
        <div className="text-xs uppercase tracking-wider text-sky-400">{viValue(role)}</div>
        <div className="text-sm text-slate-300 break-all mt-1">{email}</div>
        <form action={logout}><button className="mt-4 w-full rounded-lg border border-slate-600 p-2 text-sm hover:bg-slate-800">Đăng xuất</button></form>
      </div>
    </aside>
    <div className="min-w-0 flex-1">{children}</div>
  </div>;
}
