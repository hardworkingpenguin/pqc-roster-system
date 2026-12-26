import {getAccess} from "@/lib/supabase";
import {manager} from "@/lib/operations";
const reply=(data:object,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const fail=(message:string,status=400)=>reply({success:false,message},status);
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export async function GET(req:Request){
 const access=await getAccess();
 if(!access?.profile)return fail("Yêu cầu đăng nhập.",401);
 if(!manager(access.profile.role))return fail("Không có quyền.",403);
 const id=new URL(req.url).searchParams.get("id");
 if(id!==null){
  if(!uuid(id))return fail("Mã bản nháp không hợp lệ.");
  const [r,h]=await Promise.all([access.db.from("roster_drafts").select("*").eq("id",id).maybeSingle(),access.db.from("roster_draft_reviews").select("*").eq("draft_id",id).order("created_at",{ascending:false}).limit(100)]);
  if(r.error||h.error||!r.data)return fail("Không tìm thấy bản nháp.",404);
  return reply({success:true,draft:r.data,reviews:h.data});
 }
 const {data,error}=await access.db.from("roster_drafts").select("id,name,period_start,period_end,source,rule_version,created_at").order("created_at",{ascending:false}).limit(100);
 if(error)return fail("Không tải được bản nháp. Kiểm tra migration 005.",422);
 return reply({success:true,drafts:data});
}
export async function POST(req:Request){
 const access=await getAccess();
 if(!access?.profile)return fail("Yêu cầu đăng nhập.",401);
 if(!manager(access.profile.role))return fail("Không có quyền.",403);
 if(req.headers.get("origin")!==new URL(req.url).origin||req.headers.get("content-type")?.split(";")[0]!=="application/json")return fail("Yêu cầu không hợp lệ.",403);
 try{
  const x=await req.json();
  if(!uuid(x.id)||!["reviewed","changes_requested"].includes(x.decision)||typeof x.note!=="string"||!x.note.trim()||x.note.trim().length>500)return fail("Nhập nội dung rà soát (1–500 ký tự).");
  const {data,error}=await access.db.from("roster_draft_reviews").insert({draft_id:x.id,decision:x.decision,note:x.note.trim()}).select("id").single();
  if(error)return fail("Không lưu được nhận xét.",422);
  return reply({success:true,data});
 }catch{return fail("Yêu cầu không hợp lệ.");}
}
