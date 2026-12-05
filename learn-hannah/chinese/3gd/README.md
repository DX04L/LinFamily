# Learn Hannah｜國語三上第八課 魔「髮」哥哥
版本：20261205a｜[Education Engine 正本](https://github.com/DX04L/core-AI/blob/main/EDUCATION-ENGINE.md)
入口：https://linfamily.pages.dev/learn-hannah/chinese/3gd/#/l08

## 實作
- 三個自由選擇難度，各累積答對 50 題；每關三顆愛心，完成得一顆大星星。答錯可用愛心保留進度；第四次錯誤重新開始本關，其他關卡與歷史保留。每五題沿用 Pinky／Blues 動畫。
- 239 個可評分模板（簡單候選 75、中級 151、高級 164，候選互有重疊），9 類能力，使用既有第八課教材與新增推理題；選項、排序、配對洗牌與呈現紀錄，避免連續同排列。正確率、近期出題、各能力覆蓋、連續答對／錯誤共同決定出題。
- 生字、圈詞、改錯不再使用舊的自製手寫 OCR 評分；知識闖關用選擇、圈選、配對、排序、注音鍵盤及確認後的文字／數字輸入。
- 獨立生字書寫：15 字手寫格、範字、部首筆畫、復原清除、自我確認，練習紀錄不等於字寫正確。課文朗讀、生字資料、注音保留。
- 語文表達 18 題（含造句、課文大意與延伸討論），用裝置原生鍵盤／手寫輸入法確認文字；不使用關鍵字或字數公式判定通過，不扣愛心。AI 只給語意、用詞、結構建議，參考答案非唯一。
- AI Adaptive：Cloudflare Pages Function /api/learn-coach，使用既有 Firebase 登入與 GEMINI_API_KEY；闖關每 10 個正確答案（未完成）或手動請求，傳送去識別化各能力答對／答錯統計，取得具體鼓勵、技能偏好及難度方向，短期影響後續三題的調度；不能變更答案、星星、愛心，安全範圍與覆蓋優先。自由文字僅經明確確認傳送，請不要填個資。本機每日 12 次指引；伺服器有可選限流 binding LEARN_COACH_LIMITER，未設定時無全域硬上限。AI 失敗時仍可正常闖關。
- 題目回報含題目快照、排列、版本、關卡，前兩次連續回報可無損換題，第三次不免費換；可匯出 JSON。尚未加入畫面截圖。
- 舊版 linfamily_learn_3gd_l08 不刪除、不轉換為新星星。新版用 linfamily_learn_3gd_adaptive_v1_l08，因兩種計分契約不同，不直接將舊成績當新制進度。資料本機儲存，尚未跨裝置同步。

## 測試與限制
- tests/chinese-adaptive.test.cjs、tests/chinese-adaptive-ui.test.cjs、.github/workflows/chinese-adaptive.yml：核心及 Playwright 手機／桌面，使用測試登入和 mock AI；不讀正式資料。
- 既有教材適配，並非重新完成考古題與課綱來源研究；教材授權、逐題正確性與實際教學成效仍待核驗。
- 正式 Gemini API 金鑰、實際 model、Firebase 權限、手機手寫輸入、部署及真人試用需另外驗收。若 /api/learn-coach 回 503，確認 LF Cloudflare Pages 的 GEMINI_API_KEY（不貼在前端或 repo）；既有 Pinky 設定可沿用。
- 暫不抽離數學／國語共用程式庫，先比較兩科實際回饋後再整理。保留其他課及數學頁面。
