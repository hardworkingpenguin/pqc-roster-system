export const fields=[
 {key:"gap_easy",label:"Thấp điểm",group:"Khoảng cách ưu tiên (phút)",min:45,max:480,default:60},
 {key:"gap_medium",label:"Trung bình",group:"Khoảng cách ưu tiên (phút)",min:30,max:480,default:45},
 {key:"gap_peak",label:"Cao điểm",group:"Khoảng cách ưu tiên (phút)",min:15,max:480,default:30},
 {key:"gap_non_clc",label:"Non-CLC",group:"Khoảng cách ưu tiên (phút)",min:60,max:480,default:75},
 {key:"density_easy",label:"Thấp điểm",group:"Mật độ ưu tiên (CLC/60 phút)",min:1,max:60,default:2},
 {key:"density_medium",label:"Trung bình",group:"Mật độ ưu tiên (CLC/60 phút)",min:1,max:60,default:3},
 {key:"density_peak",label:"Cao điểm",group:"Mật độ ưu tiên (CLC/60 phút)",min:1,max:60,default:3},
 {key:"weight_density",label:"Mật độ",group:"Trọng số tối ưu (%)",min:0,max:100,default:35},
 {key:"weight_distribution",label:"Phân bố",group:"Trọng số tối ưu (%)",min:0,max:100,default:25},
 {key:"weight_fairness",label:"Công bằng",group:"Trọng số tối ưu (%)",min:0,max:100,default:20},
 {key:"weight_interval",label:"Khoảng cách ưu tiên",group:"Trọng số tối ưu (%)",min:0,max:100,default:15},
 {key:"weight_meal",label:"Linh hoạt giờ ăn",group:"Trọng số tối ưu (%)",min:0,max:100,default:5}
] as const;
export type SettingsKey=typeof fields[number]["key"];
export type Settings=Record<SettingsKey,number>;
export const defaults=Object.fromEntries(fields.map(f=>[f.key,f.default])) as Settings;
export type RuleVersion={version:number;catalog_revision:string;settings:Settings;review_notes:Record<string,string>;reason:string;created_by:string|null;created_at:string};
export function validateSettings(value:unknown):Settings {
 if(!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).length!==fields.length)throw new Error("Cấu hình không hợp lệ.");
 const x=value as Record<string,unknown>;
 const out={} as Settings;
 for(const f of fields){const v=x[f.key];if(typeof v!=="number"||!Number.isInteger(v)||v<f.min||v>f.max)throw new Error(f.label+": cần số nguyên từ "+f.min+" đến "+f.max+".");out[f.key]=v;}
 if(fields.filter(f=>f.key.startsWith("weight_")).reduce((t,f)=>t+out[f.key],0)!==100)throw new Error("Tổng trọng số phải bằng 100%.");
 return out;
}
