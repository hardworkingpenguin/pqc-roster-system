import { getAccess } from "@/lib/supabase";
import { manager, operationalDate } from "@/lib/operations";
import OperationsManager from "../components/operations-manager";
export default async function Page(){const access=await getAccess();if(!access?.profile)return null;const canEdit=manager(access.profile.role);return <OperationsManager initialEntity="qualifications" canEdit={canEdit} initialDay={operationalDate(new Date().toISOString())}/>;}
