class_name SimPlayer
## The player's part of SimState. Position is the top-left corner of the hitbox, in sub-pixels,
## with y growing downward like Godot's 2D axes.

var x := 0
var y := 0
var vx := 0
var vy := 0
## -1 left, 1 right. Kept when standing still.
var facing := 1
var on_ground := false
## Rising from a jump that releasing JUMP can still cut short.
var jumping := false
## Ticks left in which a jump still works after walking off a ledge.
var coyote := 0
## Ticks left in which a JUMP press waits for the ground.
var jump_buffer := 0
## Index into SimState.items of the item held above the head, or -1.
var carrying := -1
## Index into SimWorld.portals of the portal just arrived at, which does nothing until the player
## has stepped off it; -1 when none.
var portal_lock := -1
## Ticks left of the speed power-up.
var boost_ticks := 0


func to_dict() -> Dictionary:
	return {
		"x": x,
		"y": y,
		"vx": vx,
		"vy": vy,
		"facing": facing,
		"on_ground": on_ground,
		"jumping": jumping,
		"coyote": coyote,
		"jump_buffer": jump_buffer,
		"carrying": carrying,
		"portal_lock": portal_lock,
		"boost_ticks": boost_ticks,
	}


static func from_dict(values: Dictionary) -> SimPlayer:
	var player := SimPlayer.new()
	player.x = values["x"]
	player.y = values["y"]
	player.vx = values["vx"]
	player.vy = values["vy"]
	player.facing = values["facing"]
	player.on_ground = values["on_ground"]
	player.jumping = values["jumping"]
	player.coyote = values["coyote"]
	player.jump_buffer = values["jump_buffer"]
	player.carrying = values["carrying"]
	player.portal_lock = values["portal_lock"]
	player.boost_ticks = values["boost_ticks"]
	return player
