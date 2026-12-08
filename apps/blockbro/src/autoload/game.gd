class_name GameFlow
extends Node
## The flow between screens (autoload `Game`): the main menu, character select, an adventure run
## from Dawn through the doors the player takes to The End, the pause menu and the results. The
## screen shown is this node's child; a level's state stays in its Play node's sim. Screens are
## built in code (src/ui/).

## Seconds between clearing a level and the next one starting, so the clear can be seen.
const NEXT_LEVEL_DELAY := 1.0

var graph: LevelGraph
## The adventure run being played, or null.
var run: AdventureRun
## The screen shown: MainMenu, CharacterSelect, OptionsScreen, Play or ResultsScreen. Null before
## the first.
var screen: Node
## The level being played in the run, or null.
var play: Play
var hud: RunHud
## Shown while the game is paused, or null.
var pause_menu: PauseMenu
## The tips for the level being played, or null.
var tips: Tips

var _level_name := ""
var _next_pending := false
## The run's key in the Api's queue of runs to send.
var _run_key := ""


func _process(_delta: float) -> void:
	if play == null or play.recorder == null or hud == null:
		return
	var state := play.recorder.state
	var ticks := state.level_ticks()
	var running := state.result == SimConst.RUNNING
	hud.show_times(_level_name, ticks, run.total_ticks + (ticks if running else 0))


func _unhandled_input(event: InputEvent) -> void:
	if play == null or event.is_echo() or not event.is_action_pressed(InputActions.PAUSE):
		return
	get_viewport().set_input_as_handled()
	pause()


func open_menu() -> void:
	_leave_run()
	var menu := MainMenu.new()
	menu.play_pressed.connect(start_adventure)
	menu.leaderboards_pressed.connect(open_leaderboards)
	menu.profile_pressed.connect(open_profile)
	menu.characters_pressed.connect(open_characters)
	menu.options_pressed.connect(open_options)
	menu.quit_pressed.connect(quit)
	_show(menu)


func open_characters() -> void:
	_leave_run()
	var select := CharacterSelect.new(Settings.character)
	select.chosen.connect(_choose_character)
	select.back_pressed.connect(open_menu)
	_show(select)


func open_leaderboards() -> void:
	_leave_run()
	var boards := LeaderboardScreen.new(_graph())
	boards.back_pressed.connect(open_menu)
	_show(boards)


func open_profile() -> void:
	_leave_run()
	var profile := ProfileScreen.new()
	profile.back_pressed.connect(open_menu)
	_show(profile)


func open_options() -> void:
	_leave_run()
	var options := OptionsScreen.new()
	options.back_pressed.connect(open_menu)
	_show(options)


## Starts an adventure run at the graph's start level.
func start_adventure() -> void:
	_leave_run()
	if not _graph().is_valid():
		push_error("cannot start a run: %s" % graph.errors)
		return
	run = AdventureRun.new(graph)
	_run_key = Api.begin_run()
	hud = RunHud.new()
	add_child(hud)
	_play_level()


## Moves on after a cleared level: to the next level, or to the results at the end of the run.
## Called by a timer after NEXT_LEVEL_DELAY; tests call it at once.
func advance() -> void:
	if not _next_pending:
		return
	_next_pending = false
	if run.is_over():
		_show_results()
	else:
		_play_level()


func pause() -> void:
	if play == null or pause_menu != null:
		return
	pause_menu = PauseMenu.new(_level_name)
	pause_menu.resumed.connect(resume)
	pause_menu.restart_pressed.connect(_restart_level)
	pause_menu.menu_pressed.connect(open_menu)
	add_child(pause_menu)
	get_tree().paused = true


func resume() -> void:
	if pause_menu != null:
		remove_child(pause_menu)
		pause_menu.queue_free()
		pause_menu = null
	get_tree().paused = false


func quit() -> void:
	get_tree().quit()


## Leaves whatever is shown, with nothing in its place (tests).
func close() -> void:
	_leave_run()
	_show(null)


func _graph() -> LevelGraph:
	if graph == null:
		graph = LevelGraph.read()
	return graph


func _play_level() -> void:
	_level_name = run.level_name()
	play = Play.new()
	play.level_id = run.level
	play.character = Characters.by_id(Settings.character)
	play.replay_after_clear = false
	play.cleared.connect(_on_cleared)
	tips = Tips.new(Settings.tips_seen)
	play.stepped.connect(_on_stepped)
	hud.show_tip("")
	_show(play)


func _on_stepped(events: Array[SimEvent]) -> void:
	if tips == null or play == null or hud == null:
		return
	var learnt := tips.seen.size()
	if tips.step(play.recorder.state, events):
		hud.show_tip(Tips.text(tips.showing))
	if tips.seen.size() != learnt:
		Settings.tips_seen = tips.seen
		Settings.save()


func _on_cleared(exit: int, ticks: int) -> void:
	if run == null:
		return
	var level := run.level
	if run.clear(exit, ticks) == null:
		push_warning("%s: door %d leads nowhere; restarting the level" % [level, exit])
		play.restart()
		return
	var run_log := play.recorder.finish(RunLog.RESULT_CLEARED)
	Api.record_clear(_run_key, level, exit, ticks, run_log.to_ndjson())
	if run.is_over():
		Api.finish_run(_run_key)
		_run_key = ""
	_next_pending = true
	get_tree().create_timer(NEXT_LEVEL_DELAY, false).timeout.connect(advance)


func _show_results() -> void:
	var before := Settings.xp
	Settings.xp += run.total_xp
	Settings.save()
	var results := ResultsScreen.new(run, before)
	results.again_pressed.connect(start_adventure)
	results.menu_pressed.connect(open_menu)
	_leave_run()
	_show(results)


func _restart_level() -> void:
	resume()
	if play != null:
		play.restart()


func _choose_character(id: String) -> void:
	Settings.character = id
	Settings.save()
	open_menu()


func _leave_run() -> void:
	resume()
	if not _run_key.is_empty():
		Api.abandon_run(_run_key)
		_run_key = ""
	_next_pending = false
	run = null
	play = null
	tips = null
	if hud != null:
		remove_child(hud)
		hud.queue_free()
		hud = null


func _show(next: Node) -> void:
	if screen != null:
		remove_child(screen)
		screen.queue_free()
	screen = next
	if next != null:
		add_child(next)
