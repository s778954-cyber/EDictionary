# EDictionary

個人英文字典 PWA（iPhone 優先）。規格見 `docs/SPEC.md`，畫面草圖見 `design/`，給 AI 助手的說明見 `CLAUDE.md`／`AGENTS.md`。

## 目前進度：階段 2（核心功能）做完，等驗收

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
- `src/pages/`：11 個畫面，一個檔案一個畫面
- `src/settings.tsx`：語言、外觀、字體大小設定

## 階段 0 的決定
- **UI 元件沒用 Astryx，改用一般 CSS。** 小測過 `@astryxdesign/core@0.7.17`：可以用，但只放兩個元件，打包就多出約 690 KB 程式碼和 340 KB 樣式（整個 App 現在約 310 KB），而且它的外觀（灰色、Figtree 字體）和草圖的薄荷綠科技風差很多，要大量覆蓋樣式。所以退回一般 CSS。
- 套件版本全部鎖定（package.json 裡沒有 `^`）。
- 資料存在手機的 IndexedDB（Dexie）；匯出備份、閃卡測驗、Word／PDF 匯入在階段 3。
