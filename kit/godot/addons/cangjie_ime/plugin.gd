@tool
extends EditorPlugin
## 啟用外掛時自動加入 Autoload「CangjieIME」，任何場景都可以用。

func _enter_tree() -> void:
	add_autoload_singleton("CangjieIME", "res://addons/cangjie_ime/cangjie_ime.gd")

func _exit_tree() -> void:
	remove_autoload_singleton("CangjieIME")
