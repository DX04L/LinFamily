# LinFamily APP

現代化極簡 Apple iOS / macOS 風格家庭主畫面與數位入口網站（純靜態單頁版本）。

## 修改紀錄

### 2026-12-01 11:42（台北時間）｜Pinky L b15

- 將半透明毛玻璃底座與機器貓頭像分層，並拆開展開樣式和鍵盤焦點選擇器，修正 iPhone／iPad 上點開後頭像仍可能被淡化的問題。
- 收合時頭像再往螢幕外縮 3 px，保留原有的可點範圍。
- 用相同的置中基準定位左右兩側，並將右側姿勢鏡射，讓兩邊收合時露出同樣多。
- 更新音樂和 Brain Dump 入口的共用元件版本。

## 功能特色
1. **iPhone 主畫面 App 網格**：
   - 支援「貼上連結直接新增 App」、自動偵測名稱與網站圖示。
   - 登入管理員權限後，**長按任一 App 圖示**即可進入抖動編輯模式，支援自由拖曳移動順序、點擊編輯圖示與名稱、或點擊左上角 `−` 刪除。
   - 點擊 App 直接於同視窗開啟跳轉，無多餘頂部 Header 遮擋。
2. **無獨立 Header 的極簡懸浮控制列**：
   - 左上角 `LinFamily APP` 品牌標誌，右上角整合「安裝（PWA 加入主畫面）」、「登入與權限管理」與「明暗模式切換」。
3. **後台權限架構（前台就緒，可直接對接 Firebase）**：
   - 內建 `Superuser`、`Admin`（可編輯）與 `Viewer`（唯讀）三級權限模型。
   - 預設可測試登入帳號：`darren710404@gmail.com`（Superuser）、`family.member@gmail.com`（Admin）、`guest.viewer@gmail.com`（Viewer）。
4. **雙向互動家庭空間平面圖（零外部圖片依賴）**：
   - 切換至「家庭空間與成員」分頁時置頂顯示純程式碼繪製的 SVG 家庭空間配置與動線圖。
   - 深色模式下圖表底色自動維持純白高對比；點擊圖上標註或下方服務卡片可雙向聯動高亮，並支援「一鍵切換查看另一項職責」膠囊按鈕。
5. **內建高解析桌面圖示與單檔部署**：
   - 使用內嵌 SVG + Canvas 動態生成高解析 PNG Favicon 與 iOS/Android 加入主畫面桌面圖示。

## 部署方式
1. 解壓縮本 `.zip` 檔案。
2. 直接將 `index.html` 上傳至 **GitHub Pages**、**Cloudflare Pages**、**Vercel** 或任何靜態網頁主機即可一鍵上線。

## 新增 App 的共用 Home 按鈕

從 LinFamily 開啟的自家 App 使用 `open.html` 外層的共用 Home overlay。QT、HannahProjects 等 LF 子 App 保留自己的頁首，由外層載入 DX04 維護的 `lf-back.js`。Home 貼邊時顯示半個房子，拉出時顯示完整圖示。

新增自家 App 時，把 App 的直接網址登錄到 App Drawer，本站入口會自動使用外層 overlay。分享時使用 App 的直接網址。App 頁面不需要載入 Home 程式或另外製作按鈕。DX／YA／SR 仍沿用 Worker 的 `?lfhome=` 接法。

## 新增 App 的共用網址選單

自家 App 沿用 `js/lf-menu.js`。在頁首或空白處按右鍵（手機長按），會出現與 DX04 Header 一致的 **Copy link** 和 **Open in new window**。普通連結、按鈕和輸入欄保留原本的操作。

```html
<script defer src="../js/lf-menu.js?v=8"></script>
```

以上路徑適用於 LF 的第一層子 App。獨立部署的自家 App 改用 `https://linfamily.pages.dev/js/lf-menu.js?v=8`。若頁首的品牌連結也要開啟選單，可在該連結加 `data-lf-menu-trigger`，一般點擊仍會照常。新增 App 時請引用共用檔案，避免另寫一份選單。自家子頁分享 `linfamily.pages.dev` 的網址，主站分享 `clc-dx04.pages.dev/lf/`。透過 LinFamily 內嵌的外站，可以從外層標題列的「連結」選單複製原始入口網址。

2026-12-02：共用原生網址解析器正本改由 LF `shared/navigation/share-url.v1.js` 提供；沿用既有選單，App 可用 `data-lf-share-url` 或 `window.CLC_SHARE_URL` 指定分享入口。不要自行解析外殼，修改框架必須通過回歸檢查。[共用元件契約、測試與實機待驗收](shared/navigation/README.md)。

## 離線導覽

四站共用固定版本的 Service Worker 導覽程式，依 LF → DX → SR → YA 逐站啟用。第一階段支援離線入口及 🏠 返回，後續再做子頁閱讀與離線同步。[開發原則與驗收方式](DEV-GUIDE.md)

## Quick Drop（L1）｜Cloudflare R2 容量規劃（2026-12-03）

- 已決定採用私有 Cloudflare R2，不使用 Google Drive 作為此功能的後端。
- Quick Drop 暫存箱規劃總容量硬上限 5 GB（5,000,000,000 bytes），由後端強制執行；R2 Standard 每月免費儲存額度 10 GB-month 為帳號共用，規劃保留另外 5 GB 給未來功能，並非額外獨立免費配額。新增 R2 功能前須盤點整個帳號的實際用量及計費額度，避免超額。
- Quick Drop 沿用既有登入與 Popup，不新增 iframe；LF／DX 共用。一般 Files／Notes 保存 30 天，由 Worker 控制到期清理，Keep 置頂並跳過到期及批次清除，取消 Keep 後重新起算 30 天。單檔上限 2 GB；縮圖計入 5 GB。R2 不應有獨立刪除已完成物件的 Lifecycle Rule，否則 Keep 無法保證保留。
- 開發優先重用既有元件，採最小 GitHub Actions／Playwright 回歸測試；正常運作不呼叫 AI API。
- 狀態（2026-12-09）：v8 DX PR #112 已合併 main（33ade5ee），Worker 部署與隔離 API／瀏覽器測試成功；LF 引用已升至 v8（b4b21bc1）。Pages 正式資源與 iOS／Android 實機待驗收。R2 lifecycle 唯讀查核因既有 Token 權限不足（10000）需 Darren 在個人 Cloudflare 主控台確認。詳細規格見 [Quick Drop README](https://github.com/CLC-Darren/clc-dx04/tree/main/shared/widgets/quick-drop)。5 GB 是程式配額，非帳號實際剩餘容量。

## Learn Hannah｜教育引擎（2026-12-04）
- [Math 三上・五、角 v12 實作與交接](learn-hannah/math/README.md)：三個自由選擇難度，每關 50 題、三愛心，獨立進度與大星星；91 種動態模板、精熟／自適應、選項與標籤變換、Bug Report。
- [Core AI｜Education Engine（EDU-ENGINE-001）](https://github.com/DX04L/core-AI/blob/main/knowledge/education/CORE.ENGINE.EDUCATION-ENGINE.000036.md) 為跨學科共用設計正本（私人 repo，需授權）。之後開發 [國語 3GD](learn-hannah/chinese/3gd/) 及其他單元先讀本規格和 Math 交接，不重寫既有功能。現為參考實作，未抽離共用程式庫；國語尚未更新。

## 站內原生短網址（2026-12-06）
- 新增或修改分享入口時，先讀 [Core AI｜Native Short Share URLs](https://github.com/DX04L/core-AI/blob/main/governance/standards/CORE.STD.KNOWLEDGE-GOVERNANCE.000027.md#native-short-share-urls)。本站短路徑優先，直接複製，不另建短網址服務或改動既有權限。開發及驗收規則見本站開發指引。


## [Vital-X](vital-x/README.md)
固定入口 https://linfamily.pages.dev/vital-x/ ，LF 會員各自登入使用，沿用 LF Home 與原生分享選單。
