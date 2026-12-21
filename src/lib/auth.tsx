"use client";

// 로그인 상태 관리
// - Supabase를 쓸 때: 로그인한 사람만 프로그램을 볼 수 있고, DB도 로그인한 사람만 읽고 쓸 수 있습니다(SQL의 접근 규칙).
// - Supabase 연결 정보가 없을 때(브라우저 저장 모드): 로그인 없이 바로 사용합니다.

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";

type AuthState = "checking" | "signed-in" | "signed-out";

interface AuthValue {
  state: AuthState;
  user: User | null;
  /** 로그인 기능 사용 여부 (Supabase 연결 시에만) */
  enabled: boolean;
  signIn(email: string, password: string): Promise<string | null>;
  signOut(): Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function useAuth(): AuthValue {
  const v = useContext(AuthContext);
  if (!v) throw new Error("useAuth는 AuthProvider 안에서만 사용할 수 있습니다.");
  return v;
}

/** Supabase 오류 메시지를 쉬운 한국어로 */
function koreanError(message: string): string {
  if (/invalid login credentials/i.test(message)) return "이메일 또는 비밀번호가 올바르지 않습니다.";
  if (/email not confirmed/i.test(message)) return "이메일 인증이 끝나지 않은 계정입니다. Supabase에서 계정을 확인해 주세요.";
  if (/too many|rate limit/i.test(message)) return "로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.";
  if (/fetch|network/i.test(message)) return "서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.";
  return `로그인하지 못했습니다. (${message})`;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(supabase ? "checking" : "signed-in");
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    if (!supabase) return;
    // 저장된 로그인 확인
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setState(data.session ? "signed-in" : "signed-out");
    });
    // 로그인·로그아웃·만료를 계속 지켜봄
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setState(session ? "signed-in" : "signed-out");
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      state,
      user,
      enabled: !!supabase,
      async signIn(email, password) {
        if (!supabase) return null;
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        return error ? koreanError(error.message) : null;
      },
      async signOut() {
        await supabase?.auth.signOut();
      },
    }),
    [state, user],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
