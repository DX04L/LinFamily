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

## 共用課程清單套版（每一科、每一課都用同一個版型）
- 各科首頁（三年級數學、三年級國語、之後的自然…）**一律用** `school/course-list.js`＋`school/course-list.css`，畫面是：標題＋學期＋條列課程卡片（圖示、課名、說明、星星、進度條）。**不要各科自己寫清單畫面。**
- 用法：`SchoolCourseList.render(容器, { icon, title, subtitle, term, meta, courses:[{ href, name, desc, art, progress() }] })`；`progress()` 回傳 `{ stars:0~3, text:'0 / 150 題', pct:0~100 }`，頁面回到前景或 storage 變動時自動重畫。
- 新增一課：數學在 `math/index.html` 的 `C` 清單加一筆（href、課名、說明、圖示、進度 key）；國語只要在 `chinese/3gd/lessons/index.json` 加一筆。新增科目：複製數學首頁，把 `title`、`courses` 換掉，並在 `index.html`（快樂小學堂首頁）的 `SUBJECTS` 加一格。
- 各單元頁的標頭一律：左上 ‹（單元首頁→課程清單；單元內頁→單元首頁；課程清單→快樂小學堂首頁）＋標題；不放分享、注音、顏色鈕（都在首頁齒輪）。

## 後續待辦與提醒（先不做，已記錄）
詳細待辦放在 Second Brain：`DX04L/ideas-incubator` 的 `linfamily/TODO.md`「🎒 快樂小學堂」區；下次進入這個專案時先讀那一區。
- 學習進度改雲端為準、跟著帳號（目前仍是各裝置 localStorage＋每日備份，沒有還原）。
- 課本版本：每科目前只有一個版本（國語南一、數學康軒），不做選單，只標示；之後若有第二個版本再討論。
- 數學題庫：不逐題核對原卷；依 `question-bank/pattern-bank.js` 的 `researchSamples` 題型建衍生模板，答案由程式計算並寫測試。
- 老師／家長統計畫面、個人化模擬考出卷（規則見 core-AI `EDUCATION-ENGINE.md` §11）。
- 數學單元首頁抽成共用套版（國語已照其版型寫）。

## 2026-12-09 模擬考初版與三下試行
- 模擬考：school/exam.html；國語三上現有四課來源題庫、數學三上既有命題家族之原創變體、三下數學第一單元試行。單課／多課、學期、題數、重新組卷，客觀選擇題；按帳號 school_stats 題型累積（非近期時間窗）近似個人弱點，圈詞雲端弱詞納入。無紀錄常考題，題庫不足按實際數量。未覆蓋所有圖形、手寫、填空與完整近期統計；雲端規則需驗證。三下國語未讀到真卷，不發布課程。
- 三下數學第一單元來源：[研究試行](math/3B-U1-SOURCES.md)；獨立儲存鍵，既有 runtime，30 個動態選擇題模板。三下國語：[來源阻塞](chinese/3gd/3B-L01-SOURCES.md)。

## 家長自行匯入考題（2026-12-09）
- 入口 school/question-import.html；手動選擇題、單張照片／文字 AI 辨識、最多8題候選、每題人工確認，僅存結構化題目，不保存照片。使用既有 AI gateway；照片與文字會送 AI 供應商，介面要求移除個資及同意。
- 私人題庫：school_personal_questions/{email}/items/{id}，本機帳號隔離 fallback；新增 Firestore 規則必須實際發布才支援跨裝置。家長與子女不同登入帳號暫未有授權對應，不能任意向別人帳號寫入；不宣稱全體共用，也不冒充考古題頻率。個人錯題可在模擬考以家長標記的初始錯誤訊號優先，後續作答紀錄沿用 school_stats。未支援圖形依賴題、自動批次整份PDF、跨帳號分享與公共題庫審核；目前僅選擇題、家長逐題確認。
- 測試：驗證合法／非法課別、答案索引及重複選項。尚未驗證正式站 AI 金鑰、照片辨識、實際 Firestore 規則部署及手機流程。

## 三下期中研究試行（2026-12-09）
國語1–6、數學1–4皆有試行入口，沿用三關、個人模擬考與私人匯入。來源矩陣：[國語](chinese/3gd/3B-MIDTERM-SOURCES.md)・[數學](math/3B-MIDTERM-SOURCES.md)。未驗證115正式版、完整考古題頻率、所有題型與實機，不能稱完整開發驗收。

## 三下全學期研究試行（2026-12-09）
國語12課與數學9單元皆有入口與模擬考選課，後半學期來源見各科 3B-FINAL-SOURCES.md。仍屬研究試行，原卷頻率、正式教材、實機及統整複習待驗收。考古題來源索引見 exam-archive/manifest.json，未聲稱已下載原卷。

## 增量考卷研究與家長匯入（2026-12-09）
私人 Core AI 台帳逐檔保存研究狀態；前端只顯示彙總。家長同一來源可逐張上傳，確認後以 sourceBatch 分組、sourceFingerprint SHA256 比對同科同學期相同輸入（縮圖與文字；非原卷檔案指紋），重複已匯入可略過 AI，允許手動重新分析補題。舊題保留。家長題不計公共頻率、不公開、仍不保存原圖，暫不支援整份PDF或跨帳號分享。新增欄位需部署 Firestore rules 才能跨裝置同步。私人原卷 ID 不寫入公開前端。


## 家長核准題目挑戰（2026-12-09）
- 家長或管理員可在齒輪→家長密碼設定六位數 PIN；管理員將學生登入帳號與 guardian 帳號配對。家長核准區內嵌題目下方，不遮蔽題面，不自動打開鍵盤。密碼錯誤、取消、斷線皆不跳題。
- 數學（共用 runtime、角度、面積）恢復該題前愛心、弱點及難度，不加連勝；原免密碼免費跳題改為核准。國語先核准再登記本次作答，跳題用同級替補，無替補則排除計分；舊次已接受的作答不回溯。兩科模擬考排除核准題的分母及錯題統計，全跳不顯示分數。圈詞手寫保留當下畫布快照供家長看（不傳至伺服器）。
- 2026-12-09 修訂（L1 低風險教學 PIN）：Firebase `school_challenge_pins/{email}` 為唯一正本，儲存加鹽 PBKDF2 雜湊，網站端比對；不另建驗證 API、Cloudflare Secret、限流服務或額外登入，不使用 LocalStorage 保存密碼。每次驗證讀取 Firebase 最新設定，斷線不核准。只需既有 Firestore 新集合基本讀寫規則一次發布，學生唯讀、管理員或已指派家長可改。不是正式成績防篡改機制。通用原則見 [Core AI 適度開發](https://github.com/DX04L/core-AI/blob/main/dev-guidelines/02-architecture.md)。
- 驗收必須包含手機/平板橫直向、錯 PIN/取消、最後一顆愛心/零愛心、國語多題型和手寫、模擬考全部跳過、學生禁止重設、未指派家長禁止設定、離線及跨帳號。此分支在部署與端到端驗收前不得直接合併正式站。
