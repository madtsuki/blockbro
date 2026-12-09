class_name GateRules
## Buttons and gates (docs/GDD.md §4). A button is down while the player or a block overlaps it. A
## gate slides toward open (SimEntity.travel) while any of its buttons is down, and back to closed
## otherwise, `gate_speed` per tick on each axis. Gates pass through tiles but not through bodies:
## a gate stops flush against the player or an item in its way, and carries what rests on it. A
## rising gate stops when its load cannot go higher, so nothing is ever crushed.

## Body id of the player (its hitbox; what it carries is not solid); items use their index in
## SimState.items.
const PLAYER := -1


## Updates the buttons, then moves each gate by one tick, in level order.
static func step(state: SimState, world: SimWorld, tuning: Tuning, events: Array[SimEvent]) -> void:
	var was_open := _wanted_open(state, world)
	for i: int in world.buttons.size():
		var down := _pressed(state, world, tuning, i)
		if down == state.buttons_down[i]:
			continue
		state.buttons_down[i] = down
		var type := SimEvent.BUTTON_UP
		if down:
			type = SimEvent.BUTTON_DOWN
		events.append(SimEvent.new(state.tick, type, { "button": i }))
	var open := _wanted_open(state, world)
	for g: int in world.gates.size():
		if open[g] != was_open[g]:
			var moved := { "gate": g, "open": open[g] }
			events.append(SimEvent.new(state.tick, SimEvent.GATE_MOVED, moved))
		var target := Vector2i.ZERO
		if open[g]:
			target = world.gates[g].travel * SimConst.SUBPIXEL
		var dx := Fixed.approach(state.gate_x[g], target.x, tuning.gate_speed) - state.gate_x[g]
		_slide(state, world, tuning, g, Vector2i(dx, 0))
		var dy := Fixed.approach(state.gate_y[g], target.y, tuning.gate_speed) - state.gate_y[g]
		_slide(state, world, tuning, g, Vector2i(0, dy))


## Per gate: true while one of its buttons is down.
static func _wanted_open(state: SimState, world: SimWorld) -> Array[bool]:
	var open: Array[bool] = []
	open.resize(world.gates.size())
	open.fill(false)
	for i: int in world.buttons.size():
		if state.buttons_down[i]:
			for g: int in world.buttons[i].gates:
				open[g] = true
	return open


## True while the player or a block that is not carried overlaps button `index`.
static func _pressed(state: SimState, world: SimWorld, tuning: Tuning, index: int) -> bool:
	var plate := world.buttons[index].rect()
	if plate.intersects(SimSpace.player_rect(state.player, tuning)):
		return true
	for item: SimItem in state.items:
		if item.is_solid() and not item.carried and plate.intersects(item.rect()):
			return true
	return false


## Moves gate `index` by `d`, along one axis. It stops flush against a body in its way. What rests
## on it moves with it as far as it can; a rising gate rises only as far as its load can.
static func _slide(
	state: SimState,
	world: SimWorld,
	tuning: Tuning,
	index: int,
	d: Vector2i,
) -> void:
	if d == Vector2i.ZERO:
		return
	var gate := SimSpace.gate_rect(state, world, index)
	var riders := _riders(state, tuning, gate)
	var gate_d := d
	for id: int in _bodies(state):
		if not riders.has(id):
			gate_d = _stop_short(gate, gate_d, _body_rect(state, tuning, id))
	var load_d := gate_d
	for id: int in riders:
		load_d = _how_far(state, world, tuning, index, riders, id, load_d)
	if d.y < 0:
		gate_d = load_d
	state.gate_x[index] += gate_d.x
	state.gate_y[index] += gate_d.y
	for id: int in riders:
		_shift(state, id, load_d)
	SimSpace.place_carried(state, tuning)


## `d` cut short so that `gate`, moved by it, stops flush against `body`. A body the gate already
## overlaps does not stop it.
static func _stop_short(gate: Rect2i, d: Vector2i, body: Rect2i) -> Vector2i:
	var swept := gate.merge(Rect2i(gate.position + d, gate.size))
	if gate.intersects(body) or not swept.intersects(body):
		return d
	if d.x > 0:
		return Vector2i(body.position.x - gate.end.x, 0)
	if d.x < 0:
		return Vector2i(body.end.x - gate.position.x, 0)
	if d.y > 0:
		return Vector2i(0, body.position.y - gate.end.y)
	return Vector2i(0, body.end.y - gate.position.y)


## Ids of the bodies resting on `gate`, or on a body resting on it, and so on up. Keys ride but
## hold nothing up.
static func _riders(state: SimState, tuning: Tuning, gate: Rect2i) -> Array[int]:
	var riders: Array[int] = []
	var supports: Array[Rect2i] = [gate]
	var grew := true
	while grew:
		grew = false
		for id: int in _bodies(state):
			if riders.has(id):
				continue
			var body := _body_rect(state, tuning, id)
			for support: Rect2i in supports:
				if SimSpace.rests_on(body, support):
					riders.append(id)
					if id == PLAYER or state.items[id].is_solid():
						supports.append(body)
					grew = true
					break
	return riders


## `d` cut short to how far body `id` can move: tiles, the other gates and the bodies that are not
## riding stop it.
static func _how_far(
	state: SimState,
	world: SimWorld,
	tuning: Tuning,
	index: int,
	riders: Array[int],
	id: int,
	d: Vector2i,
) -> Vector2i:
	var solids: Array[Rect2i] = []
	for g: int in world.gates.size():
		if g != index:
			solids.append(SimSpace.gate_rect(state, world, g))
	for other: int in _bodies(state):
		if not riders.has(other) and _stops(state, other, id):
			solids.append(_body_rect(state, tuning, other))
	var body := _body_rect(state, tuning, id)
	var x := body.position.x
	var y := body.position.y
	var w := body.size.x
	var h := body.size.y
	if d.x != 0:
		return Vector2i(TileCollision.move_x(world, x, y, w, h, d.x, solids) - x, 0)
	return Vector2i(0, TileCollision.move_y(world, x, y, w, h, d.y, solids) - y)


## Whether body `other` stops body `id`: blocks stop everything, the player stops items.
static func _stops(state: SimState, other: int, id: int) -> bool:
	if other == id:
		return false
	if other == PLAYER:
		return true
	return state.items[other].is_solid()


## The player and every item that is not carried.
static func _bodies(state: SimState) -> Array[int]:
	var ids: Array[int] = [PLAYER]
	for i: int in state.items.size():
		if not state.items[i].carried:
			ids.append(i)
	return ids


static func _body_rect(state: SimState, tuning: Tuning, id: int) -> Rect2i:
	if id == PLAYER:
		return SimSpace.body_rect(state, tuning)
	return state.items[id].rect()


static func _shift(state: SimState, id: int, d: Vector2i) -> void:
	if id == PLAYER:
		state.player.x += d.x
		state.player.y += d.y
		return
	state.items[id].x += d.x
	state.items[id].y += d.y
