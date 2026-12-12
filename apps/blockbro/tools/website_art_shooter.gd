extends Node
## Does the work of tools/website_art.gd (see there). A node loaded at run time, after the
## autoloads exist: the scenes it plays use them, and a `--script` main loop is compiled before
## they are registered.

const LEVEL := "dawn"
## Each picture: its size in pixels, how far the camera zooms in, and what the player does first.
## The bottom middle of `frame` (the player, or the first door) is put `shift` of the width right of
## the middle, and `feet` of the height down from the top, so the ground sits low in the picture.
const SHOTS: Array[Dictionary] = [
	{
		"name": "hero",
		"size": Vector2i(2400, 1000),
		"zoom": 4.0,
		"act": "idle",
		"frame": "player",
		"shift": 0.1,
		"feet": 0.8,
	},
	{
		"name": "grab",
		"size": Vector2i(960, 640),
		"zoom": 3.5,
		"act": "carry",
		"frame": "player",
		"feet": 0.74,
	},
	{
		"name": "climb",
		"size": Vector2i(960, 640),
		"zoom": 3.5,
		"act": "climb",
		"frame": "player",
		"feet": 0.74,
	},
	{
		"name": "door",
		"size": Vector2i(960, 640),
		"zoom": 3.5,
		"act": "idle",
		"frame": "door",
		"feet": 0.74,
	},
]
## Where the pictures go without `--out`: the website's public/art/.
const DEFAULT_OUT := "res://../website/public/art"
## Height of each idle frame in the strip, and of the door picture.
const FIGURE_HEIGHT := 320
## Ticks to wait for the player to land before acting, and to stand still after.
const LAND_TICKS := 90
const REST_TICKS := 45

var _out := ""


func _ready() -> void:
	_run.call_deferred()


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	var at := args.find("--out")
	_out = args[at + 1] if at >= 0 and at + 1 < args.size() else ""
	if _out.is_empty():
		_out = ProjectSettings.globalize_path(DEFAULT_OUT).simplify_path()
	# The open pack only: the pictures are committed, so nothing private may reach them.
	PrivateArt.use(PrivateArt.OPEN)
	if not PrivateArt.available():
		_fail("the open art pack is missing (python art-src/pack.py)")
		return
	DirAccess.make_dir_recursive_absolute(_out)
	# Nobody needs to hear the music while this runs.
	Music.stop_track()
	AudioServer.set_bus_mute(AudioServer.get_bus_index(&"Master"), true)
	var manifest := { "format": 1 }
	for shot: Dictionary in SHOTS:
		var picture: Dictionary = await _shoot(shot)
		if picture.is_empty():
			return
		manifest[str(shot["name"])] = picture
	manifest["idle"] = _idle_strip()
	manifest["door_picture"] = _object_picture("door_closed", "door.png")
	manifest["block_picture"] = _object_picture("block", "block.png")
	var file := FileAccess.open(_out.path_join("manifest.json"), FileAccess.WRITE)
	file.store_string(JSON.stringify(manifest, "  ") + "\n")
	file.close()
	print("website-art: wrote %d pictures to %s" % [SHOTS.size() + 3, _out])
	get_tree().quit(0)


## Plays the level in its own viewport, does the shot's act, and saves what the camera sees.
func _shoot(shot: Dictionary) -> Dictionary:
	var size: Vector2i = shot["size"]
	var view := SubViewport.new()
	view.size = size
	view.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	get_tree().root.add_child(view)
	var play := Play.new()
	play.level_id = LEVEL
	play.running = false
	view.add_child(play)
	play.touch.visible = false
	if play.recorder == null:
		_fail("cannot play %s" % LEVEL)
		return { }
	_act(play, str(shot["act"]))
	var camera := view.get_camera_2d()
	var zoom: float = shot["zoom"]
	camera.zoom = Vector2(zoom, zoom)
	var framed: EntityView = play.door_views[0] if shot["frame"] == "door" else play.player_view
	var anchor := framed.position + Vector2(framed.size.x / 2, framed.size.y)
	var seen := Vector2(size) / zoom
	var middle := anchor - Vector2(float(shot.get("shift", 0.0)), float(shot["feet"]) - 0.5) * seen
	# The camera follows the player's middle; the offset moves it to the picture's middle.
	camera.offset = middle - (play.player_view.position + play.player_view.size / 2)
	camera.reset_smoothing()
	play.juice.clear()
	for _i: int in 12:
		await get_tree().physics_frame
		await get_tree().process_frame
	var image := view.get_texture().get_image()
	var file_name := "%s.jpg" % shot["name"]
	image.save_jpg(_out.path_join(file_name), 0.88)
	# Where the player's middle is in the picture, so the website can keep it in view when cropping.
	var on_screen := play.player_view.get_global_transform_with_canvas() * (
		play.player_view.size / 2
	)
	view.queue_free()
	return {
		"src": file_name,
		"width": size.x,
		"height": size.y,
		"focus": [
			snappedf(clampf(on_screen.x / size.x, 0, 1), 0.001),
			snappedf(clampf(on_screen.y / size.y, 0, 1), 0.001),
		],
	}


func _act(play: Play, act: String) -> void:
	_hold(play, 0, LAND_TICKS)
	match act:
		"carry":
			_walk_to_block(play, true)
		"climb":
			_climb_block(play)
	_hold(play, 0, REST_TICKS)


func _hold(play: Play, mask: int, ticks: int) -> void:
	for _i: int in ticks:
		play.tick(mask)


## Walks to the nearest block and, with `pick`, picks it up.
func _walk_to_block(play: Play, pick: bool) -> void:
	var pressed := false
	for _i: int in 600:
		var state := play.recorder.state
		var player := state.player
		if player.carrying >= 0:
			return
		var block := _nearest_block(play)
		if block == null:
			return
		var gap := _gap(play, block)
		var toward := SimConst.RIGHT if gap > 0 else SimConst.LEFT
		var near := absi(gap) <= play.recorder.sim.tuning.pickup_reach_px * SimConst.SUBPIXEL
		if near and not pick:
			return
		# Picking up happens on the press, so the button goes down and up again.
		var mask := toward | (SimConst.ACT if near and not pressed else 0)
		pressed = near and not pressed
		play.tick(mask)


## Jumps straight up beside the nearest block, moves over it once above it, and lands on it.
func _climb_block(play: Play) -> void:
	_walk_to_block(play, false)
	var block := _nearest_block(play)
	if block == null:
		return
	var tuning := play.recorder.sim.tuning
	var width := tuning.player_width_px * SimConst.SUBPIXEL
	var height := tuning.player_height_px * SimConst.SUBPIXEL
	for _i: int in 240:
		var player := play.recorder.state.player
		var middle := player.x + width / 2
		var toward := SimConst.RIGHT if block.x + block.w / 2 > middle else SimConst.LEFT
		var over := middle > block.x + block.w / 4 and middle < block.x + block.w * 3 / 4
		var above := player.y + height <= block.y
		if player.on_ground and above and over:
			return
		var mask := 0
		if player.on_ground and not above:
			mask = SimConst.JUMP
		elif not over:
			# Move across only once the feet are higher than the block's top.
			mask = (toward if above else 0) | SimConst.JUMP
		elif player.vx != 0:
			# Over it: brake, so as not to fly past.
			mask = SimConst.LEFT if player.vx > 0 else SimConst.RIGHT
		play.tick(mask)


func _nearest_block(play: Play) -> SimItem:
	var found: SimItem = null
	for item: SimItem in play.recorder.state.items:
		if item.kind != SimEntity.BLOCK:
			continue
		if found == null or absi(_gap(play, item)) < absi(_gap(play, found)):
			found = item
	return found


## Sub-pixels from the player's side to the block's near side; negative when it is to the left.
func _gap(play: Play, item: SimItem) -> int:
	var player := play.recorder.state.player
	var width := play.recorder.sim.tuning.player_width_px * SimConst.SUBPIXEL
	if item.x >= player.x + width:
		return item.x - (player.x + width)
	if item.x + item.w <= player.x:
		return item.x + item.w - player.x
	return 0


## BlockBro's idle frames side by side, cropped to what they all cover, each FIGURE_HEIGHT tall.
func _idle_strip() -> Dictionary:
	var idle: PrivateArt.Frames = PrivateArt.character(Characters.DEFAULT)["idle"]
	var images: Array[Image] = []
	var used := Rect2i()
	for frame: Texture2D in idle.frames:
		var image := frame.get_image()
		image.decompress()
		image.convert(Image.FORMAT_RGBA8)
		images.append(image)
		used = (
			image.get_used_rect()
			if used.size == Vector2i.ZERO
			else used.merge(image.get_used_rect())
		)
	var width := roundi(used.size.x * float(FIGURE_HEIGHT) / used.size.y)
	var strip := Image.create_empty(width * images.size(), FIGURE_HEIGHT, false, Image.FORMAT_RGBA8)
	for i: int in images.size():
		var part := images[i].get_region(used)
		part.resize(width, FIGURE_HEIGHT, Image.INTERPOLATE_LANCZOS)
		strip.blit_rect(part, Rect2i(Vector2i.ZERO, part.get_size()), Vector2i(width * i, 0))
	strip.save_png(_out.path_join("idle.png"))
	var seconds := 0.0
	for length: float in idle.seconds:
		seconds += length
	return {
		"src": "idle.png",
		"width": width,
		"height": FIGURE_HEIGHT,
		"frames": images.size(),
		"seconds": snappedf(seconds, 0.001),
	}


## One of the pack's objects, cropped to its visible part.
func _object_picture(object: String, file: String) -> Dictionary:
	var art := PrivateArt.object(object)
	var image := art.texture.get_image()
	image.decompress()
	image.convert(Image.FORMAT_RGBA8)
	var part := image.get_region(Rect2i(art.visible))
	var width := roundi(part.get_width() * float(FIGURE_HEIGHT) / part.get_height())
	part.resize(width, FIGURE_HEIGHT, Image.INTERPOLATE_LANCZOS)
	part.save_png(_out.path_join(file))
	return { "src": file, "width": width, "height": FIGURE_HEIGHT }


func _fail(message: String) -> void:
	printerr("website-art: %s" % message)
	get_tree().quit(1)
