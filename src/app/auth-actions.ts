"use server";

import { configured, supabaseServer } from "@/lib/supabase";
import { redirect } from "next/navigation";

export async function login(_previous: string, data: FormData): Promise<string> {
  if (!configured()) return "Set up the Supabase connection first.";
  const email = String(data.get("email") ?? "").trim();
  const password = String(data.get("password") ?? "");
  if (!email || !password) return "Enter email and password.";
  const db = await supabaseServer();
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) return "Unable to sign in. Check your credentials or contact your administrator.";
  redirect("/");
}

export async function logout() {
  if (configured()) {
    const db = await supabaseServer();
    await db.auth.signOut();
  }
  redirect("/");
}
