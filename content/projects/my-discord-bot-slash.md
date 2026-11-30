## 專案簡介

`Allen Bot (Slash)` 是一個以 Python 與 Pycord 開發的模組化多功能 Discord 機器人，由早期的前綴指令版本（例如 `a!help`）全面重構至 Discord 斜線指令（Slash Commands）架構。全案透過 `cogs/` 目錄拆分並掛載 13 個擴充模組，涵蓋 Holodex 直播時間軸剪輯、影音下載與 Metadata 編輯、文字／語音雙軌經驗值系統、伺服器音效板與錄音、匿名訊息、Outline VPN 金鑰管理，以及自動化的 JSON 資料檢查與備份還原機制。

> [!NOTE]
> 這個專案起點於國中時期自學 Python 的實作動力，並在高中接觸 Discord 斜線指令後完成重構。隨著高中畢業與技術債累積，目前已於 GitHub 標記為 Archived，作為學習歷程中的重要里程碑。

## 背景與問題

在從早期版本重構並長期代管運作的過程中，主要面臨以下 3 項挑戰：

- **從傳統前綴指令升級至斜線指令**：初代機器人採用 `a!help` 等文字前綴指令；進入高中認識 Discord 原生的 Slash Command 後，決定重構整體架構，善用指令參數提示、Select 選單、Button 與 Modal 表單，並以 Cog 模組化管理各項功能。
- **外部代管服務意外重啟導致 JSON 資料損毀**：機器人部署於外部代管環境，無法取得完整的 Linux 系統操作權限，且服務常因意外重啟中斷寫入，導致本地儲存的使用者 JSON 資料檔損毀或變成空檔，因此需要內建定時健康檢查與自動還原機制（`cogs/backup_sys.py`）。
- **直播剪輯下載完整檔案造成記憶體不足（OOM）**：在製作直播歌回片段剪輯功能時，若先下載長達數小時的完整直播影片再進行裁切，極易耗盡代管環境有限的記憶體而導致機器人停機；因此改用 `yt-dlp` 搭配 `ffmpeg` 外部下載器指定起訖時間，只抓取 5 分鐘內的目標片段。

## 技術架構與實作亮點

系統以 `main.py` 作為入口點與日誌初始化中心，透過 Pycord 的 Extension 機制載入 `cogs/` 下的 13 個功能模組，並將外部 API 串接、影音處理與檔案讀寫抽離為獨立輔助模組；維運面則整合 `GitPython` 與 Pterodactyl API，支援直接透過斜線指令進行 `/update`、`/reload` 模組熱重載與 `/restart` 遠端重啟。

```text
main.py (Pycord Bot + Logger)
   │
   ├──> cogs/ (13 個模組化擴充)
   │      ├── holodex.py / general.py        (直播剪輯、影音下載、日常互動)
   │      ├── exp_sys.py / rewards.py        (文字/語音經驗值、簽到與兌換碼)
   │      ├── soundboard.py / recorder.py    (語音音效板與頻道錄音)
   │      ├── anonymous.py / announcement.py (匿名訊息與公告訂閱)
   │      ├── outline.py / dev_only.py       (Outline VPN 管理與遠端維運)
   │      └── backup_sys.py                  (每 30 分鐘資料檢查與還原)
   │
   └──> 核心服務與工具模組
          ├── youtube_download.py / thumbnail_generator.py / youtube_api.py
          ├── holodex_api.py / outline_api.py
          └── json_assistant.py ──> user_data/*.json <──> backup/*.json
```

### 核心模組與技術棧

| 模組 / 檔案 | 技術選型 | 職責說明 |
| :--- | :--- | :--- |
| `main.py`、`cogs/dev_only.py` | Pycord、GitPython、Pterodactyl API | 初始化機器人與彩色日誌、載入 13 個 Cog，並提供 `/update`、`/reload` 與遠端重啟指令。 |
| `cogs/holodex.py`、`youtube_download.py` | yt-dlp、ffmpeg、moviepy、Holodex API | 擷取直播歌回時間軸，提供分頁挑選片段與指定時間區間的影音下載剪輯。 |
| `thumbnail_generator.py`、`youtube_api.py` | OpenCV、Pillow、YouTube Data API | 從剪輯影片隨機抽取影格放大至 1080p、加上白邊標題與副標題，並支援上傳至 YouTube。 |
| `cogs/backup_sys.py`、`json_assistant.py` | Python `json`、`discord.ext.tasks` | 封裝使用者、音效板與剪輯紀錄等 JSON 讀寫，並每 30 分鐘自動檢查與備份／還原資料。 |
| `cogs/exp_sys.py`、`cogs/general.py` | Pycord Tasks / UI、mutagen、psutil | 計算文字與語音活躍度經驗值、提供每日簽到、MP3 ID3v2 標籤編輯與主機 CPU/RAM 監控。 |
| `cogs/soundboard.py`、`cogs/recorder.py` | FFmpegPCMAudio、aiohttp、aiofiles、audioread | 支援單伺服器與跨伺服器語音音效板播放，以及語音頻道錄音功能。 |
| `cogs/outline.py`、`outline_api.py` | aiohttp | 串接 Outline Server API，在 Discord 中查詢伺服器資訊、管理存取金鑰與流量統計。 |

### 重點工程解法

#### 1. 區段下載避免 OOM（`youtube_download.py`）

為避免下載數小時的完整直播影片造成記憶體與磁碟爆量，在 `Video.download_section_in_mp4` 中透過 `yt-dlp` 呼叫 `ffmpeg` 作為外部下載器，直接傳入 `-ss` 與 `-to` 參數，只下載目標時間區間（約 5 分鐘內）的影音串流，並搭配 `Basics.run_blocking`（`loop.run_in_executor`）將阻塞式 I/O 移出主事件迴圈：

```python
dl_opts = {
    "merge_output_format": "mp4",
    "final_ext": "mp4",
    "format": "bestaudio+bestvideo/best",
    "outtmpl": file_path,
    "external_downloader": "ffmpeg",
    "external_downloader_args": {
        "ffmpeg_i": ["-ss", str(start_time), "-to", str(end_time)],
    },
    "cookiefile": self.cookie_file_path,
}
with yt_dlp.YoutubeDL(dl_opts) as ydl:
    return ydl.download([self.url])
```

#### 2. 自動化 JSON 健康檢查與還原（`cogs/backup_sys.py`）

針對代管服務意外重啟造成的資料損毀風險，機器人內建每 30 分鐘執行一次的 `@tasks.loop(minutes=30)` 排程任務，逐一掃描 `user_data/` 內的所有使用者 JSON 檔：

- **健康檢查**：先確認檔案非空且可解析，接著依序讀取 `level`（voice / text）、`exp`（voice / text）、`last_active_time` 與 `last_daily_reward_claimed` 等關鍵欄位。
- **備份與自癒**：通過全部檢查的使用者檔案會寫入 `backup/` 目錄；若遇到空白內容、`JSONDecodeError` 或欄位異常，則自動觸發還原流程或發送異常通知給開發者，降低無完整系統權限下的資料遺失風險。

#### 3. Holodex 歌回剪輯與 1080p 縮圖上傳管線

在 `cogs/holodex.py` 中，使用者只要提供直播網址，機器人便會透過 `HolodexClient` 抓取時間軸資訊，並以 `slice_section_list` 將超過 25 首歌曲的清單分頁呈現於 Discord Select 選單；選取片段後，依序串接 `yt-dlp` 區段下載、`OpenCV` 隨機抽格與 `Pillow` 1080p 縮圖繪製（`ThumbnailGenerator`），最後可視需求直接透過 `YouTubeUploader` 上傳影片與縮圖。

> [!TIP]
> 在資源受限的代管環境中開發多功能 Discord Bot 時，將 `yt-dlp`、`moviepy`、`OpenCV` 等阻塞操作包進 `run_in_executor`，並從來源端（`-ss` / `-to`）縮減下載範圍，能同時維持機器人指令回應速度與系統穩定性。

## 成果與心得反思

這個專案陪伴我從國中自學 Python 起步，一路走到高中階段的架構重構：

- **學習動力與工程基礎**：最初只是為了讓自己有動力自學 Python 而著手製作的聊天機器人；在不斷擴充功能的過程中，實際掌握了 Python 語法、非同步事件迴圈、物件導向模組化拆分，以及第一次接觸各種外部 API（Discord、Holodex、YouTube Data API、Outline、Pterodactyl）的串接實務。
- **架構演進與技術債反思**：高中認識 Slash Command 後，透過 Cogs 重新組織了原本單體式的前綴指令碼，讓互動體驗與可維護性大幅提升。不過隨著畢業後能投入維護的時間減少，加上早期快速迭代累積了不少技術債，導致部分功能在相依套件與平台環境變動後較難維持穩定，因此最終決定將此 repo 設為 Archived，為這段長期的實作旅程畫下句點。

## 相關資源

- [GitHub Repository — My-Discord-Bot-Slash](https://github.com/Alllen95Wei/My-Discord-Bot-Slash)
- [前代前綴指令版本 — Allen Bot (My-Discord-Bot)](https://github.com/Alllen95Wei/My-Discord-Bot)
