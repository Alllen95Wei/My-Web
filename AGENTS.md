# AGENTS.md — 專案開發與內容擴充規範

> 本文件是提供給 AI Coding Agent（以及協作者）的專案指南。閱讀本文件後，AI 應能完全理解本專案的架構、設計語言、命名規則與新增作品的標準作業流程，並在不動到核心引擎的情況下持續擴充網站內容。

---

## 1. 專案概述與核心原則

- **專案性質**：個人作品展示網站（Personal Portfolio），包含首頁作品總覽與獨立的作品詳情頁面。
- **核心設計理念**：**「內容與資料驅動（Data & Markdown-Driven）、零建置（Zero-Build）、純靜態架構」**。
- **部署目標**：直接託管於 **GitHub Pages**（無需 Node build、無需 Webpack / Vite / Jekyll 編譯）。
- **AI 協作目標**：當使用者要求「新增一個作品」、「更新個人簡介」或「修改某篇專案說明」時，AI 只需按照本規範建立或編輯對應的 `Markdown`、`SVG` 與 `JSON` 檔案，即可自動呈現在網頁上。

---

## 2. 目錄結構與修改權限邊界

```text
TAICA_My-Web/
├── AGENTS.md                       # 本規範文件（AI 必讀）
├── README.md                       # 專案說明與 GitHub Pages 部署指南
├── .nojekyll                       # 停用 GitHub Pages 的 Jekyll 處理
├── .gitignore                      # Git 忽略清單
├── index.html                      # [核心] 首頁入口（作品總覽與篩選）
├── project.html                    # [核心] 作品詳情頁入口（動態載入 Markdown）
├── data/
│   ├── site.json                   # [擴充區] 網站標題、個人簡介、技能標籤、聯絡連結
│   └── projects.json               # [擴充區] 作品清單索引與 Metadata（陣列順序即顯示順序）
├── content/
│   └── projects/
│       └── <slug>.md               # [擴充區] 各作品的完整介紹內文（Markdown）
├── assets/
│   ├── css/
│   │   ├── tokens.css              # [核心] 設計系統色彩、字體與間距變數
│   │   └── main.css                # [核心] 網站排版與元件樣式
│   ├── js/
│   │   ├── common.js               # [核心] 共用資料載入與 Header / Footer 渲染
│   │   ├── home.js                 # [核心] 首頁邏輯（Hero、分類篩選、搜尋、卡片網格）
│   │   ├── project.js              # [核心] 詳情頁邏輯（Markdown 渲染、目錄 TOC、上下篇）
│   │   └── markdown.js             # [核心] 零依賴輕量級 Markdown 解析器
│   └── images/
│       └── <slug>/
│           └── cover.svg           # [擴充區] 作品專屬封面圖（16:9，建議深色極簡 SVG）
└── scripts/
    └── validate.mjs                # [核心] 資料與路徑一致性驗證腳本
```

### 修改權限邊界

1. **日常擴充區（AI 可依本規範自由新增與編輯）**：
   - `data/site.json`
   - `data/projects.json`
   - `content/projects/*.md`
   - `assets/images/<slug>/*`
2. **核心引擎區（除非使用者明確要求調整版面、樣式或功能，否則禁止修改）**：
   - `index.html`、`project.html`
   - `assets/css/tokens.css`、`assets/css/main.css`
   - `assets/js/*.js`
   - `scripts/validate.mjs`

---

## 3. 視覺與設計規範（Design System）

本網站採用 **極簡 + 科技感（Minimalist Tech）深色主題**，核心視覺規範定義於 `assets/css/tokens.css`：

| 用途 | CSS 變數 | 色碼 / 值 |
| :--- | :--- | :--- |
| 頁面主背景 | `--bg-base` | `#07090e` |
| 卡片與區塊底色 | `--bg-surface` | `#0d1119` |
| 浮起 / 程式碼區塊底色 | `--bg-elevated` | `#131a26` |
| 細邊框（預設） | `--border-subtle` | `rgba(148, 163, 184, 0.14)` |
| 細邊框（Hover） | `--border-hover` | `rgba(56, 189, 248, 0.45)` |
| 主要文字 | `--text-primary` | `#f1f5f9` |
| 次要內文 | `--text-secondary` | `#94a3b8` |
| 輔助標籤 / 註解 | `--text-muted` | `#64748b` |
| 主強調色（科技青） | `--accent-cyan` | `#38bdf8` |
| 輔強調色（深靛紫） | `--accent-indigo` | `#818cf8` |
| 狀態色：已完成 | `--accent-emerald` | `#34d399` |
| 狀態色：進行中 / 提醒 | `--accent-amber` | `#fbbf24` |

- **字體系統**：
  - 無襯線標題與內文：`Inter` + `Noto Sans TC` + 系統無襯線字體
  - 程式碼、日期、標籤前綴、技術數據：`JetBrains Mono` + 等寬字體
- **風格原則**：
  - 保持 **1px 細邊框** 與克制的微光 hover 效果，避免厚重陰影或高飽和漸層背景。
  - 維持充足留白，單一作品卡片文字保持精煉（標題 1–2 行、摘要最多 2–3 行）。
  - 封面圖與插圖必須融入深色背景（`#07090e` / `#0d1119`），切勿使用刺眼的純白底圖片。

---

## 4. 檔案命名與路徑規範

1. **`slug` 命名規則**：
   - 僅允許全小寫英數字與連字號（kebab-case），正則驗證為：`^[a-z0-9]+(?:-[a-z0-9]+)*$`
   - 嚴禁空白、底線 `_`、大寫字母、中文或特殊符號。
   - 正確範例：`agents-md-portfolio`、`prompt-eval-workbench`、`rag-notes-v2`
2. **檔案放置位置**：
   - 作品 Markdown 內文：`content/projects/<slug>.md`
   - 作品封面圖片：`assets/images/<slug>/cover.svg`（亦可使用 `.png` 或 `.webp`，但優先推薦輕量深色 SVG）
   - 作品內文額外插圖：`assets/images/<slug>/<image-name>.svg`（或 `.png` / `.webp`）
3. **強制使用相對路徑（相容 GitHub Pages 子路徑）**：
   - GitHub Pages 常部署於 `https://<username>.github.io/<repo-name>/` 子路徑下，因此**所有路徑必須以 `./` 開頭**。
   - 正確：`./content/projects/my-app.md`、`./assets/images/my-app/cover.svg`
   - 禁止：`/content/projects/my-app.md`、`/assets/images/my-app/cover.svg`

---

## 5. 新增作品標準作業流程（SOP）

每當需要新增一個作品展示頁面時，AI 必須嚴格依照以下步驟執行：

### Step 0：釐清需求

在開始生成內容前，先查看使用者提供的資料 (如程式碼、專案路徑、GitHub repo 等)。接著，確保你已清楚此作品的：

- 用途及功能
- 整體架構 (技術棧等)
- 運作流程

並向使用者詢問：

- 曾遇到的問題
- 心得與反思
- 專案 metadata 闕漏之處

如果有任何不清楚之處，向使用者提問；不要隨意猜測、生成沒有根據的內容。

### Step 1：建立作品 Markdown 內文（`content/projects/<slug>.md`）

請使用以下標準章節結構撰寫內文（**內文標題必須從 `##` 開始**，因為 `#` H1 會由 `project.html` 頁面頂部主標題自動渲染）：

````markdown
## 專案簡介

用 2–3 句話清楚說明這個作品做什麼、給誰用，以及核心價值。

> [!NOTE]
> 可視需要加入關鍵設計原則、技術亮點或使用提示（支援 NOTE / TIP / IMPORTANT / WARNING）。

## 背景與問題

- **痛點一**：說明開發前遇到的問題或需求。
- **痛點二**：說明既有方案的限制。

## 技術架構與實作亮點

說明核心運作流程、技術選型理由與實作細節，並搭配清楚的表格或程式碼範例。

```text
// 建議放上精簡的架構示意或關鍵程式片段（務必標記語言名稱）
```

| 元件 / 模組 | 技術選型 | 職責說明 |
| :--- | :--- | :--- |
| 模組 A | ... | ... |

## 成果與心得反思

總結目前達成的效果、實測觀察，以及未來可擴充的方向。

## 相關資源

- 若有參考文章、課程資料或相關連結可列於此（無則可省略本節）。

````

### Step 2：建立作品封面圖（`assets/images/<slug>/cover.svg`）

優先為新作品繪製一張極簡科技感深色 SVG 封面圖：

- **畫布規格**：`viewBox="0 0 1200 675"`（16:9 比例），不寫死過大的寬高屬性或設定 `width="1200" height="675"` 搭配 CSS 自適應。
- **視覺規範**：底色使用 `#07090e` 或 `#0d1119`，搭配細格線（`opacity="0.08"`〜`0.15"`）、幾何模組框線與 `#38bdf8`（科技青）/ `#818cf8`（靛紫）重點點綴。
- **文字規範**：SVG 內僅放簡潔的英文代號、模組標籤或數據圖示，避免塞入過長段落文字，確保縮小時仍清晰美觀。

### Step 3：註冊至 `data/projects.json`

開啟 `data/projects.json`，將新作品的 metadata 物件加入陣列**最上方**（首頁會依照 `projects.json` 陣列順序呈現，最新作品放最前面）：

```json
{
  "slug": "my-new-project",
  "title": "作品中文標題（建議 20 字以內）",
  "summary": "一句話簡短摘要，說明作品解決的問題與特色，建議 40–70 字之間。",
  "date": "2026-11",
  "category": "AI 應用",
  "tags": ["Generative AI", "Markdown", "Python"],
  "status": "已完成",
  "featured": false,
  "cover": "./assets/images/my-new-project/cover.svg",
  "markdown": "./content/projects/my-new-project.md",
  "links": {
    "demo": "",
    "repo": ""
  }
}
```

#### 欄位規格表

| 欄位 | 型別 | 必填 | 說明與限制 |
| :--- | :--- | :---: | :--- |
| `slug` | `string` | 是 | 唯一識別碼，必須符合 kebab-case，且與檔名一致。 |
| `title` | `string` | 是 | 作品標題。 |
| `summary` | `string` | 是 | 首頁卡片與詳情頁副標題顯示的簡短介紹。 |
| `date` | `string` | 是 | 年月格式 `YYYY-MM`（例如 `2026-11`）。 |
| `category` | `string` | 是 | 作品分類，首頁篩選按鈕會自動依此產生。建議使用：`AI 應用`、`網頁開發`、`工具與自動化`、`研究與實驗`。 |
| `tags` | `string[]` | 是 | 技術或主題標籤陣列（建議 3–4 個，不可為空陣列）。 |
| `status` | `string` | 是 | 僅允許三種狀態值：`已完成`、`進行中`、`實驗原型`。 |
| `featured` | `boolean` | 否 | 是否在首頁卡片標記為精選（`FEATURED`）。 |
| `cover` | `string` | 是 | 封面圖相對路徑，須以 `./assets/images/` 開頭。 |
| `markdown` | `string` | 是 | Markdown 相對路徑，須以 `./content/projects/` 開頭。 |
| `links.demo` | `string` | 否 | 線上體驗網址；若無請填 `""`。 |
| `links.repo` | `string` | 否 | GitHub 原始碼網址；若無請填 `""`。 |

### Step 4：執行一致性驗證腳本

每次新增或修改作品後，務必在專案根目錄執行驗證腳本確認格式與路徑完全正確：

```bash
node scripts/validate.mjs
```

### Step 5：使用者確認

完成生成後，將成果呈現給使用者，並向使用者取得修改建議後，改進生成的內容。
在使用者明確表示完成之前，**不要隨意進行下一步**。

> [!IMPORTANT]
> 進行再次修改後，務必執行 Step 4 確保資料經過驗證！

### Step 6：git 版本控制

使用 `git commit` 提交新生成的內容。提交**僅可包含作品相關的檔案**，不要使用 `git add .` 避免提交無關內容。
為使提交訊息清晰可分類，生成新內容 (文章) 的提交訊息應遵守此格式：

```text
content(<slug>): created new content for <slug>
```

> [!IMPORTANT]
> 嚴禁自行將變更 push 至遠端；可在提交後提示使用者自行推送，或是在使用者明確要求後代其執行 push 操作。

---

## 6. Markdown 支援語法與排版規範

`assets/js/markdown.js` 為輕量級零依賴解析器，支援以下語法：

1. **標題層級**：內文請從 `##`（H2）與 `###`（H3）開始使用；右側目錄（TOC）會自動擷取 `##` 與 `###` 生成導覽連結。**請勿在 `.md` 內文重複寫 `#` H1 標題**。
2. **程式碼區塊**：務必使用三個反引號並標註語言（例如 ```` ```json ````、```` ```python ````、```` ```bash ````、```` ```text ````），網頁會自動加上語言標記與複製按鈕。
3. **Callout 提示區塊**：支援 GitHub 風格提示框：
   - `> [!NOTE]`（一般說明，青色）
   - `> [!TIP]`（實用建議，綠色）
   - `> [!IMPORTANT]`（核心重點，紫色）
   - `> [!WARNING]`（注意事項，琥珀色）
4. **標準區塊元素**：GFM 管線表格（`| col | col |`）、無序清單（`- `）、有序清單（`1. `）、一般引用（`> `）、分隔線（`---`）。
5. **行內格式**：`**粗體**`、`*斜體*`、`~~刪除線~~`、`` `行內程式碼` ``、`[連結文字](url)`、`![圖片說明](./assets/images/<slug>/...)`。
6. **文字排版習慣**：繁體中文與英文字母、數字之間建議保留一個半形空白（例如：`使用 Markdown 撰寫 3 份文件`），提升閱讀呼吸感。

---

## 7. AI 修改與協作規則（Do / Don't）

### 必須遵守（Do）
- 修改任何資料前，先確認 `slug` 沒有重複，且符合 `^[a-z0-9]+(?:-[a-z0-9]+)*$`。
- 維持 `data/site.json` 與 `data/projects.json` 為合法的標準 JSON（不可有註解或尾隨逗號）。
- 新增圖片或連結時一律使用 `./` 相對路徑，外部連結使用完整 `https://`。
- 完成新增或修改後，執行 `node scripts/validate.mjs` 並確認退出碼為 `0`。

### 嚴格禁止（Don't）
- **禁止引入需要 build step 的框架**（如 React、Vue、Vite、Tailwind CLI、npm runtime packages）。
- **禁止擅自修改核心引擎區**（`index.html`、`project.html`、`assets/css/*`、`assets/js/*`），除非使用者明確提出改版需求。
- **禁止在 Markdown 內文中嵌入未經清理的 `<script>` 或複雜原始 HTML 排版**（解析器會自動跳脫 HTML 標籤以確保安全）。
- **禁止使用 `/` 開頭的根路徑**，避免部署到 GitHub Pages 子目錄時破圖或找不到資料。

---

## 8. 常用 AI 協作指令範例（Prompt Recipes）

你可以直接對 AI 下達以下指令來持續擴充本網站：

1. **新增一個作品頁面**：
   > 「請閱讀 `AGENTS.md`，幫我新增一個名為 `ai-study-assistant` 的作品，分類為 `AI 應用`，狀態為 `已完成`。內容主題是『用生成式 AI 整理課程筆記的實驗工具』，請一併建立 Markdown 內文、深色科技感 SVG 封面，並註冊到 `data/projects.json` 後執行驗證。」
2. **更新個人檔案資訊**：
   > 「請閱讀 `AGENTS.md`，更新 `data/site.json`，把我的名字改成『王小明』、GitHub 連結改成 `https://github.com/my-account`，並在技能標籤中加入 `TypeScript`。」
3. **擴充現有作品的內容與圖表**：
   > 「請閱讀 `AGENTS.md`，幫 `content/projects/prompt-eval-workbench.md` 補充一段評測指標對照表與 `> [!TIP]` 提示區塊，改完後跑一次 `node scripts/validate.mjs`。」

---

## 9. 本地預覽與部署提醒

- **為什麼不能直接雙擊 `index.html`？**
  因為瀏覽器基於安全策略會阻擋 `file://` 協議下的 `fetch()` 請求，導致無法讀取 `data/*.json` 與 `content/*.md`。
- **本地預覽指令**：

  ```bash
  python -m http.server 8000
  # 開啟瀏覽器前往 http://localhost:8000
  ```

- **GitHub Pages 部署**：將整個專案推送至 GitHub 後，於 Repository 的 `Settings -> Pages` 選擇 `Deploy from a branch`，分支選擇 `main`、目錄選擇 `/ (root)`，儲存後等待 1–2 分鐘即可上線。
