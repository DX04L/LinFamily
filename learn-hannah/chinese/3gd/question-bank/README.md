# 南一三上國語｜獨立考古題庫
版本 20261205f。遵循 [全科共用流程](../../../README.md) 與 [EDU-ENGINE-001 v1.4](https://github.com/DX04L/core-AI/blob/main/knowledge/education/CORE.ENGINE.EDUCATION-ENGINE.000036.md)。

| 課別 | 基礎題 | 衍生題 | 舊題（補充） | 合計 |
|---|---:|---:|---:|---:|
| [第8課](l08.json) | 24 | 37 | 239 | 300 |
| [第9課](l09.json) | 25 | 36 | 285 | 346 |
| [第11課](l11.json) | 26 | 37 | 281 | 344 |
| [第12課](l12.json) | 26 | 38 | 283 | 347 |
| 合計 | 101 | 148 | 1088 | 1337 |

基礎題是從可讀原卷中擇取、按課別分配的題目或獨立小題考點，不等於101道逐字重製的試題。來源卷授權未逐份確認，故採等價重述。每一筆 `sourceItem` 保留考點與答案，`sources` 指向原卷和題號；衍生題 `parentId` 指向基礎題。同一考點可能有複數來源，同一大題可能涵蓋數個獨立知識點。舊題以 supplementary 分類，不能冒稱來源題。
 
上一版20個命題家族、40個模板另保留於 lesson JSON。連同本表，實際總數1377；不將不同資料表示的同類考法視為額外獨立考卷。

## 已實際使用的原卷
| ID | 學校 | 學年度 | 對應課別 | 原來源 |
|---|---|---|---|---|
| ZZ111 | 彰化中正國小 | 111 | l08、l09、l11、l12 | [原始公開索引](https://drive.google.com/file/d/1JdcRfLeJZ6Yructo-5FOIW8uMPpdTwjQ/view) |
| NA112 | 彰化內安國小 | 112 | l08、l09、l11、l12 | [原始公開索引](https://drive.google.com/file/d/1FcQDp_DhpPS1W3ZeCUK8aVJ1glRdNBpm/view) |
| AH112 | 新北安和國小 | 112 | l08、l09、l11、l12 | [原始公開索引](https://drive.google.com/file/d/1SqJqjr6kg8ovXj33XWZqWsFxK0R-3urZ/view) |
| TY113 | 新北桃子腳國小 | 113 | l08、l09、l11、l12 | [原始公開索引](https://drive.google.com/file/d/1IY1tdDXfdm6V7mJQhLs4fI64l03f4aZn/view) |
| GX110 | 彰化廣興國小 | 110 | l08、l09、l11 | [原始公開索引](https://drive.google.com/file/d/1QxtypJlI0fdlaSSPAxR_Vvd7WwmZPpSt/view) |
| AH114 | 新北安和國小 | 114 | l08、l09、l11、l12 | [原始公開索引](https://drive.google.com/file/d/1sEuUWzeMxcRRWAmHgemd2sJhvepun-oV/view) |
| SL112 | 臺南勝利國小 | 112 | l08、l09、l11、l12 | [原始公開索引](https://drive.google.com/file/d/1nSJvIBKeCx1pTp9OjSnQCb-vD_kbxurt/view) |
| YP108 | 臺北延平國小 | 108 | l12 | [原始公開索引](https://drive.google.com/file/d/10HPgOwi3jYDxY6khq41jfDzcEDtHQzS7/view) |
| AH109 | 新北安和國小 | 109 | l12 | [原始公開索引](https://drive.google.com/file/d/1vDHddSBunJJ6IoQbJAQcb7zrslfeXHfU/view) |

舊學年度只採可對應本版課程的題目。掃描文字抽取空白、辨識錯字或無法取得完整選項者不視作完整逐字題目；有疑義的內容以核對語義和字詞重述，原卷另保存供人工複核。

## 搜尋及歸檔
- [米蘭老師](https://melances.com/grade3/)、[喵喵教我](https://meow911.com/exam_final01/)：已複製可取得的原始試卷／答案檔至私人 Google Drive；共52個檔案（含至少1個重複副本；未做全檔雜湊去重）。不是52份不同原卷。部分檔案能閱讀文字，部分為掃描或文字層不可讀。詳細私有歸檔清單存 Core AI。
- [學習方舟](https://www.studyark.org/)、[Tcool](https://www.tcool.cc/)：本次搜尋索引或連結，部分附件未取得；不能算原卷已收錄。桃子腳校方網站亦作來源查找。其他各校與坊間封閉題庫仍未全面取得。
- 不在網站公開無明確授權的整份原卷，實際出題使用可追溯的等價題目與衍生題。
 
## Runtime
learn-app.js 載入每課獨立 JSON；chinese-adaptive.js 組合 source-backed 與 supplementary；優先未作答來源題、避免連續同家族，兼顧難度、弱點與九能力。舊題 ID、進度、星心、草稿不變。每關50題非全庫逐一考。20輪×3關×4課模擬來源題數：簡單23–24題、中級30–33題、高級34–39題（含原40個命題模板）（全對、未預先作答情境，實際依學習而變）。CI 須另檢查來源真實載入、回歸及瀏覽器操作；不代表每張掃描原卷均已辨識。
