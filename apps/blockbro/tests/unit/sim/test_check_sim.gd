extends GutTest
## The sim guard catches banned APIs, ignores comments and strings, and passes on src/sim/.

const CheckSim := preload("res://tools/check_sim.gd")

var _bases := PackedStringArray(["RefCounted", "SimPlayer"])


func test_sim_folder_is_clean() -> void:
	var problems := CheckSim.scan_dir(CheckSim.SIM_DIR)
	assert_eq(problems.size(), 0, str(problems))
	assert_gt(CheckSim.gd_files(CheckSim.SIM_DIR).size(), 5)


func test_flags_floats_and_engine_apis() -> void:
	var lines := PackedStringArray(
		[
			"var v := Vector2(1, 2)",
			"var f: float = 0.5",
			"var t := Time.get_ticks_msec()",
		],
	)
	var problems := CheckSim.scan_source("\n".join(lines), "x.gd", _bases)
	assert_eq(problems.size(), 4, str(problems))


func test_ignores_comments_and_strings() -> void:
	var lines := PackedStringArray(["# Vector2 and float", "var s := \"Input 1.5\" # randi()"])
	assert_eq(CheckSim.scan_source("\n".join(lines), "x.gd", _bases).size(), 0)


func test_allows_integer_math() -> void:
	var lines := PackedStringArray(
		[
			"var v := Vector2i(1, 2)",
			"var q := mini(absi(-1), 0xFF)",
			"var d := Fixed.div_floor(1, 2)",
		],
	)
	assert_eq(CheckSim.scan_source("\n".join(lines), "x.gd", _bases).size(), 0)


func test_classes_extend_refcounted_or_a_sim_class() -> void:
	assert_eq(CheckSim.scan_source("extends Node", "x.gd", _bases).size(), 1)
	assert_eq(CheckSim.scan_source("extends RefCounted", "x.gd", _bases).size(), 0)
	assert_eq(CheckSim.scan_source("extends SimPlayer", "x.gd", _bases).size(), 0)
