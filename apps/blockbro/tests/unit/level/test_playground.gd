extends GutTest
## The playground (levels/playground.json) uses every mechanic, and a bot that reads the state each
## tick clears it through its door: pick up the block, set it on the button, jump it, go under the
## opened gate, through the portal, take the power-up, make the boosted jump onto the ledge and
## carry the key to the door. It stands in for a recorded solution replay until the ported levels
## get human ones (docs/MIGRATION.md, phase 3).

const PX := SimConst.SUBPIXEL
const RIGHT := SimConst.RIGHT
const LEFT := SimConst.LEFT
const JUMP := SimConst.JUMP
const ACT := SimConst.ACT
## Indexes into SimState.items: blocks come first, then keys.
const BLOCK := 0
const KEY := 1

var _sim: Sim
var _state: SimState
var _seen: Array[String] = []


func before_each() -> void:
	var world := LevelLibrary.load_world("playground")
	assert_true(world.is_valid(), str(world.errors))
	_sim = Sim.new(world, TuningFile.read())
	_state = _sim.new_state(1)
	_seen.clear()


func test_the_playground_uses_every_mechanic() -> void:
	var world := _sim.world
	var kinds: Array[String] = []
	var entities := world.items + world.doors + world.buttons + world.gates
	for entity: SimEntity in entities + world.portals + world.powerups:
		if not kinds.has(entity.kind):
			kinds.append(entity.kind)
	assert_eq(kinds.size(), 7, str(kinds))


func test_a_bot_clears_the_playground() -> void:
	var at_block := func() -> bool:
		return _right() >= 118 * PX
	if not _until(RIGHT, at_block, 200, "walk to the block"):
		return
	_step(RIGHT | ACT)
	assert_eq(_state.player.carrying, BLOCK, "picked up the block")
	var at_button := func() -> bool:
		return _right() >= 236 * PX
	if not _until(RIGHT, at_button, 200, "carry it to the button"):
		return
	var stopped := func() -> bool:
		return _state.player.vx == 0
	if not _until(0, stopped, 60, "stop"):
		return
	_step(ACT)
	assert_eq(_state.player.carrying, -1, "set the block down")
	assert_true(_state.buttons_down[0], "the block is on the button")
	var open := func() -> bool:
		return _state.gate_y[0] <= -96 * PX
	if not _until(0, open, 200, "wait for the gate"):
		return
	var past_block := func() -> bool:
		return _state.player.x >= 290 * PX
	if not _until(RIGHT | JUMP, past_block, 200, "jump the block"):
		return
	var through := func() -> bool:
		return _seen.has(SimEvent.PORTAL_USED)
	if not _until(RIGHT, through, 200, "go under the gate and through the portal"):
		return
	var boosted := func() -> bool:
		return _state.player.boost_ticks > 0
	if not _until(RIGHT, boosted, 120, "take the power-up"):
		return
	var run_up := func() -> bool:
		return _right() >= 690 * PX
	if not _until(RIGHT, run_up, 60, "run at the ledge"):
		return
	var on_ledge := func() -> bool:
		return _state.player.on_ground and _feet() <= 128 * PX
	if not _until(RIGHT | JUMP, on_ledge, 150, "boosted jump onto the ledge"):
		return
	if not _pick_key():
		return
	var at_door := func() -> bool:
		return _right() >= 1192 * PX
	if not _until(RIGHT, at_door, 300, "carry the key to the door"):
		return
	_step(RIGHT | ACT)
	assert_has(_seen, SimEvent.LEVEL_CLEARED)
	assert_eq(_state.result, SimConst.CLEARED)
	assert_eq(_state.exit, 1)
	for type: String in [SimEvent.BUTTON_DOWN, SimEvent.GATE_MOVED, SimEvent.POWERUP_TAKEN]:
		assert_has(_seen, type)


## Walks toward the key and presses ACT once it is within reach; retries if a press misses.
func _pick_key() -> bool:
	var reach := _sim.tuning.pickup_reach_px * PX
	var acted := false
	for _i: int in 200:
		if _state.player.carrying == KEY:
			return true
		var hitbox := SimSpace.player_rect(_state.player, _sim.tuning)
		var key := _state.items[KEY].rect()
		var mask := RIGHT if hitbox.get_center().x < key.get_center().x else LEFT
		if hitbox.grow_individual(reach, 0, reach, 0).intersects(key) and not acted:
			mask |= ACT
			acted = true
		else:
			acted = false
		_step(mask)
	fail_test("pick up the key: not done at %s" % _where())
	return false


## Steps holding `mask` until `done` is true. Fails the test after `budget` ticks.
func _until(mask: int, done: Callable, budget: int, what: String) -> bool:
	for _i: int in budget:
		if done.call():
			return true
		_step(mask)
	if done.call():
		return true
	fail_test("%s: not done after %d ticks, at %s" % [what, budget, _where()])
	return false


func _step(mask: int) -> void:
	for event: SimEvent in _sim.step(_state, mask):
		_seen.append(event.type)


func _right() -> int:
	return _state.player.x + _sim.tuning.player_width_px * PX


func _feet() -> int:
	return _state.player.y + _sim.tuning.player_height_px * PX


func _where() -> String:
	var player := _state.player
	var at := Vector2(player.x, player.y) / PX
	var values := [_state.tick, at, player.vx, player.vy, player.on_ground, player.carrying]
	return "tick %d px %s v %d,%d ground %s carrying %d" % values
