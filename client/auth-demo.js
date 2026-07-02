import { createAnonClient } from './supabaseClient.js';

// Auth 기본 흐름: signUp, signInWithPassword, onAuthStateChange, signInWithOAuth

const client = createAnonClient();
const email = `demo-${Date.now()}@example.com`;
const password = 'password123';

// onAuthStateChange: 로그인/로그아웃/토큰 갱신 등 세션이 바뀔 때마다 호출됨
client.auth.onAuthStateChange((event, session) => {
  console.log(`[onAuthStateChange] event=${event}, user=${session?.user?.email ?? null}`);
});

// 1) signUp — 로컬 환경은 config.toml에서 enable_confirmations=false 라서
//    이메일 확인 없이 바로 로그인 상태가 된다 (session이 즉시 채워짐).
const { data: signUpData, error: signUpError } = await client.auth.signUp({
  email,
  password,
});
if (signUpError) throw signUpError;
console.log('signUp 결과: user =', signUpData.user?.email, ', session 존재 =', !!signUpData.session);

// signUp 트리거로 profiles row가 자동 생성됐는지 확인
const { data: profile } = await client.from('profiles').select('*').eq('id', signUpData.user.id).single();
console.log('자동 생성된 profile row:', profile);

await client.auth.signOut();

// 2) signInWithPassword — 위에서 만든 계정으로 다시 로그인
const { data: signInData, error: signInError } = await client.auth.signInWithPassword({
  email,
  password,
});
if (signInError) throw signInError;
console.log('signInWithPassword 결과: user =', signInData.user?.email);

// 3) signInWithOAuth — 실제 완료하려면 provider(client_id/secret)를 config.toml에 등록하고
//    브라우저에서 반환된 url을 열어야 한다. 여기서는 skipBrowserRedirect로 URL 생성만 확인한다.
const { data: oauthData, error: oauthError } = await client.auth.signInWithOAuth({
  provider: 'github',
  options: { skipBrowserRedirect: true },
});
if (oauthError) {
  console.log('signInWithOAuth: provider가 config.toml에 등록되지 않아 에러 (예상된 동작):', oauthError.message);
} else {
  console.log('signInWithOAuth 리다이렉트 URL:', oauthData.url);
}

await client.auth.signOut();
console.log('signOut 완료');
