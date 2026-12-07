---
id: LF-000003
type: reminder
title: 呼叫 AI 一律走共用 ai-gateway，不要自己 fetch 供應商
keywords: [Gemini, generativelanguage, GEMINI_API_KEY, callAI, ai-gateway, 呼叫 AI, AI API, 金鑰, 模型名單, token 用量]
paths: [functions/api/**, functions/_lib/**]
status: active
superseded_by:
last_verified: 2026-12-07
guard: tests/ai-endpoints.test.mjs
---
## 規則（一句話）
任何要呼叫 AI 的功能，一律用 `functions/_lib/ai-gateway.js` 的 `callAI(env, {...})`（前置檢查用 `isAIConfigured(env)`）；**不要自己 `fetch` Gemini 或其他供應商的網址、不要自己判斷 `GEMINI_API_KEY`、不要把模型名單寫死在功能裡之外的地方**。
## 為什麼
Darren 要的是：換供應商、換金鑰、換模型、優化重試、看 token 用量，都只改一處。2026-12-07 我做圈詞出題時照舊檔抄了一份寫死 Gemini 的程式，被 Darren 問到才發現；當天把 5 個 AI 功能全部改走閘道。
## 怎麼做
- 正本在 `DX04L/shared-engines` `components/ai-gateway/`，這裡是固定 revision 的 vendor 副本（來源見 `functions/_lib/AI-GATEWAY-SOURCE.md`），**改正本，不要在這裡直接改**。
- 各功能只決定：system／user、要不要 JSON、溫度、輸出上限、逾時、預設模型名單、`accept` 驗證。失敗原因用 `why`（quota／key／model／timeout…）回給前端。
- 環境變數：`AI_PROVIDER`、`GEMINI_API_KEY`、`AI_MODELS`、`AI_USAGE`（KV，每日用量）。
- 新增或修改 AI 功能時，跑 `node tests/ai-endpoints.test.mjs`。
- 還沒搬的：`clc-dx04/_worker.js`（DX，另一個 repo）。
## 上次怎麼壞的
2026-12-07 圈詞出題自己寫了一份呼叫 Gemini 的程式。
## 歷史
- 2026-12-07 建立
