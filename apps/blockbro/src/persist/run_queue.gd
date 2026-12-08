class_name RunQueue
## Adventure runs waiting to reach the server, kept on the device so nothing is lost offline (GDD
## §13). Each run has a local key, the server's adventure id once it has one, and its cleared
## levels in order, each with its run log. The Api autoload sends them in order; a run leaves the
## queue once it is finished and sent, or abandoned and closed on the server.

const PATH := "user://run_queue.json"

## Each run: `key`, `server_id` ("" until started on the server), `uploads` (each `level`, `exit`,
## `ticks`, `log`), `finished` (reached the end) and `abandoned` (left before the end).
var runs: Array[Dictionary] = []
var path := PATH

var _next_key := 1


func _init(p_path: String = PATH) -> void:
	path = p_path


func read() -> void:
	runs.clear()
	if not FileAccess.file_exists(path):
		return
	var parsed := JsonInts.parse(FileAccess.get_file_as_string(path))
	if parsed.has("error") or typeof(parsed["value"]) != TYPE_DICTIONARY:
		push_warning("%s is not a run queue; starting a new one" % path)
		return
	var values: Dictionary = parsed["value"]
	var next: Variant = values.get("next_key", 1)
	if typeof(next) == TYPE_INT:
		var number: int = next
		_next_key = maxi(1, number)
	var saved: Variant = values.get("runs", [])
	if typeof(saved) != TYPE_ARRAY:
		return
	for run: Variant in saved:
		if typeof(run) == TYPE_DICTIONARY and (run as Dictionary).has("key"):
			runs.append(run)


func save() -> void:
	var file := FileAccess.open(path, FileAccess.WRITE)
	if file == null:
		push_warning("could not save %s: %s" % [path, error_string(FileAccess.get_open_error())])
		return
	file.store_string(JSON.stringify({ "next_key": _next_key, "runs": runs }))
	file.close()


## Starts a new run and returns its key. Runs still open from before (the game was closed mid-run)
## are abandoned.
func begin_run() -> String:
	for run: Dictionary in runs:
		if not run["finished"]:
			run["abandoned"] = true
	var key := "run-%d" % _next_key
	_next_key += 1
	var run := { "key": key, "server_id": "", "uploads": [], "finished": false }
	run["abandoned"] = false
	runs.append(run)
	save()
	return key


## Queues a cleared level of run `key`, unless the run was given up.
func add(key: String, level: String, exit: int, ticks: int, log_text: String) -> void:
	var run := find(key)
	if run.is_empty() or run["abandoned"]:
		return
	var uploads: Array = run["uploads"]
	uploads.append({ "level": level, "exit": exit, "ticks": ticks, "log": log_text })
	save()


## Run `key` reached the end: it leaves the queue once its uploads are sent.
func finish(key: String) -> void:
	_change(key, "finished", true)


## Run `key` was left before the end: the server's copy is closed, then it leaves the queue.
func abandon(key: String) -> void:
	_change(key, "abandoned", true)


func set_server_id(key: String, id: String) -> void:
	_change(key, "server_id", id)


## The first thing to send: `{ "run": run, "upload": upload }` for a cleared level (an abandoned
## run's cleared levels still count on the level boards), `{ "run": run }` for an abandoned run to
## close on the server, or {} when there is nothing to send. Runs with nothing left to do leave the
## queue.
func next() -> Dictionary:
	var index := 0
	while index < runs.size():
		var run := runs[index]
		var uploads: Array = run["uploads"]
		if not uploads.is_empty():
			return { "run": run, "upload": uploads[0] }
		var closed: bool = run["abandoned"] and not str(run["server_id"]).is_empty()
		if closed:
			return { "run": run }
		if run["finished"] or run["abandoned"]:
			runs.remove_at(index)
			save()
			continue
		index += 1
	return { }


## The first upload of run `key` reached the server (or was refused for good): drop it.
func sent(key: String) -> void:
	var run := find(key)
	if run.is_empty():
		return
	var uploads: Array = run["uploads"]
	if not uploads.is_empty():
		uploads.remove_at(0)
	save()


## The server refused an upload of run `key`. The levels after it cannot follow it, so they are
## dropped and the run is closed on the server.
func give_up(key: String) -> void:
	var run := find(key)
	if run.is_empty():
		return
	var uploads: Array = run["uploads"]
	uploads.clear()
	run["abandoned"] = true
	save()


## Run `key` is done with, whatever is left in it.
func remove(key: String) -> void:
	for index: int in runs.size():
		if runs[index]["key"] == key:
			runs.remove_at(index)
			save()
			return


func find(key: String) -> Dictionary:
	for run: Dictionary in runs:
		if run["key"] == key:
			return run
	return { }


## Cleared levels not yet sent.
func pending() -> int:
	var count := 0
	for run: Dictionary in runs:
		var uploads: Array = run["uploads"]
		count += uploads.size()
	return count


## The server ids of the runs in the queue.
func server_ids() -> Array[String]:
	var ids: Array[String] = []
	for run: Dictionary in runs:
		if not str(run["server_id"]).is_empty():
			ids.append(str(run["server_id"]))
	return ids


func _change(key: String, field: String, value: Variant) -> void:
	var run := find(key)
	if run.is_empty():
		return
	run[field] = value
	save()
