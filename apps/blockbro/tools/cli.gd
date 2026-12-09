extends SceneTree
## The agent CLI (AGENTS.md §5): play, observe and replay runs from the command line.
##
## godot --headless --path apps/blockbro --script res://tools/cli.gd -- <verb> [options]
## or, from the repo root: pnpm -s game:cli <verb> [options]
##
## The session is a run log on disk: --log, by default user://cli/session.ndjson. Each call
## replays it, does its verb and saves it, so calls chain like moves in a game. Output is one JSON
## object, or text for `observe --format ascii` and `help`. Exit code 0 on success, 1 when a replay
## does not match its log, 2 on a usage error.

const DEFAULT_LOG := "user://cli/session.ndjson"
const MASK_NAMES := {
	"LEFT": SimConst.LEFT,
	"RIGHT": SimConst.RIGHT,
	"UP": SimConst.UP,
	"DOWN": SimConst.DOWN,
	"JUMP": SimConst.JUMP,
	"ACT": SimConst.ACT,
	"REPORT": SimConst.REPORT,
}
## What `step --random` picks from.
const RANDOM_MASKS := [
	0,
	SimConst.LEFT,
	SimConst.RIGHT,
	SimConst.JUMP,
	SimConst.LEFT | SimConst.JUMP,
	SimConst.RIGHT | SimConst.JUMP,
	SimConst.ACT,
	SimConst.RIGHT | SimConst.ACT,
	SimConst.LEFT | SimConst.JUMP | SimConst.ACT,
]
## ASCII observation window, in tiles, centred on the player; keeps the output under about 3 KB.
const VIEW_COLS := 48
const VIEW_ROWS := 24
const USAGE := """usage: cli.gd -- <verb> [options]   (every verb takes --log <path>)
  level new --level <id> [--seed <n>]  start a run on levels/<id>.json
  step [--ticks <n>] [--inputs <spec>] advance, holding the current mask or following <spec>
  step --ticks <n> --random <seed>     advance n ticks of seeded random input
  act --mask <mask> [--ticks <n>]      hold <mask> for n ticks (default 1)
  observe [--format json|ascii]        the current state
  replay load <path>                   make <path> the session and check its hashes
  replay seek <tick> [--truncate]      the state at <tick>; --truncate cuts the session there
  replay diff <a> <b>                  the first tick where two logs' runs differ
A mask is NONE or names joined by +, like RIGHT+JUMP. An input spec is <mask>*<ticks>,...
like RIGHT*30,RIGHT+JUMP*12,NONE*20"""


## The outcome of a CLI call.
class Outcome:
	var code := 0
	var text := ""


	static func json(value: Variant, exit_code: int = 0) -> Outcome:
		var outcome := Outcome.new()
		outcome.code = exit_code
		outcome.text = JSON.stringify(value, "", false)
		return outcome


	static func plain(value: String, exit_code: int = 0) -> Outcome:
		var outcome := Outcome.new()
		outcome.code = exit_code
		outcome.text = value
		return outcome


	static func error(message: String) -> Outcome:
		return json({ "error": message }, 2)


func _init() -> void:
	var outcome := execute(OS.get_cmdline_user_args())
	print(outcome.text)
	quit(outcome.code)


## Runs one CLI call. Tests call this directly.
static func execute(args: PackedStringArray) -> Outcome:
	var words: Array[String] = []
	var options := { }
	var i := 0
	while i < args.size():
		var arg := args[i]
		if arg.begins_with("--"):
			var name := arg.trim_prefix("--")
			var has_value := i + 1 < args.size() and not args[i + 1].begins_with("--")
			options[name] = args[i + 1] if has_value else "true"
			i += 2 if has_value else 1
		else:
			words.append(arg)
			i += 1
	var log_path := str(options.get("log", DEFAULT_LOG))
	var verb := " ".join(PackedStringArray(words.slice(0, 2)))
	if words.size() >= 1 and words[0] in ["step", "act", "observe", "help"]:
		verb = words[0]
	match verb:
		"level new":
			return _level_new(options, log_path)
		"step":
			return _step(options, log_path)
		"act":
			return _act(options, log_path)
		"observe":
			return _observe(options, log_path)
		"replay load":
			return _replay_load(words, log_path)
		"replay seek":
			return _replay_seek(words, options, log_path)
		"replay diff":
			return _replay_diff(words)
		"help", "":
			return Outcome.plain(USAGE)
	return Outcome.error("unknown verb '%s'; run help" % verb)


## A mask from names like `RIGHT+JUMP`, `NONE` or a number; -1 when it cannot be read.
static func parse_mask(text: String) -> int:
	var spec := text.strip_edges().to_upper()
	if spec.is_valid_int():
		return clampi(spec.to_int(), 0, SimConst.ALL_INPUTS)
	if spec == "NONE" or spec.is_empty():
		return 0
	var mask := 0
	for part: String in spec.split("+"):
		if not MASK_NAMES.has(part):
			return -1
		mask |= int(MASK_NAMES[part])
	return mask


## `RIGHT+JUMP` for a mask.
static func mask_text(mask: int) -> String:
	var names: PackedStringArray = []
	for name: String in MASK_NAMES:
		if (mask & int(MASK_NAMES[name])) != 0:
			names.append(name)
	return "NONE" if names.is_empty() else "+".join(names)


## The mask for each tick of an input spec like `RIGHT*30,RIGHT+JUMP*12`; empty when invalid.
static func parse_inputs(spec: String) -> PackedInt32Array:
	var masks := PackedInt32Array()
	for part: String in spec.split(",", false):
		var pieces := part.split("*")
		var mask := parse_mask(pieces[0])
		var count := 1 if pieces.size() == 1 else pieces[1].to_int()
		if mask < 0 or pieces.size() > 2 or count < 1:
			return PackedInt32Array()
		for _n: int in count:
			masks.append(mask)
	return masks


## `ticks` masks of seeded random play: a new mask from RANDOM_MASKS every 8 ticks.
static func random_inputs(input_seed: int, ticks: int) -> PackedInt32Array:
	var masks := PackedInt32Array()
	var rng := SimRng.seed_state(input_seed)
	var mask := 0
	for tick: int in ticks:
		if tick % 8 == 0:
			rng = SimRng.next_state(rng)
			mask = RANDOM_MASKS[SimRng.below(rng, RANDOM_MASKS.size())]
		masks.append(mask)
	return masks


## The current state as a dictionary: tick, hash, held mask, result, player and items in sub-pixels
## and pixels, and the level's doors, buttons, gates (where each is now, in pixels), portals and
## power-ups.
static func observation(recorder: RunRecorder) -> Dictionary:
	var state := recorder.state
	var world := recorder.sim.world
	var player := state.player
	var doors: Array[Dictionary] = []
	for door: SimEntity in world.doors:
		doors.append(door.to_dict())
	var buttons: Array[Dictionary] = []
	for i: int in world.buttons.size():
		var values := world.buttons[i].to_dict()
		values["down"] = state.buttons_down[i]
		buttons.append(values)
	var gates: Array[Dictionary] = []
	for i: int in world.gates.size():
		var values := world.gates[i].to_dict()
		var now := SimSpace.gate_rect(state, world, i).position
		values["px"] = [Fixed.to_px(now.x), Fixed.to_px(now.y)]
		gates.append(values)
	var portals: Array[Dictionary] = []
	for portal: SimEntity in world.portals:
		portals.append(portal.to_dict())
	var powerups: Array[Dictionary] = []
	for i: int in world.powerups.size():
		var values := world.powerups[i].to_dict()
		values["wait"] = state.powerup_wait[i]
		powerups.append(values)
	var items: Array[Dictionary] = []
	for item: SimItem in recorder.state.items:
		var values := item.to_dict()
		values["px"] = [Fixed.to_px(item.x), Fixed.to_px(item.y)]
		items.append(values)
	return {
		"level": recorder.run_log.level_id(),
		"tick": recorder.state.tick,
		"hash": recorder.state.state_hash(),
		"mask": mask_text(recorder.held_mask),
		"player": player.to_dict(),
		"player_px": [Fixed.to_px(player.x), Fixed.to_px(player.y)],
		"items": items,
		"doors": doors,
		"buttons": buttons,
		"gates": gates,
		"portals": portals,
		"powerups": powerups,
		"result": "cleared" if state.result == SimConst.CLEARED else "running",
		"exit": state.exit,
		"level_ticks": state.level_ticks(),
	}


## The level around the player as text: `#` solid, `.` empty, `@` player, `B` block, `K` key,
## `D` door, `O` portal, `_` button, `G` gate, `*` power-up. A carried item is held in the hands,
## under the `@`; the player line names it (`holding b2` for item 2, a block; `k` for a key).
static func ascii(recorder: RunRecorder) -> String:
	var world := recorder.sim.world
	var player := recorder.state.player
	var tuning := recorder.sim.tuning
	var left := Fixed.div_floor(player.x, SimConst.TILE)
	var top := Fixed.div_floor(player.y, SimConst.TILE)
	var width := tuning.player_width_px * SimConst.SUBPIXEL
	var height := tuning.player_height_px * SimConst.SUBPIXEL
	var right := Fixed.div_floor(player.x + width - 1, SimConst.TILE)
	var bottom := Fixed.div_floor(player.y + height - 1, SimConst.TILE)
	var first_col := clampi(left - (VIEW_COLS >> 1), 0, maxi(0, world.width - VIEW_COLS))
	var first_row := clampi(top - (VIEW_ROWS >> 1), 0, maxi(0, world.height - VIEW_ROWS))
	var state := recorder.state
	var footing := "ground" if player.on_ground else "air"
	var px := [
		Fixed.to_px(player.x),
		Fixed.to_px(player.y),
		player.vx,
		player.vy,
		footing,
		_holding(state),
	]
	var mask := mask_text(recorder.held_mask)
	var lines: PackedStringArray = [
		"tick %d  hash %s  mask %s" % [state.tick, state.state_hash(), mask],
		"player px (%d, %d)  v (%d, %d)  %s%s" % px,
	]
	var marks := _marks(recorder)
	for row: int in range(first_row, mini(first_row + VIEW_ROWS, world.height)):
		var line := ""
		for col: int in range(first_col, mini(first_col + VIEW_COLS, world.width)):
			var cell := Vector2i(col, row)
			if col >= left and col <= right and row >= top and row <= bottom:
				line += "@"
			elif marks.has(cell):
				line += str(marks[cell])
			elif world.is_solid(col, row):
				line += "#"
			else:
				line += "."
		lines.append(line)
	return "\n".join(lines)


## `  holding b2` while carrying item 2, a block (`k` for a key); empty with free hands.
static func _holding(state: SimState) -> String:
	var index := state.player.carrying
	if index < 0:
		return ""
	var kind := "k" if state.items[index].kind == SimEntity.KEY else "b"
	return "  holding %s%d" % [kind, index]


## Tiles mapped to their ASCII mark: every tile a door, portal, button or gate covers, then the tile
## each power-up's and item's centre is in. Later marks win a shared tile.
static func _marks(recorder: RunRecorder) -> Dictionary:
	var world := recorder.sim.world
	var state := recorder.state
	var marks := { }
	for door: SimEntity in world.doors:
		_mark_rect(marks, door.rect(), "D")
	for portal: SimEntity in world.portals:
		_mark_rect(marks, portal.rect(), "O")
	for button: SimEntity in world.buttons:
		_mark_rect(marks, button.rect(), "_")
	for i: int in world.gates.size():
		_mark_rect(marks, SimSpace.gate_rect(state, world, i), "G")
	for i: int in world.powerups.size():
		if state.powerup_wait[i] == 0:
			marks[_tile_of(world.powerups[i].rect().get_center())] = "*"
	for item: SimItem in state.items:
		var mark := "K" if item.kind == SimEntity.KEY else "B"
		var centre := Vector2i(item.x + (item.w >> 1), item.y + (item.h >> 1))
		if not item.carried:
			marks[_tile_of(centre)] = mark
	return marks


static func _mark_rect(marks: Dictionary, rect: Rect2i, mark: String) -> void:
	var first := _tile_of(rect.position)
	var last := _tile_of(rect.end - Vector2i.ONE)
	for row: int in range(first.y, last.y + 1):
		for col: int in range(first.x, last.x + 1):
			marks[Vector2i(col, row)] = mark


static func _tile_of(point: Vector2i) -> Vector2i:
	var tile := SimConst.TILE
	return Vector2i(Fixed.div_floor(point.x, tile), Fixed.div_floor(point.y, tile))


static func _level_new(options: Dictionary, log_path: String) -> Outcome:
	var level_id := str(options.get("level", ""))
	var world := LevelLibrary.load_world(level_id)
	if not world.is_valid():
		return Outcome.error("; ".join(PackedStringArray(world.errors)))
	var tuning := TuningFile.read()
	if not tuning.is_valid():
		return Outcome.error("tuning: " + "; ".join(PackedStringArray(tuning.errors)))
	var run_seed := int(str(options.get("seed", "1")))
	var recorder := RunRecorder.start(Sim.new(world, tuning), level_id, run_seed)
	var no_events: Array[SimEvent] = []
	return _save_and_report(recorder, log_path, no_events)


static func _step(options: Dictionary, log_path: String) -> Outcome:
	var session := _open(log_path)
	if session.has("error"):
		return Outcome.error(str(session["error"]))
	var recorder: RunRecorder = session["recorder"]
	var ticks := maxi(1, int(str(options.get("ticks", "1"))))
	var masks := PackedInt32Array()
	if options.has("inputs"):
		masks = parse_inputs(str(options["inputs"]))
		if masks.is_empty():
			return Outcome.error("bad --inputs; expected like RIGHT*30,RIGHT+JUMP*12")
	elif options.has("random"):
		masks = random_inputs(int(str(options["random"])), ticks)
	else:
		for _n: int in ticks:
			masks.append(recorder.held_mask)
	return _play(recorder, masks, log_path)


static func _act(options: Dictionary, log_path: String) -> Outcome:
	var mask := parse_mask(str(options.get("mask", "")))
	if mask < 0 or not options.has("mask"):
		return Outcome.error("act needs --mask, like --mask RIGHT+JUMP")
	var session := _open(log_path)
	if session.has("error"):
		return Outcome.error(str(session["error"]))
	var masks := PackedInt32Array()
	for _n: int in maxi(1, int(options.get("ticks", "1"))):
		masks.append(mask)
	var recorder: RunRecorder = session["recorder"]
	return _play(recorder, masks, log_path)


static func _observe(options: Dictionary, log_path: String) -> Outcome:
	var session := _open(log_path)
	if session.has("error"):
		return Outcome.error(str(session["error"]))
	var recorder: RunRecorder = session["recorder"]
	if str(options.get("format", "json")) == "ascii":
		return Outcome.plain(ascii(recorder))
	return Outcome.json(observation(recorder))


static func _replay_load(words: Array[String], log_path: String) -> Outcome:
	if words.size() < 3:
		return Outcome.error("replay load needs a path")
	var session := _open(words[2], false)
	if session.has("error"):
		return Outcome.error(str(session["error"]))
	var recorder: RunRecorder = session["recorder"]
	var replay: RunReplay = session["replay"]
	var saved := RunLogFile.save(recorder.run_log, log_path)
	if saved != OK:
		return Outcome.error("could not write %s: %s" % [log_path, error_string(saved)])
	var report := {
		"ok": replay.ok(),
		"length": recorder.run_log.length,
		"result": recorder.run_log.result,
		"mismatches": replay.mismatches,
		"warnings": replay.warnings,
		"markers": _markers(recorder.run_log),
		"observation": observation(recorder),
	}
	return Outcome.json(report, 0 if replay.ok() else 1)


static func _replay_seek(words: Array[String], options: Dictionary, log_path: String) -> Outcome:
	var tick_text := words[2] if words.size() >= 3 else str(options.get("tick", ""))
	if not tick_text.is_valid_int():
		return Outcome.error("replay seek needs a tick")
	var session := _open(log_path)
	if session.has("error"):
		return Outcome.error(str(session["error"]))
	var recorder: RunRecorder = session["recorder"]
	var cut := recorder.run_log.truncated(tick_text.to_int())
	var replay := RunReplay.run(cut, recorder.sim)
	var at_tick := RunRecorder.resume(recorder.sim, cut, replay.state)
	if options.has("truncate"):
		var saved := RunLogFile.save(at_tick.snapshot(), log_path)
		if saved != OK:
			return Outcome.error("could not write %s: %s" % [log_path, error_string(saved)])
	return Outcome.json(observation(at_tick))


static func _replay_diff(words: Array[String]) -> Outcome:
	if words.size() < 4:
		return Outcome.error("replay diff needs two paths")
	var a := _open(words[2], false)
	var b := _open(words[3], false)
	for session: Dictionary in [a, b]:
		if session.has("error"):
			return Outcome.error(str(session["error"]))
	var recorder_a: RunRecorder = a["recorder"]
	var recorder_b: RunRecorder = b["recorder"]
	var difference := RunReplay.first_difference(
		recorder_a.run_log,
		recorder_a.sim,
		recorder_b.run_log,
		recorder_b.sim,
	)
	if difference.is_empty():
		return Outcome.json({ "same": true, "length": recorder_a.run_log.length })
	difference["same"] = false
	difference["mask_a"] = mask_text(int(difference["mask_a"]))
	difference["mask_b"] = mask_text(int(difference["mask_b"]))
	return Outcome.json(difference)


## Reads and replays a log. Returns `{ "recorder", "replay" }`, or `{ "error" }` when the log cannot
## be read or, with `must_match`, does not replay to its own hashes.
static func _open(path: String, must_match: bool = true) -> Dictionary:
	var run_log := RunLogFile.read(path)
	if not run_log.is_valid():
		return { "error": "%s: %s" % [path, "; ".join(PackedStringArray(run_log.errors))] }
	var world := LevelLibrary.load_world(run_log.level_id())
	if not world.is_valid():
		return { "error": "; ".join(PackedStringArray(world.errors)) }
	var tuning := TuningFile.read()
	if not tuning.is_valid():
		return { "error": "tuning: " + "; ".join(PackedStringArray(tuning.errors)) }
	var sim := Sim.new(world, tuning)
	var replay := RunReplay.run(run_log, sim)
	if must_match and not replay.ok():
		var first: Dictionary = replay.mismatches[0]
		return { "error": "%s does not replay: hashes differ from tick %d" % [path, first["tick"]] }
	return { "recorder": RunRecorder.resume(sim, run_log, replay.state), "replay": replay }


static func _play(recorder: RunRecorder, masks: PackedInt32Array, log_path: String) -> Outcome:
	var events: Array[SimEvent] = []
	for mask: int in masks:
		events.append_array(recorder.step(mask))
	return _save_and_report(recorder, log_path, events)


static func _save_and_report(
	recorder: RunRecorder,
	log_path: String,
	events: Array[SimEvent],
) -> Outcome:
	var saved := RunLogFile.save(recorder.snapshot(), log_path)
	if saved != OK:
		return Outcome.error("could not write %s: %s" % [log_path, error_string(saved)])
	var event_dicts: Array[Dictionary] = []
	for event: SimEvent in events:
		event_dicts.append(event.to_dict())
	return Outcome.json(
		{
			"log": ProjectSettings.globalize_path(log_path),
			"events": event_dicts,
			"observation": observation(recorder),
		},
	)


static func _markers(run_log: RunLog) -> Array[Dictionary]:
	var found: Array[Dictionary] = []
	for record: Dictionary in run_log.records:
		if record["type"] == "marker":
			found.append(record)
	return found
