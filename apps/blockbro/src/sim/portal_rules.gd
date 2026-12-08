class_name PortalRules
## Paired portals (docs/GDD.md §4). Walking into a portal puts the player at its twin: feet on the
## twin's bottom edge, centred on it, speed kept, carried item and all. The twin does nothing until
## the player has stepped off it. Only the player uses portals, and only when its body fits there.


## Clears the arrival lock once the player is off that portal, then sends the player through the
## first portal it overlaps.
static func step(state: SimState, world: SimWorld, tuning: Tuning, events: Array[SimEvent]) -> void:
	var player := state.player
	var hitbox := SimSpace.player_rect(player, tuning)
	var lock := player.portal_lock
	if lock >= 0 and not hitbox.intersects(world.portals[lock].rect()):
		player.portal_lock = -1
	for i: int in world.portals.size():
		if i == player.portal_lock or not hitbox.intersects(world.portals[i].rect()):
			continue
		var twin := world.portals[i].twin
		var to := world.portals[twin].rect()
		var x := to.position.x + Fixed.div_floor(to.size.x - hitbox.size.x, 2)
		var y := to.end.y - hitbox.size.y
		var body := SimSpace.body_rect(state, tuning)
		var there := Rect2i(body.position + Vector2i(x - player.x, y - player.y), body.size)
		if TileCollision.blocked(world, there, SimSpace.player_solids(state, world)):
			continue
		player.x = x
		player.y = y
		player.portal_lock = twin
		SimSpace.place_carried(state, tuning)
		events.append(SimEvent.new(state.tick, SimEvent.PORTAL_USED, { "from": i, "to": twin }))
		return
