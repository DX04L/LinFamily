# Learn Hannah｜Education

唯一教育引擎：EDU-ENGINE-001。數學、國語與未來所有學科是同一 Education Engine 的科目適配，不各自訂定引擎規範或維護獨立規範版本。

**所有開發對話開工前，先讀 [Core AI Education Engine 正本](https://github.com/DX04L/core-AI/blob/main/EDUCATION-ENGINE.md) 的 main 最新第9、10節。** 本入口不是規範副本，不在此另行定義開發流程。

- [數學適配](math/README.md)｜[命題資料與來源](math/question-bank/README.md)
- [國語適配](chinese/3gd/README.md)｜[獨立考古題庫](chinese/3gd/question-bank/README.md)

各科文件只保存教材、來源研究、科目特有操作、App 版本、測試與交接。共用研究方向及原則一律更新 Core AI 正本。當前研究重點是由大量真實題目歸納高頻命題與特殊考法；後續深入學習研究留待使用者討論，詳見正本。各科更新必須實際讀入獨立來源題庫、代表題及衍生題，保留原題 ID 與學習資料；具體規則仍以正本為準。

## 快樂小學堂（2026-12-07）
- 入口 `index.html`（G1～G6 年級圖示 → 科目小 App 圖示；新增科目改頁內 `SUBJECTS` 表）。`g3/` 只是轉址。
- 登入：`school/school-auth.js`（Google；Superuser、`school_users` 名單、LF 家人 `admin_users` 皆可進；LF 登入同網域自動帶入）。各頁載入 `school/school-shared.js` 即上鎖。
- 後台：`admin-users.html`（學生／老師家長／管理員）。主題只有白色、黑色、紙張，在首頁齒輪選。
- 作答彙總：`school_stats/{email}.patterns`（每題型 r／w 次數）；本機進度每天備份 `school_backup/{email}`。出題比例見 Core AI Education Engine 第11節。
- Firestore 規則已寫進 `firestore.rules`，**需到 Firebase Console 發布**。
