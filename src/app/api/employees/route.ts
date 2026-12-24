import { getAccess } from "@/lib/supabase";
import { validateEmployee } from "@/lib/employee";

const send = (body: object, status = 200) => Response.json(body, {status, headers: {"Cache-Control": "private, no-store"}});
const fail = (message: string, status: number) => send({success: false, message}, status);

export async function GET() {
  const access = await getAccess();
  if (!access) return fail("Yêu cầu đăng nhập.", 401);
  if (!access.profile) return fail("Tài khoản chưa được cấp quyền.", 403);
  const {data, error} = await access.db.from("employees").select("*").order("staff_id");
  if (error) return fail("Không thể tải hồ sơ nhân viên.", 500);
  return send({success: true, count: data.length, data});
}

async function write(request: Request, editing: boolean) {
  const access = await getAccess();
  if (!access) return fail("Yêu cầu đăng nhập.", 401);
  if (!access.profile || !["admin", "supervisor"].includes(access.profile.role)) return fail("Không có quyền truy cập.", 403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return fail("Yêu cầu dữ liệu JSON.", 415);
  // Cookie-based writes must originate from this application.
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) return fail("Nguồn yêu cầu không hợp lệ.", 403);
  let employee;
  try { employee = validateEmployee(await request.json()); }
  catch (e) { return fail(e instanceof Error ? e.message : "Dữ liệu nhân viên không hợp lệ.", 400); }
  const {staff_id, ...fields} = employee;
  const query = editing
    ? access.db.from("employees").update(fields).eq("staff_id", staff_id)
    : access.db.from("employees").insert(employee);
  const {data, error} = await query.select().maybeSingle();
  if (error?.code === "23505") return fail("Mã nhân viên đã tồn tại.", 409);
  if (error) return fail("Không thể lưu nhân viên.", 400);
  if (!data) return fail("Không tìm thấy nhân viên.", 404);
  return send({success: true, data}, editing ? 200 : 201);
}
export async function POST(request: Request) { return write(request, false); }
export async function PATCH(request: Request) { return write(request, true); }
