# Allen.Lab — `AGENTS.md` 驅動的極簡作品展示網站

本專案是為生成式 AI 課程作業所設計的 **個人作品展示網站**。不同於單次性的網頁開發，本專案透過 [`AGENTS.md`](./AGENTS.md) 明確定義目錄邊界、設計系統、檔案命名規則與新增作品的標準作業流程（SOP），讓 AI 代理能夠依照同一套規範持續擴充新的作品頁面。

## 核心特色

- **AI 可持續擴充**：只要閱讀 [`AGENTS.md`](./AGENTS.md)，AI 即可直接新增 Markdown 內文、深色科技感 SVG 封面與 `data/projects.json` 索引，無需更動核心網頁程式。
- **零建置純靜態架構（Zero-Build）**：純 HTML + CSS + Vanilla ES Modules JS，無須任何打包步驟即可直接部署於 GitHub Pages。
- **極簡深色科技風格**：統一的深色介面規範、分類篩選與關鍵字搜尋、自動生成右側章節目錄（TOC）、程式碼一鍵複製與 GitHub 風格 Callout 提示框。

---

## 本地預覽

由於瀏覽器安全策略會限制直接以 `file://` 開啟時的 `fetch()` 請求，請在專案根目錄啟動本機靜態伺服器預覽：

```bash
python -m http.server 8000
```

啟動後請開啟瀏覽器前往：

```text
http://localhost:8000
```

---

## 資料與路徑驗證

每次新增或修改作品後，請執行驗證腳本確認所有 JSON 格式、`slug` 命名、狀態值與相對路徑皆符合 [`AGENTS.md`](./AGENTS.md)：

```bash
node scripts/validate.mjs
```

---

## 上傳至 GitHub 與啟用 GitHub Pages

1. **在 GitHub 建立新的公開 Repository**（例如 `my-ai-portfolio`）。
2. **將本專案推送至 GitHub**：

   ```bash
   git add .
   git commit -m "feat: initialize AGENTS.md-driven portfolio site"
   git remote add origin https://github.com/<你的帳號>/<你的-repo-名稱>.git
   git push -u origin main
   ```

3. **開啟 GitHub Pages**：
   - 進入 GitHub Repository 的 **Settings** -> **Pages**。
   - 在 **Build and deployment** 下的 **Source** 選擇 **Deploy from a branch**。
   - **Branch** 選擇 `main`，資料夾選擇 `/ (root)`，點擊 **Save**。
   - 等待 1–2 分鐘後，即可透過 `https://<你的帳號>.github.io/<你的-repo-名稱>/` 實際瀏覽網站。
