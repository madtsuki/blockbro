class_name ApiResult
## One answer from the server (packages/contracts): the HTTP status and the JSON body. Status 0
## means the server could not be reached: offline, no API on this host, or a timeout.

const OFFLINE := 0

var status := OFFLINE
var body: Dictionary = { }


static func make(p_status: int, p_body: Dictionary = { }) -> ApiResult:
	var result := ApiResult.new()
	result.status = p_status
	result.body = p_body
	return result


func is_ok() -> bool:
	return status >= 200 and status < 300


func is_offline() -> bool:
	return status == OFFLINE


## Worth sending again later: not reached, rate limited, or a server fault.
func should_retry() -> bool:
	return is_offline() or status == 429 or status >= 500


## The contract's error code (`{error: {code, message}}`), or "" when there is none.
func error_code() -> String:
	var error: Variant = body.get("error")
	if typeof(error) != TYPE_DICTIONARY:
		return ""
	return str((error as Dictionary).get("code", ""))


## What went wrong, for a person.
func message() -> String:
	if is_offline():
		return "Can't reach the BlockBro server."
	var error: Variant = body.get("error")
	if typeof(error) == TYPE_DICTIONARY:
		return str((error as Dictionary).get("message", "Something went wrong."))
	return "The server answered %d." % status
