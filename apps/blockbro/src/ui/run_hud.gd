class_name RunHud
extends CanvasLayer
## The adventure run's clock over a level: the level's name and time on the left, the run's total
## on the right. Times are the sim's ticks, so they match the results screen. A tip (Tips) shows
## under them, in the middle.

const LAYER := 10
const TIP_WIDTH := 720

var level_label := Label.new()
var total_label := Label.new()
var tip_label := Label.new()


func _init() -> void:
	name = "RunHud"
	layer = LAYER
	var root := Control.new()
	root.theme = Brand.theme()
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(root)
	var margin := Brand.number("space.4")
	for line: Label in [level_label, total_label, tip_label]:
		line.add_theme_constant_override("outline_size", Brand.number("border.chunky") * 2)
		line.add_theme_color_override("font_outline_color", Brand.colour("palette.ink"))
		line.add_theme_color_override("font_color", Brand.colour("palette.cream"))
		root.add_child(line)
	var fit := Control.PRESET_MODE_MINSIZE
	level_label.set_anchors_and_offsets_preset(Control.PRESET_TOP_LEFT, fit, margin)
	total_label.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT, fit, margin)
	total_label.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	tip_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	tip_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	tip_label.custom_minimum_size.x = TIP_WIDTH
	tip_label.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP, fit, margin * 4)
	tip_label.grow_horizontal = Control.GROW_DIRECTION_BOTH
	tip_label.visible = false


## `run_ticks` is the whole run so far, the level being played included.
func show_times(level_name: String, level_ticks: int, run_ticks: int) -> void:
	level_label.text = "%s  %s" % [level_name, UiKit.clock(level_ticks)]
	total_label.text = "Run %s" % UiKit.clock(run_ticks)


## A practice race (GDD §9d): the level's clock, and the run being raced instead of a run total.
func show_race(level_name: String, level_ticks: int, against: String) -> void:
	level_label.text = "%s  %s" % [level_name, UiKit.clock(level_ticks)]
	total_label.text = against


## Shows `text` as the tip, or hides the tip when it is "".
func show_tip(text: String) -> void:
	tip_label.text = text
	tip_label.visible = not text.is_empty()
