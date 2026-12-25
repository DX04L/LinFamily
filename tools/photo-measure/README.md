# Photo Measure 照片量尺

從照片量實際尺寸。純靜態 HTML/CSS/JS，照片只在瀏覽器裡處理，不上傳。

- 狀態：照片量測（M2）、AR 量測（M3）、AR 加參考物校正（M1）都已實作。已有單元測試、合成照片與模擬 WebXR 測試；**尚未用真手機與實物做準確度測試**。
- 規格與交接：Photo Measure 專案的 `AR-Measure-WebApp-Handoff.md`（交接文件中的 M2 參考物模式）。

## LF App 櫃

首頁 `index.html` 以 `PHOTO_MEASURE` 一次性 seed 加入「照片量尺」格子，`open:false`（先只有 Superuser 看得到，試用後再在 App 櫃改開放）。圖示欄空白時自動用 `icon.svg`。

## 用法

1. 選照片或拍照。照片裡要有已知尺寸的參考物，而且和要量的東西在同一平面。
2. 選參考方式：
   - **參考矩形（預設）**：點參考矩形四個角（順序不拘），選 A4、信用卡或自己填寬高。斜拍也能量，前提是被量物在同一平面。點完會自動貼齊邊緣，可取消。
   - **參考線段**：點參考物兩端，填長度。不校正斜拍，只適合正面拍攝。
3. 點要量的起點和終點，可量多段。按住不放會出現放大鏡，對準後放開。
4. 結果附 ±（約 95% 範圍，只含點選與焦距誤差，不含「不在同一平面」與鏡頭變形）。± 超過 25% 時不顯示數字。

## 自動切換

| 環境 | 模式 |
|---|---|
| 瀏覽器支援 WebXR `immersive-ar` | 右上出現「AR」。先是純 AR（M3）；用 A4 或信用卡校正後變成融合模式（M1），校正失敗就維持 M3 並提示 |
| 其他（含 iPhone） | 只有照片量測（M2） |

照片量測會自動找 A4 和信用卡，由使用者點選確認；找不到就手動點四個角。

## AR 誤差

每個點取 24 個畫面的穩健平均。± 裡的固定 1 cm 與比例 4%（校正後 1.5%）是**假設值**，實機測試後要改成實測值。需要 `camera-access` 才能在 AR 裡校正。

## 校正方式

四個角加上 EXIF 的 35 mm 等效焦距，擬合相機姿態（6 個自由度加焦距先驗），取代原本的自由 homography，點選誤差不會被放大。沒有 EXIF 時假設 26 mm 並放寬不確定度。橫放或直放由擬合結果自動判斷。

## 檔案

| 檔案 | 內容 |
|---|---|
| `index.html` | 頁面 |
| `icon.svg` | App 圖示：PM 字樣，P 的直筆畫成尺 |
| `css/photo-measure.css` | 樣式（手機直式優先，橫式改為左右排） |
| `js/geometry.js` | 純幾何：線段比例尺、四點 homography（測試對照用）、格式化。Node 也能載入 |
| `js/pose.js` | 相機姿態擬合、量測與 ± 估計 |
| `js/exif.js` | 從 JPEG 讀焦距 |
| `js/refine.js` | 角點貼齊參考物邊緣 |
| `js/detect.js`、`js/detect-worker.js`、`js/auto.js` | 自動找 A4 與信用卡（在 Worker 執行） |
| `js/ar.js`、`js/ar-math.js` | WebXR 量測介面與數學 |
| `js/viewer.js` | 畫布：顯示照片、點選、按住對準、拖曳、放大鏡、縮放平移 |
| `js/app.js` | 介面狀態與設定（`localStorage` key：`photoMeasure.v2.settings`） |
| `tests/*.test.cjs` | 單元測試：`node tools/photo-measure/tests/geometry.test.cjs`、`calibration.test.cjs`、`detect-ar.test.cjs` |

## 已知限制（之後的階段）

- 自動偵測在雜亂或跨越多種背景時會漏掉，也可能把 A4 比例的窗框當成 A4，所以一定要使用者確認。
- 不同深度的物體無法用同一參考物量（照片量測的本質限制）。
- 準確度測試集：Henry 拍的範例照片（窗戶與木框、格子窗與長椅）等他提供捲尺實測值後建立。
