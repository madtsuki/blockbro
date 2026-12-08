class_name LeaderboardScreen
extends Control
## The leaderboards: the whole adventure, or one level, each player's best time. The signed-in
## player's own place shows under the list wherever it is. Each level run can be raced as a ghost.

signal back_pressed
## Race `run_id`, a run of `level_id` by `player_name`, as a ghost.
signal race_pressed(level_id: String, run_id: String, player_name: String)

const ADVENTURE := ""
const ROWS := 20
const TABLE_HEIGHT := 360

var board_button := OptionButton.new()
var status_label: Label
var table := GridContainer.new()
var me_label: Label
var back_button: Button

## Board ids in `board_button` order: ADVENTURE, then level ids.
var _boards: Array[String] = [ADVENTURE]
var _shown := 0


func _init(graph: LevelGraph = null) -> void:
	name = "LeaderboardScreen"
	UiKit.screen(self)
	var column := UiKit.card(self)
	column.add_child(UiKit.heading("Leaderboards"))
	board_button.add_item("Adventure: Dawn to The End")
	if graph != null:
		for id: String in LeaderboardScreen.level_ids(graph):
			board_button.add_item(graph.info(id).name)
			_boards.append(id)
	board_button.item_selected.connect(show_board)
	column.add_child(board_button)
	status_label = UiKit.label("")
	column.add_child(status_label)
	var scroll := ScrollContainer.new()
	scroll.custom_minimum_size = Vector2(560, TABLE_HEIGHT)
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	table.columns = 3
	table.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	table.add_theme_constant_override("h_separation", Brand.number("space.8"))
	scroll.add_child(table)
	column.add_child(scroll)
	me_label = UiKit.label("")
	column.add_child(me_label)
	back_button = UiKit.button("Back", back_pressed.emit)
	column.add_child(back_button)


func _ready() -> void:
	board_button.grab_focus()
	show_board(0)


## The adventure's levels, by name.
static func level_ids(graph: LevelGraph) -> Array[String]:
	var named: Array[String] = []
	for id: String in graph.levels:
		if graph.info(id).in_adventure:
			named.append("%s|%s" % [graph.info(id).name, id])
	named.sort()
	var ids: Array[String] = []
	for line: String in named:
		ids.append(line.get_slice("|", 1))
	return ids


## Loads and shows board `index` of `board_button`.
func show_board(index: int) -> void:
	_shown = index
	_clear()
	status_label.text = "Loading…"
	me_label.text = ""
	var board := _boards[index]
	var result: ApiResult
	if board == ADVENTURE:
		result = await Api.adventure_leaderboard(ROWS)
	else:
		result = await Api.level_leaderboard(board, ROWS)
	if index != _shown or not is_inside_tree():
		return
	show_result(result)


## Shows a leaderboard answer: its rows, or why there are none.
func show_result(result: ApiResult) -> void:
	_clear()
	if not result.is_ok():
		status_label.text = result.message()
		return
	var entries: Array = result.body.get("entries", [])
	var level := _boards[_shown]
	table.columns = 3 if level == ADVENTURE else 4
	status_label.text = "No times yet. Be the first!" if entries.is_empty() else ""
	if not entries.is_empty():
		for heading: String in ["Place", "Player", "Time", ""].slice(0, table.columns):
			table.add_child(UiKit.label(heading))
	for entry: Variant in entries:
		var row := LeaderboardScreen.cells(entry)
		for cell: String in row:
			table.add_child(UiKit.label(cell))
		if level != ADVENTURE:
			var race := race_pressed.emit.bind(level, LeaderboardScreen.run_id(entry), row[1])
			table.add_child(UiKit.button("Race", race))
	var me: Variant = result.body.get("me")
	if typeof(me) == TYPE_DICTIONARY:
		var mine := LeaderboardScreen.cells(me)
		me_label.text = "You: %s  %s" % [mine[0], mine[2]]


## Place, player name and time of a leaderboard entry.
static func cells(entry: Variant) -> Array[String]:
	if typeof(entry) != TYPE_DICTIONARY:
		return ["", "", ""]
	var values: Dictionary = entry
	var player_name := ""
	var who: Variant = values.get("player")
	if typeof(who) == TYPE_DICTIONARY:
		player_name = str((who as Dictionary).get("displayName", ""))
	var ticks := 0
	if typeof(values.get("ticks")) == TYPE_INT:
		ticks = values["ticks"]
	return ["#%s" % values.get("place", "?"), player_name, UiKit.clock(ticks)]


## The run behind a leaderboard entry, or "".
static func run_id(entry: Variant) -> String:
	if typeof(entry) != TYPE_DICTIONARY:
		return ""
	return str((entry as Dictionary).get("runId", ""))


func _clear() -> void:
	for child: Node in table.get_children():
		table.remove_child(child)
		child.queue_free()
