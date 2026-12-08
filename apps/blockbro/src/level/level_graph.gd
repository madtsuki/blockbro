class_name LevelGraph
## The adventure's door graph, data/levels.json, written by the Unity level converter
## (tools/unity-level-converter): the level a run starts at, where each level's doors lead and the
## numbers XP comes from. JSON rather than `.tres` resources because the server reads the same
## file.

const PATH := "res://data/levels.json"
const FORMAT := 1
## Where The End's doors lead: the adventure run is over.
const END := "end"

var start := ""
var levels: Dictionary[String, LevelInfo] = { }
## Why the graph could not be read. Empty when valid.
var errors: Array[String] = []


## Reads the graph at `path`. Check `is_valid()`.
static func read(path: String = PATH) -> LevelGraph:
	var graph := LevelGraph.new()
	if not FileAccess.file_exists(path):
		graph.errors.append("no level graph at %s" % path)
		return graph
	var parsed := JsonInts.parse(FileAccess.get_file_as_string(path))
	if parsed.has("error"):
		graph.errors.append("%s: %s" % [path, parsed["error"]])
	elif typeof(parsed["value"]) != TYPE_DICTIONARY:
		graph.errors.append("%s: not a JSON object" % path)
	else:
		graph.fill(parsed["value"])
	return graph


func is_valid() -> bool:
	return errors.is_empty()


func has_level(id: String) -> bool:
	return levels.has(id)


## The entry for `id`, or null when the graph has no such level.
func info(id: String) -> LevelInfo:
	if not levels.has(id):
		return null
	return levels[id]


## Reads the graph from parsed JSON. `read()` calls it; adds to `errors`.
func fill(values: Dictionary) -> void:
	if _whole(values.get("format"), "format") != FORMAT:
		errors.append("format must be %d" % FORMAT)
		return
	start = str(values.get("start", ""))
	var entries: Variant = values.get("levels")
	if typeof(entries) != TYPE_DICTIONARY:
		errors.append("levels must be an object")
		return
	var by_id: Dictionary = entries
	for key: Variant in by_id.keys():
		var id := str(key)
		if typeof(by_id[key]) != TYPE_DICTIONARY:
			errors.append("%s must be an object" % id)
			continue
		levels[id] = _entry(id, by_id[key])
	if not levels.has(start):
		errors.append("the start level '%s' is not in the graph" % start)
	for level: LevelInfo in levels.values():
		for next: String in level.exits:
			if not next.is_empty() and next != END and not levels.has(next):
				errors.append("%s: a door leads to '%s', not in the graph" % [level.id, next])


func _entry(id: String, values: Dictionary) -> LevelInfo:
	var level := LevelInfo.new()
	level.id = id
	level.name = str(values.get("name", id))
	level.in_adventure = values.get("in_adventure") == true
	var exits: Variant = values.get("exits", [])
	if typeof(exits) == TYPE_ARRAY:
		for next: Variant in exits:
			level.exits.append("" if next == null else str(next))
	else:
		errors.append("%s: exits must be a list" % id)
	level.base_xp = _whole(values.get("base_xp"), "%s: base_xp" % id)
	level.target_ticks = _whole(values.get("target_ticks"), "%s: target_ticks" % id)
	var difficulty: Variant = values.get("difficulty")
	match typeof(difficulty):
		TYPE_INT, TYPE_FLOAT:
			var number: float = difficulty
			level.difficulty = roundi(number * 100)
		TYPE_NIL:
			pass
		_:
			errors.append("%s: difficulty must be a number" % id)
	var scored := level.difficulty > 0 and level.base_xp > 0 and level.target_ticks > 0
	if level.in_adventure and not scored:
		errors.append("%s: an adventure level needs difficulty, base_xp and target_ticks" % id)
	return level


## `value` as a whole number; null (a level outside the adventure) is 0.
func _whole(value: Variant, what: String) -> int:
	match typeof(value):
		TYPE_INT:
			var number: int = value
			return number
		TYPE_NIL:
			return 0
	errors.append("%s must be a whole number, got %s" % [what, str(value)])
	return 0
