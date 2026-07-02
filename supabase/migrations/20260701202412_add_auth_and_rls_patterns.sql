-- Auth + RLS 패턴 학습용 스키마
-- 패턴 1) notes: 본인 row만 조회/수정 가능 (auth.uid() = user_id)
-- 패턴 2) announcements: 로그인 유저만 쓰기 가능, 조회는 public
-- 패턴 3) admin_settings: 관리자만 접근 가능 (역할 기반, profiles.role 참조)
-- 그 외) rls_demo: RLS를 켠 채로 "정책을 하나도 만들지 않았을 때" 무슨 일이 벌어지는지 보여주는 테이블

-- ---------------------------------------------------------------------------
-- profiles: auth.users 가입 시 자동으로 생성되는 프로필. role 컬럼으로 admin 여부 판단
-- ---------------------------------------------------------------------------
create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text,
  role text not null default 'user',
  created_at timestamptz not null default now()
);

alter table profiles enable row level security;

create policy "profiles are viewable by everyone"
  on profiles for select
  using (true);

create policy "users can update own profile"
  on profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

grant select on profiles to anon, authenticated;
grant update on profiles to authenticated;
grant select, insert, update, delete on profiles to service_role;

-- auth.users에 새 유저가 생기면 profiles row를 자동 생성
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, username)
  values (new.id, new.email);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 패턴 1: notes — 본인 row만 조회/수정/삭제 가능
-- ---------------------------------------------------------------------------
create table notes (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  body text,
  created_at timestamptz not null default now()
);

alter table notes enable row level security;

create policy "select own notes"
  on notes for select
  using (auth.uid() = user_id);

create policy "insert own notes"
  on notes for insert
  with check (auth.uid() = user_id);

create policy "update own notes"
  on notes for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "delete own notes"
  on notes for delete
  using (auth.uid() = user_id);

-- anon에게는 grant를 주지 않음: 로그인 안 하면 아예 접근 불가
grant select, insert, update, delete on notes to authenticated;
grant usage on sequence notes_id_seq to authenticated;
grant select, insert, update, delete on notes to service_role;
grant usage on sequence notes_id_seq to service_role;

-- ---------------------------------------------------------------------------
-- 패턴 2: announcements — 로그인 유저만 쓰기, 조회는 누구나(public)
-- ---------------------------------------------------------------------------
create table announcements (
  id bigint generated always as identity primary key,
  author_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  body text,
  created_at timestamptz not null default now()
);

alter table announcements enable row level security;

create policy "anyone can read announcements"
  on announcements for select
  using (true);

create policy "authenticated users can insert announcements"
  on announcements for insert
  with check (auth.uid() = author_id);

grant select on announcements to anon, authenticated;
grant insert on announcements to authenticated;
grant usage on sequence announcements_id_seq to authenticated;
grant select, insert, update, delete on announcements to service_role;
grant usage on sequence announcements_id_seq to service_role;

-- ---------------------------------------------------------------------------
-- 패턴 3: admin_settings — profiles.role = 'admin'인 유저만 전체 접근 가능
-- ---------------------------------------------------------------------------
create table admin_settings (
  id bigint generated always as identity primary key,
  key text not null unique,
  value text,
  updated_at timestamptz not null default now()
);

alter table admin_settings enable row level security;

create policy "admins manage settings"
  on admin_settings for all
  using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and profiles.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and profiles.role = 'admin'
    )
  );

grant select, insert, update, delete on admin_settings to authenticated;
grant usage on sequence admin_settings_id_seq to authenticated;
grant select, insert, update, delete on admin_settings to service_role;
grant usage on sequence admin_settings_id_seq to service_role;

-- ---------------------------------------------------------------------------
-- RLS on/off 체험용: RLS는 켜져 있지만 정책이 하나도 없는 상태로 시작.
-- 이 상태에서는 테이블 소유자(postgres)를 제외한 그 누구도 select 결과를 못 받는다.
-- ---------------------------------------------------------------------------
create table rls_demo (
  id bigint generated always as identity primary key,
  label text not null
);

alter table rls_demo enable row level security;
-- 의도적으로 정책 없음

grant select, insert on rls_demo to anon, authenticated;
grant usage on sequence rls_demo_id_seq to anon, authenticated;
grant select, insert, update, delete on rls_demo to service_role;
grant usage on sequence rls_demo_id_seq to service_role;
