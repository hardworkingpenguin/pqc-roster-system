import {getAccess} from "@/lib/supabase";
import {manager} from "@/lib/operations";
import {buildPreview,cycle,demoInputs,dateMinute,minuteDate,type Staff,type Shift,type Req} from "@/lib/shift-preview";
const reply=(body:object,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
const fail=(message:string,status=400)=>reply({success:false,message},status);
export async function GET(){
 const access=await getAccess();
 if(!access?.profile)return fail("Yêu cầu đăng nhập.",401);
 if(!manager(access.profile.role))return fail("Không có quyền.",403);
 const {data,error,count}=await access.db.from("employees").select("staff_id,full_name,position,classification,batch,off_day",{count:"exact"}).eq("active",true).order("staff_id").limit(500);
 if(error||count===null||count>500)return fail("Không thể tải danh sách nhân viên hoặc quá 500 bản ghi.",422);
 return reply({success:true,staff:data});
}
export async function POST(req:Request){
 const access=await getAccess();
 if(!access?.profile)return fail("Yêu cầu đăng nhập.",401);
 if(!manager(access.profile.role))return fail("Không có quyền.",403);
 if(req.headers.get("origin")!==new URL(req.url).origin)return fail("Nguồn yêu cầu không hợp lệ.",403);
 if(req.headers.get("content-type")?.split(";")[0]!=="application/json")return fail("Yêu cầu dữ liệu JSON.",415);
 try{
  const x=await req.json();
  if(!x||typeof x.month!=="string"||typeof x.anchor!=="string"||!["demo","selected"].includes(x.source))return fail("Thông tin kỳ mô phỏng không hợp lệ.");
  const period=cycle(x.month);cycle(x.anchor);
  const through=minuteDate(dateMinute(period.end)+1440);
  const version=await access.db.from("roster_rule_versions").select("version").order("version",{ascending:false}).limit(1).maybeSingle();
  if(version.error||!version.data)return fail("Không thể tải phiên bản điều kiện (migration 004).",500);
  if(x.source==="demo"){
   const {staff,shifts,requests}=demoInputs(x.month);
   return reply({success:true,data:buildPreview(x.month,x.anchor,staff,shifts,requests,version.data.version,"demo")});
  }
  if(!Array.isArray(x.staffIds)||!x.staffIds.length||x.staffIds.length>150||x.staffIds.some((s:unknown)=>typeof s!=="string"||s.length>32||!s.length)||new Set(x.staffIds).size!==x.staffIds.length||x.confirm!==true)return fail("Chọn nhân viên thử nghiệm và xác nhận.");
  const [employees,shifts,requests]=await Promise.all([
   access.db.from("employees").select("staff_id,full_name,position,classification,batch,off_day").eq("active",true).in("staff_id",x.staffIds),
   access.db.from("shift_codes").select("code,start_time,category",{count:"exact"}).eq("active",true).limit(500),
   access.db.from("roster_requests").select("id,staff_id,request_type,start_date,end_date,partner_staff_id,partner_date,shift_code",{count:"exact"}).eq("status","approved").or("and(start_date.lte."+through+",end_date.gte."+period.start+"),and(partner_date.gte."+period.start+",partner_date.lte."+through+")").limit(1000)
  ]);
  if(employees.error||shifts.error||requests.error||employees.data?.length!==x.staffIds.length||shifts.count===null||requests.count===null||shifts.count>500||requests.count>1000)return fail("Dữ liệu bị thay đổi, thiếu hoặc vượt giới hạn; không thể mô phỏng.",422);
  const data=buildPreview(x.month,x.anchor,employees.data as Staff[],(shifts.data??[]) as Shift[],(requests.data??[]) as Req[],version.data.version,"selected");
  return reply({success:true,data});
 }catch(e){return fail(e instanceof Error?e.message:"Không thể mô phỏng.");}
}
