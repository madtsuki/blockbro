extends Control
## Entry scene. A placeholder until the game flow lands (docs/MIGRATION.md, phase 5).
##
## On the web, `?spike` in the page URL runs the determinism check on the run log the page put in
## `window.blockbroSpikeLog`, and leaves the result in `window.blockbroSpikeResult`
## (apps/blockbro/e2e/determinism.spec.ts).

const WANTS_SPIKE_JS := "new URLSearchParams(window.location.search).has('spike')"
const SPIKE_LOG_JS := "window.blockbroSpikeLog || ''"

@onready var _version_label: Label = %VersionLabel


func _ready() -> void:
	_version_label.text = "BlockBro %s" % ProjectSettings.get_setting("application/config/version")
	print("main ready on %s, web: %s" % [OS.get_name(), OS.has_feature("web")])
	if not OS.has_feature("web"):
		return
	var wants_spike: Variant = JavaScriptBridge.eval(WANTS_SPIKE_JS, true)
	print("spike requested: %s (%s)" % [wants_spike, type_string(typeof(wants_spike))])
	if str(wants_spike) == "true":
		_run_spike.call_deferred()


func _run_spike() -> void:
	var text := str(JavaScriptBridge.eval(SPIKE_LOG_JS, true))
	print("spike log: %d bytes" % text.length())
	var result := DeterminismCheck.run(text)
	var json := JSON.stringify(result)
	print("determinism spike: ", json)
	_version_label.text = "spike: %s" % ("ok" if result["ok"] else "failed")
	JavaScriptBridge.eval("window.blockbroSpikeResult = %s;" % json, true)
