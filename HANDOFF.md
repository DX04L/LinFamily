# Vital-X 交接文件

> 狀態時間：2026-12-28。程式基準：`DX04L/LinFamily` 的 `main`，commit `10adf17`（PR 357 合併後）。
> 適用範圍：只有 Vital-X（`vital-x/`），不含 LinFamily 其他 App。接手的 AI 不限供應商。
> 本 repo 公開。本文不含金鑰、個人健康數值與 email。需要這些資訊時請直接問站主，也不要把它們寫進 repo、PR 或測試。
> 每次交接前更新本檔的狀態時間、第 6 節和第 7 節，不另開新檔。

## 0. 先讀這段

你要接手 Vital-X 的後續開發。Vital-X 是家用健康 App，正式站是 <https://linfamily.pages.dev/vital-x/>，程式在 GitHub repo `DX04L/LinFamily` 的 `vital-x/` 和 `functions/api/health-coach.js`。

開始前請做三件事：

1. 確認你實際能做什麼：能不能讀 repo、執行測試、推分支、開 PR。做不到的要直說，改為提供可套用的完整修改，不要說成已經完成。
2. 讀 `main` 的最新版本。本文是快照，和程式不一致時以程式為準。
3. 用幾句話回報你理解的目標、現況和建議的下一步，等站主選定後再動手。

到狀態時間為止，沒有做到一半的 Vital-X 程式，也沒有未合併的 Vital-X 功能 PR。下一步要做什麼由站主決定，建議順序見第 7 節。

## 1. 目標與已定案的方向

**目標**：做一個以 AI 為核心的個人與家庭健康 App。記錄飲食、運動、血壓、體重和健檢要夠省事，AI 要能根據本人的紀錄給建議，並直接調整飲食與運動分頁。

已由站主決定，不要自行推翻：

- 總覽（Dashboard）版面固定，AI 不能改。飲食和運動分頁的計畫區可以由 AI 修改。
- 分頁只有四個：總覽、飲食、運動、健檢。血壓與心跳、體重是總覽上的項目，點進去才是專頁。
- 飲食和運動是頁內分頁，AI 助理放在頁面裡，不用 pop-up。
- 選單在右上角 `☰`，外觀照站主的選單規範，和其他自家站一致。`☰` 不加圓圈。
- 頂列順序：Logo、`Vital-X`、同步狀態；日期置中；右側是 AI 健康顧問和選單。
- 「記錄飲食」按下去直接開相機，拍完選「記錄」或「給建議」。原照片不存檔，只存文字和小縮圖。
- 寬螢幕要用滿整個視窗並重新排列，不只是放大。
- 視覺是細緻的 cyberpunk 霓虹風。站主不喜歡粗糙的線條和太可愛的圖示。
- 每個 LinFamily 會員各有一份健康資料，互相看不到。
- 登入用 Google，資料庫先用現有的 Firebase。

## 2. 系統架構

| 層 | 做法 |
|---|---|
| 前端 | 純 HTML、CSS 和原生 ES modules。沒有框架、沒有 build step，也沒有 `package.json`。例外是 3D 人形，見第 5 節 |
| 主機 | Cloudflare Pages。`functions/` 是 Pages Functions |
| 登入 | Firebase Authentication 的 Google popup，專案 `linfamily-31cb6`。已決定不用 One Tap |
| 資料庫 | Cloud Firestore，規則在 repo 根目錄 `firestore.rules` |
| AI | Google Gemini，一律經過 `functions/_lib/ai-gateway.js` 的 `callAI` |
| 藍牙 | Web Bluetooth，只有 Android 或電腦的 Chrome／Edge 能用 |

### 主要檔案

| 檔案（`vital-x/` 底下） | 用途 |
|---|---|
| `index.html` | 外殼、頂列、分頁、總覽骨架 |
| `js/access.js` | 登入與會員驗證，通過後才載入 App |
| `js/app.js` | 狀態、存檔、事件分派（`data-act`） |
| `js/pages.js` | hash 路由：`#ledger` 飲食、`#plan` 運動、`#checkup` 健檢、`#bp`、`#weight`、`#devices`、`#profile`、`#week` 等 |
| `js/dashboard.js` | 總覽 |
| `js/workspace.js` | 飲食與運動分頁、頁內 AI 助理、`aiContext()`、AI 同意文字 `CONSENT` |
| `js/board.js` | AI 可用的區塊與操作清單，前後端共用同一份驗證 |
| `js/chat.js` | AI 健康顧問、文字記餐、「用一句話更新」 |
| `js/plate.js` | 拍照記餐 |
| `js/clinic.js`、`js/reports.js`、`js/bp.js` | 健檢、血壓與心跳 |
| `js/weight.js`、`js/scale.js` | 體重頁、小米體重計協定 |
| `js/remember.js` | 記住藍牙裝置，按一次就連 |
| `js/devices.js`、`js/device-page.js` | 我的裝置與已知型號規格 |
| `js/cloud.js`、`js/schema.js`、`js/model.js` | Firestore 讀寫、資料驗證、欄位範圍與計算 |
| `js/charts.js` | 趨勢圖 |
| `README.md` | 產品規格正本。**改功能前先讀前半的「第二版」** |

後端：

- `functions/api/health-coach.js`：所有 Vital-X 的 AI 請求。
- `functions/api/health.js`：`GET` 驗證會員，仍在使用。`POST` 已沒有畫面使用，只留給尚未更新的舊頁面。
- `functions/_lib/health-auth.js`：驗證 Firebase token 與會員身分、限流。
- `functions/_lib/health-safety.js`：急症字詞與固定安全回覆。

### 資料放在哪裡

- 路徑是 `users/{uid}`。站主的三個帳號視為同一人，共用 `users/darren`。
- `health/main` 放目標、計畫區塊、對話、裝置、狀況更新等。`health/m-YYYY-MM` 放當月每日紀錄。`health/c-<報告 id>` 放健檢報告。
- `health_photos` 放舌照。`health_files` 放健檢原始檔，切成 850 KB 分段。
- `health/` 的每份文件有 `rev`，在 transaction 內比對，避免舊畫面覆蓋新資料。改存檔流程時必須保留。
- 刻意不開 Firestore 本機快取，避免健康資料留在共用裝置。
- 日期一律是台北日期。

### AI 怎麼接

四種請求都送到 `POST /api/health-coach`，用 `kind` 區分：

| `kind` | 用在哪裡 |
|---|---|
| `chat` | 飲食助理、運動教練（含舌照提問） |
| `plate` | 餐照：一次取回文字紀錄和三種建議 |
| `report` | 健檢 PDF 或照片轉成數據 |
| `assist` | AI 健康顧問、文字記餐、「用一句話更新」（PR 357 新增） |

- 金鑰是 Cloudflare 環境變數 `GEMINI_API_KEY`，已設定在正式環境，前端和 repo 都沒有。
- 模型名單在 `health-coach.js` 的 `MODELS`，可用環境變數 `AI_MODELS` 一次覆蓋。
- 本機算得出來的（內建食典、`parseProfile()`）不送 AI。AI 無法使用時退回本機答案。

## 3. 不能破壞的規則

**安全**

- AI 只回傳固定格式的 JSON，不能回傳 HTML。前後端都要驗證。
- 頁內助理對計畫區塊、目標和運動課表的修改會直接套用，可復原最多五步。
- 由 AI 整理的餐點和數值，以及健康顧問提出的課表，都是草稿，要本人按確認才存。拍照流程的「記錄」按鈕就是確認。
- 健檢轉錄要由本人核對後才存，原始報告內容不改。
- 胸痛等急症字詞先由本機攔下，不送 AI。
- 涉及停藥、改劑量、斷食或極低熱量的回覆整份捨棄。
- 不做診斷。血壓達嚴重門檻或有不適時不安排運動。

**隱私**

- `LinFamily` 是公開 repo。真實健檢資料、報告、截圖、email 都不能進 repo、PR 或測試，測試一律用假資料。
- 使用者同意後才把資料送給 Gemini。如果改變送出的欄位，要同步更新 `CONSENT` 的文字。
- 把健康資料送到新的外部服務、加新的付費服務或新金鑰，都要先由站主決定。

**共用規範**

- 呼叫 AI 不可自己 `fetch` 供應商，一律用 `callAI`（紀錄 `LF-000003`）。
- 標有 `@identity` 的帳號名單由 `shared/identity/sync.mjs` 產生，不可手改。
- 用相對路徑，不用 `/images/...` 這類根路徑，因為網站也會掛在其他路徑底下。
- 介面文字用繁體中文（台灣用語），觸控區至少 44×44 px，深淺色都要檢查。

## 4. 開發原則放在哪裡

依任務讀需要的部分，不要整包讀：

1. `LinFamily/AGENTS.md`：關鍵字對應的既有決定。
2. `LinFamily/DEV-GUIDE.md`：全站共用準則。
3. `LinFamily/vital-x/README.md`：Vital-X 規格與待辦。
4. `DX04L/core-AI`（private repo，需要站主授權你讀取）：
   - `development/guidelines/INDEX.md`：開發準則索引。
   - `development/guidelines/10-ui-reference.md`：UI 與選單規範。
   - `development/guidelines/13-workflow.md`：工作方式與授權範圍。
   - `development/guidelines/16-change-release.md`：變更、回歸與發布驗收。
   - `catalog/CORE.INDEX.CONTEXT-ROUTING.000004.md`：站主說「記下來」時該寫到哪裡。

文件裡的 Darren、Henry、Owner 指的都是站主本人。

## 5. 開發、測試與部署

### 流程

1. 從最新的 `main` 開新分支，一個 PR 只做一件事。
2. 修改並跑測試。畫面改動要附手機和電腦截圖。
3. 開 PR，用白話說明改了什麼、怎麼測、哪些沒測到。Cloudflare 會自動產生預覽網址。
4. 等站主看過並回覆「合併」或「上線」。
5. 合併前再確認 `main` 有沒有新改動，有衝突以最新 `main` 為準。
6. 合併到 `main` 後，Cloudflare Pages 自動部署正式站。
7. 確認正式站的檔案已是新版，再回報完成。

不要直接推 `main`，不要 force-push。

### 測試指令

在 repo 根目錄執行，Node.js 22，不用安裝套件：

```sh
node --test tests/health-*.test.mjs tests/ai-endpoints.test.mjs
```

2026-12-28 在 `10adf17` 執行，94 項全部通過。

Firestore 規則測試是 `tests/firestore/health-rules.test.mjs`，需要 Java 和 Firebase emulator，安裝方式看 `.github/workflows/messenger-rules.yml`。

### 容易踩到的地方

- **Firestore 規則不會隨 PR 部署。** 改了 `firestore.rules` 後，要由站主到 Firebase Console 發布。先發布規則，再合併依賴它的程式。整份覆蓋前要請站主備份線上版。
- **Firebase 和 Cloudflare 主控台由站主操作。** 請寫清楚去哪裡、填什麼。
- **模組網址有 `?v=` 版本號。** 同一個檔案在所有 `import` 的版本要一致，否則瀏覽器會載入兩份，狀態會分開。要升版就搜尋全部引用一起改。
- **正式站的 HTML 和 repo 不會完全相同。** 部署後會自動插入共用的登入與返回按鈕程式。比對版本請看 JS 檔。
- **3D 人形需要另外打包。** 改 `vital-x/figure/*.js` 後，依 `vital-x/figure/README.md` 用 `esbuild` 重建 `vital-x/vendor/body3d.v1.js`。
- **每月紀錄存在同一份文件，Firestore 上限 1 MiB。** 不要把照片或大量資料塞進去。
- **先前的工作曾回報 LinFamily 首頁 App 櫃有 5 項舊測試失敗，** 改動前就存在，和 Vital-X 無關。本次沒有重跑確認。

## 6. 已完成

| PR | 內容 |
|---|---|
| [322](https://github.com/DX04L/LinFamily/pull/322) | 分頁、AI 助理、藍牙血壓、健檢紀錄、Google 登入與資料庫 |
| [326](https://github.com/DX04L/LinFamily/pull/326) | 健檢後的狀況更新（手術、就診、檢查、用藥） |
| [336](https://github.com/DX04L/LinFamily/pull/336) | 每個會員各自一份資料，開放給家人 |
| [338](https://github.com/DX04L/LinFamily/pull/338)、[339](https://github.com/DX04L/LinFamily/pull/339) | 小米體重計接收、我的裝置 |
| [341](https://github.com/DX04L/LinFamily/pull/341) | 記住藍牙裝置，按一次就連 |
| [342](https://github.com/DX04L/LinFamily/pull/342)、[343](https://github.com/DX04L/LinFamily/pull/343) | 右上選單、人形與食物圖示、寬螢幕版面 |
| [344](https://github.com/DX04L/LinFamily/pull/344) | 拍照記錄飲食與建議 |
| [345](https://github.com/DX04L/LinFamily/pull/345) | 血壓與體重趨勢圖重畫 |
| [347](https://github.com/DX04L/LinFamily/pull/347)、[353](https://github.com/DX04L/LinFamily/pull/353) | 可旋轉的 3D 人形、器官圖層、卡片開關 |
| [352](https://github.com/DX04L/LinFamily/pull/352) | 體重與目標體重直接填數字，看得懂口語 |
| [354](https://github.com/DX04L/LinFamily/pull/354) | 血壓與心跳移到總覽卡片，點進專頁 |
| [357](https://github.com/DX04L/LinFamily/pull/357) | AI 健康顧問、文字記餐、「用一句話更新」接上 Gemini |

全部已合併。PR 357 的正式站 JS 檔已核對和 `main` 相同。

### 已有實際使用證據

- 站主用正式帳號登入，畫面顯示「已同步」，紀錄有保存。由此推論登入、Firestore 規則和基本存檔可用。
- 血壓計 AOJ-33A 和小米體重計 `XMTZC01HM` 都已實機接收成功。`vital-x/README.md` 寫體重計「待實機驗收」，這句已過時，下次改文件時一併更新。

### 還沒有實測證據

- 正式帳號下的真實 Gemini 回覆：健康顧問、文字記餐、「用一句話更新」、餐照辨識、飲食與運動助理的品質。
- AI 草稿按下確認後，寫入正式資料庫。
- 真實手機相機的拍照流程、語音輸入、實體手機版面、Safari。
- 「按一次就連」。需要先在每台裝置的 Chrome 開啟 `chrome://flags/#enable-web-bluetooth-new-permissions-backend`。
- 血壓計第二次接收時是否正確略過舊紀錄（程式有處理，尚未收到實測結果）。
- 目標體重在正式帳號的存檔。
- 健檢報告以「PDF 加資料檔」匯入的完整流程，尚未收到最後結果。
- 家人帳號登入與切換帳號。
- 3D 人形在實體手機上的效能。

## 7. 待辦與建議順序

順序是建議，由站主決定。

**A. 先驗收 AI（建議第一個做）**
請站主登入後各試一次：問健康顧問一個和自己紀錄有關的問題、打字記一餐、用一句話更新一個數值、拍一餐。把失敗的那句話或截圖貼回來再修。這些功能剛上線，先確認能用，再加新功能。

**B. 決定全自動接收的做法（等站主決定）**
目標是量完就自動上傳，不用開網頁。血壓計和體重計都固定在家。

| 選項 | 優點 | 代價 |
|---|---|---|
| ESP32 接收器（先前的建議） | 手機和電腦都不用在旁邊，iPhone 使用者也能受惠 | 要買硬體、燒錄，只在家裡有效 |
| Android App | 可以背景接收，也能經 Health Connect 讀手錶資料 | 要維護 App，省電機制可能中斷接收 |
| Windows App | 可以自動選裝置 | 電腦要開著且在附近 |
| 維持現在的網頁接收 | 不用開發 | 要自己按 |

- 站主也問過自製 Chromium 瀏覽器。先前的建議是不要，因為安全更新要長期自己維護。
- ESPHome 文件列出支援 `XMTZC01HM`。AOJ-33A 搭配 ESP32 沒有找到案例，要先小規模試。
- 如果買 ESP32，先前建議 ESP32-DevKitC（WROOM-32D）。不要買 ESP32-S2，它沒有藍牙。
- 接收端、裝置專用金鑰和「待確認」清單都還沒開發。先前的設計是金鑰只能新增讀數、不能讀資料，讀數先進「待確認」，由本人認領，避免家人的資料混在一起。
- 有一個未驗收的 Android 試作 [PR 156](https://github.com/DX04L/LinFamily/pull/156)，可以當起點。

**C. 小米手錶資料（站主問過，尚未決定）**
型號可能是 Xiaomi Watch S4，待確認。先前建議先做 Mi Fitness 匯出檔的 CSV 匯入（步數、睡眠、心率、運動），覺得有用再考慮 Android App 加 Health Connect。實際欄位要看匯出檔。不建議用非官方工具登入小米帳號。

**D. 家庭與兒童（站主要求先記錄，後續再做）**
不同帳號可以連結成家庭、互看資料，並附帶兒童。開發前要先定邀請與解除方式、可看範圍、能否代填，以及兒童資料歸屬。兒童不能沿用成人的減重、熱量與血壓標準。細節在 `vital-x/README.md` 的「待辦：家庭與兒童」。

**E. 需要補的風險項目**

- App 內沒有「刪除我的全部健康資料」的功能，現有規則也不允許刪除 `main` 和每月紀錄。家人已能使用，建議補上刪除流程。
- `vital-x/README.md` 要求確認 Gemini 的資料保留條款，沒有找到已完成的紀錄。
- 沒有綁定 Cloudflare Rate Limiting 時，限流只在單一執行個體有效，無法限制總用量。是否已綁定要由站主在 Cloudflare 查看。

**F. 可以之後再做**

- 確認沒有舊頁面使用後，移除 `functions/api/health.js` 的 `POST`。
- AI 主動每週回顧。
- iPhone 接收藍牙的替代方式。iPhone 的瀏覽器不支援 Web Bluetooth。

## 8. 和站主合作的方式

完整的個人偏好在 `DX04L/core-AI` 的 `profiles/owner/README.md`（private），以那份為準，不要抄進這個公開 repo。這裡只列本專案需要的部分：

- 用繁體中文，先講結論。技術名詞、指令和路徑保留原文。
- 大的版面或方向改動，先給建議和示意圖，確認後才改。
- 需要決定時，先給建議，再列出可行選項、理由和取捨，分清楚事實、推論和未知。
- 重大架構、安全、費用和產品方向由站主做最後決定。
- 沒有實際做過或測過，不能說完成、已測試或已驗證。
- 站主看過 PR 後回「合併」、「都合併」或「上線」才合併。這個同意只包含當時討論的 PR。
- 操作要少按幾下、點了就能用，不要多一層頁面。

## 9. 怎麼開始

站主會說「讀 `DX04L/core-AI`，接手 Vital-X」。接著請做：

1. 讀本檔，再讀 `vital-x/README.md`、`AGENTS.md` 和 `functions/api/health-coach.js` 的最新 `main`。
2. 先不改程式，簡短回報：你理解的目標和現況、你實際能做什麼和缺什麼權限、建議的下一步和理由。
3. 站主選定後，用分支加 PR 進行。
