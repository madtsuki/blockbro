class_name MusicPlayer
extends Node
## Plays the music (autoload `Music`) on the Music bus, looping, all the time the game runs: the
## original game's track from the private assets (PrivateArt), at the level Unity played it. Silent
## without them. Cosmetic only: nothing here reaches the sim.

const BUS := &"Music"
const TRACK := "music"

var _player := AudioStreamPlayer.new()


func _init() -> void:
	_player.name = "Track"
	_player.bus = BUS
	# Keeps playing under the pause menu.
	process_mode = Node.PROCESS_MODE_ALWAYS
	add_child(_player)


func _ready() -> void:
	# Headless runs (tests, the verifier) have no one to hear it, and a stream still playing when
	# they quit is reported as leaked.
	if DisplayServer.get_name() != "headless":
		play_track()


## Starts the track from the beginning. False when it is not installed.
func play_track() -> bool:
	var sound := PrivateArt.sound(TRACK)
	if sound == null:
		_player.stop()
		return false
	sound.loop()
	_player.stream = sound.stream
	_player.volume_db = sound.volume_db
	_player.pitch_scale = sound.pitch
	_player.play()
	return true


func stop_track() -> void:
	_player.stop()


func is_playing() -> bool:
	return _player.playing
