class_name Sim
## The game's rules. `step(state, mask)` advances a SimState by one 60 Hz tick and returns what
## happened. Same world, tuning, seed and masks give the same state hash on every platform.
## Rules for this folder: .agents/rules/sim.md.

var world: SimWorld
var tuning: Tuning


func _init(p_world: SimWorld, p_tuning: Tuning) -> void:
	world = p_world
	tuning = p_tuning


## The state at tick 0: the player standing at the spawn, every item where the level puts it.
func new_state(run_seed: int) -> SimState:
	var state := SimState.new()
	state.rng = SimRng.seed_state(run_seed)
	for entity: SimEntity in world.items:
		state.items.append(SimItem.from_entity(entity))
	state.buttons_down.resize(world.buttons.size())
	state.buttons_down.fill(false)
	state.gate_x.resize(world.gates.size())
	state.gate_x.fill(0)
	state.gate_y.resize(world.gates.size())
	state.gate_y.fill(0)
	state.powerup_wait.resize(world.powerups.size())
	state.powerup_wait.fill(0)
	state.player = spawn_player()
	for i: int in state.items.size():
		var item := state.items[i]
		item.on_ground = TileCollision.on_ground(
			world,
			item.rect(),
			SimSpace.item_solids(state, world, tuning, i),
		)
	_settle_player(state)
	return state


## Advances `state` by one tick with the input `mask` held, and returns the events of that tick.
## Order: the level clock, ACT (doors, pick up, throw), the player moves, items move, buttons and
## gates, portals, power-ups, then falling out of the level. Once the level is cleared nothing
## moves; the tick still counts.
func step(state: SimState, mask: int) -> Array[SimEvent]:
	var events: Array[SimEvent] = []
	var held := mask & SimConst.ALL_INPUTS
	var pressed := held & ~state.prev_mask
	if state.result != SimConst.RUNNING:
		state.prev_mask = held
		state.tick += 1
		return events
	if state.started_tick < 0 and (held & SimConst.PLAY_INPUTS) != 0:
		state.started_tick = state.tick
	CarryRules.act(state, world, tuning, pressed, events)
	if state.result != SimConst.RUNNING:
		state.prev_mask = held
		state.tick += 1
		return events
	PlayerRules.step(state, world, tuning, held, pressed, events)
	ItemRules.step(state, world, tuning, events)
	GateRules.step(state, world, tuning, events)
	PortalRules.step(state, world, tuning, events)
	PowerupRules.step(state, world, tuning, events)
	if state.player.y >= world.height * SimConst.TILE:
		events.append(SimEvent.new(state.tick, SimEvent.PLAYER_FELL))
		var held_item := state.player.carrying
		if held_item >= 0:
			ItemRules.respawn(state, world, held_item)
			var respawned := SimEvent.item_type(state.items[held_item].kind, "respawned")
			events.append(SimEvent.new(state.tick, respawned, { "item": held_item }))
		state.player = spawn_player()
		_settle_player(state)
	state.prev_mask = held
	state.tick += 1
	return events


## A player at rest at the spawn: feet on the spawn point, centred on it.
func spawn_player() -> SimPlayer:
	var player := SimPlayer.new()
	var w := tuning.player_width_px * SimConst.SUBPIXEL
	var h := tuning.player_height_px * SimConst.SUBPIXEL
	player.x = world.spawn.x * SimConst.SUBPIXEL - (w >> 1)
	player.y = world.spawn.y * SimConst.SUBPIXEL - h
	player.on_ground = TileCollision.hits_solid(world, player.x, player.y + 1, w, h)
	if player.on_ground:
		player.coyote = tuning.coyote_ticks
	return player


## Whether the spawned player stands on something, blocks included.
func _settle_player(state: SimState) -> void:
	var player := state.player
	var body := SimSpace.body_rect(state, tuning)
	player.on_ground = TileCollision.on_ground(world, body, SimSpace.player_solids(state, world))
	player.coyote = tuning.coyote_ticks if player.on_ground else 0
