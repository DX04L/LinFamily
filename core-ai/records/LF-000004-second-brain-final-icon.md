---
id: LF-000004
type: reminder
title: Second Brain Icon 最終核准版不可任意替換或移除
keywords: [Second Brain Icon, second-brain.v1.svg, Second Brain Logo]
paths: [app-icons/second-brain.v1.svg, app-icons/README.md, tests/navigation/second-brain-icon.test.cjs]
status: active
superseded_by:
last_verified: 2026-12-13
guard: tests/navigation/second-brain-icon.test.cjs
---
## 規則（一句話）
Second Brain 最終核准圖示的唯一正本是 [app-icons/second-brain.v1.svg](../../app-icons/second-brain.v1.svg)；未經使用者同意，不得重新設計、替換、移動或刪除。資產識別以原始 blob SHA `af3e4b0f576162c4c6da2e7a8c254f0d6b1a5fbb` 為準。
## 為什麼
使用者要求固定正確存放位置與最終版本註記，避免跨站遷移或回滾再次遺失圖示。LF 正本屬個人帳號，其他站不得另立設計正本。
## 上次怎麼壞的
DX 2026-12-06 的回滾前備份包含核准圖示，但其後 main 未包含該資產歷史，LF 保留失效的 DX 引用。2026-12-13 PR #177 誤用了另一款 PNG；PR #180 從備份取回原始 SVG 並修正 LF 本地引用。
## 歷史
- 2026-12-06（台灣時間）DX 定稿：3d08e77388e5822ea6ca57c655bb096fc6631a56。
- 2026-12-13 LF PR #180 恢復正本；使用者明確要求固定位置及最終版本註記。
- 詳細資產清單：[app-icons/README.md](../../app-icons/README.md)。
