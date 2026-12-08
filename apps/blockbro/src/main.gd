extends Control
## Entry scene: opens the main menu (the `Game` autoload runs the flow from there), with the build
## version in a corner.
##
## On the web, `?spike` in the page URL runs the determinism check on the run log the page put in
## `window.blockbroSpikeLog`, and leaves the result in `window.blockbroSpikeResult`
## (apps/blockbro/e2e/determinism.spec.ts) instead of playing. The verifier build, or `--verify`
## after `--`, checks one uploaded run log, prints the verdict and quits (VerifyCommand).

# A string, not a boolean: the bridge hands a JS `true` back as the int 1.
const WANTS_SPIKE_JS := "new URLSearchParams(window.location.search).has('spike') ? 'yes' : 'no'"
const SPIKE_LOG_JS := "window.blockbroSpikeLog || ''"

@onready var _version_label: Label = %VersionLabel


func _ready() -> void:
	var args := OS.get_cmdline_user_args()
	if VerifyCommand.wanted(args):
		print(VerifyCommand.VERDICT_PREFIX, JSON.stringify(VerifyCommand.run(args)))
		get_tree().quit()
		return
	_version_label.text = "BlockBro %s" % ProjectSettings.get_setting("application/config/version")
	if OS.has_feature("web") and str(JavaScriptBridge.eval(WANTS_SPIKE_JS, true)) == "yes":
		_run_spike.call_deferred()
		return
	var corner := Control.PRESET_BOTTOM_LEFT
	_version_label.set_anchors_and_offsets_preset(corner, Control.PRESET_MODE_MINSIZE, 8)
	_version_label.modulate.a = 0.6
	_version_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	Game.open_menu()


func _run_spike() -> void:
	var text := str(JavaScriptBridge.eval(SPIKE_LOG_JS, true))
	print("spike log: %d bytes" % text.length())
	var result := DeterminismCheck.run(text)
	var json := JSON.stringify(result)
	print("determinism spike: ", json)
	_version_label.text = "spike: %s" % ("ok" if result["ok"] else "failed")
	JavaScriptBridge.eval("window.blockbroSpikeResult = %s;" % json, true)
