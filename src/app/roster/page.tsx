import Link from "next/link";
import { getAccess } from "@/lib/supabase";
import { manager } from "@/lib/operations";
import RuleManager from "./rule-manager";
export default async function Page(){
 const access=await getAccess();
 if(!access?.profile)return null;
 if(!manager(access.profile.role))return <main className="p-6 md:p-10"><h1 className="text-3xl font-bold">Lịch làm việc</h1><p className="mt-4 text-slate-400">Chưa có lịch được phát hành.</p></main>;
 return <><div className="px-6 pt-6 md:px-10"><Link href="/roster/preview" className="inline-block rounded-lg bg-sky-700 px-5 py-3 font-semibold hover:bg-sky-600">Lập lịch và tối ưu thử nghiệm</Link><Link href="/roster/drafts" className="ml-3 inline-block rounded-lg border border-slate-700 px-5 py-3 font-semibold">Kho bản nháp</Link></div><RuleManager/></>;
}
