import Link from "next/link";
export default function NotFound() {
  return <main className="p-10"><h1 className="text-3xl font-bold">Không tìm thấy trang</h1><Link href="/" className="mt-4 inline-block text-sky-400">Về trang tổng quan</Link></main>;
}
