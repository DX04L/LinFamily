# Font Studio 影像分析變更計畫
2026-12-14。正本基線 07ca2b5bcd79c7f58781f2dbe6b12ac1338f792c，LF 基線 ba769167a70dcdf8f05c997ad485e50ee43f3d6b。正式部署 SHA 待核實。

| 既有功能 | 保護與驗證 |
|---|---|
| Gateway 文字、音訊、JSON、accept、錯誤、逾時、用量紀錄 | 正本測試與 LF endpoint 行為測試 |
| LF 影像造句與模型遞補 | 保留已運行 vendor 行為，補媒體、全域名單及遞補測試 |
| Learn Coach、圈詞、Pinky、Reading（含語音）、間接使用 Reading/Pinky 的功能 | 保留 vendor 位元組可比較，跑現有 endpoints 測試並記錄正式驗證狀態 |
| Font Studio 選圖、Classic TTF、Source-first v0.3、取消、登入、共用字型庫 | 舊路徑保留，新增獨立影像分析，不改字型發布及資產契約 |
| 新增原稿 AI 分析 | LF 會員檢查、私隱同意、圖像大小、AI 回應範圍、免費金鑰使用與失敗流程 |

沿用現有 Gemini inlineData、JSON 輸出、LF 認證與 Node 測試。頁面裁圖與格式驗證由程式執行，AI 負責辨別視覺筆畫、疑似連筆與風格，節省每字推論與輸出。精確輪廓應從像素提取，模型座標只用於定位，第一階段先證明有用的筆畫證據。回退可撤研究分析入口並回到上述 LF 基線。共用 Gateway 先比對所有消費者，再按正式產品規則發布。

更新：LF main 前進至 `e4cc4b2736926ddfe46868442e670c0c640aa9dd`。桌面、導航與 SW 變更與候選檔案無重疊。保留最新 main 與分支提交的共同歷史。

## 可安裝字型試作

保留原 Source-first 六字影像 proof、Classic、登入與共享庫，增加獨立本機 TTF。重用既有裁圖、輪廓重繪、結構 guides 與 FontBuilder 配置。AI 用於辨別筆畫及比較原稿；程式負責套用結構、檢查輪廓、限制最多一次替代輪廓複審及字型編譯。沒有變更共用 Gateway。測試範圍為 20 項既有影像回歸、3 項原生字型測試、LF endpoint suites 和 Edge 替身試寫流程。發布後核對 Pages SHA、入口與程式資產。需要撤回時立即回退這個 PR 保存的 Classic 和本機六字路徑。

## 執行授權回顧（2026-12-15）

- Host Permission：本機對 GitHub 的 Git 連線失敗，現有 GitHub 連接器可讀取精確來源與完成分支、提交和 PR。測試缺少原生視覺依賴時，以隔離 runner 驗證。未要求解除 Sandbox，未 clone 或同步 OneDrive。
- Task Authorization：沿用 Owner 授權的既有 Gemini 免費 API 及限於 Font Studio 的研究發布。整合流程與正式域名檢查未修改 Firebase 控制台、權限、Firestore／Storage 規則或其他正式資料。將手稿送出給 Google 仍由上傳者在產品中同意。
- Core AI Governance：以 PR、可追溯 base/head、適用回歸與部署證據發布。第一次正式瀏覽器 smoke 遇到 JS 回傳 HTML 及測試選擇器排除隱藏按鈕；第二次先確認部署資產字節及控制項，再以實際 Worker 通過。完整 Gemini 診斷的服務錯誤另列未通過。
- AI Execution Behavior：早先把既有 Gemini 金鑰／帳務檢查當成常設前置，並新增 `FONT_STUDIO_AI_FREE_TIER` 設定。這些不是平台要求。發布版已移除該設定，沿用經 Owner 確認的現有綁定，依真實呼叫錯誤再診斷。後續依 Core AI 的 DEV-AUTONOMY-001 區分實際權限與可自行排除的工作。
