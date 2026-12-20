# Photo Measure 照片量尺

從照片量實際尺寸。純靜態 HTML/CSS/JS，照片只在瀏覽器裡處理，不上傳。

- 狀態：第一階段原型（照片量測）。已有單元測試與桌機瀏覽器模擬手機測試；**尚未在真手機上驗證，尚未做準確度測試**。
- 規格與交接：Photo Measure 專案的 `AR-Measure-WebApp-Handoff.md`（交接文件中的 M2 參考物模式）。

## LF App 櫃

首頁 `index.html` 以 `PHOTO_MEASURE` 一次性 seed 加入「照片量尺」格子，`open:false`（先只有 Superuser 看得到，試用後再在 App 櫃改開放）。圖示欄空白時自動用 `icon.svg`。

## 用法

1. 選照片或拍照。照片裡要有已知尺寸的參考物，而且和要量的東西在同一平面。
2. 選參考方式：
   - **參考線段**：點參考物兩端，填長度。適合正面拍攝。
   - **參考矩形（透視校正）**：點參考矩形四個角（順序不拘），填寬和高。斜拍也能量，前提是被量物在同一平面。
3. 點要量的起點和終點，可量多段。拖曳點微調時會出現放大鏡。

## 檔案

| 檔案 | 內容 |
|---|---|
| `index.html` | 頁面 |
| `icon.svg` | App 圖示：PM 字樣，P 的直筆畫成尺 |
| `css/photo-measure.css` | 樣式（手機直式優先，橫式改為左右排） |
| `js/geometry.js` | 純幾何：比例尺、四點 homography、量測、格式化。Node 也能載入 |
| `js/viewer.js` | 畫布：顯示照片、點選、拖曳、放大鏡、縮放平移 |
| `js/app.js` | 介面狀態與設定（`localStorage` key：`photoMeasure.v1.settings`） |
| `tests/geometry.test.cjs` | 單元測試：`node tools/photo-measure/tests/geometry.test.cjs` |

## 已知限制（之後的階段）

- 參考物要手動點，尚未自動偵測（交接文件 P2）。
- 不同深度的物體無法用同一參考物量（照片量測的本質限制）。
- 尚無 AR（WebXR）模式（交接文件 M1/M3）。
- 準確度測試集：Henry 拍的範例照片（窗戶與木框、格子窗與長椅）等他提供捲尺實測值後建立。
