extends RefCounted
## A stand-in for GodotSteam's `Steam` singleton: the calls SteamBridge makes, with the answers a
## test sets, and a record of what was asked. Its method names are GodotSteam's.

signal get_ticket_for_web_api(handle: int, result: int, size: int, buffer: PackedByteArray)

## `steamInitEx`'s status: 0 when Steam runs.
var init_status := 0
## The ticket Steam answers with, and its result (1 is k_EResultOK).
var ticket := PackedByteArray([0xab, 0x01, 0xff])
var ticket_result := 1
## False: Steam never answers a ticket request.
var answers := true

## What was asked: the init arguments, the ticket identities, achievements set, and stores.
var init_args: Array = []
var identities := PackedStringArray()
var achievements := PackedStringArray()
var stores := 0


# gdlint-ignore-next-line function-name
func steamInitEx(app_id: int, embed_callbacks: bool) -> Dictionary:
	init_args = [app_id, embed_callbacks]
	return { "status": init_status, "verbal": "fake" }


# gdlint-ignore-next-line function-name
func getAuthTicketForWebApi(identity: String) -> int:
	identities.append(identity)
	if answers:
		get_ticket_for_web_api.emit(7, ticket_result, ticket.size(), ticket)
	return 7


# gdlint-ignore-next-line function-name
func setAchievement(achievement: String) -> bool:
	achievements.append(achievement)
	return true


# gdlint-ignore-next-line function-name
func storeStats() -> bool:
	stores += 1
	return true
