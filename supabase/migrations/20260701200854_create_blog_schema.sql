-- 학습용 블로그 스키마: authors -> posts -> comments (FK join 연습용)

create table authors (
  id bigint generated always as identity primary key,
  name text not null,
  email text unique not null,
  created_at timestamptz not null default now()
);

create table posts (
  id bigint generated always as identity primary key,
  author_id bigint not null references authors (id) on delete cascade,
  title text not null,
  content text,
  created_at timestamptz not null default now()
);

create table comments (
  id bigint generated always as identity primary key,
  post_id bigint not null references posts (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

-- 로컬 학습 환경이므로 RLS는 켜두되 전부 허용하는 정책을 붙여 바로 CRUD 테스트 가능하게 함
alter table authors enable row level security;
alter table posts enable row level security;
alter table comments enable row level security;

create policy "allow all on authors" on authors for all using (true) with check (true);
create policy "allow all on posts" on posts for all using (true) with check (true);
create policy "allow all on comments" on comments for all using (true) with check (true);

-- PostgREST가 사용하는 anon/authenticated 역할에 테이블 권한 부여
grant usage on schema public to anon, authenticated;
grant all on authors, posts, comments to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;
