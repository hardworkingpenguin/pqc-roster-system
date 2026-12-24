import { viField } from "./vi";
export const positions = ["LC", "SUP"] as const;
export const classifications = ["Qualified", "Training", "Apprentice"] as const;
export const batches = ["Morning", "Evening"] as const;
export const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export type Employee = {
  staff_id: string;
  full_name: string;
  position: string;
  classification: string;
  batch: string;
  off_day: string;
  sgr_code: string;
  acv_code: string;
  active: boolean;
};
export function validateEmployee(input: unknown): Employee {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Dữ liệu nhân viên không hợp lệ.");
  const data = input as Record<string, unknown>;
  const read = (name: string, max = 100, required = true) => {
    const value = data[name] ?? "";
    if (typeof value !== "string" || value.trim().length > max || (required && !value.trim())) throw new Error("Không hợp lệ: " + viField(name) + ".");
    return value.trim();
  };
  const staff_id = read("staff_id", 32).toUpperCase();
  const full_name = read("full_name");
  const position = read("position");
  const classification = read("classification");
  const batch = read("batch");
  const off_day = read("off_day");
  if (!positions.some(x => x === position) || !classifications.some(x => x === classification) ||
      !batches.some(x => x === batch) || !days.some(x => x === off_day)) throw new Error("Chọn thông tin nhân viên hợp lệ.");
  if (typeof data.active !== "boolean") throw new Error("Trạng thái nhân viên không hợp lệ.");
  return {staff_id, full_name, position, classification, batch, off_day, sgr_code: read("sgr_code", 32, false), acv_code: read("acv_code", 32, false), active: data.active};
}
