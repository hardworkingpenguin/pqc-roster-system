// Display labels only. Never store these translations instead of the original codes.
const values: Record<string,string> = {
  admin:"Quản trị viên", supervisor:"Giám sát", employee:"Nhân viên",
  LC:"LC", SUP:"SUP", Qualified:"Đủ năng lực", Training:"Đang đào tạo", Apprentice:"Học việc",
  Morning:"Sáng", Evening:"Chiều", Night:"Đêm",
  Monday:"Thứ Hai", Tuesday:"Thứ Ba", Wednesday:"Thứ Tư", Thursday:"Thứ Năm",
  Friday:"Thứ Sáu", Saturday:"Thứ Bảy", Sunday:"Chủ Nhật",
  Scheduled:"Theo lịch", Cancelled:"Đã hủy", Easy:"Thấp điểm", Intermediate:"Trung bình", Peak:"Cao điểm",
  VN:"Giờ Việt Nam (UTC+7)", UTC:"UTC", "Non-CLC":"Non-CLC", CLC:"CLC"
};
export const viValue = (value:string) => values[value] ?? value;
const labels: Record<string,string> = {
  id:"Mã bản ghi", code:"Mã", name:"Tên", active:"Hoạt động", staff_id:"Mã nhân viên",
  full_name:"Họ và tên", position:"Chức danh", classification:"Phân loại", batch:"Nhóm ca ban đầu",
  off_day:"Ngày nghỉ hằng tuần", sgr_code:"Mã SGR", acv_code:"Mã ACV",
  airline_code:"Hãng hàng không", aircraft_code:"Loại tàu bay", authorized:"Được giám sát phê duyệt",
  complex_authorized:"Được phép xử lý chuyến bay phức tạp", certificate_expiry:"Ngày hết hạn chứng chỉ",
  notes:"Ghi chú", start_time:"Giờ bắt đầu", end_time:"Giờ kết thúc", next_day:"Sang ngày hôm sau",
  category:"Loại ca", flight_number:"Số hiệu chuyến bay", origin:"Sân bay đi", destination:"Sân bay đến",
  flight_type:"Loại chuyến bay", departure_at:"Giờ khởi hành (VN)", operational_date:"Ngày khai thác",
  complex:"Chuyến bay phức tạp", status:"Trạng thái", date:"Ngày", time:"Giờ", timezone:"Múi giờ"
};
export const viField = (key:string) => labels[key] ?? key;
export function viDate(value:string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}:\d{2}))?$/.exec(value);
  return m ? m[3]+"/"+m[2]+"/"+m[1]+(m[4]?" "+m[4]:"") : value;
}
