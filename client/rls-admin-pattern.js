import { createAnonClient } from './supabaseClient.js';
import { supabaseAdmin } from './supabaseAdmin.js';

// 패턴 3: "관리자만 접근 가능" (역할 기반) — admin_settings 테이블
// policy: exists (select 1 from profiles where profiles.id = auth.uid() and profiles.role = 'admin')
// role은 JWT 클레임이 아니라 profiles 테이블 값을 매 쿼리마다 확인하므로,
// role을 바꾼 뒤 재로그인 없이 바로 반영된다.

const email = `user-${Date.now()}@example.com`;
const client = createAnonClient();
const { data: signUpData } = await client.auth.signUp({ email, password: 'password123' });
const user = signUpData.user;

// 1) 아직 role='user' 상태 -> 조회 시 빈 배열, insert 시도는 policy 위반으로 에러
const { data: beforeAdmin } = await client.from('admin_settings').select('*');
console.log('일반 유저 조회 (빈 배열이어야 정상):', beforeAdmin);

const { error: beforeInsertErr } = await client.from('admin_settings').insert({ key: 'feature_flag', value: 'on' });
console.log('일반 유저 insert 시도 (에러가 나야 정상):', beforeInsertErr?.message);

// 2) service_role로 해당 유저를 관리자로 승격 (RLS를 우회해서 profiles.role 직접 수정)
await supabaseAdmin.from('profiles').update({ role: 'admin' }).eq('id', user.id);
console.log('관리자로 승격 완료');

// 3) 같은 세션(JWT 재발급 없이)으로 다시 시도 -> 이번엔 성공해야 정상
const { data: afterAdmin, error: afterErr } = await client
  .from('admin_settings')
  .insert({ key: 'feature_flag', value: 'on' })
  .select();
console.log('관리자 승격 후 insert 시도 (성공해야 정상):', afterAdmin, afterErr?.message ?? '');

const { data: afterRead } = await client.from('admin_settings').select('*');
console.log('관리자 승격 후 조회:', afterRead);

// 정리
await supabaseAdmin.from('admin_settings').delete().neq('id', 0);
await supabaseAdmin.auth.admin.deleteUser(user.id);
console.log('cleanup: ok');
