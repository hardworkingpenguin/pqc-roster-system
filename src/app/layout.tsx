import type { Metadata } from "next";
import "./globals.css";
import { configured, getAccess } from "@/lib/supabase";
import Login from "./components/login";
import Shell from "./components/shell";
import { logout } from "./auth-actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "PQC Roster Management",
  description: "Employee and flight roster management system",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const access = await getAccess();
  return <html lang="en"><body className="bg-slate-950 text-white">
    {!configured() ? <main className="p-10"><h1 className="text-3xl font-bold">Connect your database</h1><p className="mt-4 text-slate-300">Complete the Supabase setup in SETUP.md, then restart the development server.</p></main>
      : !access ? <Login/>
      : !access.profile ? <main className="p-10"><h1 className="text-3xl font-bold">Account not authorized</h1><p className="mt-3">Ask your administrator to assign your account a role.</p><form action={logout}><button className="mt-5 rounded border px-4 py-2">Sign out</button></form></main>
      : <Shell email={access.user.email ?? ""} role={access.profile.role}>{children}</Shell>}
  </body></html>;
}
