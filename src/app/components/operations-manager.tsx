"use client";
import { viValue, viField, viDate } from "@/lib/vi";
import { useEffect,useState,type FormEvent } from "react";
import { type Entity,type Row,keyOf,shiftDetails,season,vietnamDate,operationalDate,flightTimestamp } from "@/lib/operations";

type Field={key:string;label:string;type?:"select"|"boolean"|"date"|"time";options?:string[];source?:"employees"|"airlines"|"aircraft_types";optional?:boolean};
const fields:Record<Entity,Field[]>={
  airlines:[{key:"code",label:"Mã hãng hàng không"},{key:"name",label:"Tên hãng hàng không"},{key:"active",label:"Hoạt động",type:"boolean"}],
  aircraft_types:[{key:"code",label:"Mã loại tàu bay"},{key:"name",label:"Tên loại tàu bay"},{key:"active",label:"Hoạt động",type:"boolean"}],
  qualifications:[{key:"staff_id",label:"Nhân viên",source:"employees",type:"select"},{key:"airline_code",label:"Hãng hàng không",source:"airlines",type:"select"},{key:"aircraft_code",label:"Loại tàu bay",source:"aircraft_types",type:"select"},{key:"authorized",label:"Được giám sát phê duyệt",type:"boolean"},{key:"complex_authorized",label:"Được phép xử lý chuyến bay phức tạp",type:"boolean"},{key:"certificate_expiry",label:"Ngày hết hạn chứng chỉ",type:"date",optional:true},{key:"notes",label:"Ghi chú",optional:true}],
  shift_codes:[{key:"code",label:"Mã ca"},{key:"start_time",label:"Giờ bắt đầu (VN)",type:"time"},{key:"active",label:"Hoạt động",type:"boolean"}],
  flights:[{key:"flight_number",label:"Số hiệu chuyến bay"},{key:"airline_code",label:"Hãng hàng không",type:"select",source:"airlines"},{key:"aircraft_code",label:"Loại tàu bay",type:"select",source:"aircraft_types"},{key:"origin",label:"Sân bay đi (IATA)"},{key:"destination",label:"Sân bay đến (IATA)"},{key:"flight_type",label:"Loại chuyến bay",type:"select",options:["CLC","Non-CLC"]},{key:"date",label:"Ngày khởi hành",type:"date"},{key:"time",label:"Giờ khởi hành",type:"time"},{key:"timezone",label:"Múi giờ nhập liệu",type:"select",options:["VN","UTC"]},{key:"complex",label:"Chuyến bay phức tạp",type:"boolean"},{key:"status",label:"Trạng thái",type:"select",options:["Scheduled","Cancelled"]}]
};
const titles:Record<Entity,string>={airlines:"Hãng hàng không",aircraft_types:"Loại tàu bay",qualifications:"Năng lực nhân viên",shift_codes:"Mã ca làm việc",flights:"Chuyến bay"};
const fieldStyle="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-white disabled:opacity-50";
const buttonStyle="rounded-lg bg-sky-600 px-5 py-3 font-medium disabled:opacity-50";
const mutedButton="rounded-lg border border-slate-700 px-4 py-2 hover:bg-slate-800 disabled:opacity-50";
function blank(entity:Entity,day:string):Row{
  return Object.fromEntries(fields[entity].map(f=>[f.key,f.type==="boolean"?f.key==="active":f.key==="date"?day:f.options?.[0]??(f.key==="start_time"?"08:00":f.key==="timezone"?"VN":"")]).map(([k,v])=>[k,k==="certificate_expiry"?"":v]));
}
async function jsonFetch(url:string,init?:RequestInit){
  const response=await fetch(url,{cache:"no-store",...init});const r=await response.json();if(!response.ok)throw new Error(r.message||"Yêu cầu thất bại.");return r;
}
function api(entity:Entity,day:string){return "/api/operations?entity="+entity+(entity==="flights"?"&day="+day:"");}
const columns:Record<Entity,string[]>={
  airlines:["code","name","active"],aircraft_types:["code","name","active"],
  qualifications:["staff_id","airline_code","aircraft_code","authorized","complex_authorized","certificate_expiry","notes"],
  shift_codes:["code","start_time","end_time","next_day","category","active"],
  flights:["flight_number","airline_code","aircraft_code","origin","destination","flight_type","departure_at","operational_date","complex","status"]
};
function valueLabel(key:string,v:Row[string]){
  if(key==="departure_at"&&v)return viDate(vietnamDate(String(v)));
  if((key==="certificate_expiry"||key==="operational_date")&&v)return viDate(String(v));
  if(["category","status","flight_type"].includes(key)&&typeof v==="string")return viValue(v);
  if(key==="start_time"||key==="end_time")return String(v??"").slice(0,5);
  if(typeof v==="boolean")return v?"Có":"Không";
  return v??"—";
}
function expiryLabel(value:Row[string]){
  if(!value)return "Chưa ghi nhận";
  const days=Math.floor((Date.parse(String(value))-Date.parse(vietnamDate(new Date().toISOString()).slice(0,10)))/86400000);
  return days<0?"Đã hết hạn":days===0?"Hết hạn hôm nay":days<=30?"Còn "+days+" ngày":"Còn hạn";
}
export default function OperationsManager({initialEntity,canEdit,initialDay}:{initialEntity:Entity;canEdit:boolean;initialDay:string}){
  const [entity,setEntity]=useState(initialEntity),[day,setDay]=useState(initialDay),[rows,setRows]=useState<Row[]>([]),[form,setForm]=useState<Row>(()=>blank(initialEntity,initialDay)),[edit,setEdit]=useState(false);
  const [master,setMaster]=useState<Record<string,Row[]>>({}),[search,setSearch]=useState(""),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[reload,setReload]=useState(0);
  const [preview,setPreview]=useState<Row[]>([]),[importErrors,setImportErrors]=useState<string[]>([]);
  useEffect(()=>{let alive=true;
    const wanted=entity==="qualifications"?["airlines","aircraft_types","employees"]:entity==="flights"?["airlines","aircraft_types"]:[];
    Promise.all([jsonFetch(api(entity,day)),...wanted.map(k=>jsonFetch(k==="employees"?"/api/employees":api(k as Entity,day)))])
      .then(([list,...rest])=>{if(alive){setRows(list.data);setMaster(Object.fromEntries(wanted.map((k,i)=>[k,rest[i].data])));}})
      .catch(e=>{if(alive)setError(e.message);}).finally(()=>{if(alive)setLoading(false);});return()=>{alive=false;};
  },[entity,day,reload]);
  function reset(){setForm(blank(entity,day));setEdit(false);setError("");}
  function changeEntity(next:Entity){setEntity(next);setRows([]);setLoading(true);setMaster({});setForm(blank(next,day));setEdit(false);setError("");setNotice("");setPreview([]);setImportErrors([]);setSearch("");}
  function changeDay(next:string){if(!next)return;setDay(next);setRows([]);setLoading(true);setForm(blank(entity,next));setEdit(false);setError("");setNotice("");}
  function change(key:string,value:string|boolean){setForm(old=>({...old,[key]:value}));}
  function refresh(){setLoading(true);setReload(x=>x+1);}
  async function save(e:FormEvent){
    e.preventDefault();setBusy(true);setError("");setNotice("");
    try{
      const record={...form};
      if(entity==="flights")record.departure_at=flightTimestamp(String(form.date),String(form.time),String(form.timezone));
      await jsonFetch(api(entity,day),{method:edit?"PATCH":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(record)});
      setNotice(edit?"Đã cập nhật bản ghi.":"Đã thêm bản ghi.");reset();refresh();
    }catch(e){setError(e instanceof Error?e.message:"Không thể lưu.");}finally{setBusy(false);}
  }
  function beginEdit(row:Row){
    const next={...row};if(entity==="shift_codes")next.start_time=String(row.start_time).slice(0,5);
    if(entity==="flights"){const [d,t]=vietnamDate(String(row.departure_at)).split("T");next.date=d;next.time=t;next.timezone="VN";}
    setForm(next);setEdit(true);setError("");setNotice("");window.scrollTo({top:0,behavior:"smooth"});
  }
  async function previewFile(file:File){
    setBusy(true);setError("");setNotice("");setPreview([]);setImportErrors([]);
    try{const fd=new FormData();fd.append("file",file);const result=await jsonFetch("/api/operations/import",{method:"POST",body:fd});setPreview(result.data);setImportErrors(result.errors);}
    catch(e){setError(e instanceof Error?e.message:"Không thể nhập dữ liệu.");}finally{setBusy(false);}
  }
  async function importFlights(){
    setBusy(true);setError("");setNotice("");
    try{await jsonFetch(api("flights",day),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(preview)});setNotice("Đã nhập "+preview.length+" chuyến bay. Chọn ngày khai thác để xem.");setPreview([]);refresh();}
    catch(e){setError(e instanceof Error?e.message:"Không thể nhập dữ liệu.");}finally{setBusy(false);}
  }
  function downloadTemplate(){
    const content="flight_number,airline_code,aircraft_code,origin,destination,flight_type,date,time,timezone,complex,status\n";
    const url=URL.createObjectURL(new Blob([content],{type:"text/csv"}));const a=document.createElement("a");a.href=url;a.download="PQC_Flight_Import_Template.csv";a.click();URL.revokeObjectURL(url);
  }
  const visible=rows.filter(r=>[...Object.values(r),...columns[entity].map(c=>valueLabel(c,r[c]))].join(" ").toLowerCase().includes(search.toLowerCase()));
  const scheduled=rows.filter(r=>r.status==="Scheduled"),dailySeason=season(scheduled.length);
  let shift:ReturnType<typeof shiftDetails>|null=null;if(entity==="shift_codes"){try{shift=shiftDetails(String(form.start_time));}catch{}}
  return <main className="p-5 md:p-10">
    <h1 className="text-3xl font-bold">{initialEntity==="qualifications"?"Quản lý năng lực":titles[entity]}</h1>
    <p className="mt-2 text-slate-400">{initialEntity==="qualifications"?"Quản lý danh mục hãng, loại tàu bay và năng lực nhân viên.":entity==="shift_codes"?"Thiết lập giờ bắt đầu ca; giờ kết thúc được tính tự động sau 8 giờ.":"Quản lý lịch khởi hành và nhập danh sách chuyến bay theo mẫu."}</p>
    {initialEntity==="qualifications"&&<div className="mt-5 flex flex-wrap gap-2">{(["airlines","aircraft_types","qualifications"] as Entity[]).map(e=><button key={e} disabled={busy} onClick={()=>changeEntity(e)} className={e===entity?buttonStyle:mutedButton}>{titles[e]}</button>)}</div>}
    {entity==="flights"&&<section className="mt-6 grid gap-3 sm:grid-cols-3"><label className="rounded-xl border border-slate-800 bg-slate-900 p-4">Ngày khai thác<input disabled={busy} type="date" value={day} onChange={e=>changeDay(e.target.value)} className={fieldStyle}/><span className="text-xs text-slate-400">06:00 đến 05:59 hôm sau (giờ VN)</span></label><div className="rounded-xl border border-slate-800 bg-slate-900 p-4">Chuyến bay theo lịch<div className="mt-2 text-3xl font-bold">{loading?"—":scheduled.length}</div><span className="text-xs text-slate-400">{scheduled.filter(x=>x.flight_type==="CLC").length} CLC · {scheduled.filter(x=>x.flight_type==="Non-CLC").length} Non-CLC</span></div><div className="rounded-xl border border-slate-800 bg-slate-900 p-4">Mức cao điểm<div className="mt-2 text-3xl font-bold">{loading||!scheduled.length?"—":viValue(dailySeason.name)}</div><span className="text-xs text-slate-400">{scheduled.length?"Khoảng cách tối thiểu CLC "+dailySeason.gap+" phút":"Không có chuyến bay theo lịch"} · Non-CLC 60 phút</span></div></section>}
    {error&&<p role="alert" className="mt-4 rounded border border-red-800 bg-red-950 p-3 text-red-200">{error}</p>}
    {notice&&<p role="status" className="mt-4 rounded border border-emerald-800 bg-emerald-950 p-3 text-emerald-200">{notice}</p>}
    {canEdit&&<form onSubmit={save} className="mt-6 rounded-xl border border-slate-800 bg-slate-900 p-6">
      <div className="flex items-center justify-between"><h2 className="text-xl font-semibold">{edit?"Chỉnh sửa bản ghi":"Thêm bản ghi"}</h2>{edit&&<button type="button" onClick={reset} className="text-sky-400">Hủy chỉnh sửa</button>}</div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {fields[entity].map(f=>{
          const disabled=busy||(edit&&(f.key===keyOf(entity)||(entity==="qualifications"&&["staff_id","airline_code","aircraft_code"].includes(f.key))));
          const opts=f.source?(master[f.source]??[]).filter(r=>r.active!==false||String(r[f.source==="employees"?"staff_id":"code"])===String(form[f.key])).map(r=>({value:String(r[f.source==="employees"?"staff_id":"code"]),label:String(r[f.source==="employees"?"staff_id":"code"])+" — "+String(r[f.source==="employees"?"full_name":"name"])})):(f.options??[]).map(v=>({value:v,label:viValue(v)}));
          return <label key={f.key}>{f.label}{f.type==="boolean"?<select disabled={disabled} className={fieldStyle} value={String(form[f.key]??false)} onChange={e=>change(f.key,e.target.value==="true")}><option value="true">Có</option><option value="false">Không</option></select>:f.type==="select"?<select required={!f.optional} disabled={disabled} className={fieldStyle} value={String(form[f.key]??"")} onChange={e=>change(f.key,e.target.value)}><option value="">Chọn...</option>{opts.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select>:<input required={!f.optional} disabled={disabled} className={fieldStyle} type={f.type??"text"} value={String(form[f.key]??"")} onChange={e=>change(f.key,e.target.value)}/>}</label>;
        })}
      </div>
      {shift&&<p className="mt-4 text-sky-300">Kết thúc {shift.end_time}{shift.next_day?" (+1 ngày)":""} · {viValue(shift.category)} · 8 giờ</p>}
      <button disabled={busy||loading} className={buttonStyle+" mt-5"}>{busy?"Đang xử lý...":edit?"Lưu thay đổi":"Thêm bản ghi"}</button>
    </form>}
    {entity==="flights"&&canEdit&&<section className="mt-6 rounded-xl border border-slate-800 bg-slate-900 p-5">
      <h2 className="text-xl font-semibold">Nhập danh sách chuyến bay</h2><p className="mt-2 text-sm text-slate-400">Giữ nguyên tiêu đề cột của mẫu; chỉ đọc trang tính đầu tiên. Ngày YYYY-MM-DD, giờ HH:mm, múi giờ VN hoặc UTC. Tối đa 500 dòng và 2 MB. Xem trước khi nhập.</p>
      <div className="mt-4 flex flex-wrap items-center gap-3"><button onClick={downloadTemplate} className={mutedButton}>Tải mẫu CSV</button><input aria-label="Chọn danh sách chuyến bay" disabled={busy} type="file" accept=".csv,.xlsx" onChange={e=>{const file=e.target.files?.[0];if(file)void previewFile(file);e.target.value="";}} className="max-w-full"/></div>
      {(preview.length>0||importErrors.length>0)&&<div className="mt-4"><p>{preview.length} dòng hợp lệ · {importErrors.length} lỗi</p>{importErrors.length>0&&<ul className="mt-2 max-h-44 overflow-auto text-red-300">{importErrors.map((v,i)=><li key={i}>{v}</li>)}</ul>}
        {preview.length>0&&<div className="mt-3 max-h-56 overflow-auto"><table className="w-full text-left text-sm"><thead><tr><th>Chuyến bay</th><th>Khởi hành (giờ VN)</th><th>Ngày khai thác</th><th>Loại</th></tr></thead><tbody>{preview.map((r,i)=><tr key={i} className="border-t border-slate-700"><td className="p-2">{r.flight_number}</td><td>{viDate(vietnamDate(String(r.departure_at)))}</td><td>{viDate(operationalDate(String(r.departure_at)))}</td><td>{viValue(String(r.flight_type))}</td></tr>)}</tbody></table></div>}
        <button onClick={importFlights} disabled={busy||!preview.length||!!importErrors.length} className={buttonStyle+" mt-4"}>Xác nhận nhập</button><button onClick={()=>{setPreview([]);setImportErrors([]);}} className={mutedButton+" ml-2"}>Hủy xem trước</button></div>}
    </section>}
    <section className="mt-8"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">{titles[entity]} ({rows.length})</h2><div className="flex gap-2"><input aria-label="Tìm kiếm" placeholder="Tìm kiếm bản ghi" className="rounded border border-slate-700 bg-slate-900 p-2" value={search} onChange={e=>setSearch(e.target.value)}/><button onClick={refresh} disabled={busy} className={mutedButton}>Làm mới</button></div></div>
      <div className="mt-4 overflow-x-auto rounded-xl border border-slate-800"><table className="w-full whitespace-nowrap text-left text-sm"><thead className="bg-slate-800 text-slate-300"><tr>{columns[entity].map(c=><th key={c} className="p-3">{viField(c)}</th>)}{entity==="qualifications"&&<th className="p-3">Tình trạng chứng chỉ</th>}{canEdit&&<th className="p-3">Thao tác</th>}</tr></thead><tbody>{visible.map(r=><tr key={String(r[keyOf(entity)])} className="border-t border-slate-800">{columns[entity].map(c=><td className="p-3" key={c}>{valueLabel(c,r[c])}</td>)}{entity==="qualifications"&&<td className="p-3 text-amber-300">{expiryLabel(r.certificate_expiry)}</td>}{canEdit&&<td className="p-3"><button disabled={busy} onClick={()=>beginEdit(r)} className="text-sky-400">Sửa</button></td>}</tr>)}</tbody></table>{loading?<p className="p-5 text-slate-400">Đang tải...</p>:visible.length===0&&<p className="p-5 text-slate-400">Không tìm thấy bản ghi.</p>}</div>
    </section>
  </main>;
}
