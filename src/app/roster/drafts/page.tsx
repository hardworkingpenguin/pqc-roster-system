import {getAccess} from "@/lib/supabase";
import {manager} from "@/lib/operations";
import DraftArchive from "./draft-archive";
export default async function Page(){
 const access=await getAccess();
 if(!access?.profile||!manager(access.profile.role))return <main className="p-6"><h1 className="text-xl font-bold">Không có quyền xem kho bản nháp.</h1></main>;
 return <DraftArchive/>;
}
