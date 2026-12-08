class_name Characters
## The playable characters, in the order the character select shows them. All are available from
## the start until unlocks are decided (GDD §4).

const DEFAULT := "blockbro"
const DIR := "res://data/characters"
const IDS: Array[String] = ["blockbro", "capbro", "lumberjack", "monkey", "violet", "stevo"]


static func all() -> Array[CharacterDef]:
	var found: Array[CharacterDef] = []
	for id: String in IDS:
		found.append(by_id(id))
	return found


static func has(id: String) -> bool:
	return IDS.has(id)


## The character `id`, or the default one when there is no such character.
static func by_id(id: String) -> CharacterDef:
	var chosen := id if has(id) else DEFAULT
	return load("%s/%s.tres" % [DIR, chosen]) as CharacterDef
