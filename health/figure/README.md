# 身體分身 3D

`body3d.src.js` ＋ `organs.js` ＋ `organ-palette.js` → `../vendor/body3d.v1.js`（含 three.js，MIT）。

```sh
npm i --no-save three@0.185.0 esbuild@0.25.12
npx esbuild health/figure/body3d.src.js --bundle --minify --format=esm --outfile=health/vendor/body3d.v1.js
```

- 人體網格：MakeHuman `hm08` base mesh（CC0），依站主提供的示意圖調整臉型、體型與姿勢。
- `../art/body3d.v1.bin`／`.json`：網格、肌肉線與器官定位點。原始建置腳本在 private repo `DX04L/ideas-incubator` 的 `apps/human-body-anatomy/`。
- 器官是用簡單幾何拼的示意圖，位置與大小不是解剖資料，也不隨個人數據改變。
- 正常開啟時顯示 3D 載入狀態，第一幀成功繪製才顯示模型及控制抽屜；舊 SVG 只在裝置不支援 WebGL2／`DecompressionStream`、下載失敗或 context loss 時作為有標示的 2D 備援。

## 共用引擎（2027-01-01）

正本：[Human Body Illustration Engine](https://github.com/DX04L/shared-engines/tree/88805897fc08e297ca54a4d12fb172b2322ca7b5/engines/human-body)。本目錄為 build-time vendoring 固定版本，見 `SOURCE.json`。器官配色統一為舊版粉紅心肺、青藍消化／其他器官、淺青骨架；新器官的青藍色是同色系延伸。調整配色或 3D 渲染時先改共用正本再更新本副本及 bundle。LF 的操作抽屜、callout 及登入仍由 App 自己管理，抽屜預設關閉、點選或上拉展開、下拉或再點收起，浮在圖上不擠壓模型。

本機：bundle 編譯、共享引擎材質與幾何測試、載入／備援／抽屜／器官控制 DOM 測試通過。真實畫面與 WebGL 實機待驗收。重跑 DOM：`npm i --no-save linkedom@0.18.12` 後由 repo 根目錄 `node --test tests/health-figure-drawer.local.cjs`（測試使用合成 DOM 與模擬 3D API，不登入、不使用健康資料）。
