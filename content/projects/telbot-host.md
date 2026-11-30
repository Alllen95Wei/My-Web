## 專案簡介

`TELBot Host` 是為「東京威力科創機器人競賽」打造、運行於 Raspberry Pi 5 上的競技機器人主控系統。比賽場地為 `400 × 500 cm`，賽程包含 1 分鐘的自動階段（Autonomous）與 2 分鐘的手動階段（Tele-Op），機器人需在場地上定位移動並將軟式棒球射入頂牆的 `3×3` 九宮格與自動階段啟用的 `1×3` 特殊得分框。

有別於採用 ROS 2 等大型框架，本專案選擇從零建置輕量主控架構，將操作手 Web 控制台（HTTPS + WebHID 手把操控 + `/auto` 自動路徑編輯器）、筆電端 YOLO 視覺目標辨識、ESP32 感測中樞、Raspberry Pi Pico W 馬達從端（以 Git Submodule 納入的 `TELBot-Slave`）與實體硬體急停按鈕整合於單一 50 Hz 主控核心中。

> [!NOTE]
> 這是我第一次在不使用任何機器人框架的情況下，從零開發完整的機器人控制系統，也是第一次大量與 AI Agent（Antigravity）協作跨主從裝置與韌體的實戰專案。

## 背景與問題

在構思與實作這套競技機器人主控架構時，主要面對以下 3 個核心挑戰：

- **跳脫 ROS 2，從零打造輕量主控框架**：評估競賽需求後，認為 ROS 2 對單機多微控制器架構過於臃腫且除錯成本高，因此決定捨棄現成框架，直接以 Python + `FastAPI` + `asyncio` 建置高可控性、低延遲且易於在樹莓派部署的自有控制架構。
- **跨裝置自訂二進位 UART 通訊協議實作繁瑣**：Raspberry Pi 5 主控端、Raspberry Pi Pico W 致動器從端與 ESP32 感測器端之間，必須透過 UART 直接操作二進位位元組封包（包含幀頭識別、`struct` 封裝與 CRC-8 校驗）。為避免兩端程式碼與封包規格不同步，我選擇與 Antigravity 協作開發，並將 Pico W 的 MicroPython 專案以 Git Submodule（`slave/`）引入工作區，讓 Agent 能同時讀寫主從雙端程式並維持協議一致。
- **競賽強制要求的實體 E-Stop 緊急停止機制**：比賽規則嚴格要求機器人必須配置實體急停按鈕。為了確保在主迴圈高負載或網路異常時仍能可靠觸發急停，思考多種方案後，最終採用 Linux 核心 GPIO 硬體中斷（`libgpiod v2`）搭配常閉（Normally-Closed）迴路設計，實現零輪詢延遲的急停保護。

## 技術架構與實作亮點

系統採三層式即時控制架構：上層為瀏覽器 Web 控制台與筆電 YOLO 辨識端，中層為樹莓派 5 主控程式（負責 50 Hz 閉迴路控制、賽程狀態機與 `uStreamer` 硬體 MJPEG 影像串流），底層則透過雙路 `115200 baud` UART 與 GPIO 連接致動器從端、感測中樞與實體急停開關。

```text
操作手 Web 控制台 (HTTPS / WebHID / /auto) ◄── WebSocket / REST ──► 筆電端 YOLO 視覺辨識
                         │                                                    │
                         ▼                                                    ▼
              ┌──────────────────────────────────────────────────────────────────┐
              │       Raspberry Pi 5 Host (main.py / FastAPI / asyncio 50 Hz)    │
              │  • 賽程狀態機 & AutoRoutineRunner (8 種自動步驟)                  │
              │  • 3 向 LiDAR 定位 (PoseEstimator) & 3 組獨立 PID 控制器          │
              │  • uStreamer 低延遲 MJPEG 影像串流 (Port 8001)                    │
              └───┬──────────────────────────────┬───────────────────────────┬───┘
                  │ UART (115200, CRC-8)         │ UART (115200, 50 Hz)      │ GPIO 中斷 (libgpiod)
                  ▼                              ▼                           ▼
       RPi Pico W (slave/ Submodule)     ESP32 感測中樞                實體 E-Stop 按鈕
       (Mecanum 底盤 / 雙飛輪 / 輸送帶)   (3× LiDAR / IMU / RPM / IR)   (常閉迴路觸發全停)
```

### 核心模組與技術棧

| 模組 / 檔案 | 技術選型 | 職責說明 |
| :--- | :--- | :--- |
| `main.py`（`RobotHost`、`EStopMonitor`） | Python、`asyncio`、`Uvicorn`、`libgpiod v2` | 統籌 50 Hz 安全與控制主迴圈、Uvicorn 伺服器生命週期與 GPIO 硬體中斷急停。 |
| `core/comms.py`、`core/esp32.py`、`slave/` | `pyserial`、`struct`、CRC-8 查表、MicroPython | 實作 `0xAA 0x55` 二進位封包編解碼、看門狗心跳與 Pico W 馬達驅動子模組。 |
| `core/pid.py`、`core/control.py` | 通用 `PIDController`（純 Python 數學模型） | 實作前饋、量測微分、三層抗積分飽和與角度跨界正規化，驅動底盤 P2P、雙飛輪 RPM 與輸送帶防卡球控制。 |
| `core/pose.py` | 幾何投影與濾波演算法 | 融合前／右／左 3 向 LiDAR 與航向角進行 2D 場地定位，具備對側距離一致性檢查與突變障礙物剔除。 |
| `core/auto_routine.py`、`core/match.py`、`core/vision.py` | JSON 狀態機與排程執行器 | 管理 1:00 Auto / 2:00 Tele-Op 階段鎖定、YOLO 目標框鎖存與 8 種自動步驟序列執行。 |
| `web_panel/`、`video_server/` | `FastAPI`、`WebSockets`、HTTPS（WebHID）、`BeerCSS`、`uStreamer` | 提供單頁式操作台、`/auto` 拖拉式路徑點編輯器，以及低延遲硬體編碼攝影機串流。 |

### 重點工程實作

#### 1. Linux 核心 GPIO 硬體中斷急停（`EStopMonitor`）

為滿足競賽安全規範並避免軟體輪詢延遲，在 `main.py` 中透過 `gpiod.request_lines` 向 Linux 核心註冊 `/dev/gpiochip0` 的雙邊緣中斷（`Edge.BOTH`）與 `20 ms` 硬體消抖，並採常閉（Normally-Closed）接線邏輯：一旦按鈕被按下或發生斷線，立刻觸發 `RISING_EDGE` 並鎖定所有運動指令、發送 `STOP_ALL`；待按鈕復歸後則優雅關閉連線並透過 `os.execv` 重啟主程式：

```python
self._request = gpiod.request_lines(
    self.chip_path,
    consumer="TELBot-EStop",
    config={
        self.pin: gpiod.LineSettings(
            direction=Direction.INPUT,
            bias=Bias.PULL_UP,
            edge_detection=Edge.BOTH,
            debounce_period=timedelta(milliseconds=self.debounce_ms),
        )
    },
)
```

#### 2. 跨端二進位 UART 協議與 Git Submodule 協作

Host 與 Pico W 之間採用自訂二進位幀格式（`0xAA 0x55` + `LEN` + `SEQ` + `CMD` + `PART` + Payload + 多項式 `0x07` 的 CRC-8 校驗），搭配每 `200 ms` 發送一次的 `PING` 心跳包對應 Pico 端 `400 ms` 看門狗逾時保護；同時以 `6 bytes`（`<hhBB`）獨立驅動上下飛輪並調整仰角，並從 ESP32 接收 50 Hz、26-byte（`<hhhIIIB`）感測遙測。透過將 `TELBot-Slave` 掛載為 Git Submodule，Agent 能在同一個上下文內核對雙方 `struct` 格式與指令枚舉，大幅降低手寫二進位協議的除錯時間。

#### 3. 50 Hz 閉迴路控制與視覺化自動路徑編輯器

主控端以 50 Hz 週期依序驅動 `step_auto_routine`、`step_shooter_control`、`step_conveyor_control` 與 `step_chassis_control`：

- **雙飛輪控速與降級保護**：依場地座標自動計算距離並查表插值（`DISTANCE_TO_RPM_TABLE`）設定目標轉速，支援開迴路前饋降級以防止感測器離線時發生積分飽和。
- **3 軸底盤 P2P 定位**：將場地座標系速度向量旋轉至車體座標系，並在 LiDAR 射線遭遮擋時暫停平移、僅保留航向修正。
- **網頁端自動腳本編輯器（`/auto`）**：提供 `400 × 500 cm` 互動式場地畫布，可直接拖拉路徑點並編排 `wait_vision`、`drive_to`、`aim_at`、`shooter_set`、`pitch_step`、`feed_balls`、`wait`、`stop_all` 等 8 種步驟，儲存為 `routines/*.json` 供自動階段直接執行。

> [!TIP]
> 在跨微控制器專案中，將從端韌體 repo 以 Git Submodule 納入主控端工作區，並透過 `AGENTS.md` 紀錄封包結構與場地座標約定，能讓 AI Agent 精準同步兩端二進位協議，兼顧開發速度與執行效率。

## 成果與心得反思

這個專案是為了剛結束的「東京威力科創機器人競賽」而從零建置。整體開發過程帶給我兩個關鍵突破：

- **無框架控制系統的實戰累積**：最初因為覺得 ROS 2 對這場競賽來說過於臃腫，決定親手打造專屬控制框架。雖然從二進位序列通訊、CRC 校驗、LiDAR 幾何定位到 PID 抗飽和都必須自己處理，但也因此對機器人底層控制鏈路有了更紮實的掌握。
- **AI Agent 協作開發模式驗證**：這是我第一次大量與 AI Agent（Antigravity）協作開發大型硬體控制專案。藉由清晰的文件規範與 Submodule 架構，成功讓 Agent 分擔繁瑣的協議封裝與介面整合工作，累積了相當寶貴的實戰經驗。

## 相關資源

- [GitHub Repository — TELBot-Host](https://github.com/Alllen95Wei/TELBot-Host)
- [Git Submodule — TELBot-Slave (RPi Pico W MicroPython 韌體)](https://github.com/Alllen95Wei/TELBot-Slave)
