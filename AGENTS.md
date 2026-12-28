# LinFamily 專案指引

討論或修改 LinFamily Messenger 的內建相機或照片編輯時，參閱 [AI Touch-up 未來開發](DEV-GUIDE.md#ai-touch-up)，並提醒 Darren 這項構想已列入待辦，待他決定何時實作。

- 新增／修改分享入口時必讀 [站內原生短網址正本](https://github.com/DX04L/core-AI/blob/main/governance/standards/CORE.STD.KNOWLEDGE-GOVERNANCE.000027.md#native-short-share-urls)、[DEV-GUIDE.md](DEV-GUIDE.md) 及 [共用網址解析器契約](shared/navigation/README.md)。

- Second Brain Icon 最終核准資產：先讀 [正式圖示清單](app-icons/README.md) 及 [LF-000004](core-ai/records/LF-000004-second-brain-final-icon.md)；禁止未經使用者同意替換、搬移或刪除。

## Second Brain 召回（core-ai/）
- 開工前先讀 [core-ai/README.md](core-ai/README.md)（含提醒上限；超過就先告訴 Darren，由他決定哪些退場）。
- **命中下表關鍵字或檔案時，先對 Darren 說一句「這跟 <ID> 有關：…」，再動手。**
<!-- core-ai:triggers -->
| 關鍵字／檔案 | 紀錄 | 一句話 |
|---|---|---|
| 登入、One Tap、GIS、FedCM、signInWithPopup、origin_mismatch | [LF-000001](core-ai/records/LF-000001-no-one-tap.md) | 已決定不用 One Tap，用 Firebase popup；要推翻先說明理由 |
| 注音、拼音、Bpmf、字型、ruby、破音字、`fonts/` | [LF-000002](core-ai/records/LF-000002-zhuyin-shared-font.md) | 一律用共用字型 `fonts/BpmfGenSenRounded-R.ttf`，不自己發明 |
| Gemini、generativelanguage、GEMINI_API_KEY、呼叫 AI、金鑰、模型名單、`functions/api/` | [LF-000003](core-ai/records/LF-000003-ai-gateway.md) | 呼叫 AI 一律走 `functions/_lib/ai-gateway.js` 的 `callAI`，不自己 fetch 供應商 |
<!-- /core-ai:triggers -->
