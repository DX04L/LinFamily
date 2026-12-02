# 共用 Viewport Adapter v1（SR 試接）
2026-12-02｜已推送程式，待手機與正式站實機驗收，不是全平台穩定版。

## 用途與使用
正本位於 LF `shared/ui/viewport.v1.js`，載入 `https://linfamily.pages.dev/shared/ui/viewport.v1.js?v=1`。只讀顯示幾何，不讀寫登入、權限、Session、DOM、鍵盤策略，不修改 DX/LF 外殼。呼叫 `CLCViewport.read()` 回傳 top/bottom/height（呼叫頁面 layout viewport 的 CSS px）及 source（local、parent、unsupported-frame）。`subscribe(callback)` 訂閱 resize/scroll 並回傳解除訂閱函式。第一版只支援單層同源、未變形且高度可對應的 iframe；不支援的情境回退本地資訊。SR v10 只在 source=parent 使用新幾何；獨立及無法載入元件時保持 v9 路徑。

## 驗證
- Node/V8：讀回實際程式、11 項測試通過（獨立、同源、鍵盤收起、offset/border、跨域、多層、縮放、裁切、事件及解除訂閱）；保留 `node tests/ui/viewport.test.cjs`。
- SR 接入：實際 v10 JS 語法編譯，parent 座標、舊獨立行為、缺元件與不支援框架降級等 5 項程式檢查通過。
- Headless Chromium：用 blob SHA 相符的元件原檔與 inline 同源 iframe/scroll-snap 測試頁，模擬可視高度縮小、恢復、事件與解除訂閱、原生軌道捲動，通過。非正式站或 Android Gboard 實測；本機 HTTP 導覽被環境阻擋，改用 inline fixture。
- 正式部署網址本輪無法連線確認；手機請確認 KB v10 或直接/框架測試。待驗收：Chrome、Brave、PWA；上下半格、工具列貼齊、收鍵盤恢復、正常選字與 undo/redo，以及滑動/登入/返回回歸。Brave 獨立開啟的額外空白尚未確診。

## 延後階段
- LF 多層 iframe、跨網域訊息橋接（origin/source/schema 驗證）、縮放及裁切進階處理。
- 其他對話框、表單與 App 接入；先參考現有 dialog-keyboard，不直接替換所有站。
- 外部 URL App 的版本化、能力協商、故障隔離與完整整合測試。
- 穩定驗收後才列入正式 SHARED-MODULES 清單；見 [Ideas Incubator URGENT](https://github.com/DX04L/ideas-incubator/blob/main/linfamily/URGENT-platform-extensibility-2026-12-02.md)。不得以修顯示問題改動 Sandbox、Vault、SSO、原生 scroll-snap 或權限。
