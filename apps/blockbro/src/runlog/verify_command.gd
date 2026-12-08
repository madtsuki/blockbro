class_name VerifyCommand
## The verifier build's command line (docs/VERIFY.md): apps/server runs
##
##     blockbro-verifier.x86_64 --headless -- --verify <log> --level <id> --exit <n> --ticks <n>
##
## and reads the verdict from the line starting VERDICT_PREFIX, then JSON, on standard output. The
## same arguments work with the editor's binary and `--path apps/blockbro`.

const FLAG := "--verify"
const VERDICT_PREFIX := "verdict: "


## Whether this run of the game is a verification instead of play.
static func wanted(args: PackedStringArray) -> bool:
	return OS.has_feature("verifier") or args.has(FLAG)


## The verdict for `args`. Wrong arguments or a missing log are the caller's fault, not the run's:
## UNVERIFIABLE, saying what is wrong.
static func run(args: PackedStringArray) -> Dictionary:
	var values := VerifyCommand.parse(args)
	if values.has("error"):
		return RunVerification.unverifiable(str(values["error"]))
	var path := str(values["log"])
	if not FileAccess.file_exists(path):
		return RunVerification.unverifiable("no run log at %s" % path)
	var text := FileAccess.get_file_as_string(path)
	var level := str(values["level"])
	var exit: int = values["exit"]
	var ticks: int = values["ticks"]
	return RunVerification.verify_text(text, level, exit, ticks)


## `{ "log", "level", "exit", "ticks" }` from the arguments, or `{ "error" }`.
static func parse(args: PackedStringArray) -> Dictionary:
	var values := { }
	var names := { FLAG: "log", "--level": "level", "--exit": "exit", "--ticks": "ticks" }
	var index := 0
	while index < args.size():
		var arg := args[index]
		if names.has(arg) and index + 1 < args.size():
			values[names[arg]] = args[index + 1]
			index += 2
		else:
			index += 1
	for key: String in ["log", "level", "exit", "ticks"]:
		if not values.has(key):
			return { "error": "missing %s" % key }
	for key: String in ["exit", "ticks"]:
		var text := str(values[key])
		if not text.is_valid_int() or text.to_int() < 1:
			return { "error": "%s must be a whole number from 1" % key }
		values[key] = text.to_int()
	return values
