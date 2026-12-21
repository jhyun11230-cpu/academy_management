"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { Button, inputCls } from "./ui";

/** 로그인한 사람에게만 프로그램(children)을 보여 주는 문 */
export function AuthGate({ children }: { children: ReactNode }) {
  const { state } = useAuth();

  if (state === "checking") {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-400">
        로그인 확인 중…
      </div>
    );
  }
  if (state === "signed-out") return <LoginScreen />;
  return children;
}

function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("이메일과 비밀번호를 입력해 주세요.");
      return;
    }
    setBusy(true);
    setError("");
    const err = await signIn(email, password);
    setBusy(false);
    if (err) setError(err);
    // 성공하면 로그인 상태가 바뀌면서 자동으로 프로그램 화면이 열립니다
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-xl font-bold text-white">학</span>
          <div>
            <h1 className="text-xl font-bold text-slate-900">학원 운영 프로그램</h1>
            <p className="mt-1 text-sm text-slate-500">등록된 계정으로 로그인해 주세요.</p>
          </div>
        </div>
        <form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">이메일</span>
            <input
              type="email"
              autoComplete="username"
              className={inputCls}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoFocus
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">비밀번호</span>
            <input
              type="password"
              autoComplete="current-password"
              className={inputCls}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "로그인 중…" : "로그인"}
          </Button>
        </form>
        <p className="mt-4 text-center text-xs text-slate-400">
          계정은 원장님이 Supabase 관리 화면에서 만들어 드립니다.
          <br />
          비밀번호를 잊었다면 원장님께 재설정을 요청해 주세요.
        </p>
      </div>
    </div>
  );
}
