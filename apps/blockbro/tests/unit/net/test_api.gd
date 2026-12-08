extends GutTest
## The Api autoload against a scripted server: a guest account on first need, then each queued run
## sent level by level, kept while the server cannot be reached, and closed when refused.

const BASE := "https://api.test"
const FakeSteam := preload("res://tests/helpers/fake_steam.gd")
const ACCOUNT := "user://test_account.cfg"
const QUEUE := "user://test_api_queue.json"
## Api properties each test changes and puts back.
const SAVED := ["base_url", "transport", "account_path", "queue", "token", "player"]

## Each request the fake server got, as "METHOD /path", with its headers and body.
var calls := PackedStringArray()
var headers_seen: Array[PackedStringArray] = []
var bodies := PackedStringArray()
## Answers by "METHOD /path": ApiResults given in turn, the last one again and again.
var answers: Dictionary = { }
var offline := false

var _saved: Dictionary = { }


func before_each() -> void:
	for key: String in SAVED:
		_saved[key] = Api.get(key)
	Api.base_url = BASE
	Api.transport = _answer
	Api.account_path = ACCOUNT
	Api.queue = RunQueue.new(QUEUE)
	Api.token = ""
	Api.player = { }
	Api.recovery_code = ""
	calls.clear()
	headers_seen.clear()
	bodies.clear()
	offline = false
	var player := { "id": "p1", "displayName": "Guest 1", "xp": 0 }
	var made := { "token": "t0k", "recoveryCode": "ABCD-EFGH", "player": player }
	answers = {
		"POST /v1/players": [ApiResult.make(201, made)],
		"GET /v1/players/me": [ApiResult.make(200, { "player": player })],
		"POST /v1/adventures": [ApiResult.make(201, { "adventure": { "id": "a1" } })],
		"POST /v1/adventures/a1/level-runs": [ApiResult.make(201)],
		"DELETE /v1/adventures/a1": [ApiResult.make(200)],
	}


func after_each() -> void:
	for key: String in SAVED:
		Api.set(key, _saved[key])
	Api.recovery_code = ""
	Steamworks.steam = null
	for path: String in [ACCOUNT, QUEUE]:
		DirAccess.remove_absolute(ProjectSettings.globalize_path(path))


func test_offline_sends_nothing_and_keeps_the_run() -> void:
	Api.base_url = ""
	var result := await Api.refresh_player()
	assert_true(result.is_offline())
	var key := Api.begin_run()
	Api.record_clear(key, "dawn", 1, 600, "log")
	assert_eq(calls.size(), 0)
	assert_eq(Api.queue.pending(), 1)


func test_a_guest_account_is_made_once_and_kept() -> void:
	assert_true(await Api.ensure_account())
	assert_true(await Api.ensure_account())
	assert_eq(_sent(), "POST /v1/players")
	assert_false(_signed(0), "making the account needs no token")
	assert_eq(Api.token, "t0k")
	assert_eq(Api.recovery_code, "ABCD-EFGH")
	assert_eq(Api.player["displayName"], "Guest 1")
	Api.token = ""
	Api.read_account()
	assert_eq(Api.token, "t0k")
	await Api.refresh_player()
	assert_true(_signed(1))


func test_with_steam_the_account_is_the_steam_players() -> void:
	assert_true(Steamworks.start(FakeSteam.new()))
	var player := { "id": "p9", "displayName": "Steam Bro", "xp": 40 }
	answers["POST /v1/auth/steam"] = [ApiResult.make(200, { "token": "st34m", "player": player })]
	assert_true(await Api.ensure_account())
	assert_eq(_sent(), "POST /v1/auth/steam")
	assert_false(_signed(0))
	assert_eq(JSON.parse_string(bodies[0]), { "ticket": "ab01ff" })
	assert_eq(Api.token, "st34m")
	assert_eq(Api.recovery_code, "", "Steam is the way back in")
	assert_eq(Api.player["displayName"], "Steam Bro")


func test_a_server_without_steam_makes_a_guest() -> void:
	assert_true(Steamworks.start(FakeSteam.new()))
	assert_true(await Api.ensure_account(), "404: the server has no Steam key")
	assert_eq(_sent(), "POST /v1/auth/steam | POST /v1/players")
	assert_eq(Api.token, "t0k")


func test_a_run_is_sent_level_by_level() -> void:
	var key := Api.begin_run()
	Api.record_clear(key, "dawn", 1, 600, "log 1")
	Api.record_clear(key, "meadow", 2, 700, "log 2")
	Api.finish_run(key)
	var expected := PackedStringArray(["POST /v1/players", "POST /v1/adventures"])
	expected.append("POST /v1/adventures/a1/level-runs")
	expected.append("POST /v1/adventures/a1/level-runs")
	assert_eq(_sent(), " | ".join(expected))
	var second: Dictionary = JSON.parse_string(bodies[3])
	assert_eq(second["level"], "meadow")
	assert_eq(second["log"], "log 2")
	assert_true(_signed(3))
	assert_eq(Api.queue.runs.size(), 0)


func test_runs_wait_while_the_server_cannot_be_reached() -> void:
	offline = true
	var key := Api.begin_run()
	Api.record_clear(key, "dawn", 1, 600, "log")
	Api.finish_run(key)
	assert_eq(Api.queue.pending(), 1)
	offline = false
	Api.flush()
	assert_eq(Api.queue.runs.size(), 0)
	assert_eq(calls.count("POST /v1/adventures/a1/level-runs"), 1)


func test_a_server_fault_keeps_the_level_for_later() -> void:
	answers["POST /v1/adventures/a1/level-runs"] = [ApiResult.make(503)]
	var key := Api.begin_run()
	Api.record_clear(key, "dawn", 1, 600, "log")
	assert_eq(Api.queue.pending(), 1)
	assert_eq(Api.queue.find(key)["server_id"], "a1")
	answers["POST /v1/adventures/a1/level-runs"] = [ApiResult.make(201)]
	Api.flush()
	assert_eq(Api.queue.pending(), 0)
	assert_eq(calls.count("POST /v1/adventures"), 1, "the adventure is started once")


func test_a_refused_level_closes_the_run() -> void:
	var refused := { "error": { "code": "invalid_run", "message": "Not that level." } }
	answers["POST /v1/adventures/a1/level-runs"] = [ApiResult.make(422, refused)]
	watch_signals(Api)
	var key := Api.begin_run()
	Api.record_clear(key, "dawn", 1, 600, "log")
	Api.record_clear(key, "meadow", 1, 600, "log")
	assert_signal_emitted(Api, "problem")
	assert_eq(calls.count("POST /v1/adventures/a1/level-runs"), 1)
	assert_true(calls.has("DELETE /v1/adventures/a1"))
	assert_eq(Api.queue.runs.size(), 0)


func test_leaving_a_run_closes_it_on_the_server() -> void:
	var key := Api.begin_run()
	Api.record_clear(key, "dawn", 1, 600, "log")
	Api.abandon_run(key)
	assert_true(calls.has("DELETE /v1/adventures/a1"))
	assert_eq(Api.queue.runs.size(), 0)


func test_a_forgotten_adventure_is_closed_to_start_a_new_one() -> void:
	var started := ApiResult.make(201, { "adventure": { "id": "a1" } })
	answers["POST /v1/adventures"] = [ApiResult.make(409), started]
	var active := { "adventures": [{ "id": "old" }] }
	answers["GET /v1/adventures?status=active"] = [ApiResult.make(200, active)]
	answers["DELETE /v1/adventures/old"] = [ApiResult.make(200)]
	var key := Api.begin_run()
	Api.record_clear(key, "dawn", 1, 600, "log")
	assert_true(calls.has("DELETE /v1/adventures/old"))
	assert_eq(calls.count("POST /v1/adventures"), 2)
	assert_eq(Api.queue.pending(), 0)


func test_a_recovery_code_signs_in() -> void:
	var player := { "id": "p2", "displayName": "Mo", "xp": 900 }
	var recovered := { "token": "other", "player": player }
	answers["POST /v1/players/recover"] = [ApiResult.make(200, recovered)]
	var result := await Api.recover("ABCD-EFGH")
	assert_true(result.is_ok())
	assert_eq(Api.token, "other")
	assert_eq(Api.player["displayName"], "Mo")
	var body: Dictionary = JSON.parse_string(bodies[0])
	assert_eq(body["recoveryCode"], "ABCD-EFGH")


func test_leaderboards_ask_for_a_page() -> void:
	await Api.level_leaderboard("dawn", 10, 20)
	await Api.adventure_leaderboard()
	var expected := "GET /v1/leaderboards/levels/dawn?limit=10&offset=20"
	assert_eq(_sent(), expected + " | GET /v1/leaderboards/adventure?limit=20&offset=0")


func test_results_explain_themselves() -> void:
	assert_eq(ApiResult.make(ApiResult.OFFLINE).message(), "Can't reach the BlockBro server.")
	var limited := ApiResult.make(429, { "error": { "code": "rate_limited", "message": "Slow." } })
	assert_eq(limited.error_code(), "rate_limited")
	assert_eq(limited.message(), "Slow.")
	assert_true(limited.should_retry())
	assert_false(ApiResult.make(422).should_retry())
	assert_eq(ApiResult.make(418).message(), "The server answered 418.")


func _answer(method: String, url: String, headers: PackedStringArray, text: String) -> ApiResult:
	var line := "%s %s" % [method, url.trim_prefix(BASE)]
	calls.append(line)
	headers_seen.append(headers)
	bodies.append(text)
	if offline:
		return ApiResult.make(ApiResult.OFFLINE)
	var queued: Array = answers.get(line, [])
	if queued.is_empty():
		return ApiResult.make(404, { "error": { "code": "not_found", "message": "Not found." } })
	var answer: ApiResult = queued[0] if queued.size() == 1 else queued.pop_front()
	return answer


func _sent() -> String:
	return " | ".join(calls)


func _signed(index: int) -> bool:
	return headers_seen[index].has("Authorization: Bearer %s" % Api.token)
