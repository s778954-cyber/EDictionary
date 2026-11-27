# EDictionary

個人英文字典 PWA（iPhone 優先）。規格見 `docs/SPEC.md`，畫面草圖見 `design/`，給 AI 助手的說明見 `CLAUDE.md`／`AGENTS.md`。

## 目前進度：階段 0（UI 外殼，只有假資料）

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
- `src/data/mock.ts`：假資料（單字、片語、4 本情境單字本、1 個待整理）
- `src/pages/`：11 個畫面，一個檔案一個畫面
- `src/settings.tsx`：語言、外觀、字體大小設定

## 階段 0 的決定
- **UI 元件沒用 Astryx，改用一般 CSS。** 小測過 `@astryxdesign/core@0.7.17`：可以用，但只放兩個元件，打包就多出約 690 KB 程式碼和 340 KB 樣式（整個 App 現在約 310 KB），而且它的外觀（灰色、Figtree 字體）和草圖的薄荷綠科技風差很多，要大量覆蓋樣式。所以退回一般 CSS。
- 套件版本全部鎖定（package.json 裡沒有 `^`）。
- 設定先存在瀏覽器 localStorage；階段 2 改進 IndexedDB（Dexie）。
- 發音、加入單字本、匯出備份等按鈕，現在點了會出現「之後階段才做」的提示。
