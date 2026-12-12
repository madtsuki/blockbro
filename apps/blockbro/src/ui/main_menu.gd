class_name MainMenu
extends Control
## The title screen: play an adventure run, see the leaderboards and your profile, choose a
## character, look through the art in the gallery, change the options, or quit (not on the web,
## where the page is closed instead).

signal play_pressed
signal leaderboards_pressed
signal profile_pressed
signal characters_pressed
signal gallery_pressed
signal options_pressed
signal quit_pressed

var play_button: Button
var leaderboards_button: Button
var profile_button: Button
var characters_button: Button
var gallery_button: Button
var options_button: Button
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
	leaderboards_button = UiKit.button("Leaderboards", leaderboards_pressed.emit)
	column.add_child(leaderboards_button)
	profile_button = UiKit.button("Profile", profile_pressed.emit)
	column.add_child(profile_button)
	characters_button = UiKit.button("Characters", characters_pressed.emit)
	column.add_child(characters_button)
	gallery_button = UiKit.button("Gallery", gallery_pressed.emit)
	column.add_child(gallery_button)
	options_button = UiKit.button("Options", options_pressed.emit)
	column.add_child(options_button)
	if not OS.has_feature("web"):
		quit_button = UiKit.button("Quit", quit_pressed.emit)
		column.add_child(quit_button)


func _ready() -> void:
	play_button.grab_focus()
