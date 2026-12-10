class_name DeviceCode
extends RefCounted
## A device sign-in in progress (OAuth device flow, RFC 8628), as madtsuki.com's `device/code`
## answered it: the code the player types at the verification page, and how often the game may
## ask whether they have approved it.

## The shortest wait between polls, in seconds; also what `slow_down` adds.
const MIN_INTERVAL := 5

## The secret the game polls with; never shown.
var device_code := ""
## What the player types at `verification_uri`, e.g. `WDJB-MJHT`.
var user_code := ""
## The page where the player approves the sign-in, e.g. `https://madtsuki.com/device`.
var verification_uri := ""
## The same page with the code filled in, or "" when the server sent none.
var verification_uri_complete := ""
## Seconds between polls.
var interval := MIN_INTERVAL
## Seconds from the answer until the code stops working.
var expires_in := 0


## The device code in a `device/code` answer, or null when the answer is not one.
static func from_body(body: Dictionary) -> DeviceCode:
	var code := DeviceCode.new()
	code.device_code = str(body.get("device_code", ""))
	code.user_code = str(body.get("user_code", ""))
	code.verification_uri = str(body.get("verification_uri", ""))
	code.verification_uri_complete = str(body.get("verification_uri_complete", ""))
	code.interval = maxi(_whole(body.get("interval"), MIN_INTERVAL), MIN_INTERVAL)
	code.expires_in = _whole(body.get("expires_in"), 0)
	var complete := not code.device_code.is_empty() and not code.user_code.is_empty()
	if not complete or not _is_web_url(code.verification_uri) or code.expires_in <= 0:
		return null
	return code


## Only web pages are opened, never another kind of URL a bad answer could hold.
static func _is_web_url(url: String) -> bool:
	return url.begins_with("https://") or url.begins_with("http://")


static func _whole(value: Variant, fallback: int) -> int:
	if typeof(value) == TYPE_INT:
		var number: int = value
		return number
	if typeof(value) == TYPE_FLOAT:
		var number: float = value
		return int(number)
	return fallback


## The page to open for the player: with the code filled in when the server gave one.
func link() -> String:
	if _is_web_url(verification_uri_complete):
		return verification_uri_complete
	return verification_uri
