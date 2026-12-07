extends CanvasLayer
## 倉頡輸入法（Godot 4）— 資料助秘倉頡輸入與教學 的遊戲輸入工具包
##
## 用法：
##   1. 把 addons/cangjie_ime 整個資料夾放進專案，到「專案設定 → 外掛」啟用 Cangjie IME（會自動加入 Autoload「CangjieIME」）。
##   2. 讓 LineEdit／TextEdit 取得焦點時就會自動用倉頡輸入；或在程式裡：
##        CangjieIME.target = $LineEdit
##        CangjieIME.text_committed.connect(func(t): print(t))   # 不指定 target 時自己接文字（例如 3D 招牌、聊天泡泡）
##   3. Shift 切換中／英；Ctrl＋句點 切換全形／半形標點；空白鍵或數字選字；- = 翻頁；Esc 清除；
##      中文模式按 , . [ ] 直接輸出 ，。「」。
## 碼表：cangjie5.txt（rime-cangjie 五代碼表，LGPL-3.0；倉頡輸入法由朱邦復先生發明）

signal text_committed(text: String)
signal composition_changed(code: String, candidates: PackedStringArray)
signal mode_changed(chinese: bool, full_punct: bool)

const PAGE := 9
const DICT_PATH := "res://addons/cangjie_ime/cangjie5.txt"
const NAMES := {
	"a": "日", "b": "月", "c": "金", "d": "木", "e": "水", "f": "火", "g": "土", "h": "竹", "i": "戈", "j": "十",
	"k": "大", "l": "中", "m": "一", "n": "弓", "o": "人", "p": "心", "q": "手", "r": "口", "s": "尸", "t": "廿",
	"u": "山", "v": "女", "w": "田", "x": "難", "y": "卜", "z": "重",
}
const PUNCT := {
	",": "，", ".": "。", ";": "；", ":": "：", "?": "？", "!": "！", "\\": "、", "/": "／", "(": "（", ")": "）",
	"<": "《", ">": "》", "~": "～", "[": "「", "]": "」", "{": "『", "}": "』", "-": "－", "^": "……", "_": "——",
}

## 只在目標輸入框有焦點時作用；沒有指定 target 時，自動接手目前有焦點的 LineEdit／TextEdit
var target: Control = null
## 沒有輸入框時也收按鍵（3D 遊戲直接打字，用 text_committed 接文字）
var capture_without_focus := false
var enabled := true
var chinese := true
var full_punct := true
var max_len := 5

var code := ""
var cands := PackedStringArray()
var page := 0
var _dict := {}
var _shift_alone := false
var _panel: PanelContainer
var _code_label: Label
var _cand_box: HBoxContainer


func _ready() -> void:
	layer = 100
	_load_dict()
	_build_ui()
	_refresh_ui()


func _load_dict() -> void:
	var f := FileAccess.open(DICT_PATH, FileAccess.READ)
	if f == null:
		push_error("CangjieIME：找不到碼表 " + DICT_PATH)
		return
	while not f.eof_reached():
		var line := f.get_line()
		var t := line.find("\t")
		if t > 0:
			_dict[line.substr(0, t)] = line.substr(t + 1)


## 倉頡碼 → 候選字
func lookup(c: String) -> PackedStringArray:
	var out := PackedStringArray()
	var s: String = _dict.get(c, "")
	for i in s.length():
		out.append(s[i])
	return out


## 倉頡碼 → 字根名稱（oiar → 人戈日口）
func names(c: String) -> String:
	var s := ""
	for i in c.length():
		s += NAMES.get(c[i], c[i])
	return s


func _active_target() -> Control:
	if target and is_instance_valid(target):
		return target if target.has_focus() else null
	var f := get_viewport().gui_get_focus_owner()
	if f is LineEdit or f is TextEdit:
		return f
	return null


func _input(event: InputEvent) -> void:
	if not enabled or not (event is InputEventKey):
		return
	var k := event as InputEventKey
	var tgt := _active_target()
	if tgt == null and not capture_without_focus:
		return
	if not k.pressed:
		if k.keycode == KEY_SHIFT and _shift_alone:
			_shift_alone = false
			set_chinese(not chinese)
			get_viewport().set_input_as_handled()
		return
	if k.keycode == KEY_SHIFT:
		_shift_alone = not k.echo
		return
	_shift_alone = false
	if k.ctrl_pressed and k.keycode == KEY_PERIOD:
		full_punct = not full_punct
		mode_changed.emit(chinese, full_punct)
		_refresh_ui()
		get_viewport().set_input_as_handled()
		return
	if k.ctrl_pressed or k.alt_pressed or k.meta_pressed or not chinese:
		return
	if _handle_key(k):
		get_viewport().set_input_as_handled()


func _handle_key(k: InputEventKey) -> bool:
	var ch := String.chr(k.unicode) if k.unicode > 0 else ""
	if ch.length() == 1 and ch >= "a" and ch <= "z":
		if code.length() < (6 if code.begins_with("z") else max_len):
			code += ch
			_lookup()
		return true
	if code == "" and cands.is_empty():
		if PUNCT.has(ch) and full_punct:
			_commit(PUNCT[ch])
			return true
		return false
	match k.keycode:
		KEY_SPACE:
			if not cands.is_empty():
				pick(0)
			return true
		KEY_BACKSPACE:
			code = code.substr(0, code.length() - 1)
			_lookup()
			return true
		KEY_ESCAPE:
			clear()
			return true
		KEY_ENTER, KEY_KP_ENTER:
			var c := code
			clear()
			_commit(c)
			return true
		KEY_EQUAL, KEY_PAGEDOWN:
			if (page + 1) * PAGE < cands.size():
				page += 1
				_refresh_ui()
			return true
		KEY_MINUS, KEY_PAGEUP:
			if page > 0:
				page -= 1
				_refresh_ui()
			return true
	if ch.length() == 1 and ch >= "1" and ch <= "9":
		pick(int(ch) - 1)
		return true
	if PUNCT.has(ch):
		if not cands.is_empty():
			pick(0)
		_commit(PUNCT[ch] if full_punct else ch)
		return true
	return true


func _lookup() -> void:
	page = 0
	cands = lookup(code) if code != "" else PackedStringArray()
	composition_changed.emit(code, cands)
	_refresh_ui()


## 選目前這一頁的第 i 個候選字
func pick(i: int) -> void:
	var idx := page * PAGE + i
	if idx < cands.size():
		var c := cands[idx]
		clear()
		_commit(c)


func clear() -> void:
	code = ""
	cands = PackedStringArray()
	page = 0
	composition_changed.emit(code, cands)
	_refresh_ui()


func set_chinese(on: bool) -> void:
	chinese = on
	clear()
	mode_changed.emit(chinese, full_punct)


## 虛擬鍵盤／手把：送一個字母或按鍵名稱（"a"…"z"、"space"（或 " "）、"backspace"、"1"…"9"）
func press(key_name: String) -> void:
	var ev := InputEventKey.new()
	ev.pressed = true
	match key_name:
		"space", " ": ev.keycode = KEY_SPACE
		"backspace": ev.keycode = KEY_BACKSPACE
		"escape": ev.keycode = KEY_ESCAPE
		"enter": ev.keycode = KEY_ENTER
		_: ev.unicode = key_name.unicode_at(0)
	_handle_key(ev)


func _commit(text: String) -> void:
	if text == "":
		return
	var tgt := _active_target()
	if tgt is LineEdit:
		(tgt as LineEdit).insert_text_at_caret(text)
	elif tgt is TextEdit:
		(tgt as TextEdit).insert_text_at_caret(text)
	text_committed.emit(text)


# ------------------------------------------------------------------ 候選字視窗
func _build_ui() -> void:
	_panel = PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.08, 0.12, 0.22, 0.94)
	sb.set_corner_radius_all(10)
	sb.content_margin_left = 12
	sb.content_margin_right = 12
	sb.content_margin_top = 6
	sb.content_margin_bottom = 6
	_panel.add_theme_stylebox_override("panel", sb)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	_code_label = Label.new()
	_code_label.add_theme_color_override("font_color", Color(1, 0.86, 0.35))
	_code_label.add_theme_font_size_override("font_size", 22)
	row.add_child(_code_label)
	_cand_box = HBoxContainer.new()
	_cand_box.add_theme_constant_override("separation", 6)
	row.add_child(_cand_box)
	_panel.add_child(row)
	add_child(_panel)


func _refresh_ui() -> void:
	if _panel == null:
		return
	_panel.visible = code != "" or not cands.is_empty()
	_code_label.text = names(code) + "  " + code.to_upper()
	for c in _cand_box.get_children():
		c.queue_free()
	var from := page * PAGE
	for i in range(from, min(from + PAGE, cands.size())):
		var b := Button.new()
		b.text = str(i - from + 1) + " " + cands[i]
		b.focus_mode = Control.FOCUS_NONE
		b.add_theme_font_size_override("font_size", 22)
		var n := i - from
		b.pressed.connect(func(): pick(n))
		_cand_box.add_child(b)
	if cands.size() > PAGE:
		var l := Label.new()
		l.text = "%d/%d" % [page + 1, ceili(cands.size() / float(PAGE))]
		_cand_box.add_child(l)
	var tgt := _active_target()
	var vp := get_viewport().get_visible_rect().size
	if tgt:
		var p := tgt.get_global_rect()
		_panel.position = Vector2(clamp(p.position.x, 0, vp.x - 300), min(p.end.y + 6, vp.y - 60))
	else:
		_panel.position = Vector2(20, vp.y - 70)
