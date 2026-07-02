import { execFileSync } from 'node:child_process';
import { createAnonClient } from './supabaseClient.js';
import { supabaseAdmin } from './supabaseAdmin.js';

// RLS를 껐다 켰다, 정책을 추가/삭제하면서 결과가 어떻게 바뀌는지 직접 확인한다.
// rls_demo 테이블은 마이그레이션에서 "RLS enabled, 정책 0개" 상태로 만들어둔 테이블.
//
// 핵심 포인트: RLS가 켜져 있는데 정책이 하나도 없으면 -> 에러가 아니라 "그냥 아무것도 안 보임"(빈 배열).
// 여기서 많이들 "왜 데이터가 안 나오지, 버그인가?" 하고 헤맨다.

function runSql(sql) {
  execFileSync('docker', ['exec', '-i', 'supabase_db_supabase', 'psql', '-U', 'postgres', '-d', 'postgres', '-c', sql]);
}

const anon = createAnonClient();

// 0) service_role로 데이터 하나 심어두기 (service_role은 RLS 자체를 무시함)
await supabaseAdmin.from('rls_demo').insert({ label: '테스트 row' });

// 1) RLS ON + 정책 0개 상태에서 anon으로 조회
const { data: step1 } = await anon.from('rls_demo').select('*');
console.log('[1] RLS ON, 정책 0개 -> anon 조회 결과 (빈 배열이어야 정상):', step1);

// 2) select 정책을 하나 추가
runSql('create policy "read demo" on rls_demo for select using (true);');
const { data: step2 } = await anon.from('rls_demo').select('*');
console.log('[2] RLS ON, select 정책 추가 후 -> anon 조회 결과 (row가 보여야 정상):', step2);

// 3) RLS를 아예 꺼버리기 (정책 유무와 무관하게 전체 노출)
runSql('alter table rls_demo disable row level security;');
runSql('drop policy "read demo" on rls_demo;'); // 정책은 지워도 RLS가 꺼져 있으면 아무 의미 없음
const { data: step3 } = await anon.from('rls_demo').select('*');
console.log('[3] RLS OFF (정책도 없음) -> anon 조회 결과 (그래도 다 보임, 위험한 상태):', step3);

// 4) 원상복구: RLS 다시 켜고 정책 없는 초기 상태로 되돌림 (마이그레이션과 동일한 상태)
runSql('alter table rls_demo enable row level security;');
const { data: step4 } = await anon.from('rls_demo').select('*');
console.log('[4] RLS 다시 ON, 정책은 여전히 0개 -> anon 조회 결과 (다시 빈 배열):', step4);

// 정리
await supabaseAdmin.from('rls_demo').delete().neq('id', 0);
console.log('cleanup: ok');
