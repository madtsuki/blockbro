class_name DeviceCode
extends RefCounted
## A madtsuki.com device sign-in in progress (OAuth device flow, RFC 8628), as the server's
## `POST /v1/auth/madtsuki/device` answered it: the code the player types at the verification page,
## the request id the game polls the server with, and how often it may poll. The device code itself
## stays on the server.

## The shortest wait between polls, in seconds; also what `slow_down` adds.
const MIN_INTERVAL := 5

## The opaque handle the game polls the server with; never shown.
var request_id := ""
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


## The device sign-in in the server's answer, or null when the answer is not one.
static func from_body(body: Dictionary) -> DeviceCode:
	var code := DeviceCode.new()
	code.request_id = str(body.get("requestId", ""))
	code.user_code = str(body.get("userCode", ""))
	code.verification_uri = str(body.get("verificationUri", ""))
	code.verification_uri_complete = str(body.get("verificationUriComplete", ""))
	code.interval = maxi(seconds(body.get("interval"), MIN_INTERVAL), MIN_INTERVAL)
	code.expires_in = seconds(body.get("expiresIn"), 0)
	var complete := not code.request_id.is_empty() and not code.user_code.is_empty()
	if not complete or not _is_web_url(code.verification_uri) or code.expires_in <= 0:
		return null
	return code


## Only web pages are opened, never another kind of URL a bad answer could hold.
static func _is_web_url(url: String) -> bool:
	return url.begins_with("https://") or url.begins_with("http://")


## A whole number of seconds from a JSON number, or `fallback` when `value` is not one.
static func seconds(value: Variant, fallback: int) -> int:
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
