import { createAnonClient } from './supabaseClient.js';
import { supabaseAdmin } from './supabaseAdmin.js';

// Storage 학습 2: private 버킷(private-docs)
// - select policy가 없어서 소유자 본인 외에는 아무도 직접 못 읽음
// - 외부 공유는 오직 소유자가 발급한 signed URL(임시 토큰)로만 가능

async function signUpAndSignIn(email, password) {
  const client = createAnonClient();
  const { data, error } = await client.auth.signUp({ email, password });
  if (error) throw error;
  return { client, user: data.user };
}

const stamp = Date.now();
const { client: clientA, user: userA } = await signUpAndSignIn(`doc-owner-${stamp}@example.com`, 'password123');
const { client: clientB, user: userB } = await signUpAndSignIn(`doc-intruder-${stamp}@example.com`, 'password123');

const filePath = `${userA.id}/secret.txt`;
const { error: uploadError } = await clientA.storage
  .from('private-docs')
  .upload(filePath, Buffer.from('민감한 내용: A만 봐야 함'), { contentType: 'text/plain' });
if (uploadError) throw uploadError;
console.log('A가 private-docs에 업로드 성공:', filePath);

// 1) private 버킷은 public URL을 만들어도 실제로 열리지 않는다 (버킷 자체가 public=false)
const { data: fakePublicUrl } = clientA.storage.from('private-docs').getPublicUrl(filePath);
const fakePublicRes = await fetch(fakePublicUrl.publicUrl);
console.log('private 버킷의 public URL 직접 접근 상태:', fakePublicRes.status, '(200이 아니어야 정상)');

// 2) B(다른 로그인 유저)가 A의 파일을 직접 다운로드 시도 -> select policy가 없어 막힘
const { data: bDownload, error: bDownloadError } = await clientB.storage
  .from('private-docs')
  .download(filePath);
console.log('B가 A의 파일 다운로드 시도 (에러가 나야 정상):', bDownloadError?.message, bDownload);

// 3) A가 signed URL 발급 -> 자기 파일이라 select 권한 있음 -> 발급 성공, 60초짜리 임시 URL
const { data: signedData, error: signedError } = await clientA.storage
  .from('private-docs')
  .createSignedUrl(filePath, 60);
if (signedError) throw signedError;
console.log('signed URL(60초 유효):', signedData.signedUrl);

// 4) 로그인 세션 없이 순수 fetch로 signed URL 접근 -> 200이어야 정상
//    (URL에 박힌 토큰 자체가 임시 접근권한이라 이 요청은 RLS 검사를 다시 타지 않는다)
const signedRes = await fetch(signedData.signedUrl);
console.log('로그인 없이 signed URL fetch 상태:', signedRes.status, '(200이어야 정상)');
console.log('받은 내용:', await signedRes.text());

// 5) B가 A 파일의 signed URL을 스스로 발급받으려 시도 -> select 권한이 없어서 발급 자체가 막힘
const { error: bSignedError } = await clientB.storage
  .from('private-docs')
  .createSignedUrl(filePath, 60);
console.log('B가 A 파일의 signed URL 발급 시도 (에러가 나야 정상):', bSignedError?.message);

// service_role은 RLS를 완전히 무시하고 바로 다운로드 가능
const { data: adminDownload } = await supabaseAdmin.storage.from('private-docs').download(filePath);
console.log('service_role로 직접 다운로드 성공 여부:', !!adminDownload);

// 정리
await supabaseAdmin.storage.from('private-docs').remove([filePath]);
await supabaseAdmin.auth.admin.deleteUser(userA.id);
await supabaseAdmin.auth.admin.deleteUser(userB.id);
console.log('cleanup: ok');
