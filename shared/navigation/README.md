# 共用原生網址解析器 v1
日期：2026-12-02（台北）｜程式已推 main，正式站及手機實機待驗收。

## 問題及選擇
QT Header 分享未取得獨立網址。查 LF js/lf-menu.js、js/lf-music.js、open.html 與 DX header.js、shared/header/site-header.v1.js、_worker.js；舊函式已處理 /lf、/ya、/sr 代理，但未完整辨識新版 LF ?app= 巢狀入口及 /sites/。一般 QT 代理路徑本來可正常轉換，因此尚不能斷定手機故障與外殼改版的因果或全站皆故障。外殼改版參考 LF commit 78ced1182eeb9e14d4dc39efb19650cc3a022433。
遵循 Ideas Incubator DEV-PRINCIPLES.md、SHARED-MODULES.md 及 2026-12-02 平台 URGENT；重用既有 Header/選單、CLC_SHARE_URL 與 data-lf-share-url。依 [URLSearchParams](https://developer.mozilla.org/en-US/docs/Web/API/URLSearchParams)、[Same-origin policy](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy)、[Clipboard API](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard_API) 使用瀏覽器原生 URL API，避免額外路由/剪貼簿套件；業務規則為本平台專屬，通用套件無法自行辨識本平台外殼。跨域 iframe 不能直接讀 location，使用登錄入口作降級；不放寬安全政策。

## 使用方式
正本 LF shared/navigation/share-url.v1.js，網址 https://linfamily.pages.dev/shared/navigation/share-url.v1.js。Classic script，window.CLCShareURL.resolve(raw, base) -> HTTP(S) URL 字串或 null；Node 可 require。純函式不讀 DOM、認證、storage、clipboard、不做導覽。只辨識受信任平台的路由，限制解包深度及拒絕無效協定/帳密 URL；第三方 app、u 等有效 query 原樣保留。
- LF 主站仍分享 DX /lf/；LF 子頁回原生 LF 網域，YA/SR 各回自己的網域。
- LF ?app=、LF open.html?u=、DX /sites/?site= 依既有契約解包。DX open.html?id= 不能由 id 推測目標，Header 先取目前 iframe / 已登錄入口。
- 保留既有 window.CLC_SHARE_URL（SR Serve 固定分享不帶季度）及 body data-lf-share-url。QT 固定分享 https://linfamily.pages.dev/QT/；其他 App 如需固定入口才顯式設定。不將 QT 專屬規則寫進共用元件。
- Copy link、Open in new window 和選單預覽使用同一個解析結果；LINE/Android 既有開啟策略不變。
- LF js/lf-menu.js、DX header.js 與 DX shared/header/site-header.v1.js（YA/SR 共用）接入。異步載入、不阻塞原功能；載入失敗或尚未載入，保留舊直接路徑的降級，不能確認的已知外殼不直接複製（提示重試）。不重寫 Sandbox/Vault/SSO、iframe 或滑動、不修改 Firebase。
- 版本不相容才另開 v2；新平台外殼應先更新此契約與回歸測試，而非每個 App 加補丁。

## 驗證及限制
本次 Node 22：以 Git blob SHA 一致的解析器與測試檔、從 repo 讀回的 LF/DX adapter 函式片段執行 29+8 個測試通過；三份完整 JS 原檔另在 V8 編譯語法通過。並非正式站 E2E，GitHub Actions 已新增但本次未確認執行結果。正式 Pages 網址因工具環境無法連線而無法檢查部署。未驗收裝置及登入狀態。
自動檢查：LF tests/navigation/share-url.test.cjs、DX 同名檔（需 CLC_SHARE_RESOLVER 指向 LF 正本）；兩站 .github/workflows/share_url_tests.yml 於相關 push/PR 執行。任何改動分享介面、外殼、proxy 等須先通過測試並檢查真實 UI。
實機：QT 直接、LF 框架、DX 框架，各自 Header 右鍵/手機長按、Copy link、Open in new window，貼入訪客瀏覽器應開啟原生 QT；再測 Hannah、DX、YA、SR（含 Serve 固定網址）、外站，Chrome/Brave/PWA/iOS，未登入訪客、回首頁、滑動與登入均維持。測試通過後才標記穩定。其他 LF App 仍有舊 v7 引用、Pinky 離線快取，依實際刷新與測試狀況再更新；本輪優先 QT/LF 入口，不擅改遊戲快取。若正式站複製仍不正確，先記錄複製結果、入口、選單與載入版本，不猜測式追加補丁。
