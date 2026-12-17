-- 雲端課程（2026-12-18）：Claude 整理好的課堂筆記存在這裡，App 打開課程頁時自動抓。
-- data 是 src/data/lesson.ts 的 parseLessonText() 讀出來的結果（LessonRec 去掉 id、createdAt）。
create table if not exists public.lessons (
  id text primary key,            -- lesson-YYYY-MM-DD
  date date not null,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.lessons enable row level security;
create policy "lessons public read" on public.lessons for select to anon, authenticated using (true);
grant select on public.lessons to anon, authenticated;
