import { createAnonClient } from './supabaseClient.js';
import { supabaseAdmin } from './supabaseAdmin.js';

// 패턴 2: "로그인 유저만 쓰기 가능, 조회는 public" — announcements 테이블
// select: using (true) -> 로그인 여부 상관없이 전부 조회 가능
// insert: with check (auth.uid() = author_id) -> 로그인한 유저만, 그것도 자기 명의로만

const anon = createAnonClient(); // 로그인하지 않은 상태

// 1) 로그인 안 한 상태로 조회 -> 성공 (정책이 public read)
const { data: beforeInsert, error: readErr } = await anon.from('announcements').select('*');
console.log('비로그인 상태 조회 (성공해야 정상):', beforeInsert, readErr?.message ?? '');

// 2) 로그인 안 한 상태로 insert 시도 -> 애초에 anon role에 INSERT grant 자체가 없어서
//    RLS 이전에 postgres 권한 레벨(42501)에서 막힌다. (RLS와 GRANT는 별개!)
const { error: anonInsertErr } = await anon
  .from('announcements')
  .insert({ author_id: '00000000-0000-0000-0000-000000000000', title: '몰래 작성' });
console.log('비로그인 insert 시도 (permission denied 에러가 나야 정상):', anonInsertErr?.message);

// 3) 로그인한 유저는 자기 명의로 insert 가능
const email = `writer-${Date.now()}@example.com`;
const authed = createAnonClient();
const { data: signUpData } = await authed.auth.signUp({ email, password: 'password123' });
const user = signUpData.user;

const { data: created, error: writeErr } = await authed
  .from('announcements')
  .insert({ author_id: user.id, title: '공지사항', body: '로그인 유저가 작성함' })
  .select()
  .single();
if (writeErr) throw writeErr;
console.log('로그인 유저 insert 성공:', created);

// 4) 다른 사람 명의로 insert 시도 -> with check에 막혀 에러
const { error: forgeErr } = await authed
  .from('announcements')
  .insert({ author_id: '00000000-0000-0000-0000-000000000000', title: '위조' });
console.log('다른 사람 명의로 insert 시도 (에러가 나야 정상):', forgeErr?.message);

// 5) 로그인 안 한 상태에서도 방금 쓴 글이 보여야 함 (public read)
const { data: afterInsert } = await anon.from('announcements').select('*');
console.log('비로그인 상태에서 다시 조회 (created 글이 보여야 정상):', afterInsert);

// 정리
await supabaseAdmin.from('announcements').delete().neq('id', 0);
await supabaseAdmin.auth.admin.deleteUser(user.id);
console.log('cleanup: ok');
