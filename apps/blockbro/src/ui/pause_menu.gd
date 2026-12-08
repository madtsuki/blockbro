class_name PauseMenu
extends CanvasLayer
## Shown over a paused level: resume, restart the level, change the options, or leave the run for
## the main menu. Shows the build version, so a bug report from a screenshot says which build it
## was. Runs while the tree is paused; the pause action (Esc, Start) resumes.

signal resumed
signal restart_pressed
signal menu_pressed

const LAYER := 20

var resume_button: Button
var options_button: Button
var version_label: Label
## The options over this menu, or null.
var options: OptionsScreen

var _root := Control.new()


func _init(level_name: String = "") -> void:
	name = "PauseMenu"
	layer = LAYER
	process_mode = Node.PROCESS_MODE_ALWAYS
	_root.theme = Brand.theme()
	_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(_root)
	var dim := ColorRect.new()
	dim.color = Color(Brand.colour("palette.ink"), 0.6)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_root.add_child(dim)
	var column := UiKit.card(_root)
	column.add_child(UiKit.heading("Paused"))
	if not level_name.is_empty():
		column.add_child(UiKit.label(level_name))
	resume_button = UiKit.button("Resume", resumed.emit)
	column.add_child(resume_button)
	column.add_child(UiKit.button("Restart level", restart_pressed.emit))
	options_button = UiKit.button("Options", open_options)
	column.add_child(options_button)
	column.add_child(UiKit.button("Main menu", menu_pressed.emit))
	version_label = UiKit.label(PauseMenu.version_text())
	version_label.theme_type_variation = &"CaptionLabel"
	column.add_child(version_label)


func _ready() -> void:
	resume_button.grab_focus()


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed(InputActions.PAUSE) and not event.is_echo():
		get_viewport().set_input_as_handled()
		resumed.emit()


func open_options() -> void:
	if options != null:
		return
	options = OptionsScreen.new(true)
	options.back_pressed.connect(close_options)
	_root.add_child(options)


func close_options() -> void:
	if options == null:
		return
	_root.remove_child(options)
	options.queue_free()
	options = null
	options_button.grab_focus()


static func version_text() -> String:
	return "BlockBro %s" % ProjectSettings.get_setting("application/config/version")
