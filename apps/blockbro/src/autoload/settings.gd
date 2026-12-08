class_name DeviceSettings
extends Node
## Device-held choices (autoload `Settings`), saved in `user://settings.cfg`: the chosen character
## and, until the server holds it (phase 5.3), the player's XP. Options and volumes join in phase
## 5.4. Never in a run log.

const PATH := "user://settings.cfg"
const PLAYER := "player"

## Tests point this at their own file.
var path := PATH
var character := Characters.DEFAULT
var xp := 0


func _ready() -> void:
	read()


func read() -> void:
	var file := ConfigFile.new()
	if file.load(path) != OK:
		return
	var chosen := str(file.get_value(PLAYER, "character", Characters.DEFAULT))
	character = chosen if Characters.has(chosen) else Characters.DEFAULT
	var saved: Variant = file.get_value(PLAYER, "xp", 0)
	if typeof(saved) == TYPE_INT:
		var number: int = saved
		xp = maxi(0, number)


func save() -> void:
	var file := ConfigFile.new()
	file.set_value(PLAYER, "character", character)
	file.set_value(PLAYER, "xp", xp)
	var error := file.save(path)
	if error != OK:
		push_warning("could not save %s: %s" % [path, error_string(error)])
