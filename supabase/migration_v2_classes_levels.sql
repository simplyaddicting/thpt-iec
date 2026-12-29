-- ============================================================================
-- Ôn thi vào 10 Cô Hòa — IEC Platform Upgrade (v2)
-- Nâng cấp: Cấp học (levels), Vai trò Giáo viên (teacher), Lớp học & Báo cáo
-- Chạy file này trong Supabase -> SQL Editor (an toàn, KHÔNG mất 640 câu hỏi cũ)
-- ============================================================================

-- 1. Thêm cột cấp học (level) vào bảng kho câu hỏi
alter table public.question_groups
  add column if not exists level text not null default 'thcs';

create index if not exists idx_question_groups_level_pool
  on public.question_groups (level, section_type)
  where is_published = true;

-- 2. Mở rộng vai trò profiles hỗ trợ: student | teacher | admin
do $$
declare
  c_name text;
begin
  select conname into c_name
  from pg_constraint
  where conrelid = 'public.profiles'::regclass
    and contype = 'c'
    and pg_get_constraintdef(oid) like '%role%';
  if c_name is not null then
    execute format('alter table public.profiles drop constraint %I', c_name);
  end if;
end $$;

alter table public.profiles
  add constraint profiles_role_check check (role in ('student', 'teacher', 'admin'));

-- Hàm kiểm tra quyền Giáo viên / Quản trị viên (tránh đệ quy RLS)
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

-- 3. Bảng Lớp học (classes)
create table if not exists public.classes (
  id text primary key,
  name text not null,
  level text not null default 'thcs',
  description text not null default '',
  join_code text not null unique,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists idx_classes_teacher on public.classes (teacher_id, created_at desc);

-- 4. Bảng Thành viên lớp học (class_members)
create table if not exists public.class_members (
  id bigserial primary key,
  class_id text not null references public.classes(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  unique (class_id, student_id)
);

create index if not exists idx_class_members_class on public.class_members (class_id);
create index if not exists idx_class_members_student on public.class_members (student_id);

-- 5. Hàm RPC an toàn để học sinh tham gia lớp bằng Mã lớp (không lộ danh sách lớp khác)
create or replace function public.join_class_by_code(p_code text)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clean text := upper(trim(coalesce(p_code, '')));
  v_class public.classes%rowtype;
begin
  if v_uid is null then
    raise exception 'Bạn cần đăng nhập để tham gia lớp học';
  end if;

  if v_clean = '' then
    raise exception 'Vui lòng nhập mã lớp';
  end if;

  select * into v_class
  from public.classes
  where upper(join_code) = v_clean
  limit 1;

  if not found then
    raise exception 'Không tìm thấy lớp học với mã "%"', v_clean;
  end if;

  insert into public.class_members (class_id, student_id)
  values (v_class.id, v_uid)
  on conflict (class_id, student_id) do nothing;

  return jsonb_build_object(
    'id', v_class.id,
    'name', v_class.name,
    'level', v_class.level,
    'description', v_class.description,
    'join_code', v_class.join_code,
    'teacher_id', v_class.teacher_id,
    'created_at', v_class.created_at
  );
end;
$$;

-- 6. RLS cho Lớp học & cập nhật quyền xem cho Giáo viên (is_staff)
alter table public.classes enable row level security;
alter table public.class_members enable row level security;

drop policy if exists "Users view own profile" on public.profiles;
create policy "Users view own profile"
  on public.profiles for select
  using (auth.uid() = id or public.is_staff());

drop policy if exists "Users manage own attempts" on public.exam_attempts;
create policy "Users manage own attempts"
  on public.exam_attempts for all
  using (auth.uid() = user_id or public.is_staff())
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own attempt answers" on public.attempt_answers;
create policy "Users manage own attempt answers"
  on public.attempt_answers for all
  using (auth.uid() = user_id or public.is_staff())
  with check (auth.uid() = user_id);

drop policy if exists "Staff manage classes" on public.classes;
create policy "Staff manage classes"
  on public.classes for all
  using (public.is_staff())
  with check (public.is_staff());

drop policy if exists "Students read joined classes" on public.classes;
create policy "Students read joined classes"
  on public.classes for select
  using (
    exists (
      select 1 from public.class_members cm
      where cm.class_id = classes.id and cm.student_id = auth.uid()
    )
  );

drop policy if exists "Staff manage class members" on public.class_members;
create policy "Staff manage class members"
  on public.class_members for all
  using (public.is_staff())
  with check (public.is_staff());

drop policy if exists "Students read own memberships" on public.class_members;
create policy "Students read own memberships"
  on public.class_members for select
  using (student_id = auth.uid());

drop policy if exists "Students leave own class" on public.class_members;
create policy "Students leave own class"
  on public.class_members for delete
  using (student_id = auth.uid());

-- 7. GRANT quyền tường minh (tránh lỗi 403 trên Supabase mới)
grant select, insert, update, delete on public.classes to authenticated;
grant select, insert, update, delete on public.class_members to authenticated;
grant usage, select on sequence public.class_members_id_seq to authenticated;
grant execute on function public.is_staff() to anon, authenticated;
grant execute on function public.join_class_by_code(text) to authenticated;
