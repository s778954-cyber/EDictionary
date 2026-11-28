-- EDictionary 雲端單字本：words 資料表
-- 在 Supabase 網站的 SQL Editor 貼上執行一次即可（重複執行也不會出錯）。

create table if not exists public.words (
  id bigint generated always as identity primary key,
  english text not null unique,            -- 英文不可重複
  chinese text not null default '',
  pos text not null default '',            -- 詞性，例如 n. / v. / adj.
  example text not null default '',
  type text not null default '單字' check (type in ('單字', '片語')),
  category text not null default '',       -- 大分類，例如 理財購物
  subcategory text not null default '',    -- 小分類，例如 金錢理財
  created_at timestamptz not null default now()
);

-- 安全設定：App 裡的公開金鑰只能「讀」，不能改或刪。
-- 新增單字只能透過 SQL Editor 或用 secret（service_role）金鑰的匯入腳本。
alter table public.words enable row level security;

-- 不管建專案時有沒有勾「自動開放新資料表」，都明確開放「讀」
grant usage on schema public to anon, authenticated;
revoke all on public.words from anon, authenticated;
grant select on public.words to anon, authenticated;

drop policy if exists "words are readable by everyone" on public.words;
create policy "words are readable by everyone"
  on public.words for select
  to anon, authenticated
  using (true);
