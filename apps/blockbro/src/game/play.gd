class_name Play
extends Node2D
## Plays one level: steps the sim at 60 Hz through a RunRecorder and puts the views where the sim's
## bodies are. The engine's physics interpolation smooths the views between ticks; teleports reset
## it. Input comes through the Input Map (PlayInput); the debug action (F1) shows the overlay and
## hitboxes, the restart action (R, gamepad Y) starts the level again. A ghost (GDD §9d), when
## `ghost_log` is set, races beside the player. The game flow (autoload `Game`) puts one in for
## each level of an adventure run; on its own it plays `level_id`.

## A key opened a door: the run is over.
signal cleared(exit: int, ticks: int)
## After every tick, with that tick's events.
signal stepped(events: Array[SimEvent])

## Pixels on screen per level pixel.
const ZOOM := 2.0
## Screen shake: pixels the camera is thrown for a hard landing and for falling out, and how fast
## (pixels a second) it settles. Scaled by the shake option; none with reduced motion.
const LANDING_SHAKE := 2.0
const FALL_SHAKE := 5.0
const SHAKE_SETTLE := 24.0
## A block or key landing at least this fast (sub-pixels a tick) shakes the screen.
const HARD_LANDING := 4 * SimConst.SUBPIXEL
## How see-through the ghost is, and how far (pixels) it may move in a tick before it counts as a
## teleport (a portal, a fall) that its smoothing must not draw.
const GHOST_ALPHA := 0.4
const GHOST_JUMP_PX := 2.0 * SimConst.TILE_PX
## A carried block or key is drawn this size, held out in front of the player. The sim holds it
## centred on the hitbox, where it collides with nothing.
const CARRIED_SCALE := 0.4
## How far ahead of the hitbox's middle (toward where the player faces) and below it a carried item
## is drawn, so it sits in the carry frames' fists at belly height. It is drawn behind the player,
## so the near fist shows over it.
const CARRIED_FORWARD_PX := 9.0
const CARRIED_DOWN_PX := 5.0

## The level played when nothing else is started.
@export var level_id := "playground"
@export var run_seed := 1
## False in tests, which call `tick` themselves.
var running := true
## The look of the player; null for the plain placeholder.
var character: CharacterDef
## True: once cleared, the restart action plays the level again. False in an adventure run, which
## moves on to the next level instead.
var replay_after_clear := true
## A run to race, set before the level starts; null for none. Raced again on every restart.
var ghost_log: RunLog
## Whose run `ghost_log` is, and its time, for the screen.
var ghost_label := ""
var ghost_ticks := 0
## The ghost being raced; null without `ghost_log`, or when this build cannot replay it.
var ghost: Ghost
var recorder: RunRecorder
var ghost_view := EntityView.new()
var player_view := EntityView.new()
var item_views: Array[EntityView] = []
var gate_views: Array[EntityView] = []
var button_views: Array[EntityView] = []
var powerup_views: Array[EntityView] = []
var door_views: Array[EntityView] = []
var portal_views: Array[EntityView] = []
var juice := Juice.new()
var overlay := DebugOverlay.new()
var banner := Label.new()
var touch := TouchControls.new()

var _tiles := TilesView.new()
## The original art (PrivateArt), when installed: the sky, and the level's art under and over its
## objects. The tiles are hidden while it shows.
var _sky := CanvasLayer.new()
var _sky_picture := TextureRect.new()
var _art_back := LevelArtView.new()
var _art_front := LevelArtView.new()
var _views := Node2D.new()
var _hitboxes := HitboxView.new()
var _camera := Camera2D.new()
var _hud := CanvasLayer.new()
var _shake := 0.0


func _init() -> void:
	_sky.layer = -1
	_sky.visible = false
	_sky_picture.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_sky_picture.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_sky_picture.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	_sky_picture.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	_sky_picture.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_sky.add_child(_sky_picture)
	add_child(_sky)
	add_child(_tiles)
	add_child(_art_back)
	_art_front.front = true
	add_child(_views)
	ghost_view.modulate.a = GHOST_ALPHA
	ghost_view.visible = false
	add_child(ghost_view)
	player_view.setup(EntityView.PLAYER, Vector2.ZERO, ViewPalette.PLAYER)
	add_child(player_view)
	_camera.zoom = Vector2(ZOOM, ZOOM)
	# Physics interpolation moves the camera with the player at physics ticks; idle processing would
	# make the engine switch it over with a warning.
	_camera.process_callback = Camera2D.CAMERA2D_PROCESS_PHYSICS
	player_view.add_child(_camera)
	add_child(_art_front)
	add_child(juice)
	_hitboxes.visible = false
	add_child(_hitboxes)
	banner.visible = false
	banner.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	banner.position.y = 24
	banner.add_theme_font_size_override("font_size", 28)
	banner.add_theme_constant_override("outline_size", 6)
	banner.add_theme_color_override("font_outline_color", Color.BLACK)
	_hud.add_child(banner)
	add_child(_hud)
	add_child(touch)
	add_child(overlay)


func _ready() -> void:
	InputActions.install(BindingsFile.read())
	if recorder != null:
		return
	var world := LevelLibrary.load_world(level_id)
	var tuning := TuningFile.read()
	if not world.is_valid() or not tuning.is_valid():
		push_error("cannot play %s: %s" % [level_id, world.errors + tuning.errors])
		return
	start(world, tuning, level_id)


func _process(delta: float) -> void:
	if _shake <= 0.0:
		return
	_shake = maxf(0.0, _shake - SHAKE_SETTLE * delta)
	_camera.offset = Vector2(randf_range(-_shake, _shake), randf_range(-_shake, _shake))


func _physics_process(_delta: float) -> void:
	if running and recorder != null:
		tick(PlayInput.mask())


func _exit_tree() -> void:
	Sfx.set_running(false)


func _unhandled_input(event: InputEvent) -> void:
	if event.is_echo():
		return
	if event.is_action_pressed(InputActions.DEBUG):
		toggle_debug()
	elif event.is_action_pressed(InputActions.RESTART) and _may_restart():
		restart()


## Starts a run of `world` from tick 0.
func start(world: SimWorld, tuning: Tuning, id: String) -> void:
	level_id = id
	recorder = RunRecorder.start(Sim.new(world, tuning), id, run_seed)
	ghost = null
	juice.clear()
	if ghost_log != null:
		ghost = Ghost.from_log(ghost_log, recorder.sim, ghost_label, ghost_ticks)
	_tiles.show_world(world)
	_show_art(id)
	_build_views(world, tuning)
	var tile := SimConst.TILE_PX
	_camera.limit_left = 0
	_camera.limit_top = 0
	_camera.limit_right = world.width * tile
	_camera.limit_bottom = world.height * tile
	banner.visible = false
	_sync()
	for view: Node2D in _all_views():
		view.reset_physics_interpolation()


## Starts the same level again.
func restart() -> void:
	if recorder != null:
		start(recorder.sim.world, recorder.sim.tuning, level_id)


## Advances the run one tick holding `mask`, and moves the views.
func tick(mask: int) -> void:
	var events := recorder.step(mask)
	_sync()
	Sfx.on_events(events)
	for event: SimEvent in events:
		match event.type:
			SimEvent.PORTAL_USED:
				player_view.reset_physics_interpolation()
				var to: int = event.data.get("to", -1)
				juice.burst(_middle(player_view), portal_views[to].colour, Juice.DUST_SPECKS)
			SimEvent.PLAYER_JUMPED:
				juice.stretch(player_view)
			SimEvent.PLAYER_LANDED:
				juice.squash(player_view)
				juice.dust(_feet(player_view))
			SimEvent.PLAYER_FELL:
				player_view.reset_physics_interpolation()
				shake(FALL_SHAKE)
			SimEvent.BLOCK_LANDED, SimEvent.KEY_LANDED:
				var speed: int = event.data.get("speed", 0)
				if speed >= HARD_LANDING:
					shake(LANDING_SHAKE)
					juice.dust(_feet(item_views[int(event.data.get("item", 0))]))
			SimEvent.BLOCK_RESPAWNED, SimEvent.KEY_RESPAWNED:
				var index: int = event.data.get("item", -1)
				item_views[index].reset_physics_interpolation()
			SimEvent.KEY_PICKED:
				var key: int = event.data.get("item", -1)
				juice.burst(_middle(item_views[key]), ViewPalette.KEY, Juice.DUST_SPECKS)
			SimEvent.POWERUP_TAKEN:
				var powerup: int = event.data.get("powerup", -1)
				juice.burst(_middle(powerup_views[powerup]), ViewPalette.POWERUP)
			SimEvent.DOOR_OPENED:
				var door: int = event.data.get("door", -1)
				door_views[door].set_look(true)
				juice.burst(_middle(door_views[door]), ViewPalette.KEY)
			SimEvent.LEVEL_CLEARED:
				juice.burst(_middle(player_view), ViewPalette.CLEARED, Juice.BURST_SPECKS * 2)
				var exit: int = event.data.get("exit", 0)
				var ticks: int = event.data.get("ticks", 0)
				_show_cleared(exit, ticks)
	overlay.show_state(recorder)
	_hitboxes.show_state(recorder.sim, recorder.state)
	stepped.emit(events)


## Throws the camera up to `strength` pixels (scaled by the shake option); it settles by itself.
## Cosmetic only: it never touches the sim.
func shake(strength: float) -> void:
	_shake = maxf(_shake, Settings.shake_for(strength))


## How many pieces of the level's original art show (0 when it has none and the tiles show).
func art_pieces() -> int:
	return _art_back.piece_count + _art_front.piece_count


func shows_tiles() -> bool:
	return _tiles.visible


func shows_sky() -> bool:
	return _sky.visible


## F1: the overlay and the hitboxes together.
func toggle_debug() -> void:
	overlay.toggle()
	_hitboxes.visible = overlay.visible
	if recorder != null:
		overlay.show_state(recorder)
		_hitboxes.show_state(recorder.sim, recorder.state)


func _build_views(world: SimWorld, tuning: Tuning) -> void:
	for child: Node in _views.get_children():
		_views.remove_child(child)
		child.queue_free()
	door_views = _views_of(world.doors)
	button_views = _views_of(world.buttons)
	gate_views = _views_of(world.gates)
	powerup_views = _views_of(world.powerups)
	portal_views = _views_of(world.portals)
	item_views = _views_of(world.items)
	var size := Vector2(tuning.player_width_px, tuning.player_height_px)
	var body := ViewPalette.PLAYER if character == null else character.colour
	player_view.setup(EntityView.PLAYER, size, body)
	player_view.trim = Color.TRANSPARENT if character == null else character.trim
	ghost_view.setup(EntityView.PLAYER, size, body)
	ghost_view.trim = player_view.trim
	ghost_view.visible = ghost != null
	var moves := PrivateArt.character(Characters.DEFAULT if character == null else character.id)
	player_view.use_art(moves)
	ghost_view.use_art(moves)
	_camera.position = size / 2


## The level's original art and its sky, when installed; otherwise the tiles.
func _show_art(id: String) -> void:
	var art := PrivateArt.level(id)
	_art_back.show_art(art)
	_art_front.show_art(art)
	_tiles.visible = art.is_empty()
	var sky: Variant = art.get("sky")
	_sky_picture.texture = PrivateArt.texture_by_guid(sky) if sky is String else null
	_sky.visible = _sky_picture.texture != null


## A view for each entity, placed where the level puts it, in drawing order.
func _views_of(entities: Array[SimEntity]) -> Array[EntityView]:
	var views: Array[EntityView] = []
	for entity: SimEntity in entities:
		var view := EntityView.new()
		var size := Vector2(entity.w, entity.h)
		view.setup(entity.kind, size, _colour_of(entity), _label_of(entity))
		if entity.kind == SimEntity.BLOCK:
			view.use_art({ }, PrivateArt.object("block"))
		elif entity.kind == SimEntity.KEY:
			view.marks = [entity.number]
			view.use_art({ }, PrivateArt.object("key"))
		elif entity.kind == SimEntity.DOOR:
			view.marks = entity.keys.duplicate()
			view.use_art({ }, PrivateArt.object("door_closed"), PrivateArt.object("door_open"))
		elif entity.kind == SimEntity.BUTTON:
			view.use_art({ }, PrivateArt.object("button_up"), PrivateArt.object("button_down"))
		elif entity.kind == SimEntity.GATE:
			view.use_art({ }, PrivateArt.object("gate"))
		elif entity.kind == SimEntity.PORTAL:
			view.use_art({ }, PrivateArt.object("portal"))
		elif entity.kind == SimEntity.POWERUP:
			view.use_art({ }, PrivateArt.object("powerup_%s" % entity.power))
		view.position = Vector2(entity.rect().position) / SimConst.SUBPIXEL
		_views.add_child(view)
		views.append(view)
	return views


func _colour_of(entity: SimEntity) -> Color:
	match entity.kind:
		SimEntity.BLOCK:
			return ViewPalette.BLOCK
		SimEntity.KEY:
			return Brand.key_colour(entity.number)
		SimEntity.DOOR:
			return ViewPalette.DOOR
		SimEntity.BUTTON:
			return ViewPalette.BUTTON
		SimEntity.PORTAL:
			return ViewPalette.portal(entity.colour)
		SimEntity.POWERUP:
			return ViewPalette.POWERUP
	return ViewPalette.GATE


func _label_of(entity: SimEntity) -> String:
	if entity.kind == SimEntity.KEY:
		return str(entity.number)
	if entity.kind != SimEntity.DOOR:
		return ""
	var numbers: PackedStringArray = []
	for number: int in entity.keys:
		numbers.append(str(number))
	return ",".join(numbers)


## Puts every moving view where the sim has its body now.
func _sync() -> void:
	var state := recorder.state
	var world := recorder.sim.world
	var player := state.player
	player_view.position = _px(Vector2i(player.x, player.y))
	player_view.set_look(player.boost_ticks > 0, player.facing)
	player_view.set_animation(_animation_of(player))
	var moving := absi(player.vx) >= EntityView.RUN_SPEED
	Sfx.set_running(player.on_ground and moving and state.result == SimConst.RUNNING)
	for i: int in item_views.size():
		_place_item(item_views[i], state.items[i], player.facing)
	for i: int in gate_views.size():
		gate_views[i].position = _px(SimSpace.gate_rect(state, world, i).position)
	for i: int in button_views.size():
		button_views[i].set_look(state.buttons_down[i])
	for i: int in powerup_views.size():
		powerup_views[i].visible = state.powerup_wait[i] == 0
	if ghost != null:
		ghost.advance_to(state.clock_ticks())
		var was := ghost_view.position
		ghost_view.position = _px(ghost.position())
		ghost_view.set_look(false, ghost.facing())
		ghost_view.set_animation(_animation_of(ghost.player()))
		if was.distance_to(ghost_view.position) > GHOST_JUMP_PX:
			ghost_view.reset_physics_interpolation()


## Puts an item's view where the sim has it: full size, or shrunk in the hands while carried.
static func _place_item(view: EntityView, item: SimItem, facing: int) -> void:
	var at := _px(Vector2i(item.x, item.y))
	if not item.carried:
		view.scale = Vector2.ONE
		view.z_index = 0
		view.position = at
		return
	view.scale = Vector2.ONE * CARRIED_SCALE
	# Item views come before the player's in the tree, so this draws it behind the player.
	view.z_index = 0
	var shift := view.size * (1.0 - CARRIED_SCALE) / 2
	view.position = at + shift + Vector2(CARRIED_FORWARD_PX * facing, CARRIED_DOWN_PX)


func _show_cleared(exit: int, ticks: int) -> void:
	banner.text = "Cleared through door %d in %s" % [exit, UiKit.clock(ticks)]
	if replay_after_clear:
		banner.text += ". R to play again."
	banner.visible = true
	cleared.emit(exit, ticks)


func _middle(view: EntityView) -> Vector2:
	return view.position + view.size / 2


func _feet(view: EntityView) -> Vector2:
	return view.position + Vector2(view.size.x / 2, view.size.y)


func _may_restart() -> bool:
	if recorder == null:
		return false
	return replay_after_clear or recorder.state.result == SimConst.RUNNING


func _all_views() -> Array[Node2D]:
	var views: Array[Node2D] = [player_view, ghost_view]
	for child: Node in _views.get_children():
		views.append(child as Node2D)
	return views


static func _animation_of(player: SimPlayer) -> String:
	return EntityView.animation_for(player.on_ground, player.vx, player.vy, player.carrying >= 0)


static func _px(sub: Vector2i) -> Vector2:
	return Vector2(sub) / SimConst.SUBPIXEL
