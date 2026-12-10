extends GutTest
## The leaderboards and the profile show the server's answers, and say plainly when it cannot be
## reached. Api is offline in tests (no `blockbro/api/base_url`).


func test_a_leaderboard_entry_has_place_name_and_time() -> void:
	var entry := { "place": 3, "player": { "displayName": "Mo" }, "ticks": 3690 }
	assert_eq(_row(LeaderboardScreen.cells(entry)), "#3 | Mo | 1:01.50")
	assert_eq(_row(LeaderboardScreen.cells("junk")), " |  | ")


func test_the_board_shows_rows_and_your_place() -> void:
	var boards := LeaderboardScreen.new()
	add_child_autofree(boards)
	assert_eq(boards.status_label.text, "Can't reach the BlockBro server.")
	var first := { "place": 1, "player": { "displayName": "Mo" }, "ticks": 300 }
	var mine := { "place": 9, "player": { "displayName": "Me" }, "ticks": 600 }
	boards.show_result(ApiResult.make(200, { "entries": [first], "me": mine }))
	assert_eq(boards.table.get_child_count(), 6, "the headings and one row")
	assert_eq(boards.status_label.text, "")
	assert_eq(boards.me_label.text, "You: #9  0:10.00")
	boards.show_result(ApiResult.make(200, { "entries": [], "me": null }))
	assert_eq(boards.table.get_child_count(), 0)
	assert_eq(boards.status_label.text, "No times yet. Be the first!")
	var limited := { "error": { "code": "rate_limited", "message": "Slow down." } }
	boards.show_result(ApiResult.make(429, limited))
	assert_eq(boards.status_label.text, "Slow down.")


func test_a_level_board_offers_to_race_each_run() -> void:
	var graph := LevelGraph.read()
	var boards := LeaderboardScreen.new(graph)
	add_child_autofree(boards)
	await boards.show_board(1)
	var first := { "place": 1, "player": { "displayName": "Mo" }, "ticks": 300, "runId": "r1" }
	boards.show_result(ApiResult.make(200, { "entries": [first], "me": null }))
	assert_eq(boards.table.columns, 4)
	assert_eq(boards.table.get_child_count(), 8, "the headings and one row with its Race button")
	watch_signals(boards)
	(boards.table.get_child(7) as Button).pressed.emit()
	var level := LeaderboardScreen.level_ids(graph)[0]
	assert_signal_emitted_with_parameters(boards, "race_pressed", [level, "r1", "Mo"])
	assert_eq(LeaderboardScreen.run_id("junk"), "")


func test_the_boards_list_the_adventure_levels_by_name() -> void:
	var graph := LevelGraph.read()
	var ids := LeaderboardScreen.level_ids(graph)
	assert_has(ids, "dawn")
	for id: String in ids:
		assert_true(graph.info(id).in_adventure, id)
	for index: int in ids.size() - 1:
		assert_true(graph.info(ids[index]).name <= graph.info(ids[index + 1]).name)


func test_the_profile_offline_shows_this_devices_xp() -> void:
	var saved_xp := Settings.xp
	Settings.xp = 250
	var profile := ProfileScreen.new()
	add_child_autofree(profile)
	assert_string_contains(profile.status_label.text, "Offline")
	assert_eq(profile.level_label.text, "Player level %d · 250 XP" % Xp.level_for(250))
	assert_eq(profile.xp_bar.value, 250.0)
	assert_false(profile.name_edit.visible, "renaming needs the server")
	assert_false(profile.code_button.visible)
	Settings.xp = saved_xp


func test_the_profile_shows_a_madtsuki_code_to_enter() -> void:
	var profile := ProfileScreen.new()
	add_child_autofree(profile)
	assert_false(profile.madtsuki_row.visible, "madtsuki sign-in needs the server and a client id")
	assert_false(profile.device_row.visible)
	var body := {
		"device_code": "d",
		"user_code": "WDJB-MJHT",
		"verification_uri": "https://madtsuki.com/device",
		"expires_in": 600,
	}
	Api.madtsuki_code_received.emit(DeviceCode.from_body(body))
	assert_true(profile.device_row.visible)
	assert_eq(profile.device_label.text, "Enter WDJB-MJHT at madtsuki.com/device")


func test_profile_stats() -> void:
	var stats := { "adventuresCompleted": 2, "levelsCleared": 31, "bestAdventureTicks": 3690 }
	var lines := "Adventures finished: 2\nLevels cleared: 31\nBest adventure: 1:01.50"
	assert_eq(ProfileScreen.stats_text(stats), lines)
	stats["bestAdventureTicks"] = null
	assert_eq(ProfileScreen.stats_text(stats), "Adventures finished: 2\nLevels cleared: 31")
	assert_eq(ProfileScreen.stats_text(null), "")


func _row(cells: Array[String]) -> String:
	return " | ".join(PackedStringArray(cells))
