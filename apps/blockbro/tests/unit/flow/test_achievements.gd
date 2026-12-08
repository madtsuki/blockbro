extends GutTest
## Achievements (docs/STEAM.md) are earned from play: each once, from the first time.

const ADVENTURE := ["dawn", "dusk"]


func test_every_achievement_has_a_name_and_description_for_steamworks() -> void:
	var ids := [
		Achievements.FIRST_CLEAR,
		Achievements.THE_END,
		Achievements.UNDER_TARGET,
		Achievements.EVERY_LEVEL,
		Achievements.PORTAL,
		Achievements.POWERUP,
		Achievements.BEAT_GHOST,
	]
	assert_eq(Achievements.ALL.size(), ids.size())
	for id: String in ids:
		assert_true(id.begins_with("ACH_"), id)
		var text: Array = Achievements.ALL[id]
		assert_eq(text.size(), 2, id)


func test_the_first_clear_is_earned_once() -> void:
	var earned := _none()
	assert_eq(earned.on_clear("dawn", 900, 600, 0, _adventure()), _ids([Achievements.FIRST_CLEAR]))
	assert_eq(earned.on_clear("dawn", 900, 600, 0, _adventure()), _ids([]))
	assert_eq(earned.unlocked, _ids([Achievements.FIRST_CLEAR]))


func test_beating_the_target_or_your_best() -> void:
	var earned := Achievements.new(_ids([Achievements.FIRST_CLEAR]), _ids([]))
	assert_eq(earned.on_clear("dawn", 600, 600, 0, _adventure()), _ids([]), "a tie is not under")
	assert_eq(earned.on_clear("dawn", 700, 0, 800, _adventure()), _ids([Achievements.BEAT_GHOST]))
	assert_eq(earned.on_clear("dawn", 599, 600, 0, _adventure()), _ids([Achievements.UNDER_TARGET]))


func test_every_level_counts_clears_kept_from_before() -> void:
	var earned := Achievements.new(_ids([Achievements.FIRST_CLEAR]), _ids(["dawn"]))
	assert_eq(earned.on_clear("other", 900, 0, 0, _adventure()), _ids([]))
	assert_eq(earned.on_clear("dusk", 900, 0, 0, _adventure()), _ids([Achievements.EVERY_LEVEL]))
	assert_eq(earned.levels_cleared, _ids(["dawn", "other", "dusk"]))
	var nothing := _none()
	nothing.on_clear("dawn", 900, 0, 0, _ids([]))
	assert_false(nothing.unlocked.has(Achievements.EVERY_LEVEL), "no adventure, nothing to finish")


func test_portals_power_ups_and_the_end() -> void:
	var earned := _none()
	var events: Array[SimEvent] = [
		SimEvent.new(1, SimEvent.PLAYER_JUMPED),
		SimEvent.new(1, SimEvent.PORTAL_USED, { "from": 0, "to": 1 }),
		SimEvent.new(1, SimEvent.PORTAL_USED, { "from": 1, "to": 0 }),
	]
	assert_eq(earned.on_events(events), _ids([Achievements.PORTAL]))
	assert_eq(earned.on_events(events), _ids([]))
	var taken: Array[SimEvent] = [SimEvent.new(2, SimEvent.POWERUP_TAKEN)]
	assert_eq(earned.on_events(taken), _ids([Achievements.POWERUP]))
	assert_eq(earned.on_adventure_finished(), _ids([Achievements.THE_END]))
	assert_eq(earned.on_adventure_finished(), _ids([]))


func test_what_was_passed_in_is_not_changed() -> void:
	var kept := _ids([Achievements.PORTAL])
	var earned := Achievements.new(kept, _ids([]))
	earned.on_adventure_finished()
	assert_eq(kept, _ids([Achievements.PORTAL]))


func _none() -> Achievements:
	return Achievements.new(_ids([]), _ids([]))


func _adventure() -> PackedStringArray:
	return _ids(ADVENTURE)


func _ids(ids: Array) -> PackedStringArray:
	return PackedStringArray(ids)
