# 倉頡輸入法 — Godot 4 外掛（Cangjie IME）

由「資料助秘倉頡輸入與教學」提供。讓 Godot 4 遊戲（2D／3D、Windows／macOS／手機／網頁匯出）直接用倉頡打中文，不需要系統輸入法。

## 安裝
1. 把 `addons/cangjie_ime` 整個資料夾複製到您的 Godot 專案。
2. 「專案 → 專案設定 → 外掛」勾選 **Cangjie IME 倉頡輸入法**（會自動加入 Autoload `CangjieIME`）。
3. 執行 `addons/cangjie_ime/demo/demo.tscn` 試打。
4. 遊戲要能顯示中文，請在專案設定的預設字型放一套中文字型（例如思源黑體 Noto Sans TC）。

## 使用
- LineEdit／TextEdit 有焦點時自動用倉頡輸入，候選字視窗出現在輸入框下方。
- 3D 遊戲沒有輸入框時：
  ```gdscript
  CangjieIME.capture_without_focus = true
  CangjieIME.text_committed.connect(func(t): $Sign3D.text += t)
  ```
- 虛擬鍵盤或手把：`CangjieIME.press("a")`、`CangjieIME.press("space")`。
- 按鍵：Shift 切換中／英、Ctrl＋句點 切換全形／半形標點、空白鍵或 1～9 選字、- = 翻頁、Esc 清除；中文模式按 `, . [ ]` 直接是 `，。「」`。
- 查碼：`CangjieIME.lookup("oiar")` → `["倉"]`；`CangjieIME.names("oiar")` → `人戈日口`。

## 授權
- 程式：GPL-3.0（同資料助秘倉頡輸入與教學）。
- 碼表 `cangjie5.txt`：取自 rime/rime-cangjie（LGPL-3.0）；倉頡輸入法由朱邦復先生發明。
