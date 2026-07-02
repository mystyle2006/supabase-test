import { createClient } from '@supabase/supabase-js';

// `supabase status` 결과값 (로컬 전용 기본 키, 프로덕션에는 사용하지 말 것)
const SUPABASE_URL = 'http://127.0.0.1:54321';
const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// 여러 유저 세션을 동시에 테스트할 때(예: A로 로그인해서 쓰고 B로 로그인해서 조회) 매번
// 새 클라이언트를 만들어야 세션이 서로 덮어쓰지 않는다. persistSession은 Node 환경이라 꺼둠.
export function createAnonClient() {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
