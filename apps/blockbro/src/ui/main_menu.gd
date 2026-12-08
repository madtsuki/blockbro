class_name MainMenu
extends Control
## The title screen: play an adventure run, choose a character, or quit (not on the web, where the
## page is closed instead).

signal play_pressed
signal characters_pressed
signal quit_pressed

var play_button: Button
var characters_button: Button
## Null on the web.
var quit_button: Button


func _init() -> void:
	name = "MainMenu"
	UiKit.screen(self)
	var column := UiKit.card(self)
	column.add_child(UiKit.heading("BlockBro"))
	column.add_child(UiKit.label("A block-throwing puzzle platformer"))
	play_button = UiKit.button("Play", play_pressed.emit)
	column.add_child(play_button)
	characters_button = UiKit.button("Characters", characters_pressed.emit)
	column.add_child(characters_button)
	if not OS.has_feature("web"):
		quit_button = UiKit.button("Quit", quit_pressed.emit)
		column.add_child(quit_button)


func _ready() -> void:
	play_button.grab_focus()
