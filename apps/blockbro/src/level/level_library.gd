class_name LevelLibrary
## Finds levels by id. A level is a JSON file in res://levels/<id>.json (docs/LEVEL_FORMAT.md):
## terrain as ASCII rows plus the entities placed in it, in pixels.

const LEVEL_DIR := "res://levels"
const EXTENSION := "json"


static func path_for(id: String) -> String:
	return "%s/%s.%s" % [LEVEL_DIR, id, EXTENSION]


static func has_level(id: String) -> bool:
	return id.is_valid_filename() and FileAccess.file_exists(path_for(id))


## Every level id, sorted.
static func ids() -> PackedStringArray:
	var found: PackedStringArray = []
	for file: String in DirAccess.get_files_at(LEVEL_DIR):
		if file.get_extension() == EXTENSION:
			found.append(file.get_basename())
	found.sort()
	return found


## The level as a SimWorld. Check `is_valid()`; `errors` says what is wrong.
static func load_world(id: String) -> SimWorld:
	if not has_level(id):
		return _failed("no level %s (levels: %s)" % [id, ", ".join(ids())])
	var parsed := JsonInts.parse(FileAccess.get_file_as_string(path_for(id)))
	if parsed.has("error"):
		return _failed("%s: %s" % [path_for(id), parsed["error"]])
	if typeof(parsed["value"]) != TYPE_DICTIONARY:
		return _failed("%s: not a JSON object" % path_for(id))
	var world := SimWorld.from_level(parsed["value"])
	for i: int in world.errors.size():
		world.errors[i] = "%s: %s" % [id, world.errors[i]]
	return world


static func _failed(message: String) -> SimWorld:
	var world := SimWorld.new()
	world.errors.append(message)
	return world
