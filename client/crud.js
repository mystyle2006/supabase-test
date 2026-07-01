import { supabase } from './supabaseClient.js';

// authors 테이블에 대한 기본 CRUD 확인 (PostgREST 자동 생성 API)

const { data: created, error: insertError } = await supabase
  .from('authors')
  .insert({ name: '홍길동', email: 'gildong@example.com' })
  .select()
  .single();
if (insertError) throw insertError;
console.log('CREATE:', created);

const { data: listed, error: selectError } = await supabase
  .from('authors')
  .select('*');
if (selectError) throw selectError;
console.log('READ:', listed);

const { data: updated, error: updateError } = await supabase
  .from('authors')
  .update({ name: '홍길동(수정)' })
  .eq('id', created.id)
  .select()
  .single();
if (updateError) throw updateError;
console.log('UPDATE:', updated);

const { error: deleteError } = await supabase
  .from('authors')
  .delete()
  .eq('id', created.id);
if (deleteError) throw deleteError;
console.log('DELETE: ok');
