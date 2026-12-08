class_name LevelLibrary
## Finds levels by id. Until the Unity level converter lands (docs/MIGRATION.md, phase 3), levels
## are ASCII rooms in res://levels/<id>.txt: SimWorld's format, one row per line, top row first.

const LEVEL_DIR := "res://levels"


static func path_for(id: String) -> String:
	return "%s/%s.txt" % [LEVEL_DIR, id]


static func has_level(id: String) -> bool:
	return id.is_valid_filename() and FileAccess.file_exists(path_for(id))


## Every level id, sorted.
static func ids() -> PackedStringArray:
	var found: PackedStringArray = []
	for file: String in DirAccess.get_files_at(LEVEL_DIR):
		if file.ends_with(".txt"):
			found.append(file.get_basename())
	found.sort()
	return found


## The level as a SimWorld. Check `is_valid()`; `errors` says what is wrong.
static func load_world(id: String) -> SimWorld:
	if not has_level(id):
		var missing := SimWorld.new()
		missing.errors.append("no level %s (levels: %s)" % [id, ", ".join(ids())])
		return missing
	var rows: PackedStringArray = []
	for line: String in FileAccess.get_file_as_string(path_for(id)).split("\n"):
		var row := line.strip_edges()
		if not row.is_empty():
			rows.append(row)
	return SimWorld.from_ascii(rows)
