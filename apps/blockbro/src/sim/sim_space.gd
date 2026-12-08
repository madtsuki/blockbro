class_name SimSpace
## Where bodies are this tick, for collision: the player's hitbox, its body while carrying, and the
## solid rectangles each moving thing collides with besides the tiles.


## The player's own hitbox, in sub-pixels.
static func player_rect(player: SimPlayer, tuning: Tuning) -> Rect2i:
	return Rect2i(
		player.x,
		player.y,
		tuning.player_width_px * SimConst.SUBPIXEL,
		tuning.player_height_px * SimConst.SUBPIXEL,
	)


## The player's body for collision: the hitbox, plus the carried item above the head.
static func body_rect(state: SimState, tuning: Tuning) -> Rect2i:
	var body := player_rect(state.player, tuning)
	if state.player.carrying < 0:
		return body
	return body.merge(state.items[state.player.carrying].rect())


## Puts the carried item above the player's head, centred.
static func place_carried(state: SimState, tuning: Tuning) -> void:
	if state.player.carrying < 0:
		return
	var item := state.items[state.player.carrying]
	var body := player_rect(state.player, tuning)
	item.x = body.position.x + Fixed.div_floor(body.size.x - item.w, 2)
	item.y = body.position.y - item.h
	item.vx = 0
	item.vy = 0
	item.on_ground = false


## What stops the player besides tiles: solid items on the ground or in flight.
static func player_solids(state: SimState) -> Array[Rect2i]:
	var solids: Array[Rect2i] = []
	for item: SimItem in state.items:
		if item.is_solid() and not item.carried:
			solids.append(item.rect())
	return solids


## What stops item `index` besides tiles: the player's body and the other solid items.
static func item_solids(state: SimState, tuning: Tuning, index: int) -> Array[Rect2i]:
	var solids: Array[Rect2i] = [body_rect(state, tuning)]
	for i: int in state.items.size():
		var other := state.items[i]
		if i != index and other.is_solid() and not other.carried:
			solids.append(other.rect())
	return solids
