import type {DraftResult} from "./roster-integrated";
const vn=(m:number)=>new Date(m*60000).toISOString().slice(0,16).replace("T"," ");
export async function buildDraftWorkbook(d:DraftResult){
 const {default:ExcelJS}=await import("exceljs");
 const w=new ExcelJS.Workbook();
 const add=(name:string,headers:string[],rows:(string|number|null)[][])=>{
  const s=w.addWorksheet(name,{views:[{state:"frozen",ySplit:2}]});
  s.addRow(["BẢN NHÁP THỬ NGHIỆM — KHÔNG PHÁT HÀNH KHAI THÁC"]);s.addRow(headers);
  for(const r of rows)s.addRow(r);
  s.getRow(1).font={bold:true,color:{argb:"FFB91C1C"}};s.getRow(2).font={bold:true,color:{argb:"FFFFFFFF"}};s.getRow(2).fill={type:"pattern",pattern:"solid",fgColor:{argb:"FF1E3A5F"}};
  s.columns.forEach((c,i)=>{c.width=Math.min(48,Math.max(13,(headers[i]?.length??13)+2));});
  if(headers.length>0)s.autoFilter={from:{row:2,column:1},to:{row:2,column:headers.length}};
  return s;
 };
 const p=d.data;
 add("Thông tin",["Thuộc tính","Giá trị"],[["Kỳ",p.start+" – "+p.end],["Nguồn",p.source==="demo"?"Dữ liệu mẫu":"Nhân viên đã chọn"],["Điều kiện",p.ruleVersion],["Phương án",d.chosen],["Vi phạm cứng",d.validation.counts.hard],["Ngày thiếu độ phủ",d.validation.coverageDays],["Chuyến chưa xếp",d.flights?.unassigned??null],["Phát hành","KHÔNG"],["Lưu ý","Giờ khởi hành là mốc đại diện; chưa xác minh nhiệm vụ thực tế."]]);
 const roster=add("Bảng ca",["Mã nhân viên","Họ tên",...p.dates,"Giờ","OFF"],p.rows.map(r=>[r.staff.staff_id,r.staff.full_name,...r.cells.map(c=>c.code),r.hours,r.offCount]));
 roster.views=[{state:"frozen",xSplit:2,ySplit:2}];roster.getColumn(2).width=28;
 p.rows.forEach((r,i)=>r.cells.forEach((c,j)=>{const color=c.kind==="gap"?"FFFECACA":c.kind==="hold"?"FFFDE68A":c.kind==="leave"?"FFBBF7D0":c.kind==="off"?"FFE2E8F0":c.category==="Morning"?"FFBAE6FD":c.category==="Evening"?"FFFED7AA":"FFDDD6FE";roster.getCell(i+3,j+3).fill={type:"pattern",pattern:"solid",fgColor:{argb:color}};}));
 add("Độ phủ",["Ngày","SUP sáng","SUP 14h","SUP 22h","22h–06h","SUP OFF","Chưa xếp"],p.days.map(r=>[r.date,r.morning,r.evening,r.night,r.overnight,r.supOff,r.gaps]));
 if(d.flights)add("Phân chuyến",["Ngày khai thác","Chuyến","Hãng","Tàu bay","Khởi hành VN","Loại","Mã nhân viên","Tên","Ca","Bắt đầu VN","Kết thúc VN","Ghi chú"],d.flights.assignments.map(a=>[a.flight.operational_date,a.flight.flight_number,a.flight.airline_code,a.flight.aircraft_code,vn(Date.parse(a.flight.departure_at)/60000+420),a.flight.flight_type,a.staffId,a.staffName,a.shiftCode,a.shiftStart===null?null:vn(a.shiftStart),a.shiftEnd===null?null:vn(a.shiftEnd),a.reason]));
 add("Xung đột",["Mức","Điều kiện","Ngày","Nhân viên","Chuyến","Nội dung","Gợi ý"],d.validation.findings.map(f=>[{hard:"Vi phạm cứng",coverage:"Độ phủ",unassigned:"Chưa xếp",soft:"Lệch ưu tiên",pending:"Chưa xác nhận"}[f.severity],f.rule,f.date,f.staffId,f.flight,f.detail,f.action]));
 add("So sánh",["Phương án","Vi phạm cứng","Thiếu độ phủ","Chuyến thiếu","Ô chưa xếp","SUP","Ca khác nhóm","Mật độ","Phân bố","Công bằng","Khoảng cách","Giờ ăn (đại diện)","Điểm tổng"],d.comparison.map(c=>[c.strategy,c.hard,c.coverage,c.unassigned,c.cells,c.supervisor,c.batch,c.penalties?.density??null,c.penalties?.distribution??null,c.penalties?.fairness??null,c.penalties?.interval??null,c.penalties?.meal??null,c.penalties?.weighted??null]));
 add("Khóa",["Loại","Mã","Ngày","Giá trị"],[...d.locks.shifts.map(l=>["Ca",l.staffId,l.date,l.code]),...d.locks.flights.map(l=>["Chuyến",l.flightId,"",l.staffId??"Chưa xếp"])]);
 return w;
}
export async function exportDraft(d:DraftResult){
 const w=await buildDraftWorkbook(d),p=d.data;
 const bytes=await w.xlsx.writeBuffer();const blob=new Blob([new Uint8Array(bytes)],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="PQC-NHAP-THU-NGHIEM-"+p.start+".xlsx";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
