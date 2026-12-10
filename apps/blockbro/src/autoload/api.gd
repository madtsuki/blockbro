class_name ApiClient
extends Node
## The client for apps/server (autoload `Api`; endpoints in packages/contracts `ENDPOINTS`). Every
## HTTP call in the game goes through here. The player is a guest account made on first need; its
## token is kept on the device (`user://account.cfg`). Cleared levels wait in a RunQueue and are
## sent in order whenever the server can be reached, so playing offline loses nothing.
##
## The API is the `blockbro/api/base_url` project setting. When it is empty, on the web the API is
## the page's own `/api` (the website forwards it to the server); elsewhere the game is offline.
## Builds for other web hosts, such as itch.io, set it when exporting (docs/RELEASE.md).
##
## Signing in with madtsuki.com uses its device flow: the player approves a short code on
## madtsuki.com, the game polls for an access token and trades it for a BlockBro token. It needs
## the `blockbro/madtsuki/base_url` and `blockbro/madtsuki/client_id` project settings.

signal player_changed
## Something was refused or dropped; the game goes on. Also printed.
signal problem(message: String)
## A madtsuki sign-in is waiting for the player to approve `code` on madtsuki.com.
signal madtsuki_code_received(code: DeviceCode)

const ACCOUNT_PATH := "user://account.cfg"
const ACCOUNT := "account"
const URL_SETTING := "blockbro/api/base_url"
const TIMEOUT := 15.0
const MADTSUKI_URL_SETTING := "blockbro/madtsuki/base_url"
const MADTSUKI_CLIENT_SETTING := "blockbro/madtsuki/client_id"
## BlockBro's resource on madtsuki.com: the audience of the access tokens the server accepts.
const MADTSUKI_RESOURCE := "https://blockbro.madtsuki.com"
const MADTSUKI_SCOPE := "openid profile"
const DEVICE_GRANT := "urn:ietf:params:oauth:grant-type:device_code"
## The status of a madtsuki sign-in stopped by `cancel_madtsuki` (nginx's "client closed request").
const CANCELLED := 499
const METHODS := {
	"GET": HTTPClient.METHOD_GET,
	"POST": HTTPClient.METHOD_POST,
	"PATCH": HTTPClient.METHOD_PATCH,
	"DELETE": HTTPClient.METHOD_DELETE,
}

## Where `/v1/...` paths go; "" is offline.
var base_url := ""
var account_path := ACCOUNT_PATH
var token := ""
## The signed-in player as `GET /v1/players/me` last gave it, or {}.
var player: Dictionary = { }
## Shown once, right after the account is made, so the player can write it down.
var recovery_code := ""
var queue := RunQueue.new()
## Sends one request: `(method, url, headers, body) -> ApiResult`, awaited. Tests replace it.
var transport: Callable
## madtsuki.com, where the device flow runs; "" turns madtsuki sign-in off.
var madtsuki_url := ""
## BlockBro's OAuth client id on madtsuki.com; "" turns madtsuki sign-in off.
var madtsuki_client_id := ""
## Waits between device flow polls: `(seconds) -> void`, awaited. Tests replace it.
var poll_wait: Callable
## Opens a web page outside the game: `(url) -> Error`. Tests replace it.
var open_url: Callable

var _flushing := false
var _madtsuki_attempt := 0


func _init() -> void:
	transport = _send_http
	poll_wait = _wait_seconds
	open_url = Callable(OS, "shell_open")


func _ready() -> void:
	base_url = ApiClient.default_base_url()
	madtsuki_url = str(ProjectSettings.get_setting(MADTSUKI_URL_SETTING, "")).strip_edges()
	madtsuki_url = madtsuki_url.trim_suffix("/")
	madtsuki_client_id = str(ProjectSettings.get_setting(MADTSUKI_CLIENT_SETTING, "")).strip_edges()
	read_account()
	queue.read()
	flush.call_deferred()


static func default_base_url() -> String:
	var setting := str(ProjectSettings.get_setting(URL_SETTING, "")).strip_edges()
	if setting.is_empty() and OS.has_feature("web"):
		return "%s/api" % JavaScriptBridge.eval("window.location.origin", true)
	return setting.trim_suffix("/")


## A result made here, shaped like the server's errors so `message()` reads it.
static func failure(status: int, message: String) -> ApiResult:
	var error := { "code": "madtsuki", "message": message }
	return ApiResult.make(status, { "error": error })


func is_online() -> bool:
	return not base_url.is_empty()


func has_account() -> bool:
	return not token.is_empty()


## Sends `method` `path` with `body` (a Dictionary, or null for none), signed in when there is a
## token and `signed` is true.
func request(method: String, path: String, body: Variant = null, signed: bool = true) -> ApiResult:
	if not is_online():
		return ApiResult.make(ApiResult.OFFLINE)
	var headers := PackedStringArray(["Accept: application/json"])
	var text := ""
	if body != null:
		headers.append("Content-Type: application/json")
		text = JSON.stringify(body)
	if signed and has_account():
		headers.append("Authorization: Bearer %s" % token)
	var result: ApiResult = await transport.call(method, base_url + path, headers, text)
	return result


## Makes an account unless there is one: through Steam when the game runs through it and the
## server has Steam sign-in, otherwise a guest. True when there is an account.
func ensure_account() -> bool:
	if has_account():
		return true
	if Steamworks.is_running() and await sign_in_with_steam():
		return true
	var made := await request("POST", "/v1/players", null, false)
	if not made.is_ok():
		return false
	token = str(made.body.get("token", ""))
	recovery_code = str(made.body.get("recoveryCode", ""))
	_take_player(made.body)
	save_account()
	return has_account()


## Signs in as the Steam player (`POST /v1/auth/steam`). False without Steam, or when the server
## has no Steam sign-in (404) or refuses the ticket; the caller then makes a guest.
func sign_in_with_steam() -> bool:
	var ticket := await Steamworks.web_api_ticket()
	if ticket.is_empty():
		return false
	var result := await request("POST", "/v1/auth/steam", { "ticket": ticket }, false)
	if not result.is_ok():
		_warn("Steam sign-in refused: %s" % result.message())
		return false
	token = str(result.body.get("token", ""))
	recovery_code = ""
	_take_player(result.body)
	save_account()
	return has_account()


## True when this build and the server can sign in with madtsuki.com.
func has_madtsuki() -> bool:
	return is_online() and not madtsuki_url.is_empty() and not madtsuki_client_id.is_empty()


## True when the signed-in player is linked to a madtsuki account.
func is_madtsuki_linked() -> bool:
	return player.get("madtsukiLinked", false) == true


## Signs in as the player of a madtsuki.com account, made the first time, through the device flow:
## `madtsuki_code_received` gives the code to show; the result comes once the player approves it
## on madtsuki.com, declines, the code expires, or `cancel_madtsuki` is called. On success this
## device's account becomes that player (a guest's recovery code still brings the guest back).
func sign_in_with_madtsuki() -> ApiResult:
	var access := await _madtsuki_access_token()
	if not access.is_ok():
		return access
	var body := { "accessToken": access.body["access_token"] }
	var result := await request("POST", "/v1/auth/madtsuki", body, false)
	if result.is_ok():
		token = str(result.body.get("token", ""))
		recovery_code = ""
		_take_player(result.body)
		save_account()
	return result


## Links a madtsuki.com account to the signed-in player through the device flow, so the same
## player can sign in with madtsuki anywhere. 409 when that account already has a player.
func link_madtsuki() -> ApiResult:
	if not await ensure_account():
		return ApiResult.make(ApiResult.OFFLINE)
	var access := await _madtsuki_access_token()
	if not access.is_ok():
		return access
	var body := { "accessToken": access.body["access_token"] }
	var result := await request("POST", "/v1/players/me/madtsuki", body)
	if result.is_ok():
		_take_player(result.body)
	return result


## Stops a madtsuki sign-in that is waiting for the player; it ends with a "Cancelled." result.
func cancel_madtsuki() -> void:
	_madtsuki_attempt += 1


func refresh_player() -> ApiResult:
	var result := await request("GET", "/v1/players/me")
	if result.is_ok():
		_take_player(result.body)
	return result


func rename(display_name: String) -> ApiResult:
	var result := await request("PATCH", "/v1/players/me", { "displayName": display_name })
	if result.is_ok():
		_take_player(result.body)
	return result


## Signs in on this device with a recovery code from another.
func recover(code: String) -> ApiResult:
	var result := await request("POST", "/v1/players/recover", { "recoveryCode": code }, false)
	if result.is_ok():
		token = str(result.body.get("token", ""))
		recovery_code = ""
		_take_player(result.body)
		save_account()
	return result


func new_recovery_code() -> ApiResult:
	var result := await request("POST", "/v1/players/me/recovery-code")
	if result.is_ok():
		recovery_code = str(result.body.get("recoveryCode", ""))
	return result


func level_leaderboard(level: String, limit: int = 20, offset: int = 0) -> ApiResult:
	var page := "limit=%d&offset=%d" % [limit, offset]
	var path := "/v1/leaderboards/levels/%s?%s" % [level.uri_encode(), page]
	var result := await request("GET", path)
	return result


func adventure_leaderboard(limit: int = 20, offset: int = 0) -> ApiResult:
	var path := "/v1/leaderboards/adventure?limit=%d&offset=%d" % [limit, offset]
	var result := await request("GET", path)
	return result


## A level run a board lists, with its log, to race as a ghost: `{ "levelRun", "log" }`.
func level_run_log(run_id: String) -> ApiResult:
	var result := await request("GET", "/v1/level-runs/%s/log" % run_id.uri_encode(), null, false)
	return result


## Starts a run in the queue; returns its key for `record_clear`, `finish_run` and `abandon_run`.
func begin_run() -> String:
	return queue.begin_run()


## Queues a cleared level with its run log, and sends what it can.
func record_clear(run_key: String, level: String, exit: int, ticks: int, log_text: String) -> void:
	queue.add(run_key, level, exit, ticks, log_text)
	flush()


func finish_run(run_key: String) -> void:
	queue.finish(run_key)
	flush()


func abandon_run(run_key: String) -> void:
	queue.abandon(run_key)
	flush()


## Sends the queue in order until it is empty or the server cannot take more for now. One flush at
## a time.
func flush() -> void:
	if _flushing or not is_online() or queue.next().is_empty():
		return
	_flushing = true
	if await ensure_account():
		while true:
			var job := queue.next()
			if job.is_empty():
				break
			var moved_on := await _send_job(job)
			if not moved_on:
				break
	_flushing = false


func read_account() -> void:
	var file := ConfigFile.new()
	if file.load(account_path) != OK:
		return
	token = str(file.get_value(ACCOUNT, "token", ""))


func save_account() -> void:
	var file := ConfigFile.new()
	file.set_value(ACCOUNT, "token", token)
	var error := file.save(account_path)
	if error != OK:
		_warn("could not save %s: %s" % [account_path, error_string(error)])


## Sends one queued thing. False when it should wait for a later flush.
func _send_job(job: Dictionary) -> bool:
	var run: Dictionary = job["run"]
	var key := str(run["key"])
	if str(run["server_id"]).is_empty():
		var started := await _start_adventure()
		if started.should_retry():
			return false
		if not started.is_ok():
			_warn("dropping run %s: %s" % [key, started.message()])
			queue.remove(key)
			return true
		var adventure: Dictionary = started.body.get("adventure", { })
		queue.set_server_id(key, str(adventure.get("id", "")))
	var id := str(run["server_id"])
	if not job.has("upload"):
		var closed := await request("DELETE", "/v1/adventures/%s" % id)
		if closed.should_retry():
			return false
		queue.remove(key)
		return true
	var upload: Dictionary = job["upload"]
	var sent := await request("POST", "/v1/adventures/%s/level-runs" % id, upload)
	if sent.should_retry():
		return false
	if not sent.is_ok():
		_warn("level run %s of %s refused: %s" % [upload["level"], key, sent.message()])
		queue.give_up(key)
		return true
	queue.sent(key)
	return true


## Starts an adventure on the server. When the player already has the most it allows, the ones
## this device no longer knows about (left when the game was closed) are abandoned first.
func _start_adventure() -> ApiResult:
	var started := await request("POST", "/v1/adventures")
	if started.status != 409:
		return started
	var active := await request("GET", "/v1/adventures?status=active")
	if not active.is_ok():
		return started
	var known := queue.server_ids()
	var adventures: Array = active.body.get("adventures", [])
	for adventure: Variant in adventures:
		var id := str((adventure as Dictionary).get("id", ""))
		if not known.has(id):
			await request("DELETE", "/v1/adventures/%s" % id)
	var again := await request("POST", "/v1/adventures")
	return again


## The device flow on madtsuki.com (RFC 8628): asks for a code, shows it, then polls until the
## player decides. The result's body holds `access_token` when it is ok.
func _madtsuki_access_token() -> ApiResult:
	if not has_madtsuki():
		return ApiClient.failure(404, "madtsuki sign-in is not available in this build.")
	_madtsuki_attempt += 1
	var attempt := _madtsuki_attempt
	var fields := {
		"client_id": madtsuki_client_id,
		"scope": MADTSUKI_SCOPE,
		"resource": MADTSUKI_RESOURCE,
	}
	var asked := await _madtsuki_post("/api/auth/device/code", fields)
	if not asked.is_ok():
		return _madtsuki_failure(asked)
	var code := DeviceCode.from_body(asked.body)
	if code == null:
		return ApiClient.failure(502, "madtsuki.com sent an unexpected answer.")
	madtsuki_code_received.emit(code)
	if not OS.has_feature("web"):
		# On the web a page may only be opened from a click, so the screen offers a button.
		open_url.call(code.link())
	var poll := {
		"grant_type": DEVICE_GRANT,
		"device_code": code.device_code,
		"client_id": madtsuki_client_id,
	}
	var waited := 0
	var interval := code.interval
	while waited < code.expires_in:
		await poll_wait.call(float(interval))
		waited += interval
		if attempt != _madtsuki_attempt:
			return ApiClient.failure(CANCELLED, "Cancelled.")
		var answer := await _madtsuki_post("/api/auth/oauth2/token", poll)
		if attempt != _madtsuki_attempt:
			return ApiClient.failure(CANCELLED, "Cancelled.")
		if answer.is_ok() and typeof(answer.body.get("access_token")) == TYPE_STRING:
			return answer
		match str(answer.body.get("error", "")):
			"authorization_pending":
				pass
			"slow_down":
				interval += DeviceCode.MIN_INTERVAL
			"access_denied":
				return ApiClient.failure(401, "The sign-in was declined on madtsuki.com.")
			"expired_token":
				return ApiClient.failure(401, "The code expired. Try signing in again.")
			_:
				if not answer.should_retry():
					return _madtsuki_failure(answer)
	return ApiClient.failure(401, "The code expired. Try signing in again.")


## POSTs a form to madtsuki.com and reads its JSON answer.
func _madtsuki_post(path: String, fields: Dictionary) -> ApiResult:
	var pairs := PackedStringArray()
	for key: String in fields:
		pairs.append("%s=%s" % [key.uri_encode(), str(fields[key]).uri_encode()])
	var headers := PackedStringArray(
		["Accept: application/json", "Content-Type: application/x-www-form-urlencoded"]
	)
	var result: ApiResult = await transport.call(
		"POST",
		madtsuki_url + path,
		headers,
		"&".join(pairs),
	)
	return result


## An OAuth error from madtsuki.com (`{error, error_description}`) as a result with a message.
func _madtsuki_failure(answer: ApiResult) -> ApiResult:
	if answer.is_offline():
		return ApiClient.failure(ApiResult.OFFLINE, "Can't reach madtsuki.com.")
	var detail := str(answer.body.get("error_description", answer.body.get("error", "")))
	if detail.is_empty():
		detail = "madtsuki.com answered %d." % answer.status
	return ApiClient.failure(answer.status, "madtsuki sign-in failed: %s" % detail)


func _wait_seconds(seconds: float) -> void:
	await get_tree().create_timer(seconds).timeout


func _warn(message: String) -> void:
	print("api: ", message)
	problem.emit(message)


func _take_player(body: Dictionary) -> void:
	var value: Variant = body.get("player")
	if typeof(value) == TYPE_DICTIONARY:
		player = value
		player_changed.emit()


func _send_http(method: String, url: String, headers: PackedStringArray, text: String) -> ApiResult:
	var http := HTTPRequest.new()
	http.timeout = TIMEOUT
	add_child(http)
	var error := http.request(url, headers, METHODS[method], text)
	if error != OK:
		http.queue_free()
		return ApiResult.make(ApiResult.OFFLINE)
	var response: Array = await http.request_completed
	http.queue_free()
	var outcome: int = response[0]
	var code: int = response[1]
	if outcome != HTTPRequest.RESULT_SUCCESS:
		return ApiResult.make(ApiResult.OFFLINE)
	var bytes: PackedByteArray = response[3]
	var parsed := JsonInts.parse(bytes.get_string_from_utf8())
	var body: Dictionary = { }
	if typeof(parsed.get("value")) == TYPE_DICTIONARY:
		body = parsed["value"]
	return ApiResult.make(code, body)
