class_name RunLog
## A level run as data (AGENTS.md §4). The header says what the run was played with; then come
## input changes, events, state hashes and markers in tick order; then the end. The inputs alone
## reproduce the run. Events are for reading; hashes are for checking a replay.
##
## Saved as NDJSON, one record per line, each with a `type`: header, input, ev, hash, marker, end.
## Logs carry no names or personal data.

const FORMAT := 1
## A hash record is written whenever the tick count reaches a multiple of this.
const HASH_EVERY := 60
const RESULT_OPEN := "open"
const RESULT_CLEARED := "cleared"
const RESULT_QUIT := "quit"
const MARKER_REPORT := "report"
const MARKER_RESTART := "restart"
const MARKER_BOOKMARK := "bookmark"
const RECORD_TYPES := ["input", "ev", "hash", "marker"]

## `{ "type": "header", "format", "game_version", "commit", "sim_version", "tuning_hash", "level",
## "level_hash", "seed", "platform" }`
var header := { }
## Every record between the header and the end, in tick order. Each has `type` and `tick`:
## input `mask`; ev `name`, `data`; hash `hash`; marker `kind`, `note`.
var records: Array[Dictionary] = []
## Ticks played.
var length := 0
var result := RESULT_OPEN
## State hash after `length` ticks; empty until the recorder fills it.
var final_hash := ""
## Why the text could not be read. Empty when valid.
var errors: Array[String] = []


## A new log for a run of `level_id`, before its first tick.
static func create(level_id: String, world: SimWorld, tuning: Tuning, run_seed: int) -> RunLog:
	var run_log := RunLog.new()
	run_log.header = {
		"type": "header",
		"format": FORMAT,
		"game_version": str(ProjectSettings.get_setting("application/config/version")),
		"commit": "dev",
		"sim_version": SimConst.VERSION,
		"tuning_hash": tuning.tuning_hash(),
		"level": level_id,
		"level_hash": world.content_hash(),
		"seed": run_seed,
		"platform": OS.get_name(),
	}
	return run_log


func is_valid() -> bool:
	return errors.is_empty()


func level_id() -> String:
	return str(header.get("level", ""))


func run_seed() -> int:
	return int(header.get("seed", 0))


## The input mask held on each tick, `length` entries.
func mask_per_tick() -> PackedInt32Array:
	var masks := PackedInt32Array()
	masks.resize(length)
	var mask := 0
	var tick := 0
	for record: Dictionary in records:
		if record["type"] != "input":
			continue
		var change_tick: int = mini(int(record["tick"]), length)
		while tick < change_tick:
			masks[tick] = mask
			tick += 1
		mask = int(record["mask"])
	while tick < length:
		masks[tick] = mask
		tick += 1
	return masks


## The mask held after the last recorded change.
func last_mask() -> int:
	for i: int in range(records.size() - 1, -1, -1):
		if records[i]["type"] == "input":
			return int(records[i]["mask"])
	return 0


## Recorded state hashes by tick, the final hash included.
func hashes() -> Dictionary:
	var by_tick := { }
	for record: Dictionary in records:
		if record["type"] == "hash":
			by_tick[int(record["tick"])] = str(record["hash"])
	if not final_hash.is_empty():
		by_tick[length] = final_hash
	return by_tick


## The first `tick` ticks of this run, open, as a new log.
func truncated(tick: int) -> RunLog:
	var cut := RunLog.new()
	cut.header = header.duplicate(true)
	cut.length = clampi(tick, 0, length)
	for record: Dictionary in records:
		var record_tick: int = record["tick"]
		if record_tick < cut.length or (record_tick == cut.length and record["type"] == "hash"):
			cut.records.append(record.duplicate(true))
	return cut


func to_ndjson() -> String:
	var lines: PackedStringArray = [JSON.stringify(header, "", false)]
	for record: Dictionary in records:
		lines.append(JSON.stringify(record, "", false))
	var end := { "type": "end", "tick": length, "result": result, "hash": final_hash }
	lines.append(JSON.stringify(end, "", false))
	return "\n".join(lines) + "\n"


## Reads NDJSON text. Check `is_valid()` on the result.
static func from_ndjson(text: String) -> RunLog:
	var run_log := RunLog.new()
	var last_tick := 0
	var ended := false
	var lines := text.split("\n")
	for i: int in lines.size():
		var line := lines[i].strip_edges()
		if line.is_empty():
			continue
		var where := "line %d" % (i + 1)
		var parsed := JsonInts.parse(line)
		if parsed.has("error") or typeof(parsed.get("value")) != TYPE_DICTIONARY:
			run_log.errors.append("%s: not a JSON object" % where)
			continue
		var record: Dictionary = parsed["value"]
		var type := str(record.get("type", ""))
		if run_log.header.is_empty():
			if type != "header" or int(record.get("format", 0)) != FORMAT:
				run_log.errors.append("%s: expected a format %d header" % [where, FORMAT])
				return run_log
			run_log.header = record
			continue
		if ended:
			run_log.errors.append("%s: record after the end" % where)
			continue
		if typeof(record.get("tick")) != TYPE_INT or int(record["tick"]) < last_tick:
			run_log.errors.append("%s: tick missing or out of order" % where)
			continue
		last_tick = record["tick"]
		if type == "end":
			run_log.length = last_tick
			run_log.result = str(record.get("result", RESULT_OPEN))
			run_log.final_hash = str(record.get("hash", ""))
			ended = true
		elif RECORD_TYPES.has(type):
			run_log.records.append(record)
		else:
			run_log.errors.append("%s: unknown record type '%s'" % [where, type])
	if run_log.header.is_empty():
		run_log.errors.append("no header")
	elif not ended:
		run_log.length = last_tick
	return run_log
