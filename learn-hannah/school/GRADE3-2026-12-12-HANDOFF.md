# 快樂小學堂・三年級四科交接（2026-12-12）

本頁是分支成果索引，不代表四科已完成 [Education Engine 第 9 節](https://github.com/DX04L/core-AI/blob/main/EDUCATION-ENGINE.md#L91-L107) 的完整研究，也不代表正式站已開放。統計原卷、作答欄位、原創題與程式生成變體時，分開計數。

## 從這裡驗收

| 科目 | 驗收入口 | 交接紀錄 |
|---|---|---|
| 自然與社會 | [三上／三下題庫試做（免登入）](https://fae7dcc4.linfamily.pages.dev/learn-hannah/school/grade3-review) | [題庫與相容性](./GRADE3-BANK-AUDIT.md)、[自然歷屆研究](./GRADE3-SCIENCE-HISTORICAL-REPORT.md)、[社會歷屆研究](./GRADE3-SOCIAL-HISTORICAL-REPORT.md)、[自然原創紙筆探究 9 題](./GRADE3-SCIENCE-PRACTICAL-SUPPLEMENT.md)、[社會原創紙筆探究 8 題](./GRADE3-SOCIAL-PRACTICAL-SUPPLEMENT.md)、[#120](https://github.com/DX04L/LinFamily/pull/120) |
| 國語 | [上冊字詞與 10 道原創代表題（免登入）](https://0170095a.linfamily.pages.dev/learn-hannah/chinese/3gd/coverage-review)；[三下 36 道補題（免登入）](https://59113081.linfamily.pages.dev/learn-hannah/chinese/3gd/lower-review) | [國語 12/12 紀錄](https://github.com/DX04L/LinFamily/blob/623ffc998e23358e8f54f62b1057177ecb358ba6/learn-hannah/chinese/3gd/DEC12-COVERAGE-AUDIT.md)、[國語原創代表題 8 題](./GRADE3-CHINESE-REPRESENTATIVE-SUPPLEMENT.md)、[#138](https://github.com/DX04L/LinFamily/pull/138) |
| 數學 | [三下五種圖表題（免登入）](https://673f3898.linfamily.pages.dev/learn-hannah/math/dials-table-review)；正式流程的分支入口：[統計表滿分挑戰](https://d9d400d3.linfamily.pages.dev/learn-hannah/school/exam?subject=math&lesson=b-statistics&mode=coverage)；補件：[圓弧秤](https://0918a640.linfamily.pages.dev/learn-hannah/math/b-weight/)、[指針鐘](https://0918a640.linfamily.pages.dev/learn-hannah/math/b-time/) | [數學查漏](https://github.com/DX04L/LinFamily/blob/51a9690d795d48220fc51252b39b25c938f69108/learn-hannah/math/2026-12-12-EDUCATION-AUDIT.md)、[紙筆實作與歷屆核對](./GRADE3-MATH-PRACTICAL-REPORT.md)、[秤與時鐘補件](https://github.com/DX04L/LinFamily/blob/6fa79e5c6c3c4425dd58e10cde54a6f688a7760f/learn-hannah/math/2026-12-12-DIAL-ASSESSMENT.md)、[#137](https://github.com/DX04L/LinFamily/pull/137)、[#139](https://github.com/DX04L/LinFamily/pull/139) |

## 發布前要分清的狀態

- **自然與社會**：試做共 336 題。自然三上 88／三下 60；社會三上 90／三下 98。試做頁可以驗切換、作答與解釋；不是正式模擬考，也不寫成績。另有自然 9 題、社會 8 題紙筆探究供老師或家長依規準評閱，不列在線上 336 題。歷屆有些資料只有原卷、有些只有圈碼；未核權威標答、圖面及來源獨立性的部分，不當作考頻或正式範圍。
- **國語**：三上南一 115 上按教育部詞表補 69 個課次生字、61 個語詞；四個原先不足的基礎池加 16 道課程題。五個三下課次增 10 道原創題與變式，既有三上 32 道可追溯題接回模擬考。三上各課有至少 50 種基礎題可選，不等於使用者每次隨機抽 50 題都不重複。三下的 115 校方教材與週次尚有查核缺口。
- **數學**：三上／三下 18 單元已盤點。#137 加 8 種命題並修正滿分挑戰誤把不同難度當不同考法；#139 另外加 4 種秤和時鐘考法。#139 建在 #137 上，先驗 #137，再分開驗補件。學校帳號或真機未代為登入，無學生資料寫入。紙筆圓規操作和實際建表須依人工評分規準，現有選擇題不等於測到了手作。
- **保留原記錄**：新題及用書補充須標明教材、原創衍生或來源定位。保留舊題 ID、學習進度與各課既有功能；先用測試帳號或免登入預覽驗收，不把草稿直接併正式站。

下一次更新先核對上述候選的精確提交及部署，再登記新增卷的可讀與分析狀態、確認的出版社/年度、去重依據、待查圖影與答案、代表題定位與真實組卷結果。

後續候選與主驗收版分開：[#140](https://github.com/DX04L/LinFamily/pull/140) 是根據教育部 114 下南一同課詞表，疊在 #138 上的歷史字詞補充，不是 115 下書單，也不替換表中的 #138 驗收網址。#140 可另外開[三下第 10 課生字書寫](https://57ba0152.linfamily.pages.dev/learn-hannah/chinese/3gd/#/b-l10/handwriting)；該原站課程需已開通的學校帳號，未代為測試分支登入。後續實做、測試與可見驗收版本請以各草稿的最新紀錄為準。

## 組卷相容性複核（本日 11:00 批次）

以當時正式分支提交 `d6feb71` 的科目目錄、個人題庫驗證器與模擬考引擎，搭配 #120 的 336 題資料作隔離測試；各檔雜湊先核對。既有測試 2/2 通過。自然三上、三下及社會三上、三下 × 四種模式 × 17 種隨機起點，共 272 場合成測試、6,188 個出題位置。確認答案洗牌後仍對應原答案、全對測試分數正確、統計鍵分科；不代表 6,188 道不同題，也不代表所有題目的歷史證據都已釐清。沒有使用正式帳號或寫入學生成績。這是相容性測試，不是部署；合併前仍須在當時最新 main 重新整理分支、拿掉驗收專用頁，並做入口與登入回歸。

## 四科共用模擬考的合併預演（本日 12:00 批次）

國語和數學都改了 `learn-hannah/school/exam-app.js` 與 `exam.html`，不能把後合的一整份檔案蓋過先合的。以當時 `main` 的 `d6feb71` 隔離預演：採 #120 的科學／社會題庫、#139（含 #137）的數學檔案、#140（含 #138）的國語檔案；使用當時 main 的既有課程目錄、歷史試卷引擎、個人題庫與國語外部題庫。

- 共用 JS 從兩科的實際改動與 main 做三方合成。兩科邏輯在不同片段，沒有取捨；本次合成 JS blob 為 `60b51e28bec35abfd3ae984d9e292711cccee16c`。HTML 保留 #139 的數學腳本版本，並只換入新的共用 JS 版本鍵 `20261212-four-subjects1`，HTML blob 為 `904c138ea5344d77863df1f2482befe7508f7de0`。這兩個是本地候選雜湊，不是已部署版。
- 七個原有測試檔的 15 個測項全過，涵蓋國語原題與字詞、數學出題與滿分挑戰、自然社會分組與四種組卷模式；未更改測試預期。自然與社會 336 題的資料 blob 仍為 `ae9947238977fe613c0c21dc108c54d14c7be166`。
- 確認隔離組卷能使用三下資料，但原入口的 `SchoolSubjects.ready` 保持只有自然、社會三上。**目前請用上表的免登入試做驗收三下，別用正式模擬考入口判斷題庫是否缺題。** 正式開啟三下是獨立上線步驟，還須驗原入口、學校帳號、計時與歷次試卷，不在本次預演中開啟。沒有合併、部署或寫入學生成績。

同批自然三下逐項複核 60 題、修訂其中 6 題，總數、題號及難度不變。上表連到已在 Chrome 打開六題解說的修訂版；資料 blob `ec411d75312a1a400202f0a079eb8a0e7fc2e7ff`，用同一套測試重新跑過 15/15。社會新增的是既有 113 和順三上期中卷答 **61 個回應位置**的語意判讀，不是新增 61 道題或 61 份來源。

### 國語三下基礎池補件（#142）

[國語三下 114 歷史補充的完整交接](https://github.com/DX04L/LinFamily/blob/0ed1a3f86d72f75b944822f8d5231fe354425737/learn-hannah/chinese/3gd/DEC12-LOWER-HISTORICAL-SUPPLEMENT.md)以教育部 114 下南一同課詞表為範圍，在 [#142](https://github.com/DX04L/LinFamily/pull/142) 草稿加入 36 道原創情境題。補 L1／L2／L3／L5／L7／L8／L9，各課可用的不同基礎練習由 38／49／44／44／47／48／44 補到 50；該草稿的三下 12 課皆有至少 50 種基礎候選，實際隨機出題仍可能重複。舊題物件及 ID 保留。補件加入課內練習，不表示全部加入正式模擬考，也不冒稱 115 下用書或考頻。上表 #138 免登入入口保持獨立。

以同一版共用模擬考預演套入 #142，測試增至 **17/17 通過**（含新題不覆蓋舊題、七課三階段練習），無真實帳號或成績寫入。

### 13:00｜國語三下新補題可免登入逐題驗收

[國語三下 36 題試做](https://59113081.linfamily.pages.dev/learn-hannah/chinese/3gd/lower-review) 是 #142 的獨立分支預覽（`27e7f416e1ece197ce11ad28f7c590158f44e8c9`），直接讀實際七課的題庫，不複製另一份題目。用 Chrome 按過 36/36 道正答；另驗答錯解說、下一題跨課、最後一題停用下一步、教育部詞表來源，並在洗牌後從四個位置正確對應原題答案。不下載、不登入、不記成績。驗收頁只供候選版，不跟正式 App 一起發布；#138 原連結沒有改。

### 14:00 後補件

- **自然**：又修訂三上 3 道草稿題，Chrome 逐題展開解說；上表已改用新版網址，13:38 提供的分支仍可開啟。新補 1 道紙筆動物生命循環題，所以自然紙筆由 8 增至 9，線上題數不變。
- **數學**：[五種圖表題免登入試做](https://673f3898.linfamily.pages.dev/learn-hannah/math/dials-table-review)直接使用 #139 既有出題器，含兩種圓弧秤、指針鐘、秒針和二維表。#143（`ef58ac370642e42088fe99d9d7e726bd4aef9b01`）實際在 Chrome 驗完五種正答與回饋，另獨立重算 400 個生成例。這是免登入驗收頁，不是正式模擬考，不寫成績；上線不要把這頁一起發布。

同批社會另逐格核對已收的 112 和順三上期末 60 個位置：37 可借鑑、22 須限定或改寫、1 不採。為局部語意分析，不加卷數、不視手寫標記為正式答案。
