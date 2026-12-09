class_name HitboxView
extends Node2D
## Debug (F1): every rectangle the sim uses this tick, exactly where the sim has it, not smoothed.

var _boxes: Array[Rect2] = []


func show_state(sim: Sim, state: SimState) -> void:
	if not visible:
		return
	var world := sim.world
	var rects: Array[Rect2i] = [SimSpace.body_rect(state, sim.tuning)]
	for item: SimItem in state.items:
		if not item.carried:
			rects.append(item.rect())
	for i: int in world.gates.size():
		rects.append(SimSpace.gate_rect(state, world, i))
	for entity: SimEntity in world.doors + world.buttons + world.portals + world.powerups:
		rects.append(entity.rect())
	_boxes.clear()
	for rect: Rect2i in rects:
		var at := Vector2(rect.position) / SimConst.SUBPIXEL
		_boxes.append(Rect2(at, Vector2(rect.size) / SimConst.SUBPIXEL))
	queue_redraw()


func _draw() -> void:
	for box: Rect2 in _boxes:
		draw_rect(box, ViewPalette.HITBOX, false, 1.0)
