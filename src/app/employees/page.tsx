import { getAccess } from "@/lib/supabase";
import EmployeeManager from "./employee-manager";

export default async function EmployeesPage() {
  const access = await getAccess();
  if (!access?.profile) return null;
  const canEdit = ["admin", "supervisor"].includes(access.profile.role);
  return <EmployeeManager canEdit={canEdit}/>;
}
