class_name PlayerRules
## How the player runs and jumps in one tick. Forgiveness from docs/GDD.md §6: coyote time, a jump
## buffer and variable jump height (releasing JUMP while rising cuts the jump short). The player
## collides as its body: the hitbox plus a carried item above the head.


## Advances the player by one tick. `pressed` holds the bits that went down this tick.
static func step(
	state: SimState,
	world: SimWorld,
	tuning: Tuning,
	mask: int,
	pressed: int,
	events: Array[SimEvent],
) -> void:
	var player := state.player
	var tick := state.tick
	var was_on_ground := player.on_ground

	_run(player, tuning, mask)

	if (pressed & SimConst.JUMP) != 0:
		player.jump_buffer = tuning.jump_buffer_ticks
	if player.jump_buffer > 0 and (player.on_ground or player.coyote > 0):
		player.vy = -PowerupRules.jump_speed(player, tuning)
		player.on_ground = false
		player.jumping = true
		player.jump_buffer = 0
		player.coyote = 0
		events.append(SimEvent.new(tick, SimEvent.PLAYER_JUMPED))
	if player.jumping and (mask & SimConst.JUMP) == 0 and player.vy < 0:
		player.vy = Fixed.percent(player.vy, tuning.jump_cut_pct)
		player.jumping = false

	player.vy = mini(player.vy + tuning.gravity, tuning.max_fall_speed)

	var solids := SimSpace.player_solids(state, world)
	var body := SimSpace.body_rect(state, tuning)
	var bx := body.position.x
	var by := body.position.y
	var new_x := TileCollision.move_x(world, bx, by, body.size.x, body.size.y, player.vx, solids)
	if new_x != bx + player.vx:
		player.vx = 0
	player.x += new_x - bx
	bx = new_x

	var new_y := TileCollision.move_y(world, bx, by, body.size.x, body.size.y, player.vy, solids)
	if new_y != by + player.vy:
		if player.vy > 0 and not was_on_ground:
			events.append(SimEvent.new(tick, SimEvent.PLAYER_LANDED, { "speed": player.vy }))
		player.vy = 0
	player.y += new_y - by
	if player.vy >= 0:
		player.jumping = false
	SimSpace.place_carried(state, tuning)

	player.on_ground = TileCollision.on_ground(world, SimSpace.body_rect(state, tuning), solids)
	if player.on_ground:
		player.coyote = tuning.coyote_ticks
	elif not was_on_ground and player.coyote > 0:
		player.coyote -= 1
	if player.jump_buffer > 0:
		player.jump_buffer -= 1


## Horizontal speed: accelerate toward the held direction, slow down when nothing is held, and
## turn faster than from a standstill. Air control uses its own rates.
static func _run(player: SimPlayer, tuning: Tuning, mask: int) -> void:
	var dir := 0
	if (mask & SimConst.RIGHT) != 0:
		dir += 1
	if (mask & SimConst.LEFT) != 0:
		dir -= 1
	var rate: int
	if dir == 0:
		rate = tuning.run_decel if player.on_ground else tuning.air_decel
	elif player.vx != 0 and signi(player.vx) != dir:
		rate = tuning.run_turn_accel if player.on_ground else tuning.air_accel
	else:
		rate = tuning.run_accel if player.on_ground else tuning.air_accel
	var top_speed := PowerupRules.run_max_speed(player, tuning)
	player.vx = Fixed.approach(player.vx, dir * top_speed, rate)
	if dir != 0:
		player.facing = dir
