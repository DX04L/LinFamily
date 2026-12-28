# LF Retro Arcade — 現行開發入口

14 款遊戲已集中於 [Retro Arcade](retro-arcade/README.md)，原本獨立遊戲保留為 legacy。以下歷史文件只供舊版參考，不是現行規格。

## Original / Adaptive（2026-12-10 最新規格）
- 使用者介面只顯示 Original 與 Adaptive。Original 保留原作畫面，但移動須流暢，不以低 FPS 或逐格瞬移模仿復古。
- Adaptive 必須依實際遊戲區的寬高比生成世界；直向上下延展、橫向左右延展，不縮成中央區、不拉伸同一張圖、不只增加重複物件。Pac-Man 生成真正連通迷宮、走道、迴路、大力丸、水果及適量敵人；其他遊戲依各自玩法延展原有場地結構。約 25 logical px 的迷宮格保持可讀，靜態路徑快取提高繪圖效率。
- 桌機隱藏虛擬按鍵、使用鍵盤；手機／平板保留方向和動作鍵，Adaptive 支援滑動、拖曳、點按及選用體感（裝置支援與權限允許時）。全螢幕及暫停兩模式皆有；排行榜按需打開。
- 開局依當前尺寸生成，局中比例大改暫停並讓玩家選擇以新尺寸重開或保留原局，不擅自清除進度。舊 super URL、排行榜命名保留相容。
- 共用正本：[Shared Games Engine](https://github.com/DX04L/shared-engines/tree/main/games-engine)，目前 LF pin `59b59a98dfad3a0d994ccd5a4c347b336201f57f`；開發規範：[Core AI GAME-STD-001 v3](https://github.com/DX04L/core-AI/blob/main/development/guidelines/15-games.md)。
- 14 款整合版 [947b559 Actions](https://github.com/DX04L/LinFamily/actions/runs/48418966405) simulation/browser/production 通過；後續迷宮可讀性修正 `16d33f8` 另有驗收 [Actions](https://github.com/DX04L/LinFamily/actions/runs/48419290101)。實機體感及正式雲端榜仍需驗證。

---

## Legacy 歷史紀錄

Pac-Man and Brick Breaker use a shared viewport and scoreboard module. Portrait uses bottom controls; compact landscape uses a side control area; wide landscape shows a persistent Top 10. Pac-Man preserves square maze tiles; Brick Breaker reflows the physical world on resize and preserves destroyed bricks. Both have fullscreen controls, no home link, and local named Top 10 with optional cross-device sync.

Cloud activation: publish only the two new `lf_arcade_*_board` matches and `arcadeEntry` helper from firestore.rules into the current Firebase rules, after checking the live rules. Existing anonymous sign-in is reused. Without the live rules, the games show local Top 10 and queue scores. Client-submitted scores are not anti-cheat verified. Do not overwrite live rules blindly.

## Donkey Kong 大金剛 (2026-12-10)
Independent original arcade-style platform game: climb alternating ladders, jump rolling barrels, reach the rescue target, advance levels. Logical height stays stable; logical width adjusts from 350–800 units and preserves normalized horizontal positions on resize. Existing LFArcade v2 provides responsive portrait/landscape shell, fullscreen, local Top 10 and pending cloud sync. Game-specific touch controls use ≥44px targets. No in-game home button. Original vector icon and Canvas graphics; no ROM or copied artwork. Cabinet uses existing superuser transaction seed. Production cloud score sync requires the new isolated `lf_arcade_donkey_kong_board` match to be published after checking live Firebase rules; existing rules must not be overwritten blindly. Browser/device verification and cloud activation are separate from source submission. Engine smoke: `node games/donkey-kong/engine.test.cjs`.
