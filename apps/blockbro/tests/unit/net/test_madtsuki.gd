extends GutTest
## Signing in with madtsuki.com through the BlockBro server's device flow, against a scripted
## server: the code is shown, polls wait as long as asked, and the server's answer becomes a
## BlockBro token or a link to the signed-in player. The game never talks to madtsuki.com.

const BASE := "https://api.test"
const ACCOUNT := "user://test_madtsuki_account.cfg"
const START := "POST /v1/auth/madtsuki/device"
const POLL := "POST /v1/auth/madtsuki/device/poll"
const REQUEST_ID := "r3qu3st-1d-r3qu3st-1d-r3qu3st-1d-r3qu3st-1d"
## Api properties each test changes and puts back.
const SAVED := [
	"base_url",
	"transport",
	"account_path",
	"token",
	"player",
	"madtsuki_available",
	"poll_wait",
	"open_url",
]

## Each request, as "METHOD path", with its body and whether it was signed.
var calls := PackedStringArray()
var bodies := PackedStringArray()
var signed: Array[bool] = []
## Answers by "METHOD path": ApiResults given in turn, the last one again and again.
var answers: Dictionary = { }
## Seconds each poll waited, and the pages opened.
var waits: Array[float] = []
var opened := PackedStringArray()
var codes: Array[DeviceCode] = []

var _saved: Dictionary = { }


func before_each() -> void:
	for key: String in SAVED:
		_saved[key] = Api.get(key)
	Api.base_url = BASE
	Api.transport = _answer
	Api.account_path = ACCOUNT
	Api.token = ""
	Api.player = { }
	Api.recovery_code = ""
	Api.madtsuki_available = true
	Api.poll_wait = _wait
	Api.open_url = _open
	calls.clear()
	bodies.clear()
	signed.clear()
	waits.clear()
	opened.clear()
	codes.clear()
	Api.madtsuki_code_received.connect(_code_received)
	var code := {
		"userCode": "WDJB-MJHT",
		"verificationUri": "https://madtsuki.test/device",
		"verificationUriComplete": "https://madtsuki.test/device?user_code=WDJB-MJHT",
		"interval": 5,
		"expiresIn": 600,
		"requestId": REQUEST_ID,
	}
	var player := { "id": "p1", "displayName": "Ada", "madtsukiLinked": true }
	var pending := ApiResult.make(200, { "status": "pending", "interval": 5 })
	var signed_in := { "status": "signed_in", "token": "m4d", "player": player }
	answers = {
		START: [ApiResult.make(200, code)],
		POLL: [pending, ApiResult.make(200, signed_in)],
		"GET /health": [ApiResult.make(200, { "status": "ok", "signIn": { "madtsuki": true } })],
	}


func after_each() -> void:
	Api.madtsuki_code_received.disconnect(_code_received)
	for key: String in SAVED:
		Api.set(key, _saved[key])
	Api.recovery_code = ""
	DirAccess.remove_absolute(ProjectSettings.globalize_path(ACCOUNT))


func test_the_game_has_no_madtsuki_client_settings() -> void:
	assert_false(ProjectSettings.has_setting("blockbro/madtsuki/client_id"))
	assert_false(ProjectSettings.has_setting("blockbro/madtsuki/base_url"))


func test_madtsuki_is_offered_only_when_the_server_says_so() -> void:
	Api.madtsuki_available = false
	assert_false(Api.has_madtsuki())
	var result := await Api.sign_in_with_madtsuki()
	assert_eq(result.status, 404)
	assert_eq(calls.size(), 0)
	await Api.check_sign_ins()
	assert_true(Api.has_madtsuki())
	var without := { "status": "ok", "signIn": { "madtsuki": false } }
	answers["GET /health"] = [ApiResult.make(200, without)]
	await Api.check_sign_ins()
	assert_false(Api.has_madtsuki())


func test_sign_in_shows_the_code_polls_and_keeps_the_token() -> void:
	var result := await Api.sign_in_with_madtsuki()
	assert_true(result.is_ok(), result.message())
	assert_eq(" | ".join(calls), " | ".join(PackedStringArray([START, POLL, POLL])))
	assert_eq(signed, [false, false, false] as Array[bool], "signing in sends no token")
	assert_eq(JSON.parse_string(bodies[1]), { "requestId": REQUEST_ID })
	assert_eq(codes.size(), 1)
	assert_eq(codes[0].user_code, "WDJB-MJHT")
	assert_eq(waits, [5.0, 5.0] as Array[float])
	assert_eq(opened, PackedStringArray([codes[0].link()]), "opened for the player off the web")
	assert_eq(Api.token, "m4d")
	assert_true(Api.is_madtsuki_linked())
	Api.token = ""
	Api.read_account()
	assert_eq(Api.token, "m4d", "kept on the device")


func test_slow_down_waits_as_long_as_the_server_says() -> void:
	var slow := ApiResult.make(200, { "status": "slow_down", "interval": 15 })
	answers[POLL] = [slow, answers[POLL][1]]
	assert_true((await Api.sign_in_with_madtsuki()).is_ok())
	assert_eq(waits, [5.0, 15.0] as Array[float])


func test_declined_and_expired_codes_stop_the_sign_in() -> void:
	answers[POLL] = [ApiResult.make(200, { "status": "denied" })]
	var declined := await Api.sign_in_with_madtsuki()
	assert_eq(declined.status, 401)
	assert_string_contains(declined.message(), "declined")
	answers[POLL] = [ApiResult.make(200, { "status": "expired" })]
	var expired := await Api.sign_in_with_madtsuki()
	assert_string_contains(expired.message(), "expired")
	assert_eq(Api.token, "")


func test_polling_rides_out_server_faults_and_ends_when_the_code_runs_out() -> void:
	answers[POLL] = [ApiResult.make(502, { "error": { "code": "internal", "message": "x" } })]
	var result := await Api.sign_in_with_madtsuki()
	assert_string_contains(result.message(), "expired")
	assert_eq(waits.size(), 120, "600 s at one poll every 5 s")


func test_a_refused_start_is_passed_on() -> void:
	var limited := { "error": { "code": "rate_limited", "message": "Too many requests." } }
	answers[START] = [ApiResult.make(429, limited)]
	var result := await Api.sign_in_with_madtsuki()
	assert_eq(result.status, 429)
	assert_false(calls.has(POLL))


func test_cancelling_stops_polling() -> void:
	Api.poll_wait = _wait_then_cancel
	var result := await Api.sign_in_with_madtsuki()
	assert_eq(result.status, ApiClient.CANCELLED)
	assert_false(calls.has(POLL))


func test_linking_signs_every_request_and_keeps_the_player() -> void:
	Api.token = "gu3st"
	var player := { "id": "p1", "displayName": "Ada", "madtsukiLinked": true }
	answers[POLL] = [ApiResult.make(200, { "status": "linked", "player": player })]
	var result := await Api.link_madtsuki()
	assert_true(result.is_ok(), result.message())
	assert_eq(signed, [true, true] as Array[bool])
	assert_eq(Api.token, "gu3st", "the same player, the same token")
	assert_true(Api.is_madtsuki_linked())


func test_a_madtsuki_account_with_another_player_is_refused() -> void:
	Api.token = "gu3st"
	var message := "That madtsuki account already has a BlockBro player."
	var taken := { "error": { "code": "conflict", "message": message } }
	answers[POLL] = [ApiResult.make(409, taken)]
	var result := await Api.link_madtsuki()
	assert_eq(result.status, 409)
	assert_eq(result.message(), message)
	assert_false(Api.is_madtsuki_linked())


func test_a_device_code_answer_is_checked() -> void:
	assert_null(DeviceCode.from_body({ }))
	var body := {
		"requestId": REQUEST_ID,
		"userCode": "U",
		"verificationUri": "javascript:alert(1)",
		"expiresIn": 600,
	}
	assert_null(DeviceCode.from_body(body), "only web pages are opened")
	body["verificationUri"] = "https://madtsuki.test/device"
	var code := DeviceCode.from_body(body)
	assert_eq(code.interval, DeviceCode.MIN_INTERVAL, "5 s when the server gives none")
	assert_eq(code.link(), "https://madtsuki.test/device")
	body["interval"] = 0
	assert_eq(DeviceCode.from_body(body).interval, DeviceCode.MIN_INTERVAL, "never faster than 5 s")


func _answer(method: String, url: String, headers: PackedStringArray, text: String) -> ApiResult:
	var line := "%s %s" % [method, url.trim_prefix(BASE)]
	if line != "GET /health":
		calls.append(line)
		bodies.append(text)
		signed.append(
			Array(headers).any(
				func(header: String) -> bool:
					return header.begins_with("Authorization:"),
			)
		)
	var queued: Array = answers.get(line, [])
	if queued.is_empty():
		return ApiResult.make(404, { "error": { "code": "not_found", "message": "Not found." } })
	var answer: ApiResult = queued[0] if queued.size() == 1 else queued.pop_front()
	return answer


func _wait(seconds: float) -> void:
	waits.append(seconds)


func _wait_then_cancel(seconds: float) -> void:
	waits.append(seconds)
	Api.cancel_madtsuki()


func _open(url: String) -> Error:
	opened.append(url)
	return OK


func _code_received(code: DeviceCode) -> void:
	codes.append(code)
