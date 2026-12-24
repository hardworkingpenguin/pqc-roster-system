import {getAccess} from "@/lib/supabase";
import {manager,vietnamDate} from "@/lib/operations";
import PreviewManager from "./preview-manager";
export default async function Page(){
 const access=await getAccess();
 if(!access?.profile||!manager(access.profile.role))return <main className="p-6 md:p-10"><h1 className="text-2xl font-bold">Không có quyền mô phỏng phân ca.</h1></main>;
 const now=vietnamDate(new Date().toISOString()).slice(0,10);
 const month=now.slice(8,10)>="26"?now.slice(0,7):new Date(Date.UTC(Number(now.slice(0,4)),Number(now.slice(5,7))-2,1)).toISOString().slice(0,7);
 return <PreviewManager initialMonth={month}/>;
}
