import { getAccess } from "@/lib/supabase";
import { manager, operationalDate } from "@/lib/operations";
import OperationsManager from "../components/operations-manager";
export default async function Page(){const access=await getAccess();if(!access?.profile)return null;const canEdit=manager(access.profile.role);if(!canEdit)return <main className="p-10"><h1 className="text-2xl font-bold">Quản lý chuyến bay</h1><p className="mt-3 text-slate-400">Yêu cầu quyền giám sát hoặc quản trị viên.</p></main>;return <OperationsManager initialEntity="flights" canEdit={canEdit} initialDay={operationalDate(new Date().toISOString())}/>;}
