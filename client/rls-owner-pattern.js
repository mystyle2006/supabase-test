import { createAnonClient } from './supabaseClient.js';
import { supabaseAdmin } from './supabaseAdmin.js';

// 패턴 1: "본인 row만 조회/수정 가능" — notes 테이블, policy: auth.uid() = user_id

async function signUpAndSignIn(email, password) {
  const client = createAnonClient();
  const { data, error } = await client.auth.signUp({ email, password });
  if (error) throw error;
  return { client, user: data.user };
}

const stamp = Date.now();
const { client: clientA, user: userA } = await signUpAndSignIn(`owner-a-${stamp}@example.com`, 'password123');
const { client: clientB, user: userB } = await signUpAndSignIn(`owner-b-${stamp}@example.com`, 'password123');

// A가 자기 노트를 작성
const { data: noteA, error: insertAErr } = await clientA
  .from('notes')
  .insert({ user_id: userA.id, title: 'A의 비밀 메모', body: '아무도 못 봄' })
  .select()
  .single();
if (insertAErr) throw insertAErr;
console.log('A가 작성한 노트:', noteA);

// A가 자기 노트 조회 -> 보임
const { data: aReadsOwn } = await clientA.from('notes').select('*').eq('id', noteA.id);
console.log('A가 자기 노트 조회:', aReadsOwn);

// B가 A의 노트 조회 -> RLS에 걸려서 빈 배열 (에러가 아니라 그냥 안 보임)
const { data: bReadsA, error: bReadErr } = await clientB.from('notes').select('*').eq('id', noteA.id);
console.log('B가 A의 노트 조회 (비어있어야 정상):', bReadsA, bReadErr?.message ?? '');

// B가 A의 노트를 수정 시도 -> 영향받은 row 0개 (조용히 실패)
const { data: bUpdateA } = await clientB.from('notes').update({ title: '해킹 시도' }).eq('id', noteA.id).select();
console.log('B가 A의 노트 수정 시도 결과 (빈 배열이어야 정상):', bUpdateA);

// B가 자기 user_id가 아닌 다른 사람 명의로 insert 시도 -> with check에 막혀 에러
const { error: bForgeErr } = await clientB.from('notes').insert({ user_id: userA.id, title: '위조 시도' });
console.log('B가 A 명의로 insert 시도 (에러가 나야 정상):', bForgeErr?.message);

// service_role은 RLS를 완전히 무시하고 전부 조회 가능
const { data: adminSeesAll } = await supabaseAdmin.from('notes').select('*');
console.log('service_role로 조회한 전체 notes:', adminSeesAll);

// 정리
await supabaseAdmin.from('notes').delete().neq('id', 0);
await supabaseAdmin.auth.admin.deleteUser(userA.id);
await supabaseAdmin.auth.admin.deleteUser(userB.id);
console.log('cleanup: ok');
