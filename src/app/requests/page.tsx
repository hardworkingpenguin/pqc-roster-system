import { getAccess } from "@/lib/supabase";
import { operationalDate } from "@/lib/operations";
import RequestManager from "./request-manager";
export default async function Page(){
  const access=await getAccess();
  if(!access?.profile)return null;
  return <RequestManager actorId={access.user.id} staffId={access.profile.staff_id??""} role={access.profile.role} today={operationalDate(new Date().toISOString())}/>;
}
