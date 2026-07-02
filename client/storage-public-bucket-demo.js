import { createAnonClient } from './supabaseClient.js';
import { supabaseAdmin } from './supabaseAdmin.js';

// Storage 학습 1: public 버킷(avatars)
// - 업로드/수정/삭제: 본인 폴더({user_id}/...)만 가능 (insert/update/delete policy)
// - 읽기: 로그인 없이 누구나 가능 (버킷 public=true + select policy: using(true))

// 버킷 목록 확인 (마이그레이션에서 insert into storage.buckets로 미리 만들어둔 것들)
const { data: buckets } = await supabaseAdmin.storage.listBuckets();
console.log('버킷 목록:', buckets.map((b) => ({ id: b.id, public: b.public })));

const stamp = Date.now();
const client = createAnonClient();
const { data: signUpData, error: signUpError } = await client.auth.signUp({
  email: `avatar-user-${stamp}@example.com`,
  password: 'password123',
});
if (signUpError) throw signUpError;
const user = signUpData.user;

const filePath = `${user.id}/hello.txt`;
const fileContent = Buffer.from(`avatar demo file, uploaded ${new Date().toISOString()}`);

// 1) 본인 폴더에 업로드 -> 성공
const { error: uploadError } = await client.storage
  .from('avatars')
  .upload(filePath, fileContent, { contentType: 'text/plain', upsert: true });
if (uploadError) throw uploadError;
console.log('업로드 성공:', filePath);

// 2) public URL 생성 (RLS 여부와 무관하게 URL 문자열 자체는 항상 만들어짐)
const { data: publicUrlData } = client.storage.from('avatars').getPublicUrl(filePath);
console.log('public URL:', publicUrlData.publicUrl);

// 3) 로그인 세션 없이 순수 fetch로 public URL 접근 -> 200이어야 정상
const publicRes = await fetch(publicUrlData.publicUrl);
console.log('로그인 없이 public URL fetch 상태:', publicRes.status, '(200이어야 정상)');
console.log('받은 내용:', await publicRes.text());

// 4) 다른 유저(B)가 A의 폴더에 업로드 시도 -> insert policy에 막혀 에러가 나야 정상
const clientB = createAnonClient();
const { data: signUpB, error: signUpBError } = await clientB.auth.signUp({
  email: `avatar-intruder-${stamp}@example.com`,
  password: 'password123',
});
if (signUpBError) throw signUpBError;

const { error: intrudeError } = await clientB.storage
  .from('avatars')
  .upload(`${user.id}/intrude.txt`, Buffer.from('침입 시도'));
console.log('B가 A 폴더에 업로드 시도 (에러가 나야 정상):', intrudeError?.message);

// 정리
await supabaseAdmin.storage.from('avatars').remove([filePath]);
await supabaseAdmin.auth.admin.deleteUser(user.id);
await supabaseAdmin.auth.admin.deleteUser(signUpB.user.id);
console.log('cleanup: ok');
