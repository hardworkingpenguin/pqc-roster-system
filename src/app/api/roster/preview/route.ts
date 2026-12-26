import {createHash} from "node:crypto";
import {getAccess} from "@/lib/supabase";
import {manager} from "@/lib/operations";
import {buildPreview,cycle,demoInputs,dateMinute,minuteDate,type Staff,type Shift,type Req} from "@/lib/shift-preview";
import {demoFlights,flightRange,type Flight,type Qualification} from "@/lib/flight-preview";
import {validateSettings} from "@/lib/roster-settings";
import {computeDraft,parseLocks,type Inputs} from "@/lib/roster-integrated";
const reply=(body:object,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
const fail=(message:string,status=400)=>reply({success:false,message},status);
export async function GET(){
 const access=await getAccess();
 if(!access?.profile)return fail("Yêu cầu đăng nhập.",401);
 if(!manager(access.profile.role))return fail("Không có quyền.",403);
 const {data,error,count}=await access.db.from("employees").select("staff_id,full_name,position,classification,batch,off_day",{count:"exact"}).eq("active",true).order("staff_id").limit(500);
 if(error||count===null||count!==data?.length)return fail("Không thể tải đầy đủ danh sách nhân viên (giới hạn 500).",422);
 return reply({success:true,staff:data});
}
export async function POST(req:Request){
 const access=await getAccess();
 if(!access?.profile)return fail("Yêu cầu đăng nhập.",401);
 if(!manager(access.profile.role))return fail("Không có quyền.",403);
 if(req.headers.get("origin")!==new URL(req.url).origin)return fail("Nguồn yêu cầu không hợp lệ.",403);
 if(req.headers.get("content-type")?.split(";")[0]!=="application/json")return fail("Yêu cầu dữ liệu JSON.",415);
 try{
  const raw=await req.text();if(raw.length>150000)return fail("Yêu cầu quá lớn.",413);
  const x=JSON.parse(raw);
  if(!x||typeof x.month!=="string"||typeof x.anchor!=="string"||!["demo","selected"].includes(x.source))return fail("Thông tin kỳ mô phỏng không hợp lệ.");
  if(x.strategy!==undefined&&(!Number.isInteger(x.strategy)||x.strategy<0||x.strategy>11))return fail("Phương án không hợp lệ.");
  const period=cycle(x.month);cycle(x.anchor);
  const through=minuteDate(dateMinute(period.end)+1440);
  const version=await access.db.from("roster_rule_versions").select("version,settings").order("version",{ascending:false}).limit(1).maybeSingle();
  if(version.error||!version.data)return fail("Không thể tải phiên bản điều kiện (migration 004).",500);
  const config=version.data,settings=validateSettings(config.settings),locks=parseLocks(x.locks);
  let staff:Staff[],shifts:Shift[],requests:Req[];
  if(x.source==="demo"){({staff,shifts,requests}=demoInputs(x.month));}
  else{
   if(!Array.isArray(x.staffIds)||!x.staffIds.length||x.staffIds.length>150||x.staffIds.some((s:unknown)=>typeof s!=="string"||s.length>32||!s.length)||new Set(x.staffIds).size!==x.staffIds.length||x.confirm!==true)return fail("Chọn nhân viên thử nghiệm và xác nhận.");
   const [employees,codes,reqs]=await Promise.all([
    access.db.from("employees").select("staff_id,full_name,position,classification,batch,off_day").eq("active",true).in("staff_id",x.staffIds).order("staff_id"),
    access.db.from("shift_codes").select("code,start_time,category",{count:"exact"}).eq("active",true).order("code").limit(500),
    access.db.from("roster_requests").select("id,staff_id,request_type,start_date,end_date,partner_staff_id,partner_date,shift_code",{count:"exact"}).eq("status","approved").or("and(start_date.lte."+through+",end_date.gte."+period.start+"),and(partner_date.gte."+period.start+",partner_date.lte."+through+")").order("id").limit(1000)
   ]);
   if(employees.error||codes.error||reqs.error||employees.data?.length!==x.staffIds.length||codes.count===null||reqs.count===null||codes.count!==codes.data?.length||reqs.count!==reqs.data?.length)return fail("Dữ liệu bị thay đổi, thiếu hoặc vượt giới hạn; không thể mô phỏng.",422);
   staff=employees.data as Staff[];shifts=codes.data as Shift[];requests=reqs.data as Req[];
  }
  const input:Inputs={month:x.month,anchor:x.anchor,source:x.source,staff,shifts,requests,ruleVersion:config.version,settings,locks,optimize:x.optimize===true,strategy:x.strategy};
  if(x.flight!==undefined&&x.flight!==null){
   if(typeof x.flight.start!=="string"||typeof x.flight.count!=="number")return fail("Khoảng mô phỏng chuyến bay không hợp lệ.");
   const range=flightRange(x.flight.start,x.flight.count,period);
   let flights:Flight[]=[],qualifications:Qualification[]=[];
   if(x.source==="demo"){
    const p=buildPreview(x.month,x.anchor,staff,shifts,requests,config.version,"demo");
    ({flights,qualifications}=demoFlights(p,range.start,x.flight.count));
   }else{
    let fc:number|null=null,qc:number|null=null;
    for(let offset=0;offset<5000;offset+=1000){
     if(fc!==null&&offset>=fc)break;
     const r=await access.db.from("flights").select("id,flight_number,airline_code,aircraft_code,origin,destination,flight_type,departure_at,complex,status,operational_date",{count:"exact"}).eq("status","Scheduled").eq("origin","PQC").gte("operational_date",range.start).lte("operational_date",range.end).order("departure_at").order("id").range(offset,offset+999);
     if(r.error||r.count===null||r.count>5000||(fc!==null&&fc!==r.count)||r.data?.length!==Math.min(1000,r.count-offset))return fail("Không thể đọc đầy đủ chuyến bay (tối đa 5.000).",422);
     fc=r.count;flights.push(...r.data as Flight[]);
    }
    for(let offset=0;offset<5000;offset+=1000){
     if(qc!==null&&offset>=qc)break;
     const r=await access.db.from("qualifications").select("staff_id,airline_code,aircraft_code,authorized,complex_authorized,certificate_expiry",{count:"exact"}).in("staff_id",staff.map(s=>s.staff_id)).order("staff_id").order("airline_code").order("aircraft_code").range(offset,offset+999);
     if(r.error||r.count===null||r.count>5000||(qc!==null&&qc!==r.count)||r.data?.length!==Math.min(1000,r.count-offset))return fail("Không thể đọc đầy đủ năng lực (tối đa 5.000).",422);
     qc=r.count;qualifications.push(...r.data as Qualification[]);
    }
    if(new Set(flights.map(f=>f.id)).size!==flights.length||new Set(qualifications.map(q=>q.staff_id+"|"+q.airline_code+"|"+q.aircraft_code)).size!==qualifications.length)return fail("Dữ liệu đổi trong lúc đọc. Hãy chạy lại.",409);
   }
   input.flight={start:range.start,count:x.flight.count,flights,qualifications};
  }
  const draft=computeDraft(input);
  const fingerprint=createHash("sha256").update(JSON.stringify({input, draft:{...draft,data:{...draft.data,createdAt:""},validation:{...draft.validation,checkedAt:""}}})).digest("hex");
  const response={success:true,...draft,fingerprint};
  if(x.save!==undefined){
   if(typeof x.save?.name!=="string"||!x.save.name.trim()||x.save.name.trim().length>100)return fail("Tên bản nháp phải có 1–100 ký tự.");
   if(x.save.fingerprint!==fingerprint)return fail("Nguồn hoặc phương án đã thay đổi. Tạo lại và kiểm tra trước khi lưu.",409);
   const {data,error}=await access.db.from("roster_drafts").insert({name:x.save.name.trim(),period_start:draft.data.start,period_end:draft.data.end,source:draft.data.source,rule_version:config.version,fingerprint,snapshot:draft}).select("id,name,created_at").single();
   if(error)return fail("Không lưu được bản nháp. Kiểm tra migration 005 và quyền truy cập.",422);
   return reply({...response,saved:data});
  }
  return reply(response);
 }catch(e){return fail(e instanceof Error?e.message:"Không thể mô phỏng.");}
}
