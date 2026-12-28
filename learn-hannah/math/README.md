# Learn Hannah Math｜三上數學（第五、六課）

開發交接：2026-12-04（台灣時間）；本輪停止於 `20261204v12`。  
正式入口：https://linfamily.pages.dev/learn-hannah/math/  
共用設計正本：[Education Engine｜EDU-ENGINE-001（Core AI，私人 repo，需授權）](https://github.com/DX04L/core-AI/blob/main/knowledge/education/CORE.ENGINE.EDUCATION-ENGINE.000036.md)。

## 目前實作

- 三關簡單、中級、高級，每關 50 題、三顆愛心，任意順序可開始。每關累積答對 50 題獲一顆大星星，三顆共 150 題為單元完成。
- 各關進度、愛心、難度、當輪覆蓋及待處理答錯狀態分開保存；切關或重整不重置其他關卡，獎勵保留；歷史弱點、答題統計及防背答案歷史共享。
- 答錯先提示並選擇用愛心續答或本關歸零；三顆都可保命，第四次才強制歸零。歸零後保留學習程度並適度降難度。
- 91 種動態題型；30 個核心課程知識點與 8 個高級延伸必考題型。簡單 Lv.1–2，中級 Lv.2–4，高級 Lv.3–5；每關安排必考題型、弱點補強和題型輪替。50 題過關與「全對且必考知識點均驗證」精熟判定分開。
- 防背答案：同模板再次出題重新排列選項與圖形標籤，答案、提示、解析、判分同步映射；具上一輪排列記憶及確定性換位。填充、畫圖等不適用選項洗牌者由題型本身變化。
- 既有 Pinky／Blues 每五題鼓勵、注音、大圖、方格繪圖、三角板/透明紙比角工具、填充、複選、排序與 Bug Report 保留。
- Bug Report：存題幹、原始產題資料、圖形、答案、版本及畫面到本裝置；支援時另存 PNG，否則 HTML/SVG。前兩次連續回報可無損替換同難度不同模板，第三次仍可回報但不再免費跳題。設定頁可匯出 HTML；尚無後端同步或 AI 自動修復。
- 換題時檢查新版，安全點重新載入；首頁支援自己的下拉更新，不應返回 LF 首頁。

## 檔案與資料

| 路徑 | 用途 |
|---|---|
| `index.html` | App 入口，CSS／JS 版本參數 |
| `js/math-app.js` | 題庫、產題、難度、精熟、進度、畫面、回報與安全更新的目前實作 |
| `css/learn.css` | 注音、圖形與手機排版 |
| `js/pull-refresh.js` | App 內下拉更新 |
| `../../fonts/BpmfGenSenRounded-R.ttf`（由 CSS 相對路徑引用） | 既有注音字型 |

學習資料 localStorage `linfamily_learn_math_3a_u5_v2`；回報 `linfamily_math_bug_reports_v1`。不得因升版改 key 或清除資料。v11/v12 由現有進度遷移至第一關或原所在關卡；v12 `stageProgress` 保存每關快照、`stageAwards` 保存已取得大星星。保留 `presentationHistory` 與歷史學習紀錄；不跨裝置同步。

## 版本里程碑

| 版本 | 主要變更 |
|---|---|
| v4–v5 | 教材範圍動態練習模板、圈角、點選直角、描畫 |
| v6 | 注音與大圖、每次錯誤扣星（已由 v7 愛心自主選擇規則取代） |
| v7 | 五級精熟學習、保留進度、自選三愛心及適度降級、安全點更新 |
| v8 | Bug Report、本機畫面與資料保存、同難度替換、匯出 |
| v9 | 擴充至 91 題型、30 知識點、填充／複選／排序／透明紙操作 |
| v10 | 重複題目防背答案、選項和標籤同步換位 |
| v11 | 三關各 50 題、三大星星 |
| v12 | 解除順序限制、獨立關卡快照與保存 |

v12 實作 commit [4820833](https://github.com/DX04L/LinFamily/commit/4820833d056dbf31c8d0bb8f2a8e818e3b116b05)，入口 commit [5495d84](https://github.com/DX04L/LinFamily/commit/5495d84dbb883cc6425a3a31679e638e9aceda0c)。

## 驗證與限制

- 已在開發對話內以 JavaScript 執行語法、題庫結構、隨機排列、50 題／三關的覆蓋模擬、愛心、遷移與獨立快照測試。v12 最後 120 輪切關與保存測試及舊關卡遷移通過。
- 這些測試尚未全部固化為 repo 內 CI／Playwright 腳本；不能等同真實瀏覽器操作或全部數學答案正確。正式站部署版本尚未獨立驗證。
- 原始坊間與學校評量題型已作參考，但未完成逐題來源／授權核對；未宣稱原卷全數收錄或學習成效已實證。
- 待辦：手機實測、數學圖形／答案獨立校驗、教材對照矩陣、難度校準、持續回歸測試。回報截圖依瀏覽器能力，HTML/SVG 為備援。

## 下一次開發

先閱讀 Core AI 的 [Education Engine](https://github.com/DX04L/core-AI/blob/main/knowledge/education/CORE.ENGINE.EDUCATION-ENGINE.000036.md) 與開發原則。國語 3GD 是下一個適配候選，今天不改國語程式；先盤點國語教材／舊進度與題型，套用相同三關、愛心、精熟、防背答案、鼓勵及回報契約，但使用國語專屬知識點與判分。經兩科實證後再評估抽出共用程式模組。本輪只補文件，不修改正式 App 或其他站。

## 2026-12-05｜統一 Math App
- App 櫃保留既有 `hannah-math` ID、Math 名稱、入口 `/learn-hannah/math/`、icon.svg 路徑；換成四則運算 SVG 圖示，不修改 LF App 櫃配置或 Firestore。
- 首頁課程選擇：第五課 `angle.html`、第六課 `area/`，各自顯示既有三顆星與累積答對進度。兩課儲存鍵及 Bug Report 鍵保持不變；不新增 iframe 或 App 櫃項目。
- 兩課首頁「全部課程」返回選課；既有 `/math/#/play`、`#/concept` 舊連結導向第五課。第五課安全更新查詢 `angle.html`，第六課維持 `area/index.html`。
- 第五課 v13、第六課 v3 只變更導航與版本；未重寫題庫及評分。第六課來源見 [area/README.md](area/README.md)。
- 待驗證：Cloudflare 版本、真實手機及 App 櫃內導航；現有 CI/Playwright 未完整導入。


## 三上第七至九課（2026-12-05）
- 新增除法、公升和毫升、分數於原 Math 首頁。三新課共用 runtime、題庫來源矩陣與獨立進度。見 [來源及限制](SOURCES-789.md)。
- 已提交 main，未完成正式網站／真機驗收。原始PDF下載受阻，不稱已下載；可由原站連結取得。


## 2026-12-05｜五至九課來源追溯補強
已接入[三上共用題庫中心](question-bank/README.md)，新增14種來源衍生模板、全五課180關精熟模擬通過。原始PDF下載及20–30份考卷完整驗收仍未達成；維持原進度，正式站/真機待驗證。


## 共用 Education Engine 規範（唯一正本）
本 App 是同一 Education Engine（EDU-ENGINE-001）的科目適配，不是獨立引擎版本。每次開發先讀 [Core AI 最新正本](https://github.com/DX04L/core-AI/blob/main/knowledge/education/CORE.ENGINE.EDUCATION-ENGINE.000036.md) 第9、10節；[共用入口](../../learn-hannah/README.md)。本 README 的歷史規範、研究階段及驗收敘述如有差異，以正本為準；保留本 App 版本與實作紀錄，不另訂題庫研究流程。當前採 Question-first Research，研究高頻、特殊及綜合命題；學習內容深度研究留待後續共用討論。


## 2026-12-05｜先學習，再練習
第五至九課首頁在星星及選關區前放置「先學習・本課重點」；共用 `js/lesson-review.js`，每課五個重點，含原創圖解、例子及易錯提醒。保留 `#/concept`、自由選關、`#/play`、儲存鍵及既有題庫；讀完可回首頁選關或繼續本關。角v16、面積v6、7–9 runtime v4。共用規範見 Core AI 正本。此輪僅教學導讀與入口，不改題目或計分。語法、入口與閱讀內容結構已檢查，正式站／真機仍待驗證。
