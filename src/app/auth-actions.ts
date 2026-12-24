"use server";

import { configured, supabaseServer } from "@/lib/supabase";
import { redirect } from "next/navigation";

export async function login(_previous: string, data: FormData): Promise<string> {
  if (!configured()) return "Vui lòng thiết lập kết nối Supabase trước.";
  const email = String(data.get("email") ?? "").trim();
  const password = String(data.get("password") ?? "");
  if (!email || !password) return "Vui lòng nhập email và mật khẩu.";
  const db = await supabaseServer();
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) return "Không thể đăng nhập. Kiểm tra thông tin hoặc liên hệ quản trị viên.";
  redirect("/");
}

export async function logout() {
  if (configured()) {
    const db = await supabaseServer();
    await db.auth.signOut();
  }
  redirect("/");
}
