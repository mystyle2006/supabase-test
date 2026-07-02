-- Storage 학습용: public 버킷(avatars) / private 버킷(private-docs)
-- 경로 규칙: 모든 파일은 "{user_id}/파일명"으로 저장 -> storage.foldername(name)[1]이 소유자 판별 키가 된다.

-- ---------------------------------------------------------------------------
-- 버킷 생성 (Dashboard나 supabaseAdmin.storage.createBucket()으로도 가능하지만,
-- 다른 스키마와 마찬가지로 마이그레이션에 남겨서 버전관리 하는 방식)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values
  ('avatars', 'avatars', true),
  ('private-docs', 'private-docs', false);

-- ---------------------------------------------------------------------------
-- avatars (public 버킷): 읽기는 누구나, 쓰기는 본인 폴더만
-- public=true라 getPublicUrl()로 받은 URL은 로그인 없이 바로 열린다.
-- 단, "누구나 열람 가능"은 select policy로도 명시해야 download()/list() 같은
-- 인증 경유 API에서도 동일하게 동작한다.
-- ---------------------------------------------------------------------------
create policy "avatars are publicly readable"
  on storage.objects for select
  using (bucket_id = 'avatars');

create policy "users can upload to own avatar folder"
  on storage.objects for insert
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "users can update own avatar"
  on storage.objects for update
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "users can delete own avatar"
  on storage.objects for delete
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ---------------------------------------------------------------------------
-- private-docs (private 버킷): select policy가 아예 없음 -> 소유자 본인 말고는
-- (다른 로그인 유저는 물론) 아무도 직접 읽을 수 없다.
-- 외부에 공유하려면 소유자가 createSignedUrl()로 만든 임시 토큰 URL을 통해서만 가능.
-- ---------------------------------------------------------------------------
create policy "users can crud own private docs"
  on storage.objects for all
  using (
    bucket_id = 'private-docs'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'private-docs'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
