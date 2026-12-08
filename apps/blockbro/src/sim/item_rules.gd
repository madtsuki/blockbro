class_name ItemRules
## Items that are not carried fall, slide to a stop and stack. They collide with tiles, solid items
## (blocks) and the player's body (a block can land on the player's head); nothing collides with a
## key. An item that falls out of the bottom of the level goes back to where the level placed it.


## Moves every item that is not carried by one tick, in level order.
static func step(state: SimState, world: SimWorld, tuning: Tuning, events: Array[SimEvent]) -> void:
	var bottom := world.height * SimConst.TILE
	for i: int in state.items.size():
		var item := state.items[i]
		if item.carried:
			continue
		var solids := SimSpace.item_solids(state, world, tuning, i)
		var friction := tuning.item_ground_decel if item.on_ground else tuning.item_air_decel
		item.vx = Fixed.approach(item.vx, 0, friction)
		item.vy = mini(item.vy + tuning.gravity, tuning.max_fall_speed)
		var was_on_ground := item.on_ground

		var new_x := TileCollision.move_x(world, item.x, item.y, item.w, item.h, item.vx, solids)
		if new_x != item.x + item.vx:
			item.vx = 0
		item.x = new_x
		var new_y := TileCollision.move_y(world, item.x, item.y, item.w, item.h, item.vy, solids)
		if new_y != item.y + item.vy:
			if item.vy > 0 and not was_on_ground:
				var data := { "item": i, "speed": item.vy }
				var landed := SimEvent.item_type(item.kind, "landed")
				events.append(SimEvent.new(state.tick, landed, data))
			item.vy = 0
		item.y = new_y
		item.on_ground = TileCollision.on_ground(world, item.rect(), solids)

		if item.y >= bottom:
			respawn(state, world, i)
			var respawned := SimEvent.item_type(item.kind, "respawned")
			events.append(SimEvent.new(state.tick, respawned, { "item": i }))


## Puts item `index` back where the level placed it, at rest and out of the player's hands.
static func respawn(state: SimState, world: SimWorld, index: int) -> void:
	if state.player.carrying == index:
		state.player.carrying = -1
	state.items[index] = SimItem.from_entity(world.items[index])
