import { getAccess } from "@/lib/supabase";
import { requestTypes,isSwap } from "@/lib/requests";
import { dateValid,manager } from "@/lib/operations";
const reply=(body:object,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
const fail=(message:string,status=400)=>reply({success:false,message},status);
export async function GET(){
  const access=await getAccess();
  if(!access?.profile)return fail("Yêu cầu đăng nhập và cấp quyền.",401);
  const {data,error,count}=await access.db.from("roster_requests").select("*,roster_request_events(*)",{count:"exact"}).order("created_at",{ascending:false}).limit(500);
  if(error)return fail("Không thể tải yêu cầu. Kiểm tra đã chạy migration 003 chưa.",500);
  if(count!==null&&count>500)return fail("Dữ liệu vượt quá 500 yêu cầu. Cần bổ sung phân trang.",422);
  const staff=manager(access.profile.role)?await access.db.from("employees").select("staff_id,full_name").eq("active",true).order("staff_id"):{data:[],error:null};
  const shifts=await access.db.from("shift_codes").select("code,start_time,end_time").eq("active",true).order("code");
  if(staff.error||shifts.error)return fail("Không thể tải danh mục nhân viên hoặc ca.",500);
  return reply({success:true,data,staff:staff.data,shifts:shifts.data});
}
async function write(request:Request,review:boolean){
  const access=await getAccess();
  if(!access?.profile)return fail("Yêu cầu đăng nhập và cấp quyền.",401);
  if(request.headers.get("origin")!==new URL(request.url).origin)return fail("Nguồn yêu cầu không hợp lệ.",403);
  if(request.headers.get("content-type")?.split(";")[0]!=="application/json")return fail("Yêu cầu dữ liệu JSON.",415);
  try{
    const x=await request.json();
    if(!x||typeof x!=="object"||Array.isArray(x))return fail("Dữ liệu không hợp lệ.");
    const read=(k:string,max:number,required=false)=>{const v=x[k]??"";if(typeof v!=="string"||v.trim().length>max||(required&&!v.trim()))throw new Error("Dữ liệu không hợp lệ: "+k);return v.trim();};
    if(review){
      const id=read("id",36,true),action=read("action",30,true),note=read("note",500);
      if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)||!["approve","reject","cancel","partner_confirm","partner_decline"].includes(action))return fail("Thao tác không hợp lệ.");
      const {data,error}=await access.db.rpc("pqc_review_request",{p_id:id,p_action:action,p_note:note});
      if(error)return fail(error.code==="P0001"?error.message:"Không thể xử lý yêu cầu.");
      return reply({success:true,data});
    }
    const type=read("request_type",30,true);
    if(!Object.hasOwn(requestTypes,type))return fail("Loại yêu cầu không hợp lệ.");
    const swap=isSwap(type),start=read("start_date",10,true),end=swap?start:read("end_date",10,true),partnerDate=swap?read("partner_date",10,true):null;
    if(!dateValid(start)||!dateValid(end)||start>end||(partnerDate!==null&&!dateValid(partnerDate)))return fail("Khoảng ngày không hợp lệ.");
    const staffId=manager(access.profile.role)?read("staff_id",32,true).toUpperCase():access.profile.staff_id;
    const partner=swap?read("partner_staff_id",32,true).toUpperCase():null;
    const shift=type==="preferred_shift"?read("shift_code",16,true):null;
    const reason=read("reason",500,true);
    const {data,error}=await access.db.rpc("pqc_submit_request",{p_staff_id:staffId,p_request_type:type,p_start_date:start,p_end_date:end,p_partner_staff_id:partner,p_partner_date:partnerDate,p_shift_code:shift,p_reason:reason});
    if(error)return fail(error.code==="P0001"?error.message:"Không thể gửi yêu cầu. Kiểm tra dữ liệu.");
    return reply({success:true,data},201);
  }catch(e){return fail(e instanceof Error?e.message:"Dữ liệu không hợp lệ.");}
}
export async function POST(request:Request){return write(request,false);}
export async function PATCH(request:Request){return write(request,true);}
