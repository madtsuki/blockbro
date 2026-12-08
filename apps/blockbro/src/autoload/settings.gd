class_name DeviceSettings
extends Node
## Device-held choices (autoload `Settings`), saved in `user://settings.cfg` and never in a run log
## (GDD §9b): the chosen character, volumes, reduced motion, screen shake and text size, and until
## the server holds it (phase 5.3) the player's XP. Remapped controls are kept apart, in
## BindingsFile.

const PATH := "user://settings.cfg"
const PLAYER := "player"
const AUDIO := "audio"
const ACCESS := "access"
## Audio buses (default_bus_layout.tres) and the volume each one takes, 0 to 100.
const BUSES := {
	&"Master": "master_volume",
	&"Music": "music_volume",
	&"Effects": "effects_volume",
}
## Text sizes the options offer, in percent of the brand's.
const TEXT_SIZES: Array[int] = [100, 125, 150]

## Tests point this at their own file.
var path := PATH
var character := Characters.DEFAULT
var xp := 0
## Verbs the player has learnt, so their tips do not show again (Tips).
var tips_seen: PackedStringArray = []
## Race a ghost of your best run of each level (GDD §9d).
var ghost := true
## Achievements earned on this device, and the levels cleared at least once (Achievements).
var achievements: PackedStringArray = []
var levels_cleared: PackedStringArray = []
var master_volume := 100
var music_volume := 80
var effects_volume := 100
## No screen shake, no filling bars: things that move on their own are shown at their end.
var reduced_motion := false
## Screen shake strength, 0 (none) to 100.
var shake := 100
## One of TEXT_SIZES.
var text_size := 100


func _ready() -> void:
	read()
	apply()


func read() -> void:
	var file := ConfigFile.new()
	if file.load(path) != OK:
		return
	var chosen := str(file.get_value(PLAYER, "character", Characters.DEFAULT))
	character = chosen if Characters.has(chosen) else Characters.DEFAULT
	xp = _int(file, PLAYER, "xp", 0, 1 << 40)
	var tips: Variant = file.get_value(PLAYER, "tips_seen", PackedStringArray())
	tips_seen = tips if typeof(tips) == TYPE_PACKED_STRING_ARRAY else PackedStringArray()
	ghost = file.get_value(PLAYER, "ghost", true) != false
	achievements = _strings(file, "achievements")
	levels_cleared = _strings(file, "levels_cleared")
	master_volume = _int(file, AUDIO, "master_volume", master_volume, 100)
	music_volume = _int(file, AUDIO, "music_volume", music_volume, 100)
	effects_volume = _int(file, AUDIO, "effects_volume", effects_volume, 100)
	reduced_motion = file.get_value(ACCESS, "reduced_motion", false) == true
	shake = _int(file, ACCESS, "shake", shake, 100)
	var size := _int(file, ACCESS, "text_size", text_size, 1000)
	text_size = size if TEXT_SIZES.has(size) else TEXT_SIZES[0]


func save() -> void:
	var file := ConfigFile.new()
	file.set_value(PLAYER, "character", character)
	file.set_value(PLAYER, "xp", xp)
	file.set_value(PLAYER, "tips_seen", tips_seen)
	file.set_value(PLAYER, "ghost", ghost)
	file.set_value(PLAYER, "achievements", achievements)
	file.set_value(PLAYER, "levels_cleared", levels_cleared)
	for bus: StringName in BUSES:
		var field: String = BUSES[bus]
		file.set_value(AUDIO, field, get(field))
	file.set_value(ACCESS, "reduced_motion", reduced_motion)
	file.set_value(ACCESS, "shake", shake)
	file.set_value(ACCESS, "text_size", text_size)
	var error := file.save(path)
	if error != OK:
		push_warning("could not save %s: %s" % [path, error_string(error)])


## Puts the volumes on the audio buses and the text size on the UI Theme.
func apply() -> void:
	for bus: StringName in BUSES:
		var index := AudioServer.get_bus_index(bus)
		if index < 0:
			continue
		var field: String = BUSES[bus]
		var volume: int = get(field)
		AudioServer.set_bus_mute(index, volume == 0)
		AudioServer.set_bus_volume_db(index, linear_to_db(maxf(volume, 1) / 100.0))
	Brand.set_text_size(text_size)


## The shake to use for a hit of `strength` pixels: none with reduced motion.
func shake_for(strength: float) -> float:
	if reduced_motion:
		return 0.0
	return strength * shake / 100.0


## The whole number saved at `section`/`key`, from 0 to `high`; `fallback` when there is none.
static func _int(file: ConfigFile, section: String, key: String, fallback: int, high: int) -> int:
	var saved: Variant = file.get_value(section, key, fallback)
	if typeof(saved) != TYPE_INT:
		return fallback
	var number: int = saved
	return clampi(number, 0, high)


static func _strings(file: ConfigFile, key: String) -> PackedStringArray:
	var value: Variant = file.get_value(PLAYER, key, PackedStringArray())
	return value if typeof(value) == TYPE_PACKED_STRING_ARRAY else PackedStringArray()
