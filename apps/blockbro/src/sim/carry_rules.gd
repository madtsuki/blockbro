class_name CarryRules
## ACT with empty hands picks up the block or key in front; ACT while carrying throws or drops it
## (docs/GDD.md §2). Running throws far and flat, jumping throws high, standing drops it at the
## feet in front. ACT while carrying a key in front of a door tries the door instead: the right key
## opens it and clears the level; a wrong key is refused and stays in hand.

const HOW_RUN := "run"
const HOW_JUMP := "jump"
const HOW_DROP := "drop"


## Handles an ACT press this tick. Runs before the player moves.
static func act(
	state: SimState,
	world: SimWorld,
	tuning: Tuning,
	pressed: int,
	events: Array[SimEvent],
) -> void:
	if (pressed & SimConst.ACT) == 0:
		return
	if state.player.carrying >= 0:
		if not try_door(state, world, tuning, events):
			release(state, world, tuning, events)
	else:
		pick(state, world, tuning, events)


## With a key in hand at a door: opens the first door there that takes the key and clears the
## level, or refuses. Returns false when there is no key in hand or no door at the player.
static func try_door(
	state: SimState,
	world: SimWorld,
	tuning: Tuning,
	events: Array[SimEvent],
) -> bool:
	var player := state.player
	var key := state.items[player.carrying]
	if key.kind != SimEntity.KEY:
		return false
	var body := SimSpace.player_rect(player, tuning)
	var refused := -1
	for i: int in world.doors.size():
		var door := world.doors[i]
		if not body.intersects(door.rect()):
			continue
		if door.keys.has(key.number):
			state.result = SimConst.CLEARED
			state.exit = door.exit
			state.cleared_tick = state.tick
			var tick := state.tick
			var opened := { "door": i, "exit": door.exit }
			events.append(SimEvent.new(tick, SimEvent.DOOR_OPENED, opened))
			var cleared := { "exit": door.exit, "ticks": state.level_ticks() }
			events.append(SimEvent.new(tick, SimEvent.LEVEL_CLEARED, cleared))
			return true
		if refused < 0:
			refused = i
	if refused < 0:
		return false
	var data := { "door": refused, "key": key.number }
	events.append(SimEvent.new(state.tick, SimEvent.DOOR_REFUSED, data))
	return true


## Picks up the nearest free item within reach in front of the player, if it fits above the head.
static func pick(state: SimState, world: SimWorld, tuning: Tuning, events: Array[SimEvent]) -> void:
	var player := state.player
	var body := SimSpace.player_rect(player, tuning)
	var reach := tuning.pickup_reach_px * SimConst.SUBPIXEL
	var zone := body.grow_individual(
		reach if player.facing < 0 else 0,
		0,
		reach if player.facing > 0 else 0,
		0,
	)
	var centre := body.position.x + (body.size.x >> 1)
	var best := -1
	var best_distance := 0
	for i: int in state.items.size():
		var item := state.items[i]
		if item.carried or not item.rect().intersects(zone) or not is_free(state, tuning, i):
			continue
		var distance := absi(item.x + (item.w >> 1) - centre)
		if best < 0 or distance < best_distance:
			best = i
			best_distance = distance
	if best < 0:
		return
	var picked := state.items[best]
	var was := picked.rect()
	var was_on_ground := picked.on_ground
	picked.carried = true
	player.carrying = best
	SimSpace.place_carried(state, tuning)
	var solids := SimSpace.player_solids(state, world)
	if TileCollision.blocked(world, SimSpace.body_rect(state, tuning), solids):
		picked.carried = false
		player.carrying = -1
		picked.x = was.position.x
		picked.y = was.position.y
		picked.on_ground = was_on_ground
		return
	var type := SimEvent.item_type(picked.kind, "picked")
	events.append(SimEvent.new(state.tick, type, { "item": best }))


## True when nothing rests on item `index`: no solid item and not the player.
static func is_free(state: SimState, tuning: Tuning, index: int) -> bool:
	var item := state.items[index].rect()
	if SimSpace.rests_on(SimSpace.player_rect(state.player, tuning), item):
		return false
	for i: int in state.items.size():
		var other := state.items[i]
		if i == index or not other.is_solid() or other.carried:
			continue
		if SimSpace.rests_on(other.rect(), item):
			return false
	return true


## Throws or drops the carried item.
static func release(
	state: SimState,
	world: SimWorld,
	tuning: Tuning,
	events: Array[SimEvent],
) -> void:
	var player := state.player
	var index := player.carrying
	var item := state.items[index]
	var how := HOW_DROP
	if not player.on_ground:
		how = HOW_JUMP
	elif absi(player.vx) >= tuning.throw_run_min_speed:
		how = HOW_RUN
	item.carried = false
	player.carrying = -1
	_out_of_walls(state, world, tuning, index)
	match how:
		HOW_JUMP:
			_throw(item, player, tuning.throw_jump_vx, tuning.throw_jump_vy)
		HOW_RUN:
			_throw(item, player, tuning.throw_run_vx, tuning.throw_run_vy)
		_:
			_drop_in_front(state, world, tuning, index)
	var data := { "item": index, "how": how }
	events.append(SimEvent.new(state.tick, SimEvent.item_type(item.kind, "thrown"), data))


## A throw keeps the player's own velocity and adds `forward` in the facing direction and `up`.
static func _throw(item: SimItem, player: SimPlayer, forward: int, up: int) -> void:
	var limit := Tuning.SPEED_LIMIT
	item.vx = clampi(player.vx + player.facing * forward, -limit, limit)
	item.vy = clampi(player.vy - up, -limit, limit)


## A key carried through a low passage pokes into the ceiling above the head. Let go there, it is
## moved down into the player's own space, feet level, centred or against whichever side is clear.
static func _out_of_walls(state: SimState, world: SimWorld, tuning: Tuning, index: int) -> void:
	var item := state.items[index]
	var gates: Array[Rect2i] = []
	for i: int in world.gates.size():
		gates.append(SimSpace.gate_rect(state, world, i))
	if not TileCollision.blocked(world, item.rect(), gates):
		return
	var body := SimSpace.player_rect(state.player, tuning)
	var y := body.end.y - item.h
	var xs: Array[int] = [
		body.position.x + Fixed.div_floor(body.size.x - item.w, 2),
		body.position.x,
		body.end.x - item.w,
	]
	item.y = y
	item.x = xs[0]
	for x: int in xs:
		if not TileCollision.blocked(world, Rect2i(x, y, item.w, item.h), gates):
			item.x = x
			return


## Sets the item down at the player's feet, in front. Where that is blocked, it is let go above the
## head and falls from there.
static func _drop_in_front(state: SimState, world: SimWorld, tuning: Tuning, index: int) -> void:
	var item := state.items[index]
	var body := SimSpace.player_rect(state.player, tuning)
	var x := body.end.x if state.player.facing > 0 else body.position.x - item.w
	var spot := Rect2i(x, body.end.y - item.h, item.w, item.h)
	var solids := SimSpace.item_solids(state, world, tuning, index)
	if not TileCollision.blocked(world, spot, solids):
		item.x = spot.position.x
		item.y = spot.position.y
	item.vx = 0
	item.vy = 0
