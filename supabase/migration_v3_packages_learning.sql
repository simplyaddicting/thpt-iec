-- ============================================================================
-- Ôn thi vào 10 Cô Hòa — IEC Platform Upgrade (v3)
-- Nâng cấp: Hệ thống 4 gói học (Từ vựng+NP, Đọc hiểu, Kho đề, Combo),
--           Flashcard Từ vựng, Bài học Interactive, Tiến độ học,
--           Đơn hàng VietQR / PayOS / SePay & Mã kích hoạt Voucher
-- Chạy file này trong Supabase -> SQL Editor SAU KHI đã chạy schema.sql & migration_v2
-- (An toàn 100%, KHÔNG làm mất 640 câu hỏi hay dữ liệu cũ!)
-- ============================================================================

-- 1. Bảo đảm các cột/hàm nền tảng tồn tại (an toàn ngay cả khi chạy độc lập)
alter table public.question_groups
  add column if not exists level text not null default 'thcs';

alter table public.question_groups
  add column if not exists scope text not null default 'both'
    check (scope in ('both', 'exam_only', 'reading_only'));

alter table public.question_groups
  add column if not exists is_free_preview boolean not null default false;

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

-- Đánh dấu bài đọc đầu tiên của PT1 là học thử miễn phí
update public.question_groups
set is_free_preview = true
where id in ('pt1-reading', 'pt1-short-cloze', 'pt1-sign-1', 'pt1-notice-1', 'pt1-ordering', 'pt1-removed');

alter table public.classes
  add column if not exists granted_packages text[] not null default '{}';

-- Cập nhật RPC join_class_by_code trả về cả granted_packages để thông báo tự mở gói theo lớp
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
    'granted_packages', coalesce(v_class.granted_packages, '{}'),
    'created_at', v_class.created_at
  );
end;
$$;

-- 2. Kho Bộ thẻ Từ vựng Flashcard (vocab_decks)
create table if not exists public.vocab_decks (
  id text primary key,
  title text not null,
  topic text not null,
  level text not null default 'thcs',
  description text not null default '',
  is_free_preview boolean not null default false,
  order_index int not null default 1,
  cards jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 3. Kho Bài học Tương tác (interactive_lessons: grammar | reading_strategy)
create table if not exists public.interactive_lessons (
  id text primary key,
  category text not null check (category in ('grammar', 'reading_strategy')),
  title text not null,
  subtitle text not null default '',
  level text not null default 'thcs',
  estimated_minutes int not null default 8,
  is_free_preview boolean not null default false,
  order_index int not null default 1,
  blocks jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 4. Theo dõi tiến độ Từ vựng từng thẻ của học sinh
create table if not exists public.vocab_progress (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  deck_id text not null references public.vocab_decks(id) on delete cascade,
  card_id text not null,
  status text not null default 'learning' check (status in ('new', 'learning', 'mastered')),
  updated_at timestamptz not null default now(),
  unique (user_id, deck_id, card_id)
);

create index if not exists idx_vocab_progress_user on public.vocab_progress (user_id, deck_id);

-- 5. Theo dõi tiến độ Bài học Interactive (Ngữ pháp & Chiến thuật Đọc hiểu)
create table if not exists public.lesson_progress (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  lesson_id text not null references public.interactive_lessons(id) on delete cascade,
  category text not null check (category in ('grammar', 'reading_strategy')),
  completed boolean not null default false,
  checked_answers jsonb not null default '{}'::jsonb,
  correct_checks int not null default 0,
  total_checks int not null default 0,
  updated_at timestamptz not null default now(),
  unique (user_id, lesson_id)
);

create index if not exists idx_lesson_progress_user on public.lesson_progress (user_id, category);

-- 6. Quyền sở hữu Gói học của học sinh (user_packages)
create table if not exists public.user_packages (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  package_code text not null check (package_code in ('vocab_grammar', 'reading', 'exam_bank', 'combo')),
  source text not null default 'admin',
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, package_code)
);

-- 7. Mã kích hoạt Voucher (activation_codes)
create table if not exists public.activation_codes (
  code text primary key,
  package_code text not null check (package_code in ('vocab_grammar', 'reading', 'exam_bank', 'combo')),
  max_uses int not null default 1,
  used_count int not null default 0,
  note text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 8. Đơn hàng mua gói (orders: VietQR thủ công + PayOS / SePay tự động)
create table if not exists public.orders (
  id text primary key,
  order_code text not null unique,
  user_id uuid not null references public.profiles(id) on delete cascade,
  user_name text not null default '',
  user_email text not null default '',
  package_code text not null check (package_code in ('vocab_grammar', 'reading', 'exam_bank', 'combo')),
  amount_vnd int not null,
  payment_method text not null default 'vietqr_manual' check (payment_method in ('vietqr_manual', 'payos', 'sepay')),
  status text not null default 'pending' check (status in ('pending', 'paid', 'cancelled')),
  note text not null default '',
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create index if not exists idx_orders_user on public.orders (user_id, created_at desc);

-- 9. Cấu hình bảng giá & tài khoản nhận chuyển khoản VietQR (site_settings)
create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

insert into public.site_settings (key, value)
values (
  'payment_config',
  '{
    "bank_code": "MB",
    "account_number": "0109277673",
    "account_name": "CONG TY TNHH TU VAN GIAO DUC D.E.S",
    "zalo_contact": "0904 17 0223",
    "support_note": "Chuyển khoản đúng nội dung để hệ thống hoặc Admin mở gói ngay trong ít phút.",
    "prices": {
      "vocab_grammar": 299000,
      "reading": 249000,
      "exam_bank": 299000,
      "combo": 599000
    }
  }'::jsonb
)
on conflict (key) do nothing;

-- 10. RPC: Học sinh nhập Mã kích hoạt (Voucher) để tự mở gói ngay
create or replace function public.redeem_activation_code(p_code text)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clean text := upper(trim(coalesce(p_code, '')));
  v_rec public.activation_codes%rowtype;
begin
  if v_uid is null then
    raise exception 'Bạn cần đăng nhập để kích hoạt gói học';
  end if;

  select * into v_rec
  from public.activation_codes
  where upper(code) = v_clean and is_active = true
  for update;

  if not found then
    raise exception 'Mã kích hoạt "%" không tồn tại hoặc đã bị khóa', v_clean;
  end if;

  if v_rec.used_count >= v_rec.max_uses then
    raise exception 'Mã kích hoạt "%" đã hết lượt sử dụng', v_clean;
  end if;

  insert into public.user_packages (user_id, package_code, source)
  values (v_uid, v_rec.package_code, 'voucher:' || v_rec.code)
  on conflict (user_id, package_code) do update set source = excluded.source;

  update public.activation_codes
  set used_count = used_count + 1
  where code = v_rec.code;

  return jsonb_build_object('package_code', v_rec.package_code, 'code', v_rec.code);
end;
$$;

-- 11. RLS Policies cho tất cả bảng mới
alter table public.vocab_decks enable row level security;
alter table public.interactive_lessons enable row level security;
alter table public.vocab_progress enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.user_packages enable row level security;
alter table public.activation_codes enable row level security;
alter table public.orders enable row level security;
alter table public.site_settings enable row level security;

-- Học liệu: ai cũng xem danh sách (kể cả chưa đăng nhập để xem trang chủ / mục lục), chỉ Admin quản lý
drop policy if exists "Anyone read vocab decks" on public.vocab_decks;
create policy "Anyone read vocab decks" on public.vocab_decks for select using (true);
drop policy if exists "Admins manage vocab decks" on public.vocab_decks;
create policy "Admins manage vocab decks" on public.vocab_decks for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Anyone read lessons" on public.interactive_lessons;
create policy "Anyone read lessons" on public.interactive_lessons for select using (true);
drop policy if exists "Admins manage lessons" on public.interactive_lessons;
create policy "Admins manage lessons" on public.interactive_lessons for all using (public.is_admin()) with check (public.is_admin());

-- Tiến độ học: học sinh quản lý tiến độ của mình; Giáo viên/Admin được xem để thống kê
drop policy if exists "Users manage own vocab progress" on public.vocab_progress;
create policy "Users manage own vocab progress" on public.vocab_progress for all
  using (auth.uid() = user_id or public.is_staff())
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own lesson progress" on public.lesson_progress;
create policy "Users manage own lesson progress" on public.lesson_progress for all
  using (auth.uid() = user_id or public.is_staff())
  with check (auth.uid() = user_id);

-- Gói học đã mở: học sinh xem gói của mình; Admin bật/tắt gói cho mọi học sinh
drop policy if exists "Users read own packages" on public.user_packages;
create policy "Users read own packages" on public.user_packages for select
  using (auth.uid() = user_id or public.is_staff());
drop policy if exists "Admins manage packages" on public.user_packages;
create policy "Admins manage packages" on public.user_packages for all
  using (public.is_admin()) with check (public.is_admin());

-- Mã kích hoạt: chỉ Admin xem/tạo/xóa (học sinh nhập qua hàm RPC redeem_activation_code)
drop policy if exists "Admins manage activation codes" on public.activation_codes;
create policy "Admins manage activation codes" on public.activation_codes for all
  using (public.is_admin()) with check (public.is_admin());

-- Đơn hàng: học sinh tạo và xem đơn của mình; Admin xem và duyệt tất cả đơn
drop policy if exists "Users read own orders" on public.orders;
create policy "Users read own orders" on public.orders for select
  using (auth.uid() = user_id or public.is_admin());
drop policy if exists "Users create own orders" on public.orders;
create policy "Users create own orders" on public.orders for insert
  with check (auth.uid() = user_id);
drop policy if exists "Admins manage all orders" on public.orders;
create policy "Admins manage all orders" on public.orders for all
  using (public.is_admin()) with check (public.is_admin());

-- Cấu hình giá & VietQR: ai cũng đọc được bảng giá công khai, chỉ Admin sửa
drop policy if exists "Anyone read site settings" on public.site_settings;
create policy "Anyone read site settings" on public.site_settings for select using (true);
drop policy if exists "Admins manage site settings" on public.site_settings;
create policy "Admins manage site settings" on public.site_settings for all
  using (public.is_admin()) with check (public.is_admin());

-- Cho phép khách chưa đăng nhập xem mục lục bài đọc & tổng số câu trên Trang chủ / Gói Đọc hiểu
drop policy if exists "Authenticated users read published groups" on public.question_groups;
drop policy if exists "Anyone read published groups" on public.question_groups;
create policy "Anyone read published groups" on public.question_groups for select
  using (is_published = true or public.is_admin());

drop policy if exists "Authenticated users read questions" on public.questions;
drop policy if exists "Anyone read published questions" on public.questions;
create policy "Anyone read published questions" on public.questions for select
  using (true);

-- 12. GRANT quyền tường minh (tránh lỗi 403 trên Supabase)
grant select on public.question_groups to anon, authenticated;
grant select on public.questions to anon, authenticated;
grant execute on function public.is_staff() to anon, authenticated;
grant execute on function public.join_class_by_code(text) to authenticated;
grant select on public.vocab_decks to anon, authenticated;
grant insert, update, delete on public.vocab_decks to authenticated;
grant select on public.interactive_lessons to anon, authenticated;
grant insert, update, delete on public.interactive_lessons to authenticated;
grant select, insert, update, delete on public.vocab_progress to authenticated;
grant usage, select on sequence public.vocab_progress_id_seq to authenticated;
grant select, insert, update, delete on public.lesson_progress to authenticated;
grant usage, select on sequence public.lesson_progress_id_seq to authenticated;
grant select, insert, update, delete on public.user_packages to authenticated;
grant usage, select on sequence public.user_packages_id_seq to authenticated;
grant select, insert, update, delete on public.activation_codes to authenticated;
grant select, insert, update, delete on public.orders to authenticated;
grant select on public.site_settings to anon, authenticated;
grant insert, update, delete on public.site_settings to authenticated;
grant execute on function public.redeem_activation_code(text) to authenticated;
