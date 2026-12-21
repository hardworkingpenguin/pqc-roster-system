
import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "PQC Roster Management",
  description: "Employee and flight roster management system",
};

const navigation = [
  { name: "Dashboard", href: "/" },
  { name: "Employees", href: "/employees" },
  { name: "Requests", href: "/requests" },
  { name: "Qualifications", href: "/qualifications" },
  { name: "Shifts", href: "/shifts" },
  { name: "Flights", href: "/flights" },
  { name: "Roster", href: "/roster" },
];

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="bg-slate-950 text-white">
        <div className="min-h-screen md:flex">
          <aside className="w-full border-slate-800 bg-slate-900 p-5 md:w-64 md:shrink-0 md:border-r">
            <Link href="/" className="text-2xl font-bold">
              PQC Roster
            </Link>

            <nav className="mt-8 flex flex-col gap-2">
              {navigation.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-lg px-4 py-3 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
                >
                  {item.name}
                </Link>
              ))}
            </nav>
          </aside>

          <div className="min-w-0 flex-1">
            {children}
          </div>
        </div>
      </body>
    </html>
  );
}
