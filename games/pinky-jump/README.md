# 粉紅魔法貓跑酷 (Pink Cat Jump)

以可愛粉白雙色毛絨魔法貓為主角的彩色橫向跑酷網頁遊戲（致敬 Chrome 離線小恐龍 Dino Jump）。

## 特色功能
- **原創角色精細繪製**：完整還原粉白貓耳與寶藍雙絨球、額頭寶藍菱形印記、灰點眉飾、寶藍大眼與玫紅波浪眼眶、寶藍項圈及金黃紅菱形鈴鐺。
- **全彩夢幻場景與日夜切換**：隨分數提升平滑切換「粉彩白晝」與「夢幻紫夜星空」，搭配金色魔法幣收集系統與粒子特效。
- **PC 與手機橫向全螢幕支援**：
  - 內建一鍵全螢幕按鈕（支援 Fullscreen API 與螢幕橫向鎖定）。
  - 手機直立開啟時自動顯示「橫向旋轉引導提示」。
  - 支援鍵盤（空白鍵 / 方向鍵）與手機雙區觸控（左側跳躍、右側長按蹲下）。
- **零外部依賴、離線可玩**：純 HTML5 Canvas + CSS + JavaScript，內建 Web Audio API 合成可愛音效，雙擊 `index.html` 或上傳至任何靜態網站空間（如 GitHub Pages、Vercel、Netlify）即可遊玩。

## 檔案結構
- `index.html`：遊戲主頁面與全螢幕／橫向提示介面
- `style.css`：響應式與手機安全區域（Safe Area）全螢幕樣式
- `game.js`：角色向量繪製、物理跳躍、障礙物生成、日夜轉換與音效系統

## Future backlog｜Motion Jump rewards (2026-12-05, NOT implemented)
- 鼓勵玩家使用體感控制：評估全程有效 Motion Jump 的額外加分、專屬能力或道具／成就。
- 保留一般控制作為無感應器／無障礙替代方式；先驗證體感操作可靠性，再評估獎勵公平性與獨立排行榜，避免因權限或誤觸取得獎勵。
- 本階段僅記錄構想，不改分數、物理、能力或排行榜規則。

## 2026-12-05｜Motion Jump／Share 驗收
- 權限檢查改為實際感應資料與校準狀態，開始畫面顯示 Motion 就緒與設定入口；Share 固定非遊玩面板角落。跳躍力度、物理及計分未修改。
- [程式 commit](https://github.com/DX04L/LinFamily/commit/d6e1ace9154b2e687e63add7e10d050b1b5b86cc)、[四尺寸 Playwright 測試](https://github.com/DX04L/LinFamily/actions/runs/47474565730) 已通過；正式部署與手機真機感應仍待驗收。

## Core AI task metadata
此區是本專案目前待辦的機器可讀摘要，與上方最新交接同次更新；完成須有驗收證據。Core AI 快取只讀此來源。

<!-- core-ai:tasks:v1 -->
```json
[
  {
    "id": "PINKY-20261205-01",
    "project": "Pinky Jump",
    "title": "Motion Jump 與 Share 實機驗收",
    "status": "awaiting_user",
    "priority": "unspecified",
    "next_action": "確認正式站新版開始畫面、Chrome/Brave 體感權限與實際跳躍、手機配對電腦，以及直向橫向 Share 位置。",
    "evidence": "main 已提交 UI 與感應權限修改；GitHub Actions 四種尺寸通過，真機感應與正式部署仍待驗證。"
  },
  {
    "id": "PINKY-20261205-02",
    "project": "Pinky Jump",
    "title": "Motion Jump 獎勵設計",
    "status": "deferred",
    "priority": "unspecified",
    "next_action": "體感穩定後再討論額外加分、專屬能力／道具與排行榜公平性；目前只記錄。",
    "evidence": "README Future backlog，尚未實作。"
  }
]
```
<!-- /core-ai:tasks -->
