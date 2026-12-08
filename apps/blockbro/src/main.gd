extends Control
## Entry scene. A placeholder until the game flow lands (docs/MIGRATION.md, phase 5).
##
## On the web, `?spike` in the page URL runs the determinism check on the run log the page put in
## `window.blockbroSpikeLog`, and leaves the result in `window.blockbroSpikeResult`
## (apps/blockbro/e2e/determinism.spec.ts).

# A string, not a boolean: the bridge hands a JS `true` back as the int 1.
const WANTS_SPIKE_JS := "new URLSearchParams(window.location.search).has('spike') ? 'yes' : 'no'"
const SPIKE_LOG_JS := "window.blockbroSpikeLog || ''"

@onready var _version_label: Label = %VersionLabel


func _ready() -> void:
	_version_label.text = "BlockBro %s" % ProjectSettings.get_setting("application/config/version")
	if OS.has_feature("web") and str(JavaScriptBridge.eval(WANTS_SPIKE_JS, true)) == "yes":
		_run_spike.call_deferred()


func _run_spike() -> void:
	var text := str(JavaScriptBridge.eval(SPIKE_LOG_JS, true))
	print("spike log: %d bytes" % text.length())
	var result := DeterminismCheck.run(text)
	var json := JSON.stringify(result)
	print("determinism spike: ", json)
	_version_label.text = "spike: %s" % ("ok" if result["ok"] else "failed")
	JavaScriptBridge.eval("window.blockbroSpikeResult = %s;" % json, true)
