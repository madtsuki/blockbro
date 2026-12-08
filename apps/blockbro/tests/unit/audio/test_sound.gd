extends GutTest
## Every sim event makes a sound, every sound renders the same samples each time and is heard, and
## Sfx plays them on the Effects bus.


func test_every_event_has_a_sound() -> void:
	var script: Script = load("res://src/sim/sim_event.gd")
	var constants := script.get_script_constant_map()
	for constant: String in constants:
		assert_has(SoundBank.EVENTS, constants[constant], constant)
	for sound: Variant in SoundBank.EVENTS.values():
		assert_has(SoundBank.SOUNDS, sound)


func test_sounds_render_the_same_every_time() -> void:
	for sound: String in SoundBank.SOUNDS:
		var recipe: Dictionary = SoundBank.SOUNDS[sound]
		var data := Synth.samples(recipe)
		assert_true(data == Synth.samples(recipe), sound)
		var expected := roundi(float(recipe["ms"]) * Synth.MIX_RATE / 1000.0) * 2
		assert_almost_eq(data.size(), expected, 8, sound)
		var peak := 0
		for at: int in range(0, data.size(), 2):
			peak = maxi(peak, absi(data.decode_s16(at)))
		assert_gt(peak, 1000, "%s is heard" % sound)
		assert_lte(peak, ceili(float(recipe.get("volume", 0.5)) * Synth.PEAK), sound)


func test_a_stream_is_mono_16_bit() -> void:
	var stream := Synth.render(SoundBank.SOUNDS["jump"])
	assert_eq(stream.format, AudioStreamWAV.FORMAT_16_BITS)
	assert_eq(stream.mix_rate, Synth.MIX_RATE)
	assert_false(stream.stereo)
	assert_gt(stream.get_length(), 0.1)


func test_soft_landings_are_quieter() -> void:
	var soft := SimEvent.new(1, SimEvent.BLOCK_LANDED, { "speed": 0 })
	var hard := SimEvent.new(1, SimEvent.KEY_LANDED, { "speed": SoundBank.HARD_LANDING })
	assert_eq(SoundBank.volume_for(soft), SoundBank.SOFT_DB)
	assert_eq(SoundBank.volume_for(hard), 0.0)
	assert_eq(SoundBank.volume_for(SimEvent.new(1, SimEvent.PLAYER_JUMPED)), 0.0)


func test_sfx_plays_each_events_sound_on_the_effects_bus() -> void:
	var events: Array[SimEvent] = [
		SimEvent.new(1, SimEvent.PLAYER_JUMPED),
		SimEvent.new(1, SimEvent.DOOR_OPENED, { "door": 0, "exit": 1 }),
	]
	Sfx.on_events(events)
	assert_eq(" ".join(PackedStringArray(Sfx.played.slice(-2))), "jump door_open")
	Sfx.play("no such sound")
	assert_eq(Sfx.played.back(), "door_open")
	assert_ne(AudioServer.get_bus_index(SfxPlayer.BUS), -1)
	for voice: Node in Sfx.get_children():
		assert_eq((voice as AudioStreamPlayer).bus, SfxPlayer.BUS)


func test_menu_buttons_click() -> void:
	var button := UiKit.button("Go", _nothing)
	autofree(button)
	button.pressed.emit()
	assert_eq(Sfx.played.back(), "press")


func _nothing() -> void:
	pass
