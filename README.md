# 資料助秘倉頡輸入與教學

學倉頡、練打字、玩 3D 遊戲、做中文輸入檢定，還附一套可以放進自己 3D 遊戲的倉頡輸入元件。

開發：吳玉柱 先生 與 Claude AI Opus 5.5

## 功能

- **學倉頡**：24 個字根（3D 立體鍵盤，按下有動畫）、取碼規則、查字碼，示範打法會一個鍵一個鍵按給你看
- **練習**：字根鍵位、單字、詞語、標點符號、文章。中文模式直接按 `, . ; : ? ! [ ]` 就是全形標點，不用切換輸入法；可選「標點要打／自動帶過」、半形也算對、速成
- **遊戲**：3D 字雨太空戰（Three.js）、字根打地鼠
- **中文輸入檢定**：計時、錯字扣分、每分鐘淨字數分等級、列印成績單（內建試卷是自編的虛擬試題）
- **輸入板**：不裝輸入法也能用倉頡打中文，打好複製貼到別的程式；Shift 切換中英、Ctrl＋. 切換全形半形
- **遊戲輸入工具**：網頁／Three.js 版與 Godot 4 外掛，3D 遊戲裡自己處理按鍵、自己畫候選字
- **成績**：進步曲線、弱點字、全班排行（電腦版）
- **語音動態教學**：真人聲音（IndexTTS 照真人錄音樣本產生）配合聚光框一步一步說明
- **虛擬範例**：一鍵建立範例老師、學生帳號與 30 天的練習成績，方便試用與教學

## 平台

| 平台 | 說明 |
|---|---|
| Windows 11 | 安裝檔 `ZMSCangjie-Setup-<版本>.exe`，內建 MariaDB（埠 3738）、帳號權限、程式內更新 |
| 線上版 | 同一份網頁放在 GitHub Pages，資料存在瀏覽器 |
| macOS、iPhone／iPad、Android | 之後陸續推出 |

## 開發

```powershell
python -m venv .venv
.venv\Scripts\pip install pywebview pymysql certifi pyinstaller pillow
.venv\Scripts\python main.py              # 電腦版
.venv\Scripts\python main.py --web 8750   # 只開伺服器，瀏覽器開 http://127.0.0.1:8750/?k=dev
.venv\Scripts\python tools\build_windows.py   # 產生安裝檔
```

- 碼表：`tools/make_dict.py` 由 rime-cangjie 倉頡五代碼表＋rime-essay 字頻產生 `assets/data/cjdata.js`
- 圖示：`tools/make_icon.py`
- 真人語音：`tools/make_voice.py`（Hugging Face 權杖放 `data/hf_token.txt`，不會進 git）
- `packaging/mariadb` 不進 git，從其他資料助秘系統複製

## 授權

- 程式：GPL-3.0
- 倉頡碼表：[rime/rime-cangjie](https://github.com/rime/rime-cangjie)（LGPL-3.0），見 `LICENSES/`
- Three.js（MIT）、思源黑體 Noto Sans TC（OFL）
- 倉頡輸入法由朱邦復先生發明
