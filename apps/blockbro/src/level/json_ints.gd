class_name JsonInts
## Godot reads every JSON number as a float. The sim writes only ints, so data read back from JSON
## (tuning, run logs) turns whole-number floats into ints here, before it reaches the sim.


## Parses JSON text. Returns `{ "value": parsed }`, or `{ "error": message }` when it is not JSON.
static func parse(text: String) -> Dictionary:
	var json := JSON.new()
	if json.parse(text) != OK:
		return { "error": "line %d: %s" % [json.get_error_line(), json.get_error_message()] }
	return { "value": normalize(json.data) }


## `value` with every whole-number float, at any depth, turned into an int. Other floats stay
## floats, so callers can reject them.
static func normalize(value: Variant) -> Variant:
	match typeof(value):
		TYPE_FLOAT:
			var number: float = value
			if is_finite(number) and number == float(int(number)):
				return int(number)
			return number
		TYPE_DICTIONARY:
			var source: Dictionary = value
			var result := { }
			for key: Variant in source.keys():
				result[key] = normalize(source[key])
			return result
		TYPE_ARRAY:
			var source: Array = value
			var result := []
			for item: Variant in source:
				result.append(normalize(item))
			return result
	return value
