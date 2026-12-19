# App Icons｜正式資產

## Second Brain — FINAL / APPROVED

- 正式檔案：[second-brain.v1.svg](second-brain.v1.svg)
- 唯一正本：DX04L/LinFamily 的 main 分支，`app-icons/second-brain.v1.svg`。
- 使用者確認：2026-12-13。此檔為最終版本；禁止未經使用者同意重新生成、替換、刪除、移動或改變比例與背景。
- 原始設計定稿：CLC-Darren/clc-dx04 commit [3d08e77](https://github.com/CLC-Darren/clc-dx04/commit/3d08e77388e5822ea6ca57c655bb096fc6631a56)，備份分支 `backup/dx-before-entry-rollback-20261206`。
- Git blob SHA：`af3e4b0f576162c4c6da2e7a8c254f0d6b1a5fbb`。
- LF 恢復紀錄：[PR #180](https://github.com/DX04L/LinFamily/pull/180)。PR #177 所使用的另一款 PNG 不是核准版本，已取代。
- LF 使用站內本地路徑；其他站如需引用，使用 LF 正本的公開資產網址 `https://linfamily.pages.dev/app-icons/second-brain.v1.svg`，不再依賴 DX 舊路徑。若需本地鏡像，必須核對 blob SHA 並保留來源。
- 守門測試：[second-brain-icon.test.cjs](../tests/navigation/second-brain-icon.test.cjs)，檢查正本雜湊和舊路徑相容性。
- 事故與長期決定：[LF-000004](../core-ai/records/LF-000004-second-brain-final-icon.md)。

## Cozy Reader (AI eBook Reader) — DRAFT

- 檔案：[ai-ebook-reader.v1.svg](ai-ebook-reader.v1.svg)，黑黃六角形加側邊書籤與右上小六角形 logo v4（2026-12-19，同路徑覆蓋；用黃底 touch 版，App 櫃圖示才有底色，讓已存在的 App 櫃項目直接換新）。使用者說「要改以後再改」，尚非最終核准版。
- 正本：DX04L/AI-eBook-Reader `apps/readest-app/scripts/brand/logo.svg`；改圖時兩邊一起更新。
- LF App 櫃：`index.html` 的 `AI_EBOOK`，僅 Owner 可見（`open: false`），連到隔離的 pilot Worker。
