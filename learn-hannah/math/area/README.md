# 三上數學 六、面積｜2026-12-05

康軒115學年度三上第六單元，依 Core AI [教育引擎](https://github.com/DX04L/core-AI/blob/main/knowledge/education/CORE.ENGINE.EDUCATION-ENGINE.000036.md) 的考古題優先流程。29 種動態模板；沿用五、角 v12 三關、三心、獨立進度、鼓勵、回報、答題自適應。為隔離舊課風險，暫複用舊 runtime（未抽成共享引擎），CSS、下拉更新共用。獨立 storage linfamily_learn_math_3a_u6_v1；回報 linfamily_math_area_bug_reports_v1。即時診斷為規則式，AI 用於開發設計，未串線上模型。

## 來源對照
- 康軒115教材簡介：https://945cloud.knsh.com.tw/show/E/expo/pic/textbook_levels_mid/115%E5%BA%B7%E8%BB%92%E7%89%88%E5%9C%8B%E5%B0%8F%E6%95%99%E6%9D%90%E7%B0%A1%E4%BB%8B%E2%94%80%E4%B8%AD%E5%B9%B4%E7%B4%9A.pdf — 三活動：認識平方公分、切割拼湊算面積、估估看面積有多大。
- 教育部數學課綱 N-3-14、n-II-9、S-3-4：百格板點數、量感、估測；不發展一般面積公式。參考國教院課程手冊：https://www.naer.edu.tw/upload/1/16/doc/2021/%E6%95%B8%E5%AD%B8%E9%A0%98%E5%9F%9F%E8%AA%B2%E7%A8%8B%E6%89%8B%E5%86%8A%EF%BC%88112%E5%B9%B45%E6%9C%88%E6%9B%B4%E6%96%B0%E7%89%88%EF%BC%89.pdf
- 康軒活動1公開練習卷：https://classweb.klps.tp.edu.tw/266/up_files/cld/19_%E5%9C%8B%E5%B0%8F%E6%95%B8%E5%AD%B83%E4%B8%8A%E6%B4%BB%E5%8B%95%E7%B7%B4%E7%BF%92%E5%96%AE_%E7%AC%AC06%E5%96%AE%E5%85%83%E6%B4%BB%E5%8B%951_%E5%AD%B8.pdf — 題1–5，圖形點數、每排格數、排數、乘法計數→ count/irregular/rows/compare/missing。
- 高雄永安國小112下三年級期末評量：https://www.yap.kh.edu.tw/upload/33/104_44061/112%E4%B8%8B%E4%B8%89%E5%B9%B4%E7%B4%9A%E6%95%B8%E5%AD%B8%E6%9C%9F%E6%9C%AB%E8%A9%95%E9%87%8F.pdf — 是非題7、8，面積符號與單位定義→ symbol/unit/reason；不同學期僅採相符能力。上述兩卷已讀文字、截圖取得失敗；原卷圖形未核對，全部重新設計圖形、數字、題幹。
- 教育部素養活動設計（112康軒三上）https://ws-proj.moe.edu.tw/Download.ashx?n=5YiH5Ymy5ou85rmK566X6Z2i56mNLnBkZg%3D%3D&u=LzAwMS9VcGxvYWQvNTk1L3JlbGZpbGUvMTQzMzcvMTcyNDEvNzU3MzI5YjktMWJmNC00NzhmLTk4MmItNjQ3YjkxNTJmMjcyLnBkZg%3D%3D — 半格拼湊→half/cut/triangle/split/two-step。
- 均一 https://www.junyiacademy.org/topics/k-m3a-c06 — 教材、前後測目錄，未取得完整試題。
- 小模王 https://www.testking.tw/unit/3m-1-kan — 公開搜尋摘要的單位和鋪格題；完整頁不可取，未宣稱已讀全部。
- AI 延伸：方格操作、比較、拼湊保留、估測上下限及混合推理。未整份複製考卷。尚待更多出版社完整參考卷及更多學校段考逐題核對，不能宣稱完整考古題覆蓋。

## 驗證
實際生成 4000 次題型結構檢查通過。可重跑 Node 測試：node learn-hannah/math/area/test-bank.cjs。尚需真機、Playwright、正式站驗證及完整答案獨立校驗。

## v2 追加真實考卷與測試（2026-12-05）
- [彰化縣田中國小111學年度第一學期期末評量](https://www.collegesidekick.com/study-docs/937110)：公開第三方轉載，選擇題3、填充題3考平方公分定義、多圖點數、比較最大。新增 unit-value / three-count / largest，圖形與數字重新設計；未取得原始學校圖形。
- [公開三下第八單元面積單元卷](https://classweb.nsps.tyc.edu.tw/happy2/33/up_files/cld/3%E4%B8%8B%E5%96%AE%E5%85%83%E5%8D%B708%E9%9D%A2%E7%A9%8D%E6%95%99.pdf)：不同版本/學期，已讀第一大題，斜線半格分散、切割拼湊→ separate-halves、cut、triangle。周長題不列本課。公開來源僅參照題型；不重製原卷。
- v2 29 種模板，語法檢查通過，5800 次模板結構抽樣，2000 個數字題的 SVG 塗色格獨立計算核對，300 關（15,000 次出題）模擬精熟覆蓋和三關獎勵全通過。v1 三顆愛心、第四次錯誤歸零、跨關狀態恢復測試已通過，v2 未改相關引擎。正式站 web / DNS 查驗不可用，部署、手機實際操作仍待確認。
