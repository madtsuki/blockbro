class_name SimSpace
## Where bodies are this tick, for collision: the player's hitbox, where a carried item is held,
## and the solid rectangles each moving thing collides with besides the tiles.


## The player's own hitbox, in sub-pixels.
static func player_rect(player: SimPlayer, tuning: Tuning) -> Rect2i:
	return Rect2i(
		player.x,
		player.y,
		tuning.player_width_px * SimConst.SUBPIXEL,
		tuning.player_height_px * SimConst.SUBPIXEL,
	)


## The player's body for collision: the hitbox alone. A carried item is held shrunk in the hands
## and collides with nothing, so the player fits wherever the hitbox does.
static func body_rect(state: SimState, tuning: Tuning) -> Rect2i:
	return player_rect(state.player, tuning)


## Puts the carried item in the player's hands: centred on the hitbox. It is not solid there.
static func place_carried(state: SimState, tuning: Tuning) -> void:
	if state.player.carrying < 0:
		return
	var item := state.items[state.player.carrying]
	var body := player_rect(state.player, tuning)
	item.x = body.position.x + Fixed.div_floor(body.size.x - item.w, 2)
	item.y = body.position.y + Fixed.div_floor(body.size.y - item.h, 2)
	item.vx = 0
	item.vy = 0
	item.on_ground = false


## True when `top` sits on `under`: its bottom edge on `under`'s top edge, overlapping sideways.
static func rests_on(top: Rect2i, under: Rect2i) -> bool:
	if top.end.y != under.position.y:
		return false
	return top.position.x < under.end.x and under.position.x < top.end.x


## Where gate `index` is now.
static func gate_rect(state: SimState, world: SimWorld, index: int) -> Rect2i:
	var closed := world.gates[index].rect()
	return Rect2i(closed.position + Vector2i(state.gate_x[index], state.gate_y[index]), closed.size)


## What stops the player besides tiles: gates and solid items on the ground or in flight.
static func player_solids(state: SimState, world: SimWorld) -> Array[Rect2i]:
	var solids: Array[Rect2i] = []
	for i: int in world.gates.size():
		solids.append(gate_rect(state, world, i))
	for item: SimItem in state.items:
		if item.is_solid() and not item.carried:
			solids.append(item.rect())
	return solids


## What stops item `index` besides tiles: gates, the player's body and the other solid items.
static func item_solids(
	state: SimState,
	world: SimWorld,
	tuning: Tuning,
	index: int,
) -> Array[Rect2i]:
	var solids: Array[Rect2i] = [body_rect(state, tuning)]
	for i: int in world.gates.size():
		solids.append(gate_rect(state, world, i))
	for i: int in state.items.size():
		var other := state.items[i]
		if i != index and other.is_solid() and not other.carried:
			solids.append(other.rect())
	return solids
