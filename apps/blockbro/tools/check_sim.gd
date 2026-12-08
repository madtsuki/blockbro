extends SceneTree
## Fails when src/sim/ uses an API the sim must not use (.agents/rules/sim.md, "Banned").
## Run: pnpm --filter @blockbro/game check:sim
##
## A line-based scan, not a parser: comments and string literals are removed first, then each line
## is searched for banned words and float literals. Unordered Dictionary iteration cannot be seen
## this way and is left to review.

const SIM_DIR := "res://src/sim/"
const BANNED := [
	{
		"why": "the sim runs without a scene tree: extend RefCounted and return events",
		"words": [
			"Node",
			"Node2D",
			"Node3D",
			"CanvasItem",
			"Control",
			"SceneTree",
			"get_tree",
			"get_node",
			"get_parent",
			"add_child",
			"signal",
			"emit_signal",
			"connect",
			"call_deferred",
			"await",
		],
	},
	{
		"why": "engine physics is not deterministic across platforms: use TileCollision",
		"words": [
			"PhysicsServer2D",
			"PhysicsServer3D",
			"PhysicsBody2D",
			"PhysicsDirectSpaceState2D",
			"CharacterBody2D",
			"RigidBody2D",
			"StaticBody2D",
			"AnimatableBody2D",
			"Area2D",
			"CollisionShape2D",
			"move_and_slide",
			"move_and_collide",
		],
	},
	{
		"why": "floats can differ between native and web builds: use int sub-pixels and Fixed",
		"words": [
			"float",
			"Vector2",
			"Vector3",
			"Vector4",
			"Rect2",
			"Transform2D",
			"Transform3D",
			"Basis",
			"Quaternion",
			"Color",
			"sin",
			"cos",
			"tan",
			"asin",
			"acos",
			"atan",
			"atan2",
			"sqrt",
			"pow",
			"exp",
			"log",
			"lerp",
			"lerpf",
			"lerp_angle",
			"inverse_lerp",
			"remap",
			"smoothstep",
			"move_toward",
			"snapped",
			"fmod",
			"fposmod",
			"floor",
			"ceil",
			"round",
			"floorf",
			"ceilf",
			"roundf",
			"floori",
			"ceili",
			"roundi",
			"absf",
			"signf",
			"clampf",
			"minf",
			"maxf",
			"abs",
			"sign",
			"clamp",
			"min",
			"max",
			"is_equal_approx",
			"is_zero_approx",
			"deg_to_rad",
			"rad_to_deg",
			"PI",
			"TAU",
			"INF",
			"NAN",
		],
	},
	{
		"why": "global or unseeded randomness: use the RNG in SimState",
		"words": [
			"randi",
			"randf",
			"randi_range",
			"randf_range",
			"randfn",
			"randomize",
			"RandomNumberGenerator",
		],
	},
	{
		"why": "the clock is not part of the rules: use SimState.tick",
		"words": ["Time", "OS", "Engine", "delta", "_process", "_physics_process"],
	},
	{
		"why": "devices are outside the sim: use the input mask passed to step",
		"words": ["Input", "InputEvent", "InputMap", "_input", "_unhandled_input"],
	},
	{
		"why": "hidden inputs: everything reaches the sim through SimWorld, Tuning and the mask",
		"words": [
			"load",
			"preload",
			"ResourceLoader",
			"ResourceSaver",
			"FileAccess",
			"DirAccess",
			"ConfigFile",
			"HTTPRequest",
			"HTTPClient",
			"Thread",
			"Mutex",
			"Semaphore",
			"WorkerThreadPool",
		],
	},
]
const FLOAT_LITERAL := "(?<![\\w.])\\d[\\d_]*(\\.\\d|e[+-]?\\d)"
const GLOBAL_SEED := "(?<![\\w.])seed\\s*\\("
const STRING_LITERAL := "\"(?:[^\"\\\\]|\\\\.)*\"|'(?:[^'\\\\]|\\\\.)*'"
const EXTENDS := "^\\s*extends\\s+(\\w+)"
const CLASS_NAME := "(?m)^class_name\\s+(\\w+)"


func _init() -> void:
	var problems := scan_dir(SIM_DIR)
	for problem: String in problems:
		printerr(problem)
	if problems.is_empty():
		print("check_sim: no banned APIs in %s" % SIM_DIR)
	quit(0 if problems.is_empty() else 1)


## Problems in every .gd file under `dir_path`. A sim class may extend RefCounted or another class
## declared in that folder.
static func scan_dir(dir_path: String) -> Array[String]:
	var paths := gd_files(dir_path)
	var bases: PackedStringArray = ["RefCounted"]
	var class_name_re := RegEx.create_from_string(CLASS_NAME)
	for path: String in paths:
		var found := class_name_re.search(FileAccess.get_file_as_string(path))
		if found != null:
			bases.append(found.get_string(1))
	var problems: Array[String] = []
	for path: String in paths:
		problems.append_array(scan_source(FileAccess.get_file_as_string(path), path, bases))
	return problems


## Problems in one file's source, as `path:line: message`.
static func scan_source(source: String, path: String, bases: PackedStringArray) -> Array[String]:
	var rules := _rules()
	var extends_re := RegEx.create_from_string(EXTENDS)
	var problems: Array[String] = []
	var lines := source.split("\n")
	for i: int in lines.size():
		var code := strip_line(lines[i])
		var where := "%s:%d" % [path, i + 1]
		var base := extends_re.search(code)
		if base != null and not bases.has(base.get_string(1)):
			problems.append(
				"%s: extends %s; sim classes extend RefCounted" % [where, base.get_string(1)],
			)
			continue
		for rule: Array in rules:
			var regex: RegEx = rule[0]
			var why: String = rule[1]
			for found: RegExMatch in regex.search_all(code):
				problems.append("%s: '%s': %s" % [where, found.get_string(), why])
	return problems


## The code part of a line: string literals emptied, comment removed.
static func strip_line(line: String) -> String:
	var code := RegEx.create_from_string(STRING_LITERAL).sub(line, "\"\"", true)
	var comment_at := code.find("#")
	if comment_at >= 0:
		code = code.left(comment_at)
	return code


## Every .gd file under `dir_path`, sorted, subfolders included.
static func gd_files(dir_path: String) -> PackedStringArray:
	var paths: PackedStringArray = []
	var base := dir_path.trim_suffix("/")
	for file: String in DirAccess.get_files_at(base):
		if file.ends_with(".gd"):
			paths.append("%s/%s" % [base, file])
	for folder: String in DirAccess.get_directories_at(base):
		paths.append_array(gd_files("%s/%s" % [base, folder]))
	paths.sort()
	return paths


## Compiled [regex, reason] pairs.
static func _rules() -> Array[Array]:
	var rules: Array[Array] = []
	for group: Dictionary in BANNED:
		var words: Array = group["words"]
		var pattern := "\\b(?:%s)\\b" % "|".join(PackedStringArray(words))
		rules.append([RegEx.create_from_string(pattern), group["why"]])
	rules.append([RegEx.create_from_string(FLOAT_LITERAL), "float literal: use ints"])
	rules.append([RegEx.create_from_string(GLOBAL_SEED), "global RNG seed: use SimRng"])
	return rules
