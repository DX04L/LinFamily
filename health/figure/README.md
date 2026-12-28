# 身體分身 3D

`body3d.src.js` ＋ `organs.js` → `../vendor/body3d.v1.js`（含 three.js，MIT）。

```sh
npm i --no-save three@0.185 esbuild
npx esbuild health/figure/body3d.src.js --bundle --minify --format=esm --outfile=health/vendor/body3d.v1.js
```

- 人體網格：MakeHuman `hm08` base mesh（CC0），依站主提供的示意圖調整臉型、體型與姿勢。
- `../art/body3d.v1.bin`／`.json`：網格、肌肉線與器官定位點。原始建置腳本在 private repo `DX04L/ideas-incubator` 的 `ideas/human-body-anatomy/`。
- 器官是用簡單幾何拼的示意圖，位置與大小不是解剖資料，也不隨個人數據改變。
- 裝置不支援 WebGL2／`DecompressionStream` 或下載失敗時，維持原本的 `art/body.svg`。
