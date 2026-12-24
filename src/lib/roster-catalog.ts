// Sources: Roster_Hard_Soft_Conditions.xlsx (14 Dec 2026), later 105/15 buffer and workload decisions.
// This is a review register, not an operationally approved scheduling engine.
export const catalogRevision="2026-12-24-draft";
export type Rule={id:string;group:string;name:string;condition:string;review?:boolean};
const parse=(group:string,text:string):Rule[]=>text.trim().split("\n").map(line=>{const [id,name,condition,flag]=line.split("|");return {id,group,name,condition,review:flag==="?"};});
export const hardRules:Rule[]=[
...parse("Chu kỳ và thời gian",`
H01|Kỳ lập lịch|Từ ngày 26 tháng này đến ngày 25 tháng kế tiếp.
H02|Tuần lập lịch|Thứ Hai đến Chủ Nhật.
H03|Ngày khai thác|06:00 đến 05:59 hôm sau (giờ VN).
H04|Ngày khai thác của chuyến bay|Chuyến bay 00:00–05:59 thuộc ngày khai thác trước đó.
H05|Múi giờ|Tất cả thời điểm khai thác được quy đổi UTC+7.
H06|Qua đêm|Sử dụng đầy đủ ngày và giờ.
H07|Thời lượng ca|8 giờ theo lịch.
H08|Giới hạn giờ làm|Tối đa 48 giờ/tuần; cách phân bổ ca qua ranh giới tuần cần xác nhận. |?
H09|Nghỉ giữa hai ca|Tối thiểu 12 giờ.
H10|Ngoại lệ Chủ Nhật|LC (không phải SUP) làm Chủ Nhật 22:00–Thứ Hai 06:00 được nghỉ tối thiểu 10 giờ trước ca mới thứ Hai.
H11|Nghỉ của SUP|Tối thiểu 12 giờ, kể cả Chủ Nhật–Thứ Hai.
H12|Phạm vi ngoại lệ|Sau ngoại lệ áp dụng lại tối thiểu 12 giờ.
H13|Số ca|Tối đa một ca bắt đầu mỗi ngày dương lịch.
H14|Làm thêm|Không lập lịch OT trước; ghi nhận OT do chậm chuyến riêng.
`),
...parse("Ca làm việc",`
H15|Ca sáng|Bắt đầu 04:00–11:30.
H16|Ca chiều|Bắt đầu 12:00–16:30.
H17|Ca đêm|Bắt đầu 17:00–22:00.
H18|Nhóm luân phiên|Hai nhóm Sáng và Chiều.
H19|Nhóm Sáng|Ca thuộc loại Sáng.
H20|Nhóm Chiều|Ca thuộc loại Chiều và Đêm.
H21|Mã ca|Chỉ sử dụng mã ca hợp lệ, đang hoạt động.
H22|Giờ kết thúc|Giờ bắt đầu + 8 giờ.
`),
...parse("Chuyến bay",`
H23|Tổng chuyến trong ngày|Tính cả CLC và Non-CLC theo ngày khai thác.
H24|Thấp điểm|Dưới 75 chuyến.
H25|Trung bình|75–100 chuyến.
H26|Cao điểm|Trên 100 chuyến.
H27|Khoảng cách CLC thấp điểm|Tối thiểu 45 phút.
H28|Khoảng cách CLC trung bình|Tối thiểu 30 phút.
H29|Khoảng cách CLC cao điểm|Tối thiểu 15 phút.
H30|Khoảng cách Non-CLC|Tối thiểu 60 phút.
H31|Khoảng cách hỗn hợp|Tối thiểu 60 phút nếu một trong hai chuyến là Non-CLC.
H32|Số lần dùng khoảng cách tối thiểu|Tối đa một cặp chuyến/ngày làm việc/nhân viên; cần chốt phạm vi áp dụng.|?
H33|Chuẩn bị chuyến đầu|Tối thiểu 105 phút sau giờ bắt đầu ca (cập nhật từ 90 phút).
H34|Dự phòng cuối ca|Kết thúc chuyến cuối ít nhất 15 phút trước cuối ca (cập nhật từ 30 phút); cần chốt thời điểm kết thúc.|?
H35|Phạm vi nhiệm vụ|Mọi nhiệm vụ chuyến bay phải nằm trong ca làm việc.
`),
...parse("Năng lực và điều kiện phân công",`
H36|Trạng thái nhân viên|Chỉ phân công nhân viên đang hoạt động.
H37|Phê duyệt hãng|Yêu cầu có phê duyệt năng lực của giám sát.
H38|Chuyến phức tạp|Chỉ phân công nhân viên có thẩm quyền phù hợp.
H39|Chứng chỉ tàu bay|Chứng chỉ bắt buộc phải còn hiệu lực; chính sách chứng chỉ cần chốt.|?
H40|LC chính|Mỗi chuyến đã phân công có đúng một LC chính.
H41|Trùng phân công|Không có hai LC chính cho cùng một chuyến.
H42|Khả dụng|Không phân công trong khoảng không khả dụng đã duyệt.
H43|Ngày nghỉ|Không phân công vào ngày nghỉ đã duyệt trừ khi có thay đổi chính thức.
`),
...parse("Đào tạo",`
H44|Ca học việc|Phân mã ca cho nhân viên học việc.
H45|Chuyến của học việc|Không phân công chuyến bay cho học việc.
H46|Nhân viên đào tạo|Đi cùng LC chính đã được phân công.
H47|Hiển thị đào tạo|LC chính: X; người đào tạo: (X).
H48|Giới hạn chuyến đào tạo|Tối đa 4 chuyến/ngày làm việc.
H49|Khoảng cách đào tạo|Tối thiểu 60 phút.
H50|Chuẩn bị đào tạo|Bản đăng ký: tối thiểu 90 phút; cần chốt áp dụng 105 phút hay giữ riêng.|?
H51|Nhiệm vụ đào tạo|Nằm trong ca làm việc.
H52|Tải công việc|Không tính người đào tạo vào tải LC chính.
H53|Đổi ngày nghỉ|Không cho phép học việc hoặc nhân viên đào tạo đổi ngày nghỉ.
`),
...parse("Độ phủ nhân sự",`
H54|Độ phủ SUP|Ít nhất một SUP cho mỗi ca khai thác bắt buộc.
H55|SUP buổi sáng|Hai SUP; cần xác nhận lại.|?
H56|SUP buổi chiều|Một SUP, 14:00–22:00; cần xác nhận lại.|?
H57|SUP buổi đêm|Một SUP, 22:00–06:00; cần xác nhận lại.|?
H58|SUP dự phòng|Chỉ khi LC đủ năng lực không thể đảm nhận.
H59|Giới hạn chuyến SUP|Tối đa hai chuyến; chưa chốt kỳ tính.|?
H60|Năng lực SUP|Đáp ứng cùng điều kiện năng lực chuyến bay.
H61|Nhân sự đêm|Ít nhất hai người đủ điều kiện 22:00–06:00; cần chốt thành phần.|?
H62|Độ phủ đêm Chủ Nhật|Không giảm dưới mức cần thiết để luân phiên.
H63|SUP nghỉ|Tối đa một SUP nghỉ/ngày.
`),
...parse("Yêu cầu và ngày nghỉ",`
H64|Bảo vệ ngày nghỉ|Chặn các ngày nghỉ đã duyệt trong phân công tự động và thủ công.
H65|Đổi ngày nghỉ|Hai nhân viên cùng xác nhận.
H66|Duyệt yêu cầu|SUP phê duyệt trước khi yêu cầu có hiệu lực.
H67|Kiểm tra đổi|Cả hai nhân viên phải đáp ứng nghỉ và giờ làm.
H68|Độ phủ khi đổi|Giữ độ phủ SUP và nhân sự đêm.
H69|Phạm vi đổi|Chỉ trong tuần được chỉ định.
H70|Hạn gửi yêu cầu|Ít nhất hai ngày trước; ngoại lệ khẩn cấp chưa chốt.|?
H71|Quyền lợi ngày nghỉ|Tính theo kỳ 26–25; chi tiết đối chiếu P01–P03.|?
`),
...parse("Hệ thống và phát hành",`
H72|Kiến trúc|Một website với các phần liên kết.
H73|Dữ liệu|Một cơ sở dữ liệu tập trung.
H74|Truy cập|Phân quyền theo vai trò.
H75|Điều chỉnh thủ công|Tuân thủ cùng điều kiện cứng như tự động.
H76|Chuyến chưa phân công|Hiển thị rõ ràng.
H77|Giải thích xung đột|Nêu lý do không thể phân công.
H78|Duyệt phát hành|SUP có thẩm quyền duyệt.
H79|Kiểm tra phát hành|Vi phạm điều kiện cứng chặn phát hành thông thường.
H80|Phiên bản lịch|Giữ lịch đã phát hành trước đó.
H81|Nhật ký|Lưu điều chỉnh thủ công, phê duyệt và phát hành.
H82|Kiểm tra dữ liệu nhập|Xử lý dữ liệu bắt buộc không hợp lệ trước khi phân công.
`)];
export const softRules:Rule[]=[
...parse("Ca làm việc",`
S01|Luân phiên tuần|Luân phiên nhóm Sáng và Chiều hằng tuần.
S02|Ổn định nhóm|Giữ cùng nhóm trong tuần; có thể điều chỉnh cá nhân.
S03|Chuyển ca|Chuyển dần từ đêm sang sáng, tuân thủ nghỉ.
S04|Giờ bắt đầu SUP sáng|Chọn mã ca theo nhu cầu phủ.
S05|Mã ca nhân viên|Tối ưu theo chuyến bay và khả dụng.
S06|Nguyện vọng tuần|Ưu tiên yêu cầu 2–3 ngày nếu khả thi.
S07|Phân bổ nhân viên|Trộn CLC và Non-CLC, không chia nhóm cố định theo hãng.
S08|Phân bố ca|Theo nhu cầu nhân sự.
S09|Ngày làm việc|Thông thường 6 ngày/tuần trong giới hạn giờ làm và nghỉ.
`),
...parse("Chuyến bay",`
S10|Khoảng cách ưu tiên thấp điểm|60 phút mặc định; không thấp hơn 45 phút.
S11|Khoảng cách ưu tiên trung bình|45 phút mặc định; không thấp hơn 30 phút.
S12|Khoảng cách ưu tiên cao điểm|30 phút mặc định; không thấp hơn 15 phút.
S13|Khoảng cách ưu tiên Non-CLC|75 phút mặc định; không thấp hơn 60 phút.
S14|Cửa sổ mật độ|60 phút liên tục.
S15|Mật độ thấp điểm|Ưu tiên tối đa 2 chuyến CLC/cửa sổ.
S16|Mật độ trung bình|Ưu tiên tối đa 3 chuyến CLC/cửa sổ.
S17|Mật độ cao điểm|Ưu tiên tối đa 3 chuyến CLC/cửa sổ.
S18|Phân bố chuyến|Dàn đều trong ca.
S19|Mục tiêu khoảng cách|Tự tính theo tải và thời gian khả dụng.
S20|Độ đều khoảng cách|Hạn chế chênh lệch quá lớn; cần xác nhận.|?
S21|Công bằng|Cân bằng tải giữa LC tương đương.
S22|Mục tiêu số chuyến|Làm tròn lên tổng chuyến / LC đủ năng lực được phân công; không dùng giới hạn cố định.
S23|Cơ hội ăn|Ưu tiên khoảng trống 30–45 phút; cần chốt yêu cầu bắt buộc.|?
`),
...parse("Đào tạo và độ phủ",`
S24|Mục tiêu đào tạo|3–4 chuyến/ngày, có thể ít hơn.
S25|Tải SUP|Giảm tối đa phân công dự phòng trong giới hạn cứng.
S26|Độ phủ chuyến|Tối đa hóa số chuyến đã phân công.
S27|Tối ưu phối hợp|Chọn mã ca và chuyến bay đồng thời.
`),
...parse("Ngày nghỉ",`
S28|Luân phiên ngày nghỉ tháng|Tiến một thứ mỗi kỳ, ví dụ thứ Bảy → Chủ Nhật.
S29|Ngày nghỉ cố định|Giữ thứ đã chỉ định trong kỳ, trừ thay đổi được duyệt.
S30|Phân bổ ban đầu|Chỉ định thứ nghỉ.
S31|Nghỉ liên tiếp|Ưu tiên không quá hai ngày liên tiếp.
S32|Chuyển kỳ|Duy trì thời gian nghỉ và phân bố hợp lý qua ranh giới kỳ.
S33|Phân bố ngày nghỉ|Cân bằng nhân lực, không có giới hạn chung số người nghỉ/ngày.
S34|Luân phiên nghỉ SUP|Thay đổi thứ nghỉ nhưng giữ đủ độ phủ.
S35|Yêu cầu ngày nghỉ|Đáp ứng khi khả thi.
S36|Đổi ca|Đáp ứng yêu cầu đổi hợp lệ.
`),
...parse("Tối ưu và phiên bản",`
S37|Điểm phạt chuẩn hóa|So sánh giữa các lịch khả thi.
S38|Trọng số mật độ|35% đề xuất.
S39|Trọng số phân bố|25% đề xuất.
S40|Trọng số công bằng|20% đề xuất.
S41|Trọng số khoảng cách ưu tiên|15% đề xuất.
S42|Trọng số linh hoạt giờ ăn|5% đề xuất.
S43|Ổn định lịch|Hạn chế thay đổi không cần thiết.
S44|Khóa phân công|Giữ phân công đã khóa; cho phép mở khóa có thẩm quyền.
S45|Chọn lịch|Điểm phạt thấp nhất khi các mục tiêu ưu tiên cao hơn tương đương.
`)];
export const pendingRules:Rule[]=parse("Quyết định cần chốt",`
P01|Số ngày nghỉ|Số Chủ Nhật trong kỳ 26–25? Đã định hướng theo số Chủ Nhật; cần xác nhận ranh giới kỳ.
P02|Thừa số lần xuất hiện của thứ nghỉ|Nếu số lần xuất hiện vượt quyền lợi, bỏ ngày nào? Đã thống nhất giới hạn số ngày, cần cách chọn ngày.
P03|Thiếu số lần xuất hiện của thứ nghỉ|Phân bổ ngày nghỉ bổ sung như thế nào?
P04|Khoảng ăn|Bắt buộc 30 phút hay ưu tiên linh hoạt? Cần kiểm tra quy định áp dụng.
P05|Kết thúc xử lý chuyến|Dùng thời điểm nào để xác định kết thúc?
P06|Giới hạn chuyến SUP|Hai chuyến mỗi ca, ngày dương lịch hay ngày khai thác?
P07|Nhân sự đêm|Hai người tối thiểu có bao gồm SUP không?
P08|Nhân sự đào tạo đêm|Có tính nhân viên đào tạo, học việc không?
P09|Giờ làm tuần|Phân bổ số giờ ca qua đêm ở ranh giới tuần như thế nào?
P10|Chứng chỉ|Phê duyệt của SUP có thay thế yêu cầu chứng chỉ không?
P11|Phục hồi sau khoảng cách ngắn|Có bắt buộc khoảng phục hồi sau cặp chuyến sát nhau không?
P12|Số người đào tạo|Tối đa bao nhiêu người đào tạo đi cùng một LC chính?
P13|Phạm vi khoảng cách tối thiểu|Một lần cho mọi loại chuyến hay mỗi loại khoảng cách?
P14|Nhóm Chiều|Có thể thay mã Chiều và Đêm trong cùng tuần không?
P15|Hạn gửi yêu cầu|Ngoại lệ khẩn cấp được phép như thế nào?
P16|Độ phủ SUP|Xác nhận hai sáng, một chiều, một đêm.
P17|Ngày làm liên tiếp|Tối đa bao nhiêu ngày liên tiếp?
P18|Tuân thủ quy định|Kiểm tra giờ làm, OT, nghỉ giữa ca, ăn và nghỉ hằng tuần.
P19|Chênh lệch khoảng cách|Có giữ mục tiêu tối ưu độ đều khoảng cách không?
P20|Phát hành thiếu chuyến|Có cho phép phát hành với chuyến chưa phân công theo quy trình báo cáo/duyệt riêng không?
P21|Chuẩn bị của nhân viên đào tạo|Áp dụng 105 phút hay giữ 90 phút riêng cho đào tạo?
P22|Phân quyền giám sát|Ánh xạ người phụ trách từng nhân viên để duyệt đổi đúng hai SUP.
P23|Dữ liệu thử nghiệm|Cách đánh dấu và loại dữ liệu TEST khỏi lịch thật; chưa được đưa vào vận hành.
`);
