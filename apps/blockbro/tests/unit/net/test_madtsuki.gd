extends GutTest
## Signing in with madtsuki.com through its device flow, against a scripted madtsuki.com and
## BlockBro server: the code is shown, polls wait as long as asked, and the access token becomes a
## BlockBro token or a link to the signed-in player.

const BASE := "https://api.test"
const MADTSUKI := "https://madtsuki.test"
const ACCOUNT := "user://test_madtsuki_account.cfg"
const DEVICE_CODE := "/api/auth/device/code"
const TOKEN := "/api/auth/oauth2/token"
## Api properties each test changes and puts back.
const SAVED := [
	"base_url",
	"transport",
	"account_path",
	"token",
	"player",
	"madtsuki_url",
	"madtsuki_client_id",
	"poll_wait",
	"open_url",
]

## Each request, as "METHOD url-without-host", with its body.
var calls := PackedStringArray()
var bodies := PackedStringArray()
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
	Api.madtsuki_url = MADTSUKI
	Api.madtsuki_client_id = "blockbro-device"
	Api.poll_wait = _wait
	Api.open_url = _open
	calls.clear()
	bodies.clear()
	waits.clear()
	opened.clear()
	codes.clear()
	Api.madtsuki_code_received.connect(_code_received)
	var code := {
		"device_code": "dev-123",
		"user_code": "WDJB-MJHT",
		"verification_uri": "https://madtsuki.test/device",
		"verification_uri_complete": "https://madtsuki.test/device?user_code=WDJB-MJHT",
		"interval": 5,
		"expires_in": 600,
	}
	var pending := ApiResult.make(400, { "error": "authorization_pending" })
	var granted := ApiResult.make(200, { "access_token": "a.b.c", "token_type": "Bearer" })
	var player := { "id": "p1", "displayName": "Ada", "madtsukiLinked": true }
	answers = {
		"POST %s" % DEVICE_CODE: [ApiResult.make(200, code)],
		"POST %s" % TOKEN: [pending, granted],
		"POST /v1/auth/madtsuki": [ApiResult.make(200, { "token": "m4d", "player": player })],
		"POST /v1/players/me/madtsuki": [ApiResult.make(200, { "player": player })],
	}


func after_each() -> void:
	Api.madtsuki_code_received.disconnect(_code_received)
	for key: String in SAVED:
		Api.set(key, _saved[key])
	Api.recovery_code = ""
	DirAccess.remove_absolute(ProjectSettings.globalize_path(ACCOUNT))


func test_without_a_client_id_madtsuki_is_off() -> void:
	Api.madtsuki_client_id = ""
	assert_false(Api.has_madtsuki())
	var result := await Api.sign_in_with_madtsuki()
	assert_false(result.is_ok())
	assert_eq(calls.size(), 0)


func test_sign_in_shows_the_code_polls_and_keeps_the_token() -> void:
	var result := await Api.sign_in_with_madtsuki()
	assert_true(result.is_ok(), result.message())
	var expected := ["POST %s" % DEVICE_CODE, "POST %s" % TOKEN, "POST %s" % TOKEN]
	expected.append("POST /v1/auth/madtsuki")
	assert_eq(" | ".join(calls), " | ".join(PackedStringArray(expected)))
	var asked := bodies[0]
	assert_string_contains(asked, "client_id=blockbro-device")
	assert_string_contains(asked, "resource=https%3A%2F%2Fblockbro.madtsuki.com")
	assert_string_contains(
		bodies[1],
		"grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Adevice_code",
	)
	assert_string_contains(bodies[1], "device_code=dev-123")
	assert_eq(JSON.parse_string(bodies[3]), { "accessToken": "a.b.c" })
	assert_eq(codes.size(), 1)
	assert_eq(codes[0].user_code, "WDJB-MJHT")
	assert_eq(waits, [5.0, 5.0] as Array[float])
	assert_eq(opened, PackedStringArray([codes[0].link()]), "opened for the player off the web")
	assert_eq(Api.token, "m4d")
	assert_true(Api.is_madtsuki_linked())
	Api.token = ""
	Api.read_account()
	assert_eq(Api.token, "m4d", "kept on the device")


func test_slow_down_waits_longer() -> void:
	var slow := ApiResult.make(400, { "error": "slow_down" })
	var granted := ApiResult.make(200, { "access_token": "a.b.c" })
	answers["POST %s" % TOKEN] = [slow, granted]
	assert_true((await Api.sign_in_with_madtsuki()).is_ok())
	assert_eq(waits, [5.0, 10.0] as Array[float])


func test_declined_and_expired_codes_stop_the_sign_in() -> void:
	answers["POST %s" % TOKEN] = [ApiResult.make(400, { "error": "access_denied" })]
	var declined := await Api.sign_in_with_madtsuki()
	assert_eq(declined.status, 401)
	assert_string_contains(declined.message(), "declined")
	answers["POST %s" % TOKEN] = [ApiResult.make(400, { "error": "expired_token" })]
	var expired := await Api.sign_in_with_madtsuki()
	assert_string_contains(expired.message(), "expired")
	assert_false(calls.has("POST /v1/auth/madtsuki"))
	assert_eq(Api.token, "")


func test_polling_ends_when_the_code_runs_out() -> void:
	answers["POST %s" % TOKEN] = [ApiResult.make(400, { "error": "authorization_pending" })]
	var result := await Api.sign_in_with_madtsuki()
	assert_string_contains(result.message(), "expired")
	assert_eq(waits.size(), 120, "600 s at one poll every 5 s")


func test_cancelling_stops_polling() -> void:
	Api.poll_wait = _wait_then_cancel
	var result := await Api.sign_in_with_madtsuki()
	assert_eq(result.status, ApiClient.CANCELLED)
	assert_false(calls.has("POST %s" % TOKEN))


func test_linking_keeps_the_player_and_sends_the_token() -> void:
	Api.token = "gu3st"
	var result := await Api.link_madtsuki()
	assert_true(result.is_ok(), result.message())
	assert_eq(calls[calls.size() - 1], "POST /v1/players/me/madtsuki")
	assert_eq(Api.token, "gu3st", "the same player, the same token")
	assert_true(Api.is_madtsuki_linked())


func test_a_madtsuki_account_with_another_player_is_refused() -> void:
	Api.token = "gu3st"
	var message := "That madtsuki account already has a BlockBro player."
	var taken := { "error": { "code": "conflict", "message": message } }
	answers["POST /v1/players/me/madtsuki"] = [ApiResult.make(409, taken)]
	var result := await Api.link_madtsuki()
	assert_eq(result.status, 409)
	assert_eq(result.message(), message)
	assert_false(Api.is_madtsuki_linked())


func test_a_device_code_answer_is_checked() -> void:
	assert_null(DeviceCode.from_body({ }))
	var body := {
		"device_code": "d",
		"user_code": "U",
		"verification_uri": "javascript:alert(1)",
		"expires_in": 600,
	}
	assert_null(DeviceCode.from_body(body), "only web pages are opened")
	body["verification_uri"] = "https://madtsuki.test/device"
	var code := DeviceCode.from_body(body)
	assert_eq(code.interval, DeviceCode.MIN_INTERVAL, "5 s when the server gives none")
	assert_eq(code.link(), "https://madtsuki.test/device")


func _answer(method: String, url: String, _headers: PackedStringArray, text: String) -> ApiResult:
	var path := url.trim_prefix(BASE).trim_prefix(MADTSUKI)
	var line := "%s %s" % [method, path]
	calls.append(line)
	bodies.append(text)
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
