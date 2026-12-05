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

## 2026-12-05｜開始／死亡控制模式與下拉重整
- 共用 Motion Jump／Touch 雙選切換，狀態同步；手機初次偏好 Motion，桌面 Touch，記住玩家選擇；感應未就緒保留 Touch，開始後不切換模式。保留 Share、選角、HUD、原跳躍物理及排行榜；按鈕無塊狀陰影。
- 原生下拉刷新仍封鎖，沿用 LF Math 手勢策略，僅開始／死亡可下拉重整本頁；遊玩、暫停、對話框、排行榜登記、配對時封鎖。手機背景輕點才開始，拖曳不開始。
- 四種尺寸與控制／手勢回歸測試已加入，實機 Chrome／Brave、PWA 待驗收。

## 2026-12-05｜使用者人工驗收回報
- [x] 開始及死亡畫面的 Motion Jump／Touch 切換。
- [ ] 重新開啟後是否記住控制模式（唯一尚未勾選的本輪人工驗收）。
- [x] 手機實際體感跳躍。
- [x] 手機與電腦控制器配對。
- [x] Share 在直向與橫向畫面的位置。
- [x] 非遊戲畫面可下拉重整，遊玩／暫停時禁止重整。
以上五項依使用者勾選回報確認完成；未指定裝置／瀏覽器，不推定其他裝置皆已測試。獎勵設計仍延期。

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
    "next_action": "重新開啟遊戲，確認保留上次選擇的 Motion Jump／Touch 控制模式。",
    "evidence": "使用者已勾選確認五項人工驗收：開始／死亡模式切換、手機體感、手機與電腦配對、直橫 Share、下拉重整限制；只剩重新開啟保留偏好未勾選。"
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
