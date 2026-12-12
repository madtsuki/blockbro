class_name CarryRules
## ACT with empty hands picks up the nearest block or key within reach on any side: beside the
## player, above, or under the feet. It is held shrunk in the hands and collides with nothing. ACT
## while carrying throws or drops it (docs/GDD.md §2): running throws far and flat, jumping throws
## high, standing drops it at the feet in front. ACT while carrying a key in front of a door tries
## the door instead: the right key opens it and clears the level; a wrong key is refused and stays
## in hand.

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


## Picks up the nearest free item within reach on any side of the player (beside, above, or under
## the feet), if no tile lies between them. Nearest is by distance between centres; on a tie, the
## item the player faces wins. It is held shrunk in the hands and collides with nothing, so it
## needs no room.
static func pick(state: SimState, world: SimWorld, tuning: Tuning, events: Array[SimEvent]) -> void:
	var player := state.player
	var body := SimSpace.player_rect(player, tuning)
	var reach := tuning.pickup_reach_px * SimConst.SUBPIXEL
	var zone := body.grow(reach)
	var centre := body.get_center()
	var best := -1
	var best_score := 0
	for i: int in state.items.size():
		var item := state.items[i]
		var rect := item.rect()
		if item.carried or not rect.intersects(zone) or not is_free(state, i):
			continue
		if _wall_between(world, body, rect):
			continue
		var offset := rect.get_center() - centre
		var behind := 1 if signi(offset.x) == -player.facing else 0
		var score := (absi(offset.x) + absi(offset.y)) * 2 + behind
		if best < 0 or score < best_score:
			best = i
			best_score = score
	if best < 0:
		return
	var picked := state.items[best]
	picked.carried = true
	player.carrying = best
	SimSpace.place_carried(state, tuning)
	var type := SimEvent.item_type(picked.kind, "picked")
	events.append(SimEvent.new(state.tick, type, { "item": best }))


## True when no solid item rests on item `index`. The player standing on it does not count: the
## player can pick up the block under their feet.
static func is_free(state: SimState, index: int) -> bool:
	var item := state.items[index].rect()
	for i: int in state.items.size():
		var other := state.items[i]
		if i == index or not other.is_solid() or other.carried:
			continue
		if SimSpace.rests_on(other.rect(), item):
			return false
	return true


## Throws or drops the carried item. It leaves the hands full size, so it needs room: a throw
## starts above the head (centred, else flush with a side of the hitbox), else in front at the
## feet; a drop goes in front at the feet, else on top of the block in front, else above the
## head. A key, which stops nothing, may
## also go at the player's feet in the player's own space. Where none fits (a block, facing a wall
## under a low ceiling) it stays in hand.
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
	var body := SimSpace.player_rect(player, tuning)
	var top := body.position.y - item.h
	var centred := body.position.x + Fixed.div_floor(body.size.x - item.w, 2)
	var front_x := body.end.x if player.facing > 0 else body.position.x - item.w
	var in_front: Array[Rect2i] = [Rect2i(front_x, body.end.y - item.h, item.w, item.h)]
	# Above the head: centred, else flush with either side of the hitbox (beside a wall).
	var above: Array[Rect2i] = [
		Rect2i(centred, top, item.w, item.h),
		Rect2i(body.position.x, top, item.w, item.h),
		Rect2i(body.end.x - item.w, top, item.w, item.h),
	]
	var solids := SimSpace.item_solids(state, world, tuning, index)
	var spots: Array[Rect2i] = []
	if how == HOW_DROP:
		spots.append_array(in_front)
		var stack := _on_stack_in_front(state, index, in_front[0])
		if stack.size != Vector2i.ZERO:
			spots.append(stack)
		spots.append_array(above)
	else:
		spots.append_array(above)
		spots.append_array(in_front)
	if not item.is_solid():
		# A key stops nothing, so it may also go down into the player's own space, feet level.
		var feet := body.end.y - item.h
		for spot: Rect2i in above:
			spots.append(Rect2i(spot.position.x, feet, item.w, item.h))
		solids.erase(body)
	var spot := Rect2i()
	for candidate: Rect2i in spots:
		if not TileCollision.blocked(world, candidate, solids):
			spot = candidate
			break
	if spot.size == Vector2i.ZERO:
		return
	item.carried = false
	player.carrying = -1
	item.x = spot.position.x
	item.y = spot.position.y
	item.vx = 0
	item.vy = 0
	match how:
		HOW_JUMP:
			_throw(item, player, tuning.throw_jump_vx, tuning.throw_jump_vy)
		HOW_RUN:
			_throw(item, player, tuning.throw_run_vx, tuning.throw_run_vy)
	var data := { "item": index, "how": how }
	events.append(SimEvent.new(state.tick, SimEvent.item_type(item.kind, "thrown"), data))


## Where a drop goes when a solid item fills the spot in front: on top of the stack the player
## faces, lined up with the item nearest the player, above the highest item resting on it. A zero
## rect when no item is in front.
static func _on_stack_in_front(state: SimState, index: int, front: Rect2i) -> Rect2i:
	var item := state.items[index]
	var facing := state.player.facing
	var base := -1
	for i: int in state.items.size():
		var other := state.items[i]
		if i == index or not other.is_solid() or other.carried:
			continue
		if not other.rect().intersects(front):
			continue
		if base < 0 or (other.x - state.items[base].x) * facing < 0:
			base = i
	if base < 0:
		return Rect2i()
	var top := state.items[base].rect()
	var climbed := true
	while climbed:
		climbed = false
		for i: int in state.items.size():
			var other := state.items[i]
			if i == index or not other.is_solid() or other.carried:
				continue
			if SimSpace.rests_on(other.rect(), top):
				top = other.rect()
				climbed = true
				break
	var x := top.position.x + Fixed.div_floor(top.size.x - item.w, 2)
	return Rect2i(x, top.position.y - item.h, item.w, item.h)


## True when a solid tile fills part of the gap between `body` and `item`, so the player cannot
## reach through a floor or wall. Touching or overlapping bodies have no gap.
static func _wall_between(world: SimWorld, body: Rect2i, item: Rect2i) -> bool:
	var x := _gap(body.position.x, body.end.x, item.position.x, item.end.x)
	var y := _gap(body.position.y, body.end.y, item.position.y, item.end.y)
	if x.y <= x.x or y.y <= y.x:
		return false
	return TileCollision.hits_solid(world, x.x, y.x, x.y - x.x, y.y - y.x)


## On one axis, the span [from, to) between two intervals, or their overlap when they overlap.
static func _gap(a_start: int, a_end: int, b_start: int, b_end: int) -> Vector2i:
	if a_end <= b_start:
		return Vector2i(a_end, b_start)
	if b_end <= a_start:
		return Vector2i(b_end, a_start)
	return Vector2i(maxi(a_start, b_start), mini(a_end, b_end))


## A throw keeps the player's own velocity and adds `forward` in the facing direction and `up`.
static func _throw(item: SimItem, player: SimPlayer, forward: int, up: int) -> void:
	var limit := Tuning.SPEED_LIMIT
	item.vx = clampi(player.vx + player.facing * forward, -limit, limit)
	item.vy = clampi(player.vy - up, -limit, limit)
