import { getAccess } from "@/lib/supabase";
import { manager } from "@/lib/operations";
import { validateSettings } from "@/lib/roster-settings";
import { pendingRules } from "@/lib/roster-catalog";
const reply=(body:object,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
const fail=(message:string,status=400)=>reply({success:false,message},status);
export async function GET(){
 const access=await getAccess();
 if(!access?.profile)return fail("Yêu cầu đăng nhập.",401);
 if(!manager(access.profile.role))return fail("Bạn không có quyền quản lý cấu hình.",403);
 const {data,error}=await access.db.from("roster_rule_versions").select("*").order("version",{ascending:false}).limit(30);
 if(error||!data?.length)return fail("Không thể tải cấu hình. Kiểm tra migration 004.",500);
 return reply({success:true,data});
}
export async function POST(request:Request){
 const access=await getAccess();
 if(!access?.profile)return fail("Yêu cầu đăng nhập.",401);
 if(!manager(access.profile.role))return fail("Bạn không có quyền quản lý cấu hình.",403);
 if(request.headers.get("origin")!==new URL(request.url).origin)return fail("Nguồn yêu cầu không hợp lệ.",403);
 if(request.headers.get("content-type")?.split(";")[0]!=="application/json")return fail("Yêu cầu dữ liệu JSON.",415);
 try{
  const x=await request.json();
  if(!x||!Number.isSafeInteger(x.expectedVersion)||x.expectedVersion<1||typeof x.reason!=="string"||!x.reason.trim()||x.reason.trim().length>300)return fail("Phiên bản hoặc lý do không hợp lệ.");
  const settings=validateSettings(x.settings);
  const notes:Record<string,string>={};
  if(!x.notes||typeof x.notes!=="object"||Array.isArray(x.notes))return fail("Ghi chú không hợp lệ.");
  for(const [k,v] of Object.entries(x.notes)){
   if(!pendingRules.some(p=>p.id===k)||typeof v!=="string"||v.length>500)return fail("Ghi chú không hợp lệ.");
   if(v.trim())notes[k]=v.trim();
  }
  const {data,error}=await access.db.rpc("pqc_save_roster_rules",{p_expected_version:x.expectedVersion,p_settings:settings,p_review_notes:notes,p_reason:x.reason.trim()});
  if(error)return fail(error.code==="40001"?"Phiên bản đã thay đổi. Hãy tải lại trước khi lưu.":error.code==="P0001"?error.message:"Không thể lưu cấu hình.",error.code==="40001"?409:400);
  return reply({success:true,data},201);
 }catch(e){return fail(e instanceof Error?e.message:"Dữ liệu không hợp lệ.");}
}
