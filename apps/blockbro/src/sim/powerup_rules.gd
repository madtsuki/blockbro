class_name PowerupRules
## The speed power-up (docs/GDD.md §4, the Unity lolli). Touching one gives `boost_ticks` of faster
## running (`boost_speed_pct`) and higher jumps (`boost_jump_pct`); taking another starts the time
## again. A taken power-up comes back after `powerup_respawn_ticks`.


## Counts the boost down, brings taken power-ups back, then lets the player take one.
static func step(state: SimState, world: SimWorld, tuning: Tuning, events: Array[SimEvent]) -> void:
	var player := state.player
	if player.boost_ticks > 0:
		player.boost_ticks -= 1
		if player.boost_ticks == 0:
			events.append(SimEvent.new(state.tick, SimEvent.POWERUP_ENDED))
	var hitbox := SimSpace.player_rect(player, tuning)
	for i: int in world.powerups.size():
		if state.powerup_wait[i] > 0:
			state.powerup_wait[i] -= 1
			if state.powerup_wait[i] == 0:
				var back := { "powerup": i }
				events.append(SimEvent.new(state.tick, SimEvent.POWERUP_RESPAWNED, back))
			continue
		var powerup := world.powerups[i]
		if not hitbox.intersects(powerup.rect()):
			continue
		player.boost_ticks = tuning.boost_ticks
		state.powerup_wait[i] = tuning.powerup_respawn_ticks
		var taken := { "powerup": i, "kind": powerup.power }
		events.append(SimEvent.new(state.tick, SimEvent.POWERUP_TAKEN, taken))


## The run speed now: faster while boosted.
static func run_max_speed(player: SimPlayer, tuning: Tuning) -> int:
	if player.boost_ticks <= 0:
		return tuning.run_max_speed
	return mini(Fixed.percent(tuning.run_max_speed, tuning.boost_speed_pct), Tuning.SPEED_LIMIT)


## The jump speed now: higher while boosted.
static func jump_speed(player: SimPlayer, tuning: Tuning) -> int:
	if player.boost_ticks <= 0:
		return tuning.jump_speed
	return mini(Fixed.percent(tuning.jump_speed, tuning.boost_jump_pct), Tuning.SPEED_LIMIT)
