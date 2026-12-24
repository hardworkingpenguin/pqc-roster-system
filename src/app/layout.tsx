import type { Metadata } from "next";
import "./globals.css";
import { configured, getAccess } from "@/lib/supabase";
import Login from "./components/login";
import Shell from "./components/shell";
import { logout } from "./auth-actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "PQC – Quản lý lịch làm việc",
  description: "Hệ thống quản lý nhân viên và phân công chuyến bay",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const access = await getAccess();
  return <html lang="vi"><body className="bg-slate-950 text-white">
    {!configured() ? <main className="p-10"><h1 className="text-3xl font-bold">Kết nối cơ sở dữ liệu</h1><p className="mt-4 text-slate-300">Hoàn tất cấu hình Supabase theo SETUP.md rồi khởi động lại máy chủ.</p></main>
      : !access ? <Login/>
      : !access.profile ? <main className="p-10"><h1 className="text-3xl font-bold">Tài khoản chưa được cấp quyền</h1><p className="mt-3">Liên hệ quản trị viên để được cấp quyền.</p><form action={logout}><button className="mt-5 rounded border px-4 py-2">Đăng xuất</button></form></main>
      : <Shell email={access.user.email ?? ""} role={access.profile.role}>{children}</Shell>}
  </body></html>;
}
