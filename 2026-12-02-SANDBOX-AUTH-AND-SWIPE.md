# 2026-12-02｜LF 登入 Sandbox 與三站滑動異常

新增日期：2026-12-02（台北時間）。本文件不覆蓋 README 或 DEV-GUIDE。

## 正本（含 GitHub 可直接呈現的 Mermaid 架構圖）

[四站入口 Sandbox、主站與獨立 App｜架構確認與滑動異常紀錄](https://github.com/CLC-Darren/clc-dx04/blob/main/docs/2026-12-02-sandbox-auth-and-swipe.md)

四站共用架構由 DX repo 維護，詳細規則、故障紀錄、程式對照和測試步驟請讀正本，避免維護兩份不一致的規格。

```mermaid
flowchart TB
  LF["LF Sandbox：唯一登入入口 LF"] --> A["LF / DX / YA / SR"]
  A --> B["任一主站登出，四站一併登出"]
  DX["DX Sandbox：唯一登入入口 DX"] --> C["DX / YA / SR"]
  C --> D["任一主站登出，三站一併登出"]
  LF -. "Session 隔離" .- DX
  A -->|"已整合才承接登入"| E["獨立 App（可跨站重複或外部）"]
  E --> F["App 自行登出，不向上影響主站"]
```

當日背景：LF 切換一般家庭帳號再切回 Superuser 後，從原本 DX 圖示進入無法滑動；直接開指定 /sites/ 的診斷連結，在 DX 登入後可滑，但返回 LF 仍未登入。這不能證明 LF→DX 的 SSO 正常，且須驗證是否違反入口唯一登入來源。下一步記錄故障時 DX 皇冠及滑動狀態；尚未確定根因。

本次只新增文件，沒有修改運作程式。既有 [README](README.md) 與 [DEV-GUIDE](DEV-GUIDE.md) 保留。


## 2026-12-02｜三站生命週期管理

LF 主頁明確公布 pending／superuser／denied；手機主站入口在 pending 時等待實際權限，拒絕未授權的舊主站恢復網址；確認 Superuser 後才開 /sites/。若 LF shell 直接載入 DX／YA／SR 首頁（例如返回或從背景恢復），只補進現有軌道，不重載 LF／音樂、不碰子頁或一般 App。返回導覽也走相同規則。配合 DX track.js 第 1–3 階段（預載、Header 選站、容器及權限檢查），詳見 [DX 主紀錄](https://github.com/CLC-Darren/clc-dx04/blob/main/docs/2026-12-02-sandbox-auth-and-swipe.md)。尚待手機 PWA 實機驗收。
