# EDictionary

個人英文字典 PWA（iPhone 優先）。規格見 `docs/SPEC.md`，畫面草圖見 `design/`，給 AI 助手的說明見 `CLAUDE.md`／`AGENTS.md`。

## 目前進度：階段 2 完成，接著做閃卡加新字與階段 3
網站：https://s778954-cyber.github.io/EDictionary/

## 在電腦上跑起來
需要 Node.js 22.13 以上。

```bash
npm install      # 第一次：下載需要的套件
npm run dev      # 開發模式，終端機會顯示網址
```

想用 iPhone 看：電腦和手機連同一個 Wi‑Fi，`npm run dev` 後用手機 Safari 打開終端機顯示的 `Network:` 那個網址。

## 檔案在哪
- `src/i18n/zh.ts`、`src/i18n/en.ts`：所有畫面文字（中、英各一份）
- `src/styles/tokens.css`：顏色、字體大小等樣式變數（深色／淺色）
- `src/data/`：字典讀取與搜尋（dict.ts）、手機資料庫（db.ts）、連網補查（online.ts）、發音（speak.ts）、Excel 匯入（importFile.ts）
- `public/dict/`：離線字典檔（由 `scripts/build-dict.mjs` 產生）與授權聲明 NOTICE.txt
- `scripts/build-dict.mjs`：在電腦上把 ECDICT、WordNet 轉成字典檔
- `src/pages/`：一個檔案一個畫面（含課程：Lessons、LessonWeek、LessonDetail、LessonImport、LessonQuiz）
- `src/data/lesson.ts`、`src/data/lessonQuiz.ts`：讀 NotebookLM 課堂筆記、依週分組、課程測驗出題
- `src/settings.tsx`：語言、外觀、字體大小設定

## 階段 0 的決定
- **UI 元件沒用 Astryx，改用一般 CSS。** 小測過 `@astryxdesign/core@0.7.17`：可以用，但只放兩個元件，打包就多出約 690 KB 程式碼和 340 KB 樣式（整個 App 現在約 310 KB），而且它的外觀（灰色、Figtree 字體）和草圖的薄荷綠科技風差很多，要大量覆蓋樣式。所以退回一般 CSS。
- 套件版本全部鎖定（package.json 裡沒有 `^`）。
- 資料存在手機的 IndexedDB（Dexie）；匯出備份、閃卡測驗、Word／PDF 匯入在階段 3。

## 雲端單字本（Supabase ＋ Vercel）
單字本頁上方的「雲端單字本」從 Supabase 的 `words` 表讀資料，依分類顯示，中文點一下才出現。資料會存一份在手機，沒網路也能看。

1. **建資料表＋匯入單字**：到 [supabase.com](https://supabase.com) 建一個免費專案 → 左邊 **SQL Editor** → 把 `supabase/setup.sql` 全部內容貼上 → **Run**。會建好 `words` 表並匯入 `data/edictionary_words.json` 的 188 筆；重複執行不會重複新增。
   - 之後 JSON 有新增單字：`node scripts/import-words.mjs --sql` 重新產生 `setup.sql` 再執行一次（已存在的英文會跳過）。
2. **找網址和公開金鑰**：Supabase 專案 → **Project Settings → API**（或 **Data API／API Keys**）：Project URL，以及 `anon` / `publishable` 公開金鑰。**不要**用 `service_role` / `secret` 金鑰。
3. **部署到 Vercel**：到 [vercel.com](https://vercel.com) 用 GitHub 登入 → **Add New → Project** → 選 `EDictionary` → 展開 **Environment Variables** 加兩個：
   - `VITE_SUPABASE_URL` ＝ Project URL
   - `VITE_SUPABASE_ANON_KEY` ＝ 公開金鑰

   → **Deploy**。之後推到 `main` 會自動重新部署。改了環境變數要到 Deployments 按 **Redeploy** 才會生效。
4. 本機開發：把 `.env.example` 複製成 `.env.local` 填上同樣兩個值。

安全設計：資料表開了 RLS，App 用的公開金鑰只能讀，不能新增、修改、刪除。
