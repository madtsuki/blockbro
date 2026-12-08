class_name RunLogFile
## Saves and reads run logs as .ndjson files.


## Writes `run_log` to `path`, creating its folder. Returns OK or the file error.
static func save(run_log: RunLog, path: String) -> Error:
	var folder := path.get_base_dir()
	if not DirAccess.dir_exists_absolute(folder):
		var made := DirAccess.make_dir_recursive_absolute(folder)
		if made != OK:
			return made
	var file := FileAccess.open(path, FileAccess.WRITE)
	if file == null:
		return FileAccess.get_open_error()
	file.store_string(run_log.to_ndjson())
	file.close()
	return OK


## Reads a log. Check `is_valid()` on the result.
static func read(path: String) -> RunLog:
	if not FileAccess.file_exists(path):
		var missing := RunLog.new()
		missing.errors.append("%s not found" % path)
		return missing
	return RunLog.from_ndjson(FileAccess.get_file_as_string(path))
