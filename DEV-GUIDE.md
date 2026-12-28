# LinFamily 開發準則（所有 App 共用）

之後新增或修改任何站（LF、DX、YA、SR 和以後的新站）都照這份。**LF 是範本**：新 App 從 LF 複製開始。

## 1. 架構與網址
- 全部站掛在同一個網域，用路徑區分，**不用子網域**（子網域會出現瀏覽器那一列、登入也無法共用）。
  - DX：`clc-dx04.pages.dev/`　LF：`/lf/`　YA：`/ya/`　SR：`/sr/`
  - 轉送設定在 DX04 的 `_worker.js` → `SITES`（新站加一行）。
- 層級：**LF（最高）→ DX → YA、SR**；之後的新站（2.2、2.3…）放在 LF 底下。
- 以後若換自己的網域，只要在 Cloudflare Pages（clc-dx04 專案）加 Custom domain，並把程式裡寫死的 `clc-dx04.pages.dev` 換掉。
- 新站程式一律用**相對路徑**（`images/a.png`），不要用 `/images/a.png`，才能掛在任何路徑底下。

## 2. 登入（單一登入，DX04 的 `clc-sso.js`）
- **2026-12-03 平台決策**：LF、DX、YA、SR 與後續自家站台的 Google 互動式登入一律使用 Firebase Authentication SDK 的 Google popup，不使用 Google One Tap／GIS／FedCM 小卡。LF 原本已是此流程，無需重寫。保留 OAuth 2.0、Firebase Token、OAuth Client ID、入口保管箱與既有 SSO／角色權限。遇到 origin_mismatch 先檢查 OAuth 授權來源與 Firebase Authorized domains，不放寬權限。共用正本：[DX 登入架構](https://github.com/CLC-Darren/clc-dx04/blob/main/docs/login-architecture.md)。
- **登入只往下帶**：LF 登入 → DX、YA、SR 全部自動登入；DX 登入 → YA、SR；YA、SR 只登入自己。
- **登出：任一站登出，全部登出。**
- 層級表在 `clc-sso.js` 的 `PARENT`（例：`xx: 'lf'`）；有下層的站要在 `API_KEYS` 放它的 Firebase apiKey（公開值）。
- 每個站根目錄放 `clc-site.json`：`{ "name": "...", "firebase": { ...Firebase 設定... } }`。
- 新站 Firebase 要設定：
  1. Authentication → Settings → 已授權網域：加 `clc-dx04.pages.dev`
  2. Authentication → Sign-in method → Google → Safelist client IDs：加**所有上層站**的 Web client ID（至少 LF 的）
- 共用憑證為 Google 規定的 1 小時效期，超過要在該站自己按一次登入。

## 3. 權限
- Superuser：三位，是同一個人（Daddy），在 LF、DX、YA、SR 都是 Superuser（2026-12-17 Henry 決定，取代先前「YA／SR 不在範圍」）：`darren710404@gmail.com`、`darren.lin@twclc.org`、`henrylin710404@gmail.com`。三個 Google 登入身分共用原有 owner 桌面，不另建桌面。
- 名單唯一來源是 [Identity Engine](https://github.com/DX04L/shared-engines/blob/main/auth/identity/README.md) 的 `people.json`。本 repo 標了 `@identity` 的名單（前端、Rules、Functions）由 `shared/identity/sync.mjs` 產生，不要手改；CI（`identity-sync.yml`）會擋手改。加減帳號：改 `people.json` → 在本 repo 跑 `node ../shared-engines/auth/identity/sync.mjs write --repo . --vendor shared/identity` → PR → 部署 Rules。
- 其他人存在 Firestore `admin_users/{email}`：`role: admin | viewer | user`（user：可登入 LF，不能開 DX／YA／SR，登入也不往下帶）、`active: true/false`。
- 權限管理是**獨立頁面**（不是彈出視窗），左上角「‹ 返回」；只有 Superuser 看得到內容。版面與字體大小照 DX 的 `admin-users.html`。

## 4. App 格子（主畫面）
- 沒登入時停在入口頁：抽象海岸浪潮動畫（`js/entrance-waves.js`，Canvas 即時繪製線條＋粒子，不用影片；直式畫面海陸交界在右側約 1/3）＋置中 LF 字樣（`assets/lf-mark.v2.svg`，不含綠底；完整 App 圖示是 `assets/lf-logo.v2.svg`），沒有任何提示文字與控制項；點一下、Enter、空白鍵才跳出 Google 登入。樣式在 `css/entrance.css`、內建瀏覽器處理在 `js/entrance.js`。
  - 減少動態效果 → 只畫一張靜止畫面；分頁在背景或已登入時動畫停止。
  - `assets/*` 由 `_headers` 設一年快取：換檔要改檔名版本（v2），不要覆蓋同名檔。
  - LINE／FB／IG 內建瀏覽器不能用 Google 登入：LINE 會自動加 `?openExternalBrowser=1` 重開；Android 改用 `intent://` 交給 Chrome；iPhone 的 FB／IG 只顯示「請用 Safari 或 Chrome 開啟」。**對外分享的 LF 連結請一律加 `?openExternalBrowser=1`**（程式會忽略這個參數）。⚠ 需在 iPhone 與 Android 各實機測一次。
- DX、YA、SR 的 App 只有 Superuser 看得到（其他人主畫面與 Apps 都不顯示）。
- **每人自己的桌面**：登入者都能長按編輯（排列、新增、移除、改圖示），存在 Firestore `linfamily_desktops/{email}`；沒有個人桌面時顯示預設桌面。
- 分頁：**Home**（主畫面）、**Family**（家庭空間配置）、**Apps**（只列還沒加到主畫面的 App，含從主畫面移除的，可「＋ 加到主畫面」）；搜尋是分頁右邊的放大鏡，點了才出現搜尋列，清空就收起。有新 App 時 Apps 分頁出現紅點，打開 Apps 就消失；看過的記在個人桌面的 `seen`。
- **App 櫃**＝`linfamily_settings/apps`（全部 App）。Superuser 也有自己的主畫面；Superuser 新增／修改 App 會同步到 App 櫃，在 Apps 分頁可「刪除」App 櫃裡的 App。之後「不同 App 給不同人」就在 App 櫃的 App 上加權限欄位。
- 長按進入編輯模式（像 iPhone）；拖曳排序、`−` 刪除、空格 `＋` 新增。共用 `js/clc-slot-grid.js`。
- **新增／修改 App 同一個畫面**，標題「新增 App」／「修改 App」，欄位順序固定：
  1. 網址　2. 名稱　3. 圖示（旁邊即時預覽）
- 貼上網址後自動抓名稱、圖示、能否內嵌（DX04 的 `/api/site-info`，已開放跨站呼叫）。使用者改過的值不會被自動抓取覆蓋。
- 圖示：自動抓取 → 抓不到或寬度 < 96px（會糊）→ **自動生成字母圖示**（彩色圓角方塊＋名稱第一個字）。**不使用 Google favicon 服務。**
- 開啟方式：
  - DX、YA、SR：直接換頁。LF 子 App：由 `open.html` 外層提供 Home overlay，使用 App 自己的頁首。
  - 外部網站可內嵌：在 `open.html` 框內開，標題列的「連結」選單分享原始入口網址，↗ 直接開啟。
  - 外部網站不可內嵌（Google 等）：直接開，接受那一列。
- 空白處按右鍵／手機長按：自訂選單「Copy link」「Open in new window」，外觀照 DX 的 Header 選單；Copy link 後面顯示網址，選單寬度固定，網址太長時跑馬灯流過去；複製的是各站**原本的網址**（DX 底下的 `/ya/`、`/sr/` 換回 YA、SR 自己的網域，LinFamily 主站維持 `clc-dx04.pages.dev/lf/`，自家子頁使用 `linfamily.pages.dev`）（LF 的 `js/lf-menu.js`，DX、YA、SR 的 `header.js`）；新分頁盡量用預設瀏覽器開（Android 用 `intent://`、LINE 加 `openExternalBrowser=1`）。
- **原生網址解析（2026-12-02）**：四站應使用 LF [shared/navigation/share-url.v1.js 契約](shared/navigation/README.md)，沿用既有 Header/選單。Copy link 與另開共用同一結果；平台外殼變更須通過 LF/DX 的 share URL 回歸測試。不得以網址分享修改 SSO/Vault、滑動、iframe 安全限制或個別 App 業務邏輯；實機未驗收不得標記穩定。
- **回首頁鈕**：所有 App 統一使用 DX04 的 `lf-back.js`，貼邊時露出半個房子。新 App、外部站與 iframe 的接法請見 [README 的共用 Home 按鈕說明](README.md#新增-app-的共用-home-按鈕)。

## 5. 外觀
- **背景主題**（LF 右邊 ⚙ →「背景主題」）：主題色 6 組、內建桌布 5 張＋上傳自己的照片（自動縮成約 200～600KB 的 JPEG），每個人自己的，存在 `linfamily_desktops/{email}` 的 `theme`、`wall`、`wallImg`。存桌面要用 `set(..., { merge:true })`，才不會蓋掉主題。
- 字型：英文 Arial（粗體用 Arial Bold）、中文微軟正黑體（`"CLC Arial", Arial, "Microsoft JhengHei", "PingFang TC", sans-serif`）。
- LF 色系：墨黑 #1C1C1C、松綠 #4E8B7E、鼠尾草綠 #8FBFB0、奶油米 #EADFC8、淺灰 #E6E7E9；深淺模式存在 `localStorage linfamily_theme`。
- 頂部狀態列（theme-color／iPhone 狀態列）一律固定墨黑 #1C1C1C，不跟深淺模式、子頁或外站變色；由 index.html 與 open.html 外框負責，子頁不用各自設。
- localStorage key 加站名前綴（`linfamily_`、`clc_`…），同網域各站共用儲存空間，避免互蓋。

## 6. 工作方式
- 沒有特別指示時，用最省 AI token 的方式修改；需要大量測試的步驟交給 Darren 手動測。
- Firebase / Cloudflare 主控台由 Darren 自己設定，只要告訴他「去哪裡、填什麼」。
- Repo：LF＝`DX04L/LinFamily`；DX、YA、SR＝`CLC-Darren/clc-dx04`、`clc-ya-portal`、`clc-sr-portal`。

## 7. 檔案命名（每站一致）
- 主畫面：`index.html`。外部網站內嵌框：`open.html`。站台設定：`clc-site.json`（下層站才需要；DX 是最上層網域本身，不用）。
- **後台頁一律 `admin-xxx.html`**（前綴，不用後綴）：權限管理 `admin-users.html`、其他後台如 `admin-hymns.html`、`admin-venues.html`、`admin-members.html`、`admin-join.html`。
- **只給本站頁面用的 JS／CSS 放 `js/`**：`js/clc-slot-grid.js`、`js/home-apps.js`、`js/lf-menu.js`…
- **Worker 自動插入、或好幾站一起用的檔案留在根目錄不搬**：`header.js`、`clc-sso.js`、`lf-back.js`、`login-gate.js`、`_worker.js`、`sw.js`、`manifest.json`、圖示檔。
- 改名時舊檔名留一個轉址小檔（`location.replace` 到新檔名），舊連結、書籤、已寄出的信才不會壞。
- 不要把 `desktop.ini`、`.DS_Store` 這類系統檔放進 repo。

## 共用：取得圖片＋裁切（js/clc-icon-upload.js）
需要讓使用者給一張圖（頭像、圖示、封面）時，一律用這支，不要另寫：
- `clcImageSources()` → `{ camera, shot, paste }`：這台裝置可用的來源（拍照只在手機、螢幕截圖／貼上只在電腦）。
- `await clcCropImage(src, { round, title, tip })`：`src` 是 File（拍照／上傳的 input），或 `'shot'`、`'paste'`。開啟可拖曳、縮放（滑桿、滾輪、雙指）的裁切畫面，回傳 160px WebP data URL，取消回傳 null。`round:true` 為圓形（頭像）。
- 範例：留言板頭像（js/lf-chat.js 的 avatarPicker）；App 圖示用 `clcIconUploader()`。

## 彈出視窗一次只有一個
- 確認、操作用的彈出視窗（`<dialog>`、留言板的彈窗）同一時間只能出現一個；開新的要自動關掉舊的。index.html 已統一處理 `showModal()`，留言板 overlay 也會關掉 `dialog.lf-dialog`。
- 例外：刻意疊在上面的設計（例如圖片裁切 `clc-crop`），或在 dialog 加 `data-stack`。
- 對話框在手機上太高時內容捲動，底部「完成／儲存」按鈕固定在最下面，不能被切掉（`.lf-dialog .lf-actions` 為 sticky）。

## 離線導覽與分站放行

1. **入口與導覽。** 各站以自己的 `sw.js` 註冊，載入固定版本的 `offline-navigation.v1.js`。共用程式以 [LinFamily 原始檔](https://github.com/DX04L/LinFamily/blob/main/offline-navigation.v1.js) 為準，經該站驗收後才把相同版本帶到下一站。新站設定自己的標題與版本，並確認 Service Worker 的 scope 和必要離線程式。DX 根 scope 排除 `/lf/`、`/sr/`、`/ya/`，各分站接管自己的路徑。
2. **子頁與離線閱讀（後續）。** 先挑一個子 App 驗證，再擴充各站已瀏覽頁面和可離線閱讀的資料。顯示最後更新時間並依帳號隔離。
3. **離線編輯與同步（後續）。** 按功能設計本機佇列、權限、重試及跨裝置衝突處理，再擴充共用程式。

第一階段連網優先，網路失敗時顯示離線入口及 🏠 返回連結。LF 在本機登入帳號可辨識時顯示該帳號上次的唯讀 App 清單，按保存的排列順序顯示。Service Worker 只下載離線入口必要的明確列出程式，登入、API、寫入與受保護資料沿用原本網路流程。

依 LF → DX → SR → YA 逐站放行。每站先驗證連網開啟、Service Worker 更新、斷網重開入口與 🏠 返回，以及恢復連線。LF 同時測獨立網址和 DX 的 `/lf/`。放行後觀察兩天並詢問使用者。遇到白屏、登入卡住或回首頁失敗時暫停下一站。回退應發布能啟用的新 Service Worker 以接回原流程，並清除此站的 `clc-offline-` 版本快取。

## Messenger 相機的未來開發

### AI Touch-up

**狀態：已評估，暫不實作。** 下次討論 Messenger 相機或照片編輯時，提醒 Darren 有這個待辦。

- **目標。** 讓照片看起來更清楚，優先處理輕微手震、失焦、霧感和低光。第一版沿用現有輸出尺寸。
- **修圖選項。** 提供「變清楚」（輕微去模糊、降噪和銳化）與「提亮」（調整暗部並保留亮部細節）。也可以輸入自訂 prompt，例如「把後排的人提亮一點，保留背景和膚色」。
- **參考光線。** 可由相簿選取一張參考照，預覽或移除，也可補充自訂 prompt。原圖是要修的照片，參考照只用來引導光線方向、亮度、陰影、色溫和色調。希望保留原圖的人臉、衣服、背景和構圖。
- **操作流程。** 拍完先看原圖，在現有照片編輯畫面選 AI Touch-up。按「開始修圖」才把原圖和選用的參考照送給 Google。處理完成後可切換比較兩版，採用後再繼續編輯、存到手機或傳送。取消或失敗時保留原圖，仍可照常操作。
- **實作評估。** 前端接在 [Messenger 照片編輯器](js/lf-chat.js)，後端可參考 [現有 Pinky API](functions/api/pinky.js) 的 Cloudflare Pages 與 Gemini 串接方式。另開影像端點前，確認模型支援圖片輸出、雙圖輸入及現有專案的權限與額度。
- **驗證重點。** 用輕微與嚴重手震、低光人像、含文字的照片，以及冷光／暖光參考照測試。檢查 AI 是否改動人臉或文字、補出原圖看不到的細節，或誤把參考照中的人物、衣服或背景帶進結果。

## 站內原生短網址（2026-12-06）
- 遵守 [Core AI｜Native Short Share URLs](https://github.com/DX04L/core-AI/blob/main/governance/standards/CORE.STD.KNOWLEDGE-GOVERNANCE.000027.md#native-short-share-urls)：所有對外 Copy link／Share／Header 右鍵／手機長按優先使用本站短路徑，沿用既有 Worker 明確路由與穩定 ID；不為固定網址新增 KV、Token、快照、期限、外部短網址或權限流程。
- 顯示與實際複製同一短網址；剪貼簿立即執行，不等待網路或資料庫，成功不額外提示，失敗才提供替代方式。資料發布另行處理，不因縮短網址變更原權限。
- 新路徑登記 README，保留舊網址及必要深連結參數；依共用 Header 契約及測試規範驗證手機、電腦、未登入／登入、LINE、導覽與部署，未實機驗證不得標記完成。



## 2026-12-14｜Owner aliases（LF／DX）
- 登入驗證仍保留各自真實 Firebase UID；授權與資料 owner 必須分開。LF 沿用 `linfamily_desktops/darren710404@gmail.com` 與 `users/darren`，DX 沿用 `dx04_desktop`、`dx04_todos`，不做桌面重建、搬移、合併或覆寫。桌面／手機各自保留原有排列。
- 後續所有新 App 的個人內容應明確決定 owner scope：這三個 owner alias 預設共用同一份資料；一般帳號仍維持獨立。未來優先讓 Workspace 身分可選擇拆分，但現在不拆分。
- 未完成驗收：目前 LF 音樂個人播放清單使用 `users/{uid}/music/playlists`，QT 語言偏好、本機及小學堂進度、SG reader annotations 等可能以 UID/email 為 key。須先盤點正式資料，確認 canonical source 與衝突策略後再遷移，不能直接用空白資料取代舊資料。離線快取、登入 session、稽核紀錄和推播裝置身分應保留真實帳號隔離。
- 發布前核對正式 Firestore / Storage rules、獨立 Worker/API（含 Second Brain）、舊 App 與三帳號跨站登入；確認未授權帳號與 YA/SR 不被意外提升。不可用 repo 內可能過期的規則覆蓋線上規則。
- 本階段僅 source candidate，未實測三帳號登入／線上讀寫；不宣稱所有 App 已共用資料。
