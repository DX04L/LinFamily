# Daily QT · 每日靈修網站（成人文青版／兒童注音故事版）

## 專案目錄結構
- `index.html`：前端雙主題單頁網站（已填入 `linfamily-31cb6` Firebase 設定）
- `requirements.txt`：後端 Python 套件清單
- `scripts/daily_qt.py`：每日自動抓取《活潑的生命》（備援 YouTube 頻道）、信望愛聖經 API、Gemini AI 生成神學與兒童注音故事並寫入 Firestore 的主程式
- `.github/workflows/daily.yml`：GitHub Actions 每日凌晨 04:00 (UTC+8) 自動排程設定
- `firestore.rules`：LinFamily 專案最新 Firestore 安全規則備份

## 快速部署檢查清單
1. **Firebase Rules**：將 `firestore.rules` 內容貼至 Firebase Console → `linfamily-31cb6` → Firestore → 規則並發布。
2. **GitHub Secrets**：於 GitHub 倉庫 `Settings → Secrets and variables → Actions` 新增以下 4 個變數：
   - `LLM_API_KEY`：Google AI Studio API Key
   - `LLM_BASE_URL`：`https://generativelanguage.googleapis.com/v1beta/openai/`
   - `LLM_MODEL`：`gemini-2.5-flash`
   - `FIREBASE_SERVICE_ACCOUNT`：Firebase 服務帳戶私密金鑰 JSON 全部內容
3. **Cloudflare Pages**：連結此 GitHub 倉庫，建置命令與輸出目錄皆留白，直接部署上線。

### 抓取備援（2026-12-08）

1. 每小時排程；已完整就略過。
2. 排程時預先匯入明天（YouTube 有影片才會成功），頁面到當天才顯示。
3. AI 失敗仍寫入經文，下次排程補導讀與故事。
4. 外部來源暫時失敗會重試 3 次。
5. 頁面讀不到最新資料時顯示本機快取。
6. Super User 補抓鈕；失敗顯示代碼，另有 GitHub 手動執行連結。
7. 補抓鈕用的 `QT_WORKFLOW_TOKEN` 會到期，代碼異常時先檢查它。

### 英文閱讀偏好與今日補抓

- 重新發布根目錄的 `firestore.rules` 後，已驗證電子郵件的 LF 登入帳號會把英文經文偏好同步到自己的 `qt_preferences/{uid}` 文件。訪客的偏好儲存在瀏覽器。
- 在 LF 的 Cloudflare Pages 正式環境加入機密 `QT_WORKFLOW_TOKEN`。使用只授權 `DX04L/LinFamily` 且具有 Actions 讀寫權限的 fine-grained GitHub token。重新部署後，Super User 才能從缺少今日內容的頁面啟動 Daily QT 補抓工作。

### Automation Engine v0.1 候選（2026-12-14）
[獨立 Runner 部署與切換驗收](AUTOMATION-RUNNER.md)。尚未部署；既有 GitHub 排程保留，直到實際驗收。
