import { supabase } from './supabaseClient.js';

// FK 관계 임베딩(join) 문법 연습: authors -> posts -> comments

const { data: author } = await supabase
  .from('authors')
  .insert({ name: '김철수', email: 'chulsoo@example.com' })
  .select()
  .single();

const { data: posts } = await supabase
  .from('posts')
  .insert([
    { author_id: author.id, title: '첫 글', content: 'PostgREST 배우는 중' },
    { author_id: author.id, title: '둘째 글', content: 'FK join 연습' },
  ])
  .select();

await supabase
  .from('comments')
  .insert({ post_id: posts[0].id, body: '좋은 글이네요!' });

// 1) 1:N 임베딩 — 작성자 기준으로 posts를 중첩해서 가져오기
// supabase-js: .select('*, posts(*)')
// REST 쿼리스트링으로는: /authors?select=*,posts(*)
const { data: authorsWithPosts, error: e1 } = await supabase
  .from('authors')
  .select('*, posts(*)')
  .eq('id', author.id);
if (e1) throw e1;
console.log('authors -> posts:\n', JSON.stringify(authorsWithPosts, null, 2));

// 2) N:1 임베딩 — post 기준으로 author를 중첩해서 가져오기 (별칭 사용)
// REST: /posts?select=*,author:authors(*),comments(*)
const { data: postsWithAuthor, error: e2 } = await supabase
  .from('posts')
  .select('*, author:authors(*), comments(*)')
  .eq('author_id', author.id);
if (e2) throw e2;
console.log('posts -> author & comments:\n', JSON.stringify(postsWithAuthor, null, 2));

// 3) 순수 REST 엔드포인트로 동일한 쿼리 호출 (supabase-js 없이 fetch만 사용)
const res = await fetch(
  `http://127.0.0.1:54321/rest/v1/authors?select=*,posts(*)&id=eq.${author.id}`,
  {
    headers: {
      apikey: supabase.supabaseKey,
      Authorization: `Bearer ${supabase.supabaseKey}`,
    },
  }
);
console.log('raw REST fetch:\n', JSON.stringify(await res.json(), null, 2));

// 정리 (author 삭제 시 posts/comments도 cascade 삭제됨)
await supabase.from('authors').delete().eq('id', author.id);
console.log('cleanup: ok');
