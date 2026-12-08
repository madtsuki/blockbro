class_name TuningFile
## Reads data/tuning.json into a Tuning. File access and JSON parsing live here, outside src/sim/,
## because the sim reads no files (.agents/rules/sim.md).

const DEFAULT_PATH := "res://data/tuning.json"


## Reads a tuning file. Check `is_valid()` on the result; its `errors` say what is wrong.
static func read(path: String = DEFAULT_PATH) -> Tuning:
	if not FileAccess.file_exists(path):
		return _failed("%s not found" % path)
	return parse(FileAccess.get_file_as_string(path))


## Parses tuning JSON. Every value must be a whole number.
static func parse(text: String) -> Tuning:
	var parsed := JsonInts.parse(text)
	if parsed.has("error"):
		return _failed(str(parsed["error"]))
	if typeof(parsed["value"]) != TYPE_DICTIONARY:
		return _failed("tuning must be a JSON object")
	var source: Dictionary = parsed["value"]
	var values := { }
	var problems: Array[String] = []
	for key: Variant in source.keys():
		if str(key).begins_with("_"):
			continue
		if typeof(source[key]) == TYPE_INT:
			values[key] = source[key]
		else:
			problems.append("%s must be a whole number" % key)
	var tuning := Tuning.from_dict(values)
	tuning.errors.append_array(problems)
	return tuning


static func _failed(message: String) -> Tuning:
	var tuning := Tuning.new()
	tuning.errors.append(message)
	return tuning
