---
id: LF-000002
type: reminder
title: 注音一律用 repo 共用字型庫，不要自己發明做法
keywords: [注音, 拼音, zhuyin, Bpmf, 字型, ruby, 破音字, 源泉注音圓體, nozy]
paths: [fonts/**, learn-hannah/**/css/*.css, learn-hannah/school/school-help.js, learn-hannah/chinese/**, learn-hannah/math/**]
status: active
superseded_by:
last_verified: 2026-12-07
guard:
---
## 規則（一句話）
要顯示注音，一律用 repo 的共用字型 `fonts/BpmfGenSenRounded-R.ttf`（源泉注音圓體，`font-family: "Bpmf"`）；**不要自己發明注音做法**（不自己做 ruby 標注、不自己寫拼音轉換、不引入別的字型或套件）。
## 為什麼
Darren 親自交代（2026-12-07）：AI 常常忘記而自己想辦法。各科共用同一套，注音才一致、開關才有效。
## 怎麼做（沿用既有做法）
- 套 `.zy` 用 `var(--zy)`（Bpmf）；使用者關注音時 `html.nozy` 改回 `var(--plain)`。開關存在 `localStorage.linfamily_learn_zy`（`'off'` 才是關），預設開。範例：`learn-hannah/math/css/learn.css`、`learn-hannah/school/school-help.js`。
- 字型檔從 CSS 相對路徑引用（`../../fonts/…`）。
- **破音字**用 `{n}`＝字後接 U+E01E0＋n（`{0}` 不顯示注音；不加 `{n}` 就是字型預設讀音）。`n` 對哪個讀音**不要用猜的**：把該字的各個變體渲染出來看注音再決定（2026-12-07 的做法）。一／不 要依後字聲調標變調（國小課本有標）。可用改寫句子避開有爭議的字（例如把「和」改成頓號）。
## 上次怎麼壞的
2026-12-07 做使用說明時一開始沒有加注音，也沒查既有做法。
## 歷史
- 2026-12-07 建立
