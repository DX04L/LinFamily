# 家庭照顧行程｜Schedule Engine 第一個應用

既有入口 `/temp/family-plan/` 保持不變；此頁是只讀靜態行程表，保留原 4 日／16 項安排、人員篩選、共同待確認事項、計數、列印、深淺及響應式版面。原本公開單頁／LF 桌面角色檢查未變更；noindex 並非存取控制。

- 資料正本：`schedule.json`；生成檔：`index.html`（勿直接改）。
- 共用維護正本：[Schedule Engine](https://github.com/DX04L/shared-engines/tree/b40298181c32492e720ec5aef812e4804d3b3cfe/engines/schedule)；LF 以 `shared/schedule/` 受控副本生成單一 HTML，不引入外部資源。
- 更新/新行程：參考上游 `template.json`，建立自己的資料檔和目錄；`node shared/schedule/render.cjs temp/family-plan/schedule.json temp/family-plan/index.html`；將上游行事曆圖示 `icon.svg` 放在輸出 HTML 旁。
- 2026-12-24 機械比對：原 4 日／16 項內容、順序、時間和待確認狀態一致。既有導航測試 6/6、生成與互動契約測試 2/2。Chromium 本體不可用，實際瀏覽器／列印／裝置視覺驗收及正式部署待驗證。
- 未來方向：[Ideas Incubator — AI Calendar](https://github.com/DX04L/ideas-incubator/blob/main/apps/TODO.md#ai-calendarai-核心行事曆idea2026-12-24)。完整 AI 行事曆未開發。
