-- ============================================================================
-- Eng10 Lab — Production PostgreSQL / Supabase Schema + RLS + Storage
-- Cấu trúc kho đề thi vào 10 môn Tiếng Anh (CT GDPT 2018 — 11 dạng bài, 40 câu)
-- Chạy toàn bộ file này trong Supabase -> SQL Editor
-- ============================================================================

do $$ begin
  create type section_type_enum as enum (
    'pronunciation',      -- Câu 1–2  (2 câu đơn, có markup <u>)
    'stress',             -- Câu 3–4  (2 câu đơn)
    'language_focus',     -- Câu 5–12 (8 câu đơn: 7 grammar_vocab + 1 communication)
    'short_cloze',        -- Câu 13–16 (1 cụm 4 câu)
    'ordering_pair',      -- Câu 17–18 (1 cặp 2 câu liên kết)
    'long_cloze',         -- Câu 19–24 (1 cụm 6 câu)
    'sentence_transform', -- Câu 25–26 (2 câu đơn)
    'sentence_building',  -- Câu 27–28 (2 câu đơn)
    'sign_notice',        -- Câu 29–30 (2 câu đơn: 1 sign + 1 notice)
    'reading_comp',       -- Câu 31–36 (1 cụm 6 câu)
    'removed_phrases'     -- Câu 37–40 (1 cụm 4 câu chung A–D)
  );
exception
  when duplicate_object then null;
end $$;

-- 1. Hồ sơ người dùng (mở rộng từ auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null default 'Học sinh',
  role text not null default 'student' check (role in ('student', 'teacher', 'admin')),
  target_score numeric(4,2) not null default 8.5,
  current_streak int not null default 0,
  longest_streak int not null default 0,
  practice_dates text[] not null default '{}',
  created_at timestamptz not null default now()
);

-- Tự động tạo hồ sơ khi học sinh đăng ký bằng Email hoặc Google OAuth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role, target_score)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    'student',
    coalesce((new.raw_user_meta_data->>'target_score')::numeric, 8.5)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Hàm kiểm tra quyền Admin và vai trò hiện tại dùng trong RLS (tránh đệ quy RLS)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'teacher')
  );
$$;

create or replace function public.current_user_role()
returns text
language sql
stable
security definer set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- 2. Kho nhóm ngữ liệu (đơn vị bốc đề)
create table if not exists public.question_groups (
  id text primary key,
  section_type section_type_enum not null,
  sub_type text,
  level text not null default 'thcs',
  source_exam text not null,
  passage_title text,
  passage_genre text,
  passage_html text,
  media_url text,
  notice_box jsonb,
  shared_options jsonb,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_question_groups_pool
  on public.question_groups (section_type, sub_type)
  where is_published = true;

-- 3. Câu hỏi con thuộc nhóm ngữ liệu
create table if not exists public.questions (
  id text primary key,
  group_id text not null references public.question_groups(id) on delete cascade,
  order_in_group smallint not null,
  prompt text not null,
  options jsonb,
  correct_answer char(1) not null check (correct_answer in ('A', 'B', 'C', 'D')),
  explanation text not null default '',
  shuffle_options boolean not null default true
);

create index if not exists idx_questions_group on public.questions (group_id, order_in_group);

-- 4. Lượt làm bài (lưu snapshot đề + hỗ trợ auto-save)
create table if not exists public.exam_attempts (
  id text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  mode text not null default 'random_full' check (mode in ('random_full', 'section_practice', 'wrong_review')),
  title text not null,
  duration_minutes int not null default 60,
  total_questions int not null,
  sections jsonb not null,
  answers jsonb not null default '{}'::jsonb,
  status text not null default 'in_progress' check (status in ('in_progress', 'submitted')),
  correct_count int not null default 0,
  score_10 numeric(4,2) not null default 0,
  section_stats jsonb not null default '{}'::jsonb,
  time_spent_seconds int not null default 0,
  started_at timestamptz not null default now(),
  submitted_at timestamptz
);

create index if not exists idx_exam_attempts_user on public.exam_attempts (user_id, started_at desc);

-- 5. Nhật ký đúng/sai từng câu (phục vụ chống lặp + ôn câu từng sai + biểu đồ 11 dạng)
create table if not exists public.attempt_answers (
  id bigserial primary key,
  attempt_id text not null references public.exam_attempts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  group_id text not null references public.question_groups(id) on delete cascade,
  question_id text not null references public.questions(id) on delete cascade,
  section_type section_type_enum not null,
  selected_option char(1),
  is_correct boolean not null,
  answered_at timestamptz not null default now()
);

create index if not exists idx_attempt_answers_user_group on public.attempt_answers (user_id, group_id);
create index if not exists idx_attempt_answers_user_wrong on public.attempt_answers (user_id, is_correct) where is_correct = false;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) — Phân quyền chặt giữa Học sinh và Giáo viên Admin
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.question_groups enable row level security;
alter table public.questions enable row level security;
alter table public.exam_attempts enable row level security;
alter table public.attempt_answers enable row level security;

-- Profiles: chỉ xem/sửa hồ sơ của chính mình (không tự nâng role lên admin)
create policy "Users view own profile"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());

create policy "Users update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id and role = public.current_user_role());

-- Question Groups & Questions: mọi người đã đăng nhập đều được đọc; chỉ Admin được thêm/sửa/xóa
create policy "Authenticated users read published groups"
  on public.question_groups for select
  using (auth.role() = 'authenticated' and (is_published = true or public.is_admin()));

create policy "Admins manage groups"
  on public.question_groups for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Authenticated users read questions"
  on public.questions for select
  using (auth.role() = 'authenticated');

create policy "Admins manage questions"
  on public.questions for all
  using (public.is_admin())
  with check (public.is_admin());

-- Exam Attempts & Attempt Answers: mỗi học sinh chỉ đọc/ghi bài làm của chính mình
create policy "Users manage own attempts"
  on public.exam_attempts for all
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id);

create policy "Users manage own attempt answers"
  on public.attempt_answers for all
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id);

-- ============================================================================
-- TABLE & SEQUENCE GRANTS (Cần thiết cho các project Supabase mới)
-- ============================================================================
grant usage on schema public to anon, authenticated;

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.question_groups to authenticated;
grant select, insert, update, delete on public.questions to authenticated;
grant select, insert, update, delete on public.exam_attempts to authenticated;
grant select, insert, update, delete on public.attempt_answers to authenticated;
grant usage, select on sequence public.attempt_answers_id_seq to authenticated;

grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.current_user_role() to anon, authenticated;

-- ============================================================================
-- STORAGE BUCKET: exam-media (ảnh biển báo / thông báo)
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('exam-media', 'exam-media', true)
on conflict (id) do nothing;

create policy "Public read exam media"
  on storage.objects for select
  using (bucket_id = 'exam-media');

create policy "Admins upload exam media"
  on storage.objects for insert
  with check (bucket_id = 'exam-media' and public.is_admin());

create policy "Admins delete exam media"
  on storage.objects for delete
  using (bucket_id = 'exam-media' and public.is_admin());

-- Ghi chú: Sau khi tạo tài khoản giáo viên đầu tiên qua trang Đăng ký,
-- chạy lệnh sau trong SQL Editor để cấp quyền Admin:
-- update public.profiles set role = 'admin' where email = 'giaovien@cuaban.com';
