import { getAccess } from "@/lib/supabase";
import { flightTimestamp, manager, validateRow } from "@/lib/operations";
import ExcelJS from "exceljs";
import { Readable } from "node:stream";

const headers=["flight_number","airline_code","aircraft_code","origin","destination","flight_type","date","time","timezone","complex","status"];
const send=(body:object,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
function plain(v: ExcelJS.CellValue, field: string) {
  if(v == null)return "";
  if(v instanceof Date) return field==="time"?v.toISOString().slice(11,16):v.toISOString().slice(0,10);
  if(field==="time"&&typeof v==="number"&&v>=0&&v<1){
    const min=Math.round(v*1440);return String(Math.floor(min/60)).padStart(2,"0")+":"+String(min%60).padStart(2,"0");
  }
  if(typeof v==="object")throw new Error("Chỉ dùng giá trị thuần, không dùng công thức hoặc văn bản định dạng.");
  return String(v).trim();
}
export async function POST(request:Request) {
  const access=await getAccess();
  if(!access)return send({success:false,message:"Yêu cầu đăng nhập."},401);
  if(!access.profile||!manager(access.profile.role))return send({success:false,message:"Không có quyền truy cập."},403);
  if(request.headers.get("origin")!==new URL(request.url).origin)return send({success:false,message:"Nguồn yêu cầu không hợp lệ."},403);
  try{
    const size=Number(request.headers.get("content-length")||0);
    if(size>2_200_000)throw new Error("Dung lượng tối đa 2 MB.");
    const form=await request.formData(),file=form.get("file");
    if(!(file instanceof File)||file.size>2_000_000)throw new Error("Chọn tệp CSV hoặc XLSX dưới 2 MB.");
    const book=new ExcelJS.Workbook();
    if(file.name.toLowerCase().endsWith(".xlsx"))await book.xlsx.load(await file.arrayBuffer());
    else if(file.name.toLowerCase().endsWith(".csv"))await book.csv.read(Readable.from([Buffer.from(await file.arrayBuffer())]),{map:v=>v});
    else throw new Error("Chỉ chấp nhận tệp .xlsx hoặc .csv.");
    const sheet=book.worksheets[0];if(!sheet)throw new Error("Tệp không có dữ liệu.");
    if(sheet.rowCount>501||sheet.columnCount>30)throw new Error("Dùng tối đa 500 dòng dữ liệu và các cột theo mẫu.");
    const cols=headers.map(h=>{for(let i=1;i<=sheet.columnCount;i++)if(plain(sheet.getRow(1).getCell(i).value,h).toLowerCase()===h)return i;throw new Error("Thiếu cột: "+h);});
    const data=[],errors:string[]=[];
    const known=new Set<string>();
    const [airlines,aircraft]=await Promise.all([access.db.from("airlines").select("code,active"),access.db.from("aircraft_types").select("code,active")]);
    if(airlines.error||aircraft.error)throw new Error("Không thể tải danh mục mã.");
    const airlineCodes=new Set(airlines.data.filter(x=>x.active).map(x=>x.code));
    const aircraftCodes=new Set(aircraft.data.filter(x=>x.active).map(x=>x.code));
    for(let i=2;i<=sheet.rowCount;i++){
      const row=sheet.getRow(i);
      if(!row.hasValues)continue;
      try{
        const values=Object.fromEntries(headers.map((h,j)=>[h,plain(row.getCell(cols[j]).value,h)]));
        const complex=values.complex.toLowerCase();
        if(!["true","false","yes","no","1","0",""].includes(complex))throw new Error("Cột complex phải là yes/no.");
        const item=validateRow("flights",{...values,departure_at:flightTimestamp(values.date,values.time,values.timezone.toUpperCase()),complex:["true","yes","1"].includes(complex),status:values.status||"Scheduled"});
        if(!airlineCodes.has(String(item.airline_code))||!aircraftCodes.has(String(item.aircraft_code)))throw new Error("Mã hãng hoặc tàu bay không tồn tại hoặc đã ngừng hoạt động.");
        const key=item.flight_number+"|"+item.departure_at;if(known.has(key))throw new Error("Chuyến bay trùng lặp trong tệp.");known.add(key);
        data.push(item);
      }catch(e){errors.push("Dòng "+i+": "+(e instanceof Error?e.message:"Dòng không hợp lệ"));}
    }
    if(!data.length&&!errors.length)throw new Error("Không tìm thấy dữ liệu chuyến bay.");
    return send({success:true,data,errors});
  }catch(e){return send({success:false,message:e instanceof Error?e.message:"Không thể nhập dữ liệu."},400);}
}
