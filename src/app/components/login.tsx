"use client";
import { useActionState } from "react";
import { login } from "../auth-actions";

export default function Login() {
  const [error, action, pending] = useActionState(login, "");
  return <main className="min-h-screen grid place-items-center p-6 bg-slate-950">
    <section className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8">
      <div className="text-sky-400 text-sm font-semibold tracking-widest">PQC · OPERATIONS</div>
      <h1 className="mt-3 text-3xl font-bold">Roster Management</h1>
      <p className="mt-2 text-slate-400">Sign in with your authorized company account.</p>
      <form action={action} className="mt-8 grid gap-4">
        <label>Email<input required name="email" type="email" autoComplete="username" className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label>
        <label>Password<input required name="password" type="password" autoComplete="current-password" className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label>
        {error && <p role="alert" className="text-red-400">{error}</p>}
        <button disabled={pending} className="rounded-lg bg-sky-600 py-3 font-medium disabled:opacity-50">{pending ? "Signing in..." : "Sign in"}</button>
      </form>
    </section>
  </main>;
}
