class_name SteamBridge
extends Node
## Steam on desktop builds (autoload `Steamworks`, docs/STEAM.md), through GodotSteam's `Steam`
## singleton when the build has it (GodotSteam's export templates) and the Steam client is running.
## Without it every call does nothing and the game plays as on the web: a guest account, and
## achievements kept on the device only. GodotSteam is reached by name (`call`, `connect`), so the
## game also runs on engines built without it.

## BlockBro's Steam app (apps/server/src/auth/steam.ts has the same).
const APP_ID := 2506350
## Who a web API ticket is for; the server asks Steam for the same.
const TICKET_IDENTITY := "blockbro"
const TICKET_TIMEOUT := 15.0
## `steamInitEx`'s status when Steam started.
const INIT_OK := 0
## Steam's k_EResultOK.
const RESULT_OK := 1

## GodotSteam's singleton once Steam runs, or null. Tests put a stand-in here with `start`.
var steam: Object
## Seconds to wait for Steam's answer to a ticket request.
var ticket_timeout := TICKET_TIMEOUT


func _ready() -> void:
	if steam == null and Engine.has_singleton("Steam"):
		start(Engine.get_singleton("Steam"))


## Starts Steam through `singleton`; true when it runs. Achievements earned on this device while
## Steam was not running are set then. Its callbacks are embedded (GodotSteam runs them every
## frame), so nothing has to be polled here.
func start(singleton: Object) -> bool:
	var answer: Variant = singleton.call("steamInitEx", APP_ID, true)
	var status := -1
	if typeof(answer) == TYPE_DICTIONARY:
		status = int((answer as Dictionary).get("status", -1))
	if status != INIT_OK:
		print("steam: not running: ", answer)
		steam = null
		return false
	steam = singleton
	unlock(Settings.achievements)
	return true


func is_running() -> bool:
	return steam != null


## A ticket proving who the player is on Steam, hex encoded, for `POST /v1/auth/steam`; "" without
## Steam, when Steam refuses, or after `ticket_timeout` seconds.
func web_api_ticket() -> String:
	if steam == null:
		return ""
	var reply := { }
	var on_ticket := func(_handle: int, result: int, _size: int, buffer: Variant) -> void:
		reply["result"] = result
		reply["buffer"] = buffer
	steam.connect("get_ticket_for_web_api", on_ticket, CONNECT_ONE_SHOT)
	steam.call("getAuthTicketForWebApi", TICKET_IDENTITY)
	var waited := 0.0
	while reply.is_empty() and waited < ticket_timeout and is_inside_tree():
		await get_tree().process_frame
		waited += get_process_delta_time()
	if reply.is_empty():
		if steam.is_connected("get_ticket_for_web_api", on_ticket):
			steam.disconnect("get_ticket_for_web_api", on_ticket)
		return ""
	if int(reply["result"]) != RESULT_OK:
		return ""
	return SteamBridge.hex(reply["buffer"])


## Sets achievements `ids` on Steam (those already set stay set) and stores them.
func unlock(ids: PackedStringArray) -> void:
	if steam == null or ids.is_empty():
		return
	for id: String in ids:
		steam.call("setAchievement", id)
	steam.call("storeStats")


## A ticket buffer (bytes, or an Array of byte values) as lowercase hex.
static func hex(buffer: Variant) -> String:
	if typeof(buffer) == TYPE_PACKED_BYTE_ARRAY:
		return (buffer as PackedByteArray).hex_encode()
	if typeof(buffer) == TYPE_ARRAY:
		return PackedByteArray(buffer as Array).hex_encode()
	return ""
