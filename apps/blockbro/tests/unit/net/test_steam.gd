extends GutTest
## Steam on desktop builds (docs/STEAM.md), through a stand-in for GodotSteam's singleton: starting,
## a web API ticket for signing in, and achievements set on Steam.

const FakeSteam := preload("res://tests/helpers/fake_steam.gd")

var _saved_achievements := PackedStringArray()


func before_each() -> void:
	_saved_achievements = Settings.achievements
	Settings.achievements = PackedStringArray()


func after_each() -> void:
	Steamworks.steam = null
	Steamworks.ticket_timeout = SteamBridge.TICKET_TIMEOUT
	Settings.achievements = _saved_achievements


func test_without_steam_nothing_happens() -> void:
	assert_false(Steamworks.is_running())
	assert_eq(await Steamworks.web_api_ticket(), "")
	Steamworks.unlock(PackedStringArray([Achievements.FIRST_CLEAR]))


func test_steam_starts_for_blockbro_and_sets_what_was_earned_offline() -> void:
	Settings.achievements = PackedStringArray([Achievements.FIRST_CLEAR, Achievements.PORTAL])
	var fake := FakeSteam.new()
	assert_true(Steamworks.start(fake))
	assert_true(Steamworks.is_running())
	assert_eq(fake.init_args, [SteamBridge.APP_ID, true], "callbacks run every frame")
	assert_eq(fake.achievements, Settings.achievements)
	assert_eq(fake.stores, 1)


func test_steam_that_does_not_start_is_left_alone() -> void:
	var fake := FakeSteam.new()
	fake.init_status = 2
	assert_false(Steamworks.start(fake))
	assert_false(Steamworks.is_running())
	assert_eq(fake.stores, 0)


func test_a_web_api_ticket_is_hex_for_the_server() -> void:
	var fake := _started()
	assert_eq(await Steamworks.web_api_ticket(), "ab01ff")
	assert_eq(fake.identities, PackedStringArray([SteamBridge.TICKET_IDENTITY]))
	fake.ticket_result = 2
	assert_eq(await Steamworks.web_api_ticket(), "", "Steam refused")


func test_a_ticket_steam_never_answers_times_out() -> void:
	var fake := _started()
	fake.answers = false
	Steamworks.ticket_timeout = 0.05
	assert_eq(await Steamworks.web_api_ticket(), "")
	assert_eq(fake.get_signal_connection_list("get_ticket_for_web_api").size(), 0)


func test_achievements_are_set_then_stored() -> void:
	var fake := _started()
	Steamworks.unlock(PackedStringArray([Achievements.THE_END, Achievements.BEAT_GHOST]))
	assert_eq(fake.achievements, PackedStringArray([Achievements.THE_END, Achievements.BEAT_GHOST]))
	assert_eq(fake.stores, 1)
	Steamworks.unlock(PackedStringArray())
	assert_eq(fake.stores, 1, "nothing to store")


func test_ticket_buffers_become_lowercase_hex() -> void:
	assert_eq(SteamBridge.hex(PackedByteArray([0, 15, 255])), "000fff")
	assert_eq(SteamBridge.hex([1, 171]), "01ab")
	assert_eq(SteamBridge.hex(null), "")


func _started() -> FakeSteam:
	var fake := FakeSteam.new()
	assert_true(Steamworks.start(fake))
	return fake
