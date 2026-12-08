class_name ResultsScreen
extends Control
## The end of an adventure run: each level's door, time and XP, the run's totals, and the XP bar
## filling from what the player had to what they have now.

signal again_pressed
signal menu_pressed

## Seconds the XP bar takes to fill.
const FILL_TIME := 1.2
const TABLE_HEIGHT := 320

var xp_bar := ProgressBar.new()
var level_label: Label
var total_label: Label
var again_button: Button

var _xp_after := 0


func _init(run: AdventureRun, xp_before: int) -> void:
	name = "ResultsScreen"
	_xp_after = xp_before + run.total_xp
	UiKit.screen(self)
	var column := UiKit.card(self)
	column.add_child(UiKit.heading("The End"))
	var scroll := ScrollContainer.new()
	scroll.custom_minimum_size.y = TABLE_HEIGHT
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	column.add_child(scroll)
	var table := GridContainer.new()
	table.columns = 4
	table.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	table.add_theme_constant_override("h_separation", Brand.number("space.8"))
	scroll.add_child(table)
	for cell: String in ["Level", "Door", "Time", "XP"]:
		table.add_child(UiKit.label(cell))
	for done: AdventureRun.ClearedLevel in run.cleared:
		for cell: String in [done.name, str(done.exit), UiKit.clock(done.ticks), "+%d" % done.xp]:
			table.add_child(UiKit.label(cell))
	total_label = UiKit.label("Total %s   +%d XP" % [UiKit.clock(run.total_ticks), run.total_xp])
	column.add_child(total_label)
	var level := Xp.level_for(_xp_after)
	level_label = UiKit.label("Player level %d" % level)
	column.add_child(level_label)
	xp_bar.min_value = Xp.level_start(level)
	xp_bar.max_value = Xp.level_end(level)
	xp_bar.value = maxi(xp_before, Xp.level_start(level))
	xp_bar.show_percentage = false
	xp_bar.custom_minimum_size = Vector2(480, Brand.number("space.6"))
	column.add_child(xp_bar)
	var buttons := HBoxContainer.new()
	buttons.alignment = BoxContainer.ALIGNMENT_CENTER
	buttons.add_theme_constant_override("separation", Brand.number("space.4"))
	again_button = UiKit.button("Play again", again_pressed.emit)
	buttons.add_child(again_button)
	buttons.add_child(UiKit.button("Main menu", menu_pressed.emit))
	column.add_child(buttons)


func _ready() -> void:
	again_button.grab_focus()
	if Settings.reduced_motion:
		finish_fill()
		return
	var fill := create_tween()
	fill.tween_property(xp_bar, "value", float(_xp_after), FILL_TIME)


## Ends the bar's fill at once.
func finish_fill() -> void:
	xp_bar.value = _xp_after
