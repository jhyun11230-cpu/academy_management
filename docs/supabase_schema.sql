-- ============================================================
-- 학원관리 프로그램 · Supabase 테이블 만들기
-- 사용법: Supabase 대시보드 → SQL Editor → New query → 이 파일 전체 붙여넣기 → Run
-- 여러 번 실행해도 안전합니다 (이미 있는 테이블은 건너뜀).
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

-- 자주 찾는 항목에 색인(목차) 붙이기 → 조회가 빨라짐
create index if not exists attendance_date_class_idx on public.attendance (date, class_id);
create index if not exists payments_month_idx on public.payments (month);
create index if not exists class_students_student_idx on public.class_students (student_id);

-- ============================================================
-- 접근 권한 (임시 · 개발 단계용)
-- 로그인 기능을 만들기 전까지는 프로그램 주소를 아는 누구나 읽고 쓸 수 있습니다.
-- ⚠️ 실제 원생 정보는 로그인 기능을 붙인 뒤에 입력하세요.
-- 로그인 단계에서 아래 정책을 "로그인한 사람만"으로 바꿉니다.
-- ============================================================
do $$
declare t text;
begin
  foreach t in array array['teachers','classes','students','class_students','attendance','payments','notices'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "dev_all_access" on public.%I', t);
    execute format(
      'create policy "dev_all_access" on public.%I for all to anon, authenticated using (true) with check (true)', t);
    execute format('grant select, insert, update, delete on public.%I to anon, authenticated', t);
  end loop;
end $$;
