class_name Sim
## The game's rules. `step(state, mask)` advances a SimState by one 60 Hz tick and returns what
## happened. Same world, tuning, seed and masks give the same state hash on every platform.
## Rules for this folder: .agents/rules/sim.md.

var world: SimWorld
var tuning: Tuning


func _init(p_world: SimWorld, p_tuning: Tuning) -> void:
	world = p_world
	tuning = p_tuning


## The state at tick 0: the player standing in the spawn tile.
func new_state(run_seed: int) -> SimState:
	var state := SimState.new()
	state.rng = SimRng.seed_state(run_seed)
	state.player = spawn_player()
	return state


## Advances `state` by one tick with the input `mask` held, and returns the events of that tick.
func step(state: SimState, mask: int) -> Array[SimEvent]:
	var events: Array[SimEvent] = []
	var held := mask & SimConst.ALL_INPUTS
	var pressed := held & ~state.prev_mask
	PlayerRules.step(state.player, world, tuning, held, pressed, state.tick, events)
	if state.player.y >= world.height * SimConst.TILE:
		events.append(SimEvent.new(state.tick, SimEvent.PLAYER_FELL))
		state.player = spawn_player()
	state.prev_mask = held
	state.tick += 1
	return events


## A player at rest in the spawn tile: centred, feet on the tile's bottom edge.
func spawn_player() -> SimPlayer:
	var player := SimPlayer.new()
	var w := tuning.player_width_px * SimConst.SUBPIXEL
	var h := tuning.player_height_px * SimConst.SUBPIXEL
	player.x = world.spawn_tile.x * SimConst.TILE + Fixed.div_floor(SimConst.TILE - w, 2)
	player.y = (world.spawn_tile.y + 1) * SimConst.TILE - h
	player.on_ground = TileCollision.hits_solid(world, player.x, player.y + 1, w, h)
	if player.on_ground:
		player.coyote = tuning.coyote_ticks
	return player
