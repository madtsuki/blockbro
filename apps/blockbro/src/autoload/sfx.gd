class_name SfxPlayer
extends Node
## Plays sound effects (autoload `Sfx`) on the Effects bus: the sound SoundBank gives each sim
## event, and a press for menu buttons. Each sound is rendered by Synth on first use and kept.
## Cosmetic only: nothing here reaches the sim.

const VOICES := 8
const BUS := &"Effects"
## Pitch varies this much either way, so repeats do not sound mechanical.
const PITCH_SPREAD := 0.04
const KEEP := 16

## The newest sounds played, oldest first (for tests and debugging).
var played: Array[String] = []

var _streams: Dictionary[String, AudioStreamWAV] = { }
var _voices: Array[AudioStreamPlayer] = []
var _next := 0
var _rng := RandomNumberGenerator.new()


func _init() -> void:
	for index: int in VOICES:
		var voice := AudioStreamPlayer.new()
		voice.name = "Voice%d" % index
		voice.bus = BUS
		add_child(voice)
		_voices.append(voice)


## Plays `sound` (a SoundBank.SOUNDS name) `volume_db` from its recipe's level, on the next voice.
func play(sound: String, volume_db: float = 0.0) -> void:
	if not SoundBank.SOUNDS.has(sound):
		return
	if not _streams.has(sound):
		_streams[sound] = Synth.render(SoundBank.SOUNDS[sound])
	var voice := _voices[_next]
	_next = (_next + 1) % VOICES
	voice.stream = _streams[sound]
	voice.volume_db = volume_db
	voice.pitch_scale = 1.0 + _rng.randf_range(-PITCH_SPREAD, PITCH_SPREAD)
	voice.play()
	played.append(sound)
	if played.size() > KEEP:
		played.pop_front()


## Plays the sounds of one tick's events.
func on_events(events: Array[SimEvent]) -> void:
	for event: SimEvent in events:
		var sound := SoundBank.sound_for(event)
		if not sound.is_empty():
			play(sound, SoundBank.volume_for(event))
