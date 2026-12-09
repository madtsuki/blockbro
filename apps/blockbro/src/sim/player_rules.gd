class_name PlayerRules
## How the player runs and jumps in one tick. Forgiveness from docs/GDD.md §6: coyote time, a jump
## buffer, variable jump height (releasing JUMP while rising cuts the jump short), apex hang
## (lighter gravity near the top of a jump while JUMP is held) and corner correction (a rising body
## that clips a ceiling corner by a few pixels slides past it). The player collides as its hitbox
## alone: a carried item is held in the hands and collides with nothing.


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

	player.vy = mini(player.vy + _gravity(player, tuning, mask), tuning.max_fall_speed)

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
	if new_y != by + player.vy and player.vy < 0:
		var moved := Rect2i(bx, by, body.size.x, body.size.y)
		var shift := _corner_shift(world, tuning, moved, player.vy, solids)
		if shift != 0:
			player.x += shift
			bx += shift
			new_y = by + player.vy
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


## Gravity this tick: lighter near the top of a jump while JUMP is held (apex hang).
static func _gravity(player: SimPlayer, tuning: Tuning, mask: int) -> int:
	var near_apex := not player.on_ground and absi(player.vy) < tuning.apex_hang_speed
	if near_apex and (mask & SimConst.JUMP) != 0:
		return maxi(1, Fixed.percent(tuning.gravity, tuning.apex_gravity_pct))
	return tuning.gravity


## How far to slide `body` sideways so that rising by `vy` clears a ceiling corner it clips: the
## nearest free spot up to `corner_correction_px` away, right first. 0 when there is none.
static func _corner_shift(
	world: SimWorld,
	tuning: Tuning,
	body: Rect2i,
	vy: int,
	solids: Array[Rect2i],
) -> int:
	var y := body.position.y
	var w := body.size.x
	var h := body.size.y
	for px: int in range(1, tuning.corner_correction_px + 1):
		for dir: int in [1, -1]:
			var shift := dir * px * SimConst.SUBPIXEL
			var x := body.position.x + shift
			if TileCollision.blocked(world, Rect2i(x, y, w, h), solids):
				continue
			if TileCollision.move_y(world, x, y, w, h, vy, solids) == y + vy:
				return shift
	return 0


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
