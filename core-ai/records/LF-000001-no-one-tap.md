---
id: LF-000001
type: decision
title: 登入不用 One Tap／GIS／FedCM，一律用 Firebase Google popup
keywords: [登入, One Tap, GIS, FedCM, Google Identity Services, signInWithPopup, origin_mismatch, SSO]
paths: [clc-sso.js, js/firebase-config.js, learn-hannah/school/school-auth.js, learn-hannah/school/school-login.js]
status: active
superseded_by:
last_verified: 2026-12-07
guard:
---
## 規則（一句話）
LF、DX、YA、SR 與自家站台的 Google 互動式登入，一律用 Firebase Authentication SDK 的 Google popup；不用 Google One Tap／GIS／FedCM 小卡。
## 為什麼
曾出現 `origin_mismatch`（OAuth 授權來源與實際網址對不上；母站、子站網址不同時特別容易）。（Darren 2026-12-07 回憶，細節待查證補齊）另：One Tap 自動登入會略過帳號選單，Darren 需要常換帳號。
## 上次怎麼壞的
2026-12-03 決定拿掉 One Tap；2026-12-07 討論快樂小學堂登入頁時，AI 差點再提議用回去。
## 歷史
- 2026-12-03 平台決策（DEV-GUIDE.md §2）
- 2026-12-07 建立本紀錄，補上原因
- 想要「列出已登入帳號」的做法：用 popup＋`select_account`，或記住上次帳號（小學堂已做）。要推翻本決定，先對 Darren 說明理由。
