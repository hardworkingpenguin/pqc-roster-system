export const requestTypes = {
  annual_leave:"Nghỉ phép", personal_leave:"Nghỉ việc riêng", off_day_swap:"Đổi ngày nghỉ",
  shift_swap:"Đổi ca làm việc", preferred_shift:"Đăng ký ca mong muốn", other:"Yêu cầu khác"
} as const;
export const requestStatuses = {pending:"Chờ xử lý",approved:"Đã duyệt",rejected:"Từ chối",cancelled:"Đã hủy"} as const;
export const eventLabels = {submitted:"Gửi yêu cầu",partner_confirmed:"Đồng ý đổi",partner_declined:"Không đồng ý đổi",approved:"Phê duyệt",rejected:"Từ chối",cancelled:"Hủy yêu cầu"} as const;
export type RequestKind=keyof typeof requestTypes;
export type RequestStatus=keyof typeof requestStatuses;
export type RequestEvent={id:string;actor_id:string;actor_staff_id:string|null;actor_role:string;action:keyof typeof eventLabels;note:string;created_at:string};
export type RosterRequest={id:string;staff_id:string;request_type:RequestKind;start_date:string;end_date:string;partner_staff_id:string|null;partner_date:string|null;shift_code:string|null;reason:string;status:RequestStatus;partner_confirmed:boolean;approval_count:number;created_by:string;created_at:string;updated_at:string;roster_request_events:RequestEvent[]};
export const isSwap=(kind:string)=>kind==="off_day_swap"||kind==="shift_swap";
