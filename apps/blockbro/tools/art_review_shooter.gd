extends Node
## Does the work of tools/art_review.gd once the autoloads exist (Play needs them).

## Whole-level pictures fit in this many pixels.
const LEVEL_FIT := Vector2(1600, 900)
## The played character: the size of each picture in the grid, how far the camera zooms in, how
## often (in frames) a picture is taken, how many, and how many go in a row.
const PLAY_VIEW := Vector2i(480, 300)
const PLAY_ZOOM := 3.0
const PLAY_EVERY := 6
const PLAY_SHOTS := 40
const PLAY_COLUMNS := 8
## Standing still at the start, and how long each part of the carrying loop lasts, in ticks.
const STAND_TICKS := 30
const LOOP_TICKS := 120
const LOOP_REST := 25
const LOOP_JUMP := 60
const PLAY_LEVEL := "playground"

var _shooter: Node


func _ready() -> void:
	_run.call_deferred()


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() < 2 or args[0] not in ["levels", "play"]:
		_fail("usage: art-review -- levels <folder> [ids] | play <file.png> [character]")
		return
	Music.stop_track()
	AudioServer.set_bus_mute(AudioServer.get_bus_index(&"Master"), true)
	if args[0] == "levels":
		await _levels(args[1], args.slice(2))
	else:
		await _play(args[1], args[2] if args.size() > 2 else Characters.DEFAULT)
	get_tree().quit(0)


## Saves `<id>.jpg` in `out` for each level: the whole level, with its art.
func _levels(out: String, ids: PackedStringArray) -> void:
	DirAccess.make_dir_recursive_absolute(out)
	var chosen: Array[String] = []
	for id: String in ids:
		chosen.append(id)
	if chosen.is_empty():
		for file: String in DirAccess.get_files_at("res://levels"):
			if file.ends_with(".json"):
				chosen.append(file.get_basename())
	for id: String in chosen:
		var world := LevelLibrary.load_world(id)
		var level_px := Vector2(world.width, world.height) * SimConst.TILE_PX
		var zoom := minf(LEVEL_FIT.x / level_px.x, LEVEL_FIT.y / level_px.y)
		var view := _view(Vector2i(level_px * zoom))
		var play := _start(view, id, Characters.DEFAULT)
		var camera := view.get_camera_2d()
		camera.zoom = Vector2(zoom, zoom)
		camera.position_smoothing_enabled = false
		camera.limit_left = -1000000
		camera.limit_top = -1000000
		camera.limit_right = 1000000
		camera.limit_bottom = 1000000
		camera.offset = level_px / 2 - (play.player_view.position + play.player_view.size / 2)
		camera.reset_smoothing()
		await _frames(6)
		view.get_texture().get_image().save_jpg(out.path_join(id + ".jpg"), 0.85)
		view.queue_free()
	print("art-review: %d levels in %s" % [chosen.size(), out])


## Plays Playground as `character` in real time: stands, walks to the block, picks it up, then
## stands, runs and jumps with it, and saves every PLAY_EVERY-th frame in a grid.
func _play(out: String, character: String) -> void:
	_shooter = (load("res://tools/website_art_shooter.gd") as GDScript).new()
	var view := _view(PLAY_VIEW)
	var play := _start(view, PLAY_LEVEL, character)
	view.get_camera_2d().zoom = Vector2(PLAY_ZOOM, PLAY_ZOOM)
	var shots: Array[Image] = []
	var pressed := false
	var frame := 0
	while shots.size() < PLAY_SHOTS and frame < PLAY_SHOTS * PLAY_EVERY * 4:
		var mask := 0
		var player := play.recorder.state.player
		if frame < STAND_TICKS:
			mask = 0
		elif player.carrying < 0:
			var block: SimItem = _shooter.call("_nearest_block", play)
			if block != null:
				var gap: int = _shooter.call("_gap", play, block)
				var reach := play.recorder.sim.tuning.pickup_reach_px * SimConst.SUBPIXEL
				var near := absi(gap) <= reach
				mask = SimConst.RIGHT if gap > 0 else SimConst.LEFT
				if near and not pressed:
					mask |= SimConst.ACT
				pressed = near and not pressed
		else:
			var at := frame % LOOP_TICKS
			if at >= LOOP_REST:
				mask = SimConst.LEFT | (SimConst.JUMP if at == LOOP_JUMP else 0)
		play.tick(mask)
		await _frames(1)
		frame += 1
		if frame % PLAY_EVERY == 0:
			var image := view.get_texture().get_image()
			image.convert(Image.FORMAT_RGBA8)
			shots.append(image)
	var rows := ceili(shots.size() / float(PLAY_COLUMNS))
	var grid := Image.create_empty(
		PLAY_VIEW.x * PLAY_COLUMNS,
		PLAY_VIEW.y * rows,
		false,
		Image.FORMAT_RGBA8,
	)
	for i: int in shots.size():
		var cell := Vector2i(PLAY_VIEW.x * (i % PLAY_COLUMNS), PLAY_VIEW.y * (i / PLAY_COLUMNS))
		grid.blit_rect(shots[i], Rect2i(Vector2i.ZERO, PLAY_VIEW), cell)
	grid.save_png(out)
	_shooter.free()
	view.queue_free()
	print("art-review: %d pictures of %s in %s" % [shots.size(), character, out])


func _view(size: Vector2i) -> SubViewport:
	var view := SubViewport.new()
	view.size = size
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	get_tree().root.add_child(view)
	return view


func _start(view: SubViewport, level_id: String, character: String) -> Play:
	var play := Play.new()
	play.level_id = level_id
	play.running = false
	play.character = Characters.by_id(character)
	view.add_child(play)
	play.touch.visible = false
	return play


func _frames(count: int) -> void:
	for _i: int in count:
		await get_tree().physics_frame
		await get_tree().process_frame


func _fail(message: String) -> void:
	push_error("art-review: " + message)
	get_tree().quit(1)
