-- ============================================================
-- 학원관리 프로그램 · Supabase 테이블 만들기
-- 사용법: Supabase 대시보드 → SQL Editor → New query → 이 파일 전체 붙여넣기 → Run
-- 여러 번 실행해도 안전합니다 (이미 있는 테이블은 건너뜀, 새로 추가된 표·칸만 만들어짐).
-- 2차 추가 (2026-12-21): 상담(consultations), 수업일지(lesson_logs), 관리자 설정(app_settings), 원생 수납일(pay_day)
-- 데이터 구조 기준: src/lib/types.ts
-- ============================================================

-- 강사
create table if not exists public.teachers (
  id          text primary key,
  name        text not null default '',
  subject     text not null default '',
  phone       text not null default '',
  hired_at    date,
  memo        text not null default '',
  created_at  timestamptz not null default now()
);

-- 반(수업)
create table if not exists public.classes (
  id          text primary key,
  name        text not null default '',
  subject     text not null default '',
  teacher_id  text references public.teachers(id) on delete set null,
  days        text[] not null default '{}',
  start_time  text not null default '',
  end_time    text not null default '',
  fee         integer not null default 0,
  memo        text not null default '',
  created_at  timestamptz not null default now()
);

-- 원생
create table if not exists public.students (
  id            text primary key,
  name          text not null default '',
  grade         text not null default '',
  school        text not null default '',
  phone         text not null default '',
  parent_name   text not null default '',
  parent_phone  text not null default '',
  status        text not null default '재원' check (status in ('재원', '휴원', '퇴원')),
  enrolled_at   date,
  memo          text not null default '',
  created_at    timestamptz not null default now()
);

-- 수강 등록 (어떤 원생이 어떤 반을 듣는지)
create table if not exists public.class_students (
  class_id    text not null references public.classes(id) on delete cascade,
  student_id  text not null references public.students(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (class_id, student_id)
);

-- 출결 (날짜 + 반 + 원생 하나당 1건)
create table if not exists public.attendance (
  id          text primary key,
  date        date not null,
  class_id    text not null references public.classes(id) on delete cascade,
  student_id  text not null references public.students(id) on delete cascade,
  status      text not null check (status in ('출석', '지각', '조퇴', '결석')),
  created_at  timestamptz not null default now(),
  unique (date, class_id, student_id)
);

-- 수납 (월 수강료 청구서)
create table if not exists public.payments (
  id          text primary key,
  student_id  text not null references public.students(id) on delete cascade,
  month       text not null,               -- YYYY-MM
  amount      integer not null default 0,
  paid        boolean not null default false,
  paid_at     date,
  method      text not null default '' check (method in ('', '카드', '계좌이체', '현금')),
  memo        text not null default '',
  created_at  timestamptz not null default now()
);

-- 공지사항
create table if not exists public.notices (
  id          text primary key,
  date        date not null default current_date,
  content     text not null default '',
  created_at  timestamptz not null default now()
);

-- [2차] 원생의 매월 수강료 납부일 (1~31일, 비워 두면 미지정)
alter table public.students add column if not exists pay_day smallint check (pay_day between 1 and 31);

-- [3차] 원생별 월 수강료 직접 지정 (프로모션·할인). 비워 두면 수강 반 수강료 합계
alter table public.students add column if not exists custom_fee integer check (custom_fee >= 0);
alter table public.students add column if not exists fee_note text not null default '';

-- [4차] 수업일지 가정 알림문 (학부모께 보낼 글). lesson_logs 표 아래에서 추가

-- [2차] 상담 기록 (입회 전 예비 원생)
create table if not exists public.consultations (
  id             text primary key,
  date           date not null default current_date,
  name           text not null default '',
  grade          text not null default '',
  school         text not null default '',
  parent_name    text not null default '',
  phone          text not null default '',
  channel        text not null default '',
  subject        text not null default '',
  content        text not null default '',
  result         text not null default '상담중' check (result in ('상담중', '입회', '미입회')),
  result_memo    text not null default '',
  follow_up_date date,
  student_id     text references public.students(id) on delete set null,
  created_at     timestamptz not null default now()
);

-- [2차] 수업일지 (반 + 원생 + 날짜)
create table if not exists public.lesson_logs (
  id          text primary key,
  class_id    text not null references public.classes(id) on delete cascade,
  student_id  text not null references public.students(id) on delete cascade,
  date        date not null,
  content     text not null default '',
  homework    text not null default '',
  memo        text not null default '',
  created_at  timestamptz not null default now()
);

-- [2차] 관리자 설정 (학원 정보·수납 알림 기준·결제선생 연동 정보 등)
-- ⚠️ 결제선생 API Key 같은 비밀 값은 이 표에 넣지 않습니다 (서버 환경변수로 관리)
alter table public.lesson_logs add column if not exists parent_notice text not null default '';

create table if not exists public.app_settings (
  key         text primary key,
  value       jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

-- 자주 찾는 항목에 색인(목차) 붙이기 → 조회가 빨라짐
create index if not exists attendance_date_class_idx on public.attendance (date, class_id);
create index if not exists payments_month_idx on public.payments (month);
create index if not exists class_students_student_idx on public.class_students (student_id);
create index if not exists consultations_date_idx on public.consultations (date);
create index if not exists lesson_logs_class_student_idx on public.lesson_logs (class_id, student_id, date);

-- ============================================================
-- 접근 권한: 로그인한 사람만 (2026-12-21 로그인 기능과 함께 적용)
-- - 로그인하지 않은 사람(anon)은 어떤 표도 읽거나 쓸 수 없습니다.
-- - 계정은 Supabase → Authentication → Users → Add user 로 원장님이 직접 만듭니다.
-- - Authentication → Sign In / Providers 에서 "Allow new users to sign up"을 꺼 두면
--   아무나 계정을 만들 수 없습니다. (꼭 꺼 주세요)
-- ============================================================
do $$
declare t text;
begin
  foreach t in array array['teachers','classes','students','class_students','attendance','payments','notices',
                       'consultations','lesson_logs','app_settings'] loop
    execute format('alter table public.%I enable row level security', t);
    -- 개발 단계용 "누구나 허용" 규칙 제거
    execute format('drop policy if exists "dev_all_access" on public.%I', t);
    execute format('drop policy if exists "staff_all_access" on public.%I', t);
    execute format(
      'create policy "staff_all_access" on public.%I for all to authenticated using (true) with check (true)', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
