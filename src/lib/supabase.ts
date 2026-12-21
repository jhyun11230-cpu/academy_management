import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Supabase 연결 정보는 .env.local(내 PC) 또는 Vercel 환경변수에서 읽습니다.
// NEXT_PUBLIC_ 이름은 빌드할 때 프로그램 안에 그대로 들어가므로, 반드시 이렇게 직접 적어야 합니다.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

/**
 * 연결 정보가 둘 다 있으면 Supabase 연결, 없으면 null (→ 브라우저 저장으로 동작, 로그인 없음)
 * 로그인 상태는 이 브라우저에 기억해 두어(persistSession) 새로고침해도 유지됩니다.
 */
export const supabase: SupabaseClient | null =
  url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } }) : null;
