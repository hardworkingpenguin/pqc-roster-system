import { viField } from "./vi";
export const entities = ["airlines","aircraft_types","qualifications","shift_codes","flights"] as const;
export type Entity = typeof entities[number];
export type Row = Record<string, string | boolean | null>;
export const isEntity = (s: string | null): s is Entity => entities.some(x=>x===s);
export const keyOf = (entity: Entity) => entity === "qualifications" || entity === "flights" ? "id" : "code";
export const manager = (role: string) => role === "admin" || role === "supervisor";
export function dateValid(s: string) { return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0,10)===s; }
export function shiftDetails(s: string) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) throw new Error("Nhập giờ bắt đầu hợp lệ (HH:mm).");
  const [h,m]=s.split(":").map(Number), start=h*60+m;
  const category=start>=240&&start<=690?"Morning":start>=720&&start<=990?"Evening":start>=1020&&start<=1320?"Night":null;
  if(!category)throw new Error("Giờ bắt đầu nằm ngoài khung giờ ca đã thiết lập.");
  const end=(start+480)%1440;
  return {category,end_time:String(Math.floor(end/60)).padStart(2,"0")+":"+String(end%60).padStart(2,"0"),next_day:start+480>=1440};
}
export function vietnamDate(iso: string) {return new Date(Date.parse(iso)+7*3600000).toISOString().slice(0,16);}
export function operationalDate(iso: string) {return new Date(Date.parse(iso)+3600000).toISOString().slice(0,10);}
export function season(count: number) {return count<75?{name:"Easy",gap:45}:count<=100?{name:"Intermediate",gap:30}:{name:"Peak",gap:15};}
export function flightTimestamp(date: string,time: string,zone: string) {
  if(!dateValid(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||!["VN","UTC"].includes(zone)) throw new Error("Nhập ngày YYYY-MM-DD, giờ HH:mm và múi giờ VN hoặc UTC hợp lệ.");
  return new Date(date+"T"+time+":00"+(zone==="VN"?"+07:00":"Z")).toISOString();
}
export function validateRow(entity: Entity,input: unknown,editing=false): Row {
  if(!input||typeof input!=="object"||Array.isArray(input))throw new Error("Bản ghi không hợp lệ.");
  const x=input as Record<string,unknown>;
  const str=(k:string,max=100,required=true)=>{const v=x[k]??"";if(typeof v!=="string"||v.trim().length>max||(required&&!v.trim()))throw new Error("Không hợp lệ: "+viField(k));return v.trim();};
  const code=(k:string,regex:RegExp)=>{const v=str(k,32).toUpperCase();if(!regex.test(v))throw new Error("Không hợp lệ: "+viField(k));return v;};
  const bool=(k:string)=>{if(typeof x[k]!=="boolean")throw new Error("Không hợp lệ: "+viField(k));return x[k];};
  if(entity==="airlines"||entity==="aircraft_types")return {code:code("code",entity==="airlines"?/^[A-Z0-9]{2,3}$/:/^[A-Z0-9-]{2,12}$/),name:str("name"),active:bool("active")};
  if(entity==="shift_codes"){const raw=str("start_time",8);if(!/^\d{2}:\d{2}(?::00)?$/.test(raw))throw new Error("Nhập giờ bắt đầu hợp lệ.");const start_time=raw.slice(0,5);shiftDetails(start_time);return {code:code("code",/^[A-Z0-9_-]{1,16}$/),start_time,active:bool("active")};}
  const id=editing?str("id",36):null;
  if(editing&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id!))throw new Error("Mã bản ghi không hợp lệ.");
  if(entity==="qualifications"){
    const expiry=str("certificate_expiry",10,false);
    if(expiry&&!dateValid(expiry))throw new Error("Ngày hết hạn không hợp lệ.");
    const authorized=bool("authorized"),complex_authorized=bool("complex_authorized");
    if(complex_authorized&&!authorized)throw new Error("Cần được giám sát phê duyệt trước khi được phép xử lý chuyến bay phức tạp.");
    return {...(id?{id}:{}),staff_id:code("staff_id",/^.{1,32}$/),airline_code:code("airline_code",/^[A-Z0-9]{2,3}$/),aircraft_code:code("aircraft_code",/^[A-Z0-9-]{2,12}$/),authorized,complex_authorized,certificate_expiry:expiry||null,notes:str("notes",500,false)};
  }
  const departure_at=str("departure_at",40), flight_type=str("flight_type",12),status=str("status",12);
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(departure_at)||!dateValid(departure_at.slice(0,10))||Number.isNaN(Date.parse(departure_at))||new Date(departure_at).toISOString().slice(0,19)!==departure_at.slice(0,19))throw new Error("Thời gian khởi hành không hợp lệ.");
  const origin=code("origin",/^[A-Z]{3}$/),destination=code("destination",/^[A-Z]{3}$/);
  if(origin===destination||!["CLC","Non-CLC"].includes(flight_type)||!["Scheduled","Cancelled"].includes(status))throw new Error("Đường bay, loại chuyến bay hoặc trạng thái không hợp lệ.");
  return {...(id?{id}:{}),flight_number:code("flight_number",/^[A-Z0-9]{3,12}$/),airline_code:code("airline_code",/^[A-Z0-9]{2,3}$/),aircraft_code:code("aircraft_code",/^[A-Z0-9-]{2,12}$/),origin,destination,flight_type,departure_at:new Date(departure_at).toISOString(),complex:bool("complex"),status};
}
