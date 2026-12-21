# academy_management — 작업 규칙

학원/교습소 운영 프로그램 프로젝트.

## 기술 스택
- 프레임워크: Next.js (예정)
- 로그인/DB: Supabase
- 소스 관리: GitHub
- 배포/확인: Vercel

## 개발 환경 제약
- 회사 PC: 프로그램 설치 제한. **Git은 설치하지 않는다** (사용자 결정, 2026-12-20).
- Node.js LTS는 설치됨.
- GitHub 접속은 회사 네트워크에서 차단될 때가 있음 (2026-12-20 한때 차단 → #012에서 접속 가능 확인).
  GitHub 업로드는 사용자가 지시할 때만 `npm run push -- "메시지"`(isomorphic-git, `scripts/push-to-github.mjs`)로 한다.
  토큰은 Windows 사용자 환경변수 `GITHUB_TOKEN`으로만 받는다 (채팅으로 받지 않음).
- 이 세션의 PATH에 Node가 없을 수 있음 → `C:\Program Files\nodejs`를 PATH 앞에 붙여 실행.
- GitHub 저장소: https://github.com/jhyun11230-cpu/academy_management.git (main 브랜치)
- PowerShell에서 npm/npx는 `npm.cmd`, `npx.cmd`로 실행 (ps1 실행 정책 회피).
- 원격 도구(Claude)로는 사용자 PC에서 명령 실행 불가, `.env*`·`.vscode` 쓰기 불가 → 빌드·업로드 명령은 사용자가 VS Code 터미널에서 실행

## 개발 순서 (사용자 결정, 2026-12-20)
1. **화면(UI) 먼저** — 임시(샘플) 데이터로 화면을 만들고 확인한다.
2. 화면에 맞춰 **Supabase DB 구성** → 임시 데이터를 실제 DB로 교체한다.
3. **로그인은 제일 마지막.** → 2026-12-21 구현 완료 (Supabase Auth 이메일·비밀번호, 계정은 대시보드에서 수동 생성, 가입 비활성화)

## 현재 구조 메모
- 화면: `src/app/*/XxxView.tsx` (클라이언트), `page.tsx`는 `BrowserPage`로 감싸는 서버 래퍼
- 데이터: `src/lib/store.tsx` 한 곳에서 관리. 연결 정보가 있으면 Supabase(`src/lib/db.ts`, `src/lib/supabase.ts`), 없으면 localStorage
- DB 표 설계: `docs/supabase_schema.sql` (원생↔반은 `class_students` 연결표). 여러 번 실행해도 안전, 표 추가 시 이 파일에 이어 씀
- RLS: 로그인한 사람(authenticated)만 전체 허용, anon 차단. 역할 구분(원장/강사)은 아직 없음
- 로그인: `src/lib/auth.tsx`(상태), `src/components/AuthGate.tsx`(로그인 화면). Supabase 연결 정보가 없으면 로그인 없이 localStorage 모드
- 메뉴: `src/lib/menus.ts`. 상담(`/consultations`), 학생별 수납(`/payments-by-student`, 계산은 `src/lib/billing.ts`), 관리자(`/admin`, `app_settings` 표의 key='main' JSON), 수업일지(`src/app/classes/ClassDetail.tsx`)
- 상담 AI 요약: 받아쓰기는 브라우저 Web Speech API(`src/lib/dictation.ts`, Claude API는 음성 입력 미지원), 요약은 서버 `src/app/api/summarize-consultation/route.ts`에서 Claude API 직접 호출(fetch, SDK 미사용).
  수업일지 가정 알림문 자동생성은 `src/app/api/generate-parent-notice/route.ts`. 공통 도구(로그인 확인·Claude 호출) `src/lib/server/claude.ts`. 2026-12-21 기준 API 키 미등록(Max 크레딧 7일 대기). 서버 전용 환경변수 `ANTHROPIC_API_KEY`(+선택 `ANTHROPIC_MODEL`), 로그인 토큰 확인
- 결제선생: API 키 미발급. 키는 절대 app_settings에 넣지 않고 서버 전용 환경변수로. 발송은 서버(Route Handler)에서 해야 함
- 데이터 구조: `src/lib/types.ts` (Supabase 테이블 설계 기준)
- Next.js 16.5 + cacheComponents: 코드 작성 전 `node_modules/next/dist/docs/` 확인

## Supabase
- 필요한 정보: Project URL, Publishable key → `.env.local`에 저장 (Git 제외)
- Secret key·DB 비밀번호는 받지 않는다. 테이블 생성 SQL은 사용자가 SQL Editor에 붙여넣는다.

## 문서 관리 규칙 (매 작업마다 반드시 지킬 것)
1. **docs/prompts.md** — 사용자가 내린 개발 지시(프롬프트)를 날짜·번호와 함께 원문 그대로 기록하고, 수행한 작업을 간단히 요약한다.
2. **docs/lecture_script.md** — 사용자의 질문과 개발 과정을 나중에 다른 사람에게 설명할 강의 스크립트로 정리한다.
   - 대상: 교습소 운영자, 학원 운영자 (개발 비전공자)
   - 전문 용어는 쉬운 말과 비유로 풀어 설명한다.
   - 각 단계는 "왜 하는가 → 무엇을 하는가 → 결과 확인" 순서로 쓴다.
