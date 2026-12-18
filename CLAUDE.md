# EDictionary

個人英文字典 PWA（給 A2–B1 學習者，iPhone 優先）。完整規格見 `docs/SPEC.md`，畫面草圖見 `design/`（先讀 `design/README.md`）。

## 專案目標
- 免費、可離線的個人英文字典，手機（iPhone）優先，加到主畫面當 App 用。
- 查字（中英雙向）、聽發音、把單字與片語依「情境」收進數量不限的單字本，匯入既有單字。
- 中文／English 介面可即時切換；科技風深色介面。
- 作品集用途，目標約一個月完成第一版。

## 使用的技術
| 層面 | 選用 |
| --- | --- |
| 前端 | React 19 + Vite + TypeScript（版本全部鎖定，不用 `^`） |
| 路由 | react-router（HashRouter，方便放 GitHub Pages） |
| 樣式 | 一般 CSS + 樣式變數（`src/styles/tokens.css`）。Astryx 已在階段 0 實測後不採用：太重、外觀與草圖差太多 |
| 文字 | `src/i18n/zh.ts`、`src/i18n/en.ts` |
| 本機資料 | IndexedDB + Dexie 4（`src/data/db.ts`；設定另外在 localStorage 留一份，開啟時不閃爍） |
| 字典 | ECDICT（MIT），`scripts/build-dict.mjs` 在電腦上精簡＋用 OpenCC 轉台灣繁體，輸出 `public/dict/words.tsv` |
| 同反義詞、衍生詞 | WordNet 3.1（npm `wordnet-db`，Princeton 授權，版權聲明在 `public/dict/NOTICE.txt`），輸出 `public/dict/wordnet.tsv` |
| Excel／Word 匯入 | read-excel-file（.xlsx）＋自寫 CSV 讀取；mammoth（.docx，轉成 HTML 後表格當表格讀、段落用規則找字，`src/data/importText.ts`）。SheetJS 官方下載點在開發環境連不到、npm 上的舊版有已知漏洞，所以不用 |
| 例句 | Tatoeba（CC BY 2.0 FR），`scripts/build-examples.mjs` 從英文句庫挑每字 1–2 句（7–10 字、用字簡單優先），輸出 `public/dict/examples.tsv`（2.45 MB，24,425 字＋5,028 片語；有 Tatoeba 中文翻譯的句子優先，約 25% 有翻譯，OpenCC 轉台灣繁體），離線可用；沒有時才連網找 |
| 例句自動翻譯 | MyMemory 免費翻譯 API（`src/data/translate.ts`，不用金鑰、0 成本、要連網、每天有額度）。例句沒有中文時自動翻成台灣繁體，標「機器翻譯」，跟著眼睛隱藏；翻過的存在 localStorage `edict.mt.v1`（最多 3000 句）不再連網；額度用完或失敗就停一陣子、顯示原本的「＋ 中文翻譯」。開發環境連不到，只用模擬回應測過 |
| 例句核對 | LanguageTool 公開 API（`src/data/grammar.ts`），只在按「檢查例句」時送、每分鐘上限 20 次；要連網 |
| 拆音節 | Hypher + hyphenation.en-us |
| 發音 | 手機內建語音為主；Free Dictionary API 音檔只當加分（iPhone 實測 404） |
| 離線／PWA | vite-plugin-pwa（字典 .tsv 也存進手機） |
| 雲端單字本 | Supabase（免費方案）`words` 表，建表與匯入用 `supabase/setup.sql`（由 `scripts/import-words.mjs --sql` 從 `data/edictionary_words.json` 產生）。App 用 REST 直接讀（不裝 supabase-js），公開金鑰只能讀（RLS），手機留一份副本（Dexie `cloudWords`）離線可看 |
| 部署 | **GitHub Pages（Reid 實際在用）**：https://s778954-cyber.github.io/EDictionary/ ，推到 `main` 由 `.github/workflows/deploy.yml` 自動部署。Vercel 曾嘗試但沒完成（不需要；要用的話直接 Import、不填環境變數）。新版會自動更新（`src/main.tsx` 註冊 Service Worker，切回 App 也檢查） |

## 使用者
Reid，程式新手。請用白話、簡單的方式說明；每一步先說明做什麼、為什麼，再動手；完成後告訴他怎麼在 iPhone 上驗收。直接給結論，不要每次等他追問。回覆用繁體中文。

## 硬性限制
- 全程 0 成本；純前端；不自建後端（Supabase 免費方案當雲端資料庫，2026-11-27 Reid 要求加入「雲端單字本」，取代原本「第一版不做雲端同步」）。
- 所有畫面文字集中在 zh、en 兩份文字檔，不可寫死在元件裡。English 模式以英文釋義為主，中文預設隱藏、點一下顯示。
- 深色模式、字體大小一律用樣式變數控制。
- 不用 KK 音標；用 con·fi·dent 這種拆音節。發音只用單字旁的小喇叭圖示。
- 畫面以 `design/` 草圖為準，要改樣式先問使用者。
- 一次只做一個階段，做完等使用者驗收再進下一階段。

## 固定規則：每完成一個階段
1. 更新本檔的「目前進度」與「下一步」（必要時也更新技術表）。
2. `AGENTS.md` 同步成和本檔一樣的內容。
3. commit 並推上 GitHub 的 `main`。

## 各階段規劃（細節與驗收標準見 `docs/SPEC.md`「開發順序」）
| 階段 | 內容 | 狀態 |
| --- | --- | --- |
| 0 UI 外殼 | 假資料做完 11 個畫面、中英切換、深色模式、字體大小 | ✅ 完成（2026-11-27 驗收） |
| 1 資料實測 | ECDICT 大小與片語涵蓋率、WordNet、發音 API | ✅ 完成（2026-11-27） |
| 2 核心功能 | 中英搜尋、單字與片語詳情、發音、情境單字本、待整理、例句欄、隱藏中文、Excel 匯入、PWA 離線、部署 | ✅ 完成（2026-11-28 Reid 試用：除閃卡一項外都沒問題） |
| 3 加分功能 | 閃卡與測驗、Word／PDF／貼上匯入、例句核對、搜尋紀錄、JSON 備份 | 🚧 進行中（JSON 備份已驗收；Word／貼上匯入 Reid 決定不用、保留不動；測驗已驗收；例句中文翻譯＋例句核對做完待驗收；PDF、搜尋紀錄未開始） |

## 目前進度
- **階段 0**：11 個畫面照草圖完成。依 Reid 驗收意見調整：首頁拿掉搜尋範例與「離線字典就緒」；隱藏中文改成語言切換旁的眼睛圖示；已在單字本的字不顯示加入鈕，改在音節下方用灰色小字列出所屬單字本；「我的例句」加「檢查例句」按鈕，按了才顯示結果。
- **階段 1** 實測結論（Reid 已同意以下 4 點）：
  1. 字典只收常用約 3.5 萬字＋它們的片語，目標 3–4 MB；罕見字用「連網補查」。
  2. 不接 Datamuse，同反義詞只用離線 WordNet。
  3. 沒有反義詞就不顯示「≠ 反義」區塊。
  4. 片語的中文可以自己改（例如 to go 的「外帶」字典裡沒有）。
- 其他實測事實：ECDICT 中文是簡體，要轉繁體；ECDICT 沒有 confidence、confidently 這類衍生詞，改用 WordNet；片語在 ECDICT 只有簡短中文，沒有英文釋義和例句；Hypher 18 個測試字 12 個完全正確。
- **階段 2**（2026-11-27 做完，2026-11-28 Reid 試用通過）：
  - 字典：常用 3.5 萬字（實收 33,652 個原形；ran、colleagues 這類變化形從原形反查）＋ 16,949 個片語（片語裡每個字都在最常用 2,000 名內）。`words.tsv` 4.4 MB（實際下載壓縮後約 2.1 MB）＋ `wordnet.tsv` 0.75 MB，比原訂 3–4 MB 稍大。
  - 假資料 `src/data/mock.ts` 已刪除，11 個畫面都接真資料。第一次打開自動建好 4 本情境單字本（工作、日常生活、超市、餐廳）和「待整理」。
  - 草圖沒有、沿用既有樣式新增的：從下方滑出的「選單字本」面板（可多選、可直接新增一本）、待整理每條旁的「分類」鈕、單字本改名／刪除、「修改中文」（單字和片語都能改）、例句可刪、單字頁也有「+ 新增例句」、閃卡喇叭移到卡片右上角（按鈕不能放在可點的卡片裡）、新的 App 圖示（薄荷綠 E）。
  - 搜尋找不到：英文單字可「連網補查」（Free Dictionary API）或手動新增；片語可手動新增，中文自己填。
  - 存進單字本時背景連網抓一次例句和音檔；音檔抓不到（常見）就用手機內建美式語音。
  - 順手做了「最近搜尋」（最近 8 個打開的字）；閃卡「記得了」會記錄，1、3、7、14、30 天後再出現。
  - 已知限制：ECDICT 的 confident 中文是「有信心的；有把握的」，搜「自信」排不到 confident；片語沒有英文釋義；拆音節偶爾不準（available → avail·able）。
- **雲端單字本**（2026-11-27，Reid 要求，一次做完）：單字本頁上方分「雲端單字本｜我的情境本」兩頁。雲端頁依 category 分類按鈕、subcategory 分組，顯示英文、詞性、例句、小喇叭，中文點一下才顯示（右上眼睛可全部顯示）。188 筆資料在 `data/edictionary_words.json`。Supabase 專案 `rezygeemlmoeswrczict`（ap-southeast-2）已建好、188 筆已匯入，公開金鑰只有 SELECT 權限。網址與 publishable 公開金鑰寫在 `src/cloudConfig.ts`（Vercel 不必設環境變數，有設則優先）。目前雲端只讀，新增單字要改 JSON 再匯入。雲端頁有「整合」按鈕：把雲端字依 category 放進同名情境本（沒有就新建；「工作」併入原本那本），中文、詞性用雲端的，例句記為匯入，可重複按（只補新的）。在 App 裡查字加入的字只存在手機，不會上傳雲端。
- **2026-11-28 Reid 試用回饋已修**：搜尋框注音選字被打斷（改成選完字才搜尋）；新字沒有例句（加離線 Tatoeba 例句）；例句旁加小喇叭；單字本內頁右上加眼睛可隱藏中文（點＊＊＊單獨偷看）；閃卡翻面後喇叭念例句；中文釋義去掉不同詞性重複的意思；新版自動更新。

- **階段 3 第一項：JSON 備份**（2026-11-28）：設定頁「匯出備份」把單字本、收進去的字、例句、歸屬、複習紀錄、最近搜尋存成一個 `.json`（iPhone 跳分享面板可存到「檔案」）；「匯入備份」用合併方式，只補上手機沒有的，不蓋掉現有資料。不備份：字典、雲端副本、連網音檔（匯入後自動改用手機語音）。程式在 `src/data/backup.ts`。Reid 決定略過「閃卡加入新單字」。

- **階段 3 第二項：Word 與貼上文字匯入**（2026-11-28）：匯入頁「Word 檔」選 `.docx`、「貼上文字」貼筆記。真表格直接讀；段落用規則找：`英文 (adj.) 中文`、`英文, 詞性, …, 中文`、`apple - 蘋果`、一行一字、`（例： …）` 接到上一個字當例句。句子裡括號標的英文（如 power cord）是「猜的」，字典也沒有就預設不勾（預覽顯示「從句子裡猜的」）。全部進「待整理」，不自動歸類（Reid 選的）。以 Reid 的 NotebookLM 課堂筆記實測：情緒單字與中文、2 句例句抓得到；PDF 還沒做。
- 已知限制：段落裡的字靠規則，會漏或多抓，所以一定先預覽勾選；請 NotebookLM 固定輸出「英文｜詞性｜中文｜例句」表格最準。

- **階段 3 第三項：測驗（四選一）**（2026-11-28）：複習頁「測驗」→ 看英文選意思，一輪把牌組出完，結束顯示答對題數與答錯的字，可「再測一次」。錯誤選項優先用同一批字，不夠用你存過的字，再不夠用字典最常用 3000 名內的單字（排除人名、縮寫）。答對答錯和閃卡一樣記進複習紀錄。English 模式選項用英文釋義。程式在 `src/pages/Quiz.tsx`、`src/data/quiz.ts`；閃卡與測驗共用 `src/data/deck.ts` 決定牌組。Reid 試用 Word／貼上匯入後覺得手動輸入就好，功能保留不改。

- **選單字本面板修正**（2026-11-28）：iPhone 上「加入單字本」面板的「完成」被底部導覽列蓋住（固定面板放在可捲動區塊裡的 Safari 問題）→ `BookPicker`、`NameSheet` 用 portal 放到 `document.body`。
- **階段 3 第四項：例句中文翻譯＋例句核對**（2026-11-28）：
  - 每句英文例句下面有中文翻譯，跟著眼睛一起隱藏（隱藏時顯示＊＊＊，點一下偷看那一句；English 模式預設隱藏）。翻譯來源：離線例句檔內建的 Tatoeba 翻譯（約 25%）；沒有的可點「＋ 中文翻譯」自己填，也能「修改」。字典來的例句一改翻譯就存成自己的一筆（`ExampleRec.zh`），JSON 備份會一起備份。`scripts/build-examples.mjs` 要多給 `eng-cmn_links.tsv`、`cmn_sentences.tsv`（用法寫在檔案開頭）。
  - 「我的例句」的「檢查例句」改成真的用 LanguageTool 檢查文法（列出有問題的字與建議、英文說明）；仍會檢查有沒有用到目標字。要連網；離線、太頻繁、服務失敗都有提示。開發環境連不到 api.languagetool.org，只用模擬回應測過，真實 API 要在 iPhone 上驗收。
  - 閃卡背面的例句目前沒有顯示翻譯。

- **課程（NotebookLM 課堂筆記）**（2026-12-08，Reid 要求，一次做完）：底部導覽多一個「課程」分頁（搜尋、課程、單字本、複習、設定）。
  - 匯入：課程頁右上「匯入筆記」選 NotebookLM 的 `.docx`／`.txt`／`.md` → 預覽（可改上課日期、勾選字）→ 建立課程。日期從標題或內文抓（「2026 年 12 月 07 日」、Class 1207）。同一天再匯入會合併。讀筆記的規則在 `src/data/lesson.ts`：`英文 (詞性) 中文` 標題行，下面「課堂發問語境／詳細解析／課堂句型／延伸例句」；其他段落存成課堂內容摘要；「課後測驗」段落讀成選擇題（`1. 題目`、`A) …`、`答案：A`、`解析：…`）。課程頁有可複製的「給 NotebookLM 的固定指令」。以 Reid 的 English Class 1207 筆記實測：5 個片語、語境、解析、例句與 3 段摘要都正確。
  - 資料：每堂課 ＝ 一筆 `lessons`（Dexie 第 3 版）＋ 一本 `kind: 'lesson'` 的單字本（id `lesson-YYYY-MM-DD`）。課程單字本不出現在「單字本」列表；選單字本面板另列在「課程」下（見下方整合）。JSON 備份會一起備份課程。
  - 依週分組（週一到週日）：課程首頁列每週 → 週頁列每天的課＋「本週複習」→ 課程頁（複習本課、閃卡、單字展開看語境／解析／例句、加入筆記沒收到的字、課堂內容摘要、刪除課程）。
  - 課程測驗 `src/pages/LessonQuiz.tsx`、`src/data/lessonQuiz.ts`：克漏字（課堂例句挖空）、看中文選英文、課堂情境選片語、筆記附的選擇題。點選作答可改答案，全部做完才一次顯示對錯與解說（Reid 的固定偏好）；「錯題再練」優先出同一個字沒用過的新句子（筆記延伸例句 → 字典例句），沒有新句子才換題型。不用 AI。
- **貼上課堂筆記**（2026-12-08，Reid 手機上沒辦法下載筆記檔）：課程頁右上改成「選檔案｜貼上筆記」。貼上頁 `src/pages/LessonPaste.tsx` 用 `parseLessonText` 讀；從 NotebookLM 複製常常沒有粗體和 #，所以沒有 `**` 時改用規則判斷：第一行是標題、`1. 中文…` 這種短行是段落標題、`英文 (詞性) 中文` 是單字、以冒號結尾的短行是小標題。用 1207 筆記的純文字（有無項目符號都試過）實測：5 個片語、3 段摘要都正確。iPhone 從 NotebookLM 複製出來實際是**整份只有一行**、用 • ◦ 當項目符號（Reid 2026-12-08 提供的樣本），所以會先在 • ◦ 前換行，整份 3 行以內時再在「1. 」段落編號前、`(英文標題)` 後面直接接中文的地方切開；也處理 [1] 引用編號、特殊空白。
  - **表格型筆記**（2026-12-08，Reid 的 1126(2) 樣本）：「單字 / 片語｜詞性｜課堂發問語境｜英文解析與中文意涵」表格，複製後格子會黏成一串（`Overwhelmedadj.Reid 詢問…`）。`tableText` 用「大寫英文字＋緊接詞性」切列，再用「。＋短中文＋指／比／用於…」切出語境、中文、解析；`Embarrassed(Embarrassment)` 的括號字放進解析「相關詞」。Word 檔的真表格由 `rowToWord` 依表頭對欄位。也支援段落裡的 `1. Delighted (adj.) 欣喜的：◦ …（例：I am delighted…）`（例句＋解析）與 `Frustrated (adj.) … vs. Irritated (adj.) …`（一行兩個字，共用說明）。在「核心主題」這類段落找到的字照收，段落內容也保留；只有標題像「單字解析專區」的段落不放進課堂內容。實測 1126(2)：9 個字（5 個表格＋4 個主題段落）、3 段課堂內容都正確；1207 三種格式結果不變。
  - **Markdown 格式**（2026-12-10，Reid 的 1209 樣本）：`| 單字 / 片語 | 詞性 / 標籤 | 課堂發問語境與導師完整解析 | 實戰語料與例句 |` 這種 Markdown 表格由 `mdTables` 轉成一般單字格式（例句欄 → 課堂句型）；第一欄表頭不是「單字／片語」的表格（如直接／間接問句對照表）改成一行一列放進課堂內容。也處理 `1\.` 這種跳脫字元與 `&amp;`。表格沒給中文時存字典的中文（預覽也顯示）；字典沒有的（如 indirect questions、exhausted 這種變化形）先空著，可在單字頁「修改中文」。`Mind if... / Do you mind if...` 取第一種寫法，其他放解析「也可以說」。實測 1209：9 個字、例句、日期 12/09 都正確。
  - **iPhone 複製的表格**（2026-12-10，Reid 在 iPhone 貼上後 0 個字、標題變成「36 個來源」）：`looseTables` 把「一列一行、Tab 隔開」和「每格自己一行」的單字表轉回 Markdown 表格；`UI_LINE` 略過 NotebookLM 畫面字（「36 個來源」等）；日期改成也從內文前 30 行找；文字一律用「Markdown 規則」和「純文字規則」各讀一次，取找到比較多字的。Reid 實際貼的原文還沒拿到，用 1209 原文模擬兩種複製格式測過。之後也先拿掉看不見的方向符號／零寬字元（\u200e 等，iPhone 複製常夾帶，會讓「英文開頭」判斷失效）。貼上頁下方顯示讀取規則版本 `PARSER_VERSION`（`src/data/lesson.ts`），用來確認手機是不是新版；每次改讀取規則要更新它。
  - **iPhone 實際格式確認**（2026-12-10，Reid 截圖，版本 2026-12-10d）：iPhone 從 NotebookLM 複製 1209 筆記是「36 個來源」＋**整份黏成一行**，Markdown 表格的格子也直接黏在一起（`Indirect Questionsn. phr.Reid 聽取…"We use…"Drowsyadj.…`）。`tableText` 現在支援：多個詞性（n. phr.、adv. / n.、v. (3rd person)、phr. (Slang)）、`Mind if... / Do you mind if...`、引號裡的英文句子當例句、`Upstairsadv.` 被切成 ad＋v. 時補回；「老師解析為」不會被當成中文意思。用 1209 原文模擬這種黏成一行的格式測過：9 個字、例句、日期都正確。
  - **保底讀取**（2026-12-11，Reid 的 1210 間接問句筆記，iPhone 貼上原本 0 個字）：`addLoose`（`src/data/lesson.ts`）在一般規則之後再掃整份文字：① 規則找到不到 3 個字時，補抓 `Pharmacy (n.) 藥局`、`Nearest / Closest (adj.)`（拆成兩個字）和 `Would you mind telling me... / Do you mind telling me...（中文）` 這種以 ... 結尾＋（中文）的片語；② 引號裡的英文句子當例句，放進句子裡用到的字，沒對到的放「課堂例句」段落；③「直接問句？間接問句？」連在一起的對照自動變成改寫題（存成 `questions`，選項：正確、語序沒改、少了 if 或動詞沒變回、原本的直接問句），解說用筆記的中文解析。也拿掉開頭「1 天前」這種畫面字。預覽頁：沒單字但有內容或練習時顯示「今天沒有新單字，是句型課…」，不再叫人改格式，也可以直接建立。實測 1210：11 個字／片語、6 題改寫題、日期 12/10。讀取規則版本 2026-12-11a。
- **課程與單字本整合**（2026-12-08，Reid 要求）：課程頁點字 → 直接到一般的單字／片語詳情頁（右邊 ▾ 才展開語境）。詳情頁多一塊「課堂筆記」（`src/components/LessonNotes.tsx`）：這個字出現在哪幾堂課、課堂語境、解析，點日期回那堂課。選單字本面板最下面多「課程」（最近 8 堂＋已勾的），可以把任何字加進某堂課或拿掉；`setBooks` 現在也管課程單字本，並同步 `lessons.words`。
- **例句自動中文翻譯**（2026-12-10，Reid 要求）：單字／片語頁的例句沒有中文時自動翻譯（見技術表），跟著眼睛隱藏、可點＊＊＊偷看；按「修改」會預填機器翻譯，存下來就變成自己的翻譯。課程頁、閃卡背面的例句還沒接。
- **片語搜尋修正**（2026-12-08）：搜尋片語會自動試其他寫法：拿掉開頭 be／to／get、第一個字換原形（be tied up → tied up → tie up）、my／your… 與 one's 互換（recharge my battery → recharge one's battery）。拼錯的片語會出現「你是不是要找」（編輯距離 ≤ 2，例：be tired up → be tied up、tie up）。程式在 `src/data/dict.ts` 的 `phraseKeys`、`suggestPhrases`。

- **雲端課程**（2026-12-18，Reid 要求）：Supabase 新增 `lessons` 表（建表見 `supabase/lessons.sql`，公開金鑰只能讀）。Reid 在電腦跑 `英文課筆記.bat`（Gemini 聽 Preply 錄音整理筆記，不再用 NotebookLM）後，Claude 用 `parseLessonText` 讀筆記、把結果寫進 `lessons`。App 打開課程頁時 `syncCloudLessons()`（`src/data/cloudLessons.ts`）自動抓下來用 `saveLesson` 存進手機，只在雲端 `updated_at` 變了才存（記在 settings `cloudLessonsSeen`），所以手機刪掉的課不會跑回來；有新課會跳提示。`cloud.ts` 多了共用的 `cloudGet()`。第一堂：12/17 Jacob 試上課（15 字、5 題測驗）。

- **名詞可數／不可數標籤**（2026-12-18，Reid 要求）：單字頁音節下面顯示 `C 可數`／`U 不可數`／`C/U 看意思`／`只有複數`，旁邊一句話規則（a / many / a few 或 much / a little），C/U 另附這個字兩種意思的說明。ECDICT 沒有這種資料、複數欄也不可靠（equipments、moneys），所以用 `src/data/countable.ts` 手整理清單（常用不可數約 200 字、兩種都可以約 45 字、只有複數 16 字）；不在清單、字典主要詞性是 n. 且有列複數的才標可數，其他不標（寧可不標也不要標錯）。要補字直接改這個檔的清單。不可數／只有複數的字，詞形變化不顯示字典列的錯誤複數（equipments）。

- **句子庫**（2026-12-18，Reid 要求）：單字本頁上方第三個分頁「句子庫」（`src/components/SentenceBank.tsx`）。兩個來源：① 基本句子 46 句（`src/data/coreSentences.ts`，Claude 依 Reid 的背景寫的面試 16、餐廳 16、日常 14，`tip` 標出這句練到的常錯文法）；② 課堂句子：直接從手機裡的課程讀（`lessonSentences()` in `src/data/sentences.ts`），段落標題含「說錯／錯句」的 `時間 → 錯句 → 正確句 → 原因` 變成「課堂錯句」，含「大聲」的 `英文（中文）` 變成「課堂句子」，不用另外輸入；打開句子庫也會 `syncCloudLessons()` 抓新課。兩種看法：「看句子」（英文＋喇叭，中文點一下才顯示，錯句顯示原本講法與重點）、「中→英練習」（先看中文或原本的錯句，自己說，再點一下看英文）。要加基本句子改 `coreSentences.ts`；課堂筆記要保留「我說錯的句子」「今天要大聲念的句子」兩個段落標題。

- **版本與手動更新**（2026-12-18，Reid 在 iPhone 看不到新功能）：設定頁最下面「VERSION 版本」顯示打包時間（台灣時間，`vite.config.ts` 的 `__BUILD__`），用來確認手機是不是新版；「檢查更新」呼叫 Service Worker `update()`，有新版就自動重新整理；「強制更新」解除 Service Worker、清掉快取後重新載入（IndexedDB 的單字本、課程不受影響）。

## 下一步
0. **請 Reid 驗收句子庫**（2026-12-18）：單字本 → 句子庫，看面試／餐廳／日常／課堂錯句／課堂句子，切換「中→英練習」。
0. **請 Reid 驗收可數／不可數標籤**（2026-12-18）：查 equipment、chance、experience、clothes，看單字下面的標籤。
0. **請 Reid 驗收雲端課程**（2026-12-18）：iPhone 打開「課程」→ 應跳出「雲端新增了 1 堂課」，12/14–12/20 這週出現 12/17。
0. **請 Reid 驗收課程功能**（2026-12-08）：在 iPhone 用「貼上筆記」貼一份課堂筆記 → 看課程頁、本週複習、錯題再練；搜尋 be tied up、be tired up。之後上課用「給 NotebookLM 的固定指令」整理，才會有延伸例句和課後測驗。
1. ~~閃卡要能加入新單字~~ ✅ 2026-11-28 已做：複習頁「選擇單字本」多了「全部單字（所有單字本）」並設為預設，新加的字一定在裡面、排最前面（`ALL_BOOKS` in `src/data/books.ts`）。也修了閃卡在複習紀錄還沒讀好就決定牌組的問題。說明給 Reid：首頁「已存單字」是全部字數，「待複習」會少掉按過「記得了」、還沒到期的字（1、3、7、14、30 天後再出現），所以 189 vs 188 是正常的。請 Reid 在 iPhone 確認。
2. 階段 3 的 JSON 備份、測驗已驗收；例句中文翻譯＋例句核對待 Reid 驗收；然後依 `docs/SPEC.md` 做階段 3：閃卡的測驗模式（四選一）、貼上文字／Word／PDF 匯入、例句核對（LanguageTool）、**JSON 備份匯出／匯入**（優先，手機資料只存在本機）。
3. 可選：雲端雙向同步（Supabase Auth 登入後可寫入；目前公開金鑰只能讀）。

## 給新對話的開發環境備註
- 工作分支 `claude/nifty-edison-tznhpy`，每次做完同時推到 `main`（Reid 已同意）。
- 雲端開發環境請用「EDictionary」環境（有開放 downloads.tatoeba.org、api.dictionaryapi.dev）。
- Supabase 專案 `rezygeemlmoeswrczict`；若對話有 Supabase 工具可直接查表、改權限。
- 重新產生資料：`node scripts/build-dict.mjs 路徑/ecdict.csv`（ECDICT 從 GitHub raw 下載）→ `node scripts/build-examples.mjs 路徑/eng_sentences.tsv`（Tatoeba）。雲端單字：改 `data/edictionary_words.json` → `node scripts/import-words.mjs --sql` → 把 `supabase/setup.sql` 貼到 Supabase SQL Editor。
- 檢查：`npx tsc -b`、`npm run lint`、`npm run build`；畫面用 Playwright 測（`vite preview` 後跑）。
