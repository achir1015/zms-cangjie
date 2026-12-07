extends Control
## 倉頡輸入法示範：點輸入框直接打倉頡；下方招牌示範「沒有輸入框時」用訊號接文字（例如 3D 遊戲的對話）。

var sign: Label

func _ready() -> void:
	var box := VBoxContainer.new()
	box.position = Vector2(40, 40)
	box.custom_minimum_size = Vector2(560, 0)
	add_child(box)
	var title := Label.new()
	title.text = "倉頡輸入法示範（Shift 切換中／英，空白鍵選字）"
	title.add_theme_font_size_override("font_size", 24)
	box.add_child(title)
	var name_edit := LineEdit.new()
	name_edit.placeholder_text = "玩家名稱：試試 人戈日口 = 倉"
	name_edit.add_theme_font_size_override("font_size", 26)
	box.add_child(name_edit)
	var chat := TextEdit.new()
	chat.custom_minimum_size = Vector2(560, 160)
	chat.add_theme_font_size_override("font_size", 22)
	box.add_child(chat)
	sign = Label.new()
	sign.add_theme_font_size_override("font_size", 30)
	sign.text = "招牌："
	box.add_child(sign)
	CangjieIME.text_committed.connect(func(t: String): sign.text += t)
	name_edit.grab_focus()
