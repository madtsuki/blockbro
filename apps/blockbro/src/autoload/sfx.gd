class_name SfxPlayer
extends Node
## Plays sound effects (autoload `Sfx`) on the Effects bus: the sound SoundBank gives each sim
## event, a press for menu buttons, and the running footsteps. Each sound is rendered by Synth on
## first use and kept, except those the original game had (ORIGINALS), which play from the private
## assets (PrivateArt) when they are installed. Cosmetic only: nothing here reaches the sim.

const VOICES := 8
const BUS := &"Effects"
## Pitch varies this much either way, so repeats do not sound mechanical.
const PITCH_SPREAD := 0.04
const KEEP := 16
## SoundBank sounds played from the original game's sound of the same name when it is installed.
const ORIGINALS: Array[String] = ["jump"]
## The original game's footsteps, looped while the player runs; nothing without it.
const RUNNING := "run"

## The newest sounds played, oldest first (for tests and debugging).
var played: Array[String] = []

var _streams: Dictionary[String, AudioStreamWAV] = { }
var _voices: Array[AudioStreamPlayer] = []
var _next := 0
var _rng := RandomNumberGenerator.new()
var _run := AudioStreamPlayer.new()


func _init() -> void:
	for index: int in VOICES:
		var voice := AudioStreamPlayer.new()
		voice.name = "Voice%d" % index
		voice.bus = BUS
		add_child(voice)
		_voices.append(voice)
	_run.name = "Running"
	_run.bus = BUS
	# Stops with the game when it pauses, even if the menus' sounds do not.
	_run.process_mode = Node.PROCESS_MODE_PAUSABLE
	add_child(_run)


## Plays `sound` (a SoundBank.SOUNDS name) `volume_db` from its recipe's level, on the next voice.
func play(sound: String, volume_db: float = 0.0) -> void:
	if not SoundBank.SOUNDS.has(sound):
		return
	if not _streams.has(sound):
		_streams[sound] = Synth.render(SoundBank.SOUNDS[sound])
	var voice := _voices[_next]
	_next = (_next + 1) % VOICES
	var original := PrivateArt.sound(sound) if sound in ORIGINALS else null
	var pitch := 1.0 + _rng.randf_range(-PITCH_SPREAD, PITCH_SPREAD)
	if original != null:
		voice.stream = original.stream
		voice.volume_db = original.volume_db + volume_db
		voice.pitch_scale = original.pitch * pitch
	else:
		voice.stream = _streams[sound]
		voice.volume_db = volume_db
		voice.pitch_scale = pitch
	voice.play()
	played.append(sound)
	if played.size() > KEEP:
		played.pop_front()


## Starts or stops the running footsteps (the original game's; silent without them).
func set_running(on: bool) -> void:
	if on == _run.playing:
		return
	if not on:
		_run.stop()
		return
	var sound := PrivateArt.sound(RUNNING)
	if sound == null:
		return
	sound.loop()
	_run.stream = sound.stream
	_run.volume_db = sound.volume_db
	_run.pitch_scale = sound.pitch
	_run.play()


## True while the running footsteps play.
func is_running() -> bool:
	return _run.playing


## Plays the sounds of one tick's events.
func on_events(events: Array[SimEvent]) -> void:
	for event: SimEvent in events:
		var sound := SoundBank.sound_for(event)
		if not sound.is_empty():
			play(sound, SoundBank.volume_for(event))
