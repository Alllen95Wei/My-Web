## 專案簡介

這個專案是為生成式 AI 課程作業所設計的個人作品展示網站。與過去單次性的 Vibe Coding 不同，本系統的核心不在於「只做出一個頁面」，而是透過一份結構清晰的 `AGENTS.md` 規範文件，讓 AI 在閱讀專案規則後，能夠反覆依照相同標準安全地新增與維護未來的作品頁面。

> [!NOTE]
> 你現在看到的這個網頁本身，就是依照 `AGENTS.md` 中的目錄邊界、命名規則與 Markdown 模板所渲染出來的實際成果。

## 背景與問題

在多數與 AI 協作的個人網站專案中，常會遇到以下 2 個問題：

- **風格與結構容易飄移**：每次請 AI 新增一個頁面，如果沒有明確的檔案邊界與視覺規範，AI 可能會重新發明一套 CSS 或改動既有的 HTML 版型。
- **靜態託管門檻過高**：部分前端框架需要繁瑣的 Node 建置與相依套件管理，一旦長時間未維護，重新部署至 GitHub Pages 時容易出現環境相容問題。

## 技術架構與實作亮點

為了解決上述問題，本網站採用 **「內容與引擎分離、零建置純靜態」** 的架構設計，所有頁面皆可直接部署於 GitHub Pages。

```text
AGENTS.md (專案規則書)
   │
   ├──> data/projects.json          (作品索引與 Metadata)
   ├──> content/projects/<slug>.md  (作品詳細介紹內文)
   └──> assets/images/<slug>/       (深色極簡 SVG 封面)
           │
           ▼
   index.html / project.html + Vanilla ES Modules
```

### 核心模組職責

| 檔案 / 目錄 | 角色定位 | 修改權限 |
| :--- | :--- | :--- |
| `AGENTS.md` | 定義設計系統、SOP 與 Do / Don't 規則 | 規範調整時更新 |
| `data/projects.json` | 控制首頁作品順序、分類與標籤 | 每次新增作品時更新 |
| `content/projects/*.md` | 存放各作品的詳細技術紀錄與心得 | 日常自由新增與編修 |
| `assets/js/markdown.js` | 零依賴解析標題、表格、程式碼與 Callout | 核心引擎（鎖定保護） |
| `scripts/validate.mjs` | 檢查 `slug` 格式、JSON 欄位與相對路徑 | 每次修改後執行驗證 |

> [!TIP]
> 為了相容於 `https://<username>.github.io/<repo>/` 的子路徑網址，所有路徑一律強制使用 `./` 相對路徑，並透過 `.nojekyll` 確保靜態資源不被額外改寫。

## 成果與心得反思

透過把「設計系統」、「檔案命名規則」與「標準作業流程」寫進 `AGENTS.md`，AI 代理不再需要每次重新猜測專案慣例。實測上，只要給定新作品主題與 `slug`，AI 即可在數個步驟內完成 Markdown 撰寫、SVG 封面生成、JSON 註冊與自動驗證，真正實現可持續擴充的個人作品庫。

## 相關資源

- [專案根目錄 AGENTS.md](./AGENTS.md)
- [專案說明與部署指南 README.md](./README.md)
