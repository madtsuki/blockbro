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

signal player_changed
## Something was refused or dropped; the game goes on. Also printed.
signal problem(message: String)

const ACCOUNT_PATH := "user://account.cfg"
const ACCOUNT := "account"
const URL_SETTING := "blockbro/api/base_url"
const TIMEOUT := 15.0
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

var _flushing := false


func _init() -> void:
	transport = _send_http


func _ready() -> void:
	base_url = ApiClient.default_base_url()
	read_account()
	queue.read()
	flush.call_deferred()


static func default_base_url() -> String:
	var setting := str(ProjectSettings.get_setting(URL_SETTING, "")).strip_edges()
	if setting.is_empty() and OS.has_feature("web"):
		return "%s/api" % JavaScriptBridge.eval("window.location.origin", true)
	return setting.trim_suffix("/")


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
