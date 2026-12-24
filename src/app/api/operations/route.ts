import { getAccess } from "@/lib/supabase";
import { dateValid, isEntity, keyOf, manager, validateRow } from "@/lib/operations";

const send=(body:object,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
const fail=(message:string,status:number)=>send({success:false,message},status);
export async function GET(request:Request) {
  const access=await getAccess();
  if(!access)return fail("Yêu cầu đăng nhập.",401);
  if(!access.profile)return fail("Tài khoản chưa được cấp quyền.",403);
  const url=new URL(request.url),entity=url.searchParams.get("entity");
  if(!isEntity(entity))return fail("Chức năng không hợp lệ.",400);
  if(entity==="flights"&&!manager(access.profile.role))return fail("Không có quyền truy cập.",403);
  let q=access.db.from(entity).select("*",{count:"exact"}).order(entity==="flights"?"departure_at":keyOf(entity));
  if(entity==="flights") {
    const day=url.searchParams.get("day")||"";
    if(!dateValid(day))return fail("Chọn ngày khai thác.",400);
    q=q.eq("operational_date",day);
  }
  const {data,error,count}=await q.limit(1000);
  if(error)return fail("Không thể tải bản ghi. Kiểm tra đã chạy migration 002 chưa.",500);
  if(count!==null&&count>1000)return fail("Dữ liệu vượt quá 1.000 dòng; cần bổ sung phân trang.",422);
  return send({success:true,data});
}
async function write(request:Request,editing:boolean){
  const access=await getAccess();
  if(!access)return fail("Yêu cầu đăng nhập.",401);
  if(!access.profile||!manager(access.profile.role))return fail("Không có quyền truy cập.",403);
  if(request.headers.get("origin")!==new URL(request.url).origin)return fail("Nguồn yêu cầu không hợp lệ.",403);
  if(request.headers.get("content-type")?.split(";")[0]!=="application/json")return fail("Yêu cầu dữ liệu JSON.",415);
  const entity=new URL(request.url).searchParams.get("entity");
  if(!isEntity(entity))return fail("Chức năng không hợp lệ.",400);
  try{
    const input=await request.json();
    const list=Array.isArray(input)?input:[input];
    if(!list.length||list.length>500||(list.length>1&&(editing||entity!=="flights")))return fail("Số lượng bản ghi không hợp lệ.",400);
    const rows=list.map((item,i)=>{try{return validateRow(entity,item,editing);}catch(e){throw new Error("Bản ghi "+(i+1)+": "+(e instanceof Error?e.message:"Dữ liệu không hợp lệ"));}});
    if(editing){
      const fields={...rows[0]},key=keyOf(entity),id=String(fields[key]);delete fields[key];
      if(entity==="qualifications"){delete fields.staff_id;delete fields.airline_code;delete fields.aircraft_code;}
      const {data,error}=await access.db.from(entity).update(fields).eq(key,id).select().maybeSingle();
      if(error)return fail(error.code==="23505"?"Bản ghi trùng lặp.":"Không thể cập nhật. Kiểm tra mã tham chiếu và giá trị.",error.code==="23505"?409:400);
      if(!data)return fail("Không tìm thấy bản ghi.",404);
      return send({success:true,data});
    }
    const {data,error}=await access.db.from(entity).insert(rows).select();
    if(error)return fail(error.code==="23505"?"Bản ghi trùng lặp. Chưa có dữ liệu nào được nhập.":error.code==="23503"?"Không tìm thấy mã nhân viên, hãng hoặc tàu bay.":"Không thể lưu. Kiểm tra giá trị và điều kiện.",error.code==="23505"?409:400);
    return send({success:true,data},201);
  }catch(e){return fail(e instanceof Error?e.message:"Dữ liệu không hợp lệ.",400);}
}
export async function POST(request:Request){return write(request,false);}
export async function PATCH(request:Request){return write(request,true);}
