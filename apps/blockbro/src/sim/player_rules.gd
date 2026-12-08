class_name PlayerRules
## How the player runs and jumps in one tick. Forgiveness from docs/GDD.md §6: coyote time, a jump
## buffer and variable jump height (releasing JUMP while rising cuts the jump short).


## Advances `player` by one tick. `pressed` holds the bits that went down this tick.
static func step(
		player: SimPlayer,
		world: SimWorld,
		tuning: Tuning,
		mask: int,
		pressed: int,
		tick: int,
		events: Array[SimEvent],
) -> void:
	var w := tuning.player_width_px * SimConst.SUBPIXEL
	var h := tuning.player_height_px * SimConst.SUBPIXEL
	var was_on_ground := player.on_ground

	_run(player, tuning, mask)

	if (pressed & SimConst.JUMP) != 0:
		player.jump_buffer = tuning.jump_buffer_ticks
	if player.jump_buffer > 0 and (player.on_ground or player.coyote > 0):
		player.vy = -tuning.jump_speed
		player.on_ground = false
		player.jumping = true
		player.jump_buffer = 0
		player.coyote = 0
		events.append(SimEvent.new(tick, SimEvent.PLAYER_JUMPED))
	if player.jumping and (mask & SimConst.JUMP) == 0 and player.vy < 0:
		player.vy = Fixed.percent(player.vy, tuning.jump_cut_pct)
		player.jumping = false

	player.vy = mini(player.vy + tuning.gravity, tuning.max_fall_speed)

	var new_x := TileCollision.move_x(world, player.x, player.y, w, h, player.vx)
	if new_x != player.x + player.vx:
		player.vx = 0
	player.x = new_x

	var new_y := TileCollision.move_y(world, player.x, player.y, w, h, player.vy)
	if new_y != player.y + player.vy:
		if player.vy > 0 and not was_on_ground:
			events.append(SimEvent.new(tick, SimEvent.PLAYER_LANDED, { "speed": player.vy }))
		player.vy = 0
	player.y = new_y
	if player.vy >= 0:
		player.jumping = false

	player.on_ground = TileCollision.hits_solid(world, player.x, player.y + 1, w, h)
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
	player.vx = Fixed.approach(player.vx, dir * tuning.run_max_speed, rate)
	if dir != 0:
		player.facing = dir
