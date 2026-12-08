class_name PlayInput
## The input mask for this tick (docs/GDD.md §6): one bit per held action. Keyboard, gamepad and
## the touch controls all go through the Input Map (InputActions), so the sim never sees a device.

## Each mask bit with the action that holds it, in reading order for `mask_text`.
const ACTIONS := {
	SimConst.LEFT: InputActions.MOVE_LEFT,
	SimConst.RIGHT: InputActions.MOVE_RIGHT,
	SimConst.UP: InputActions.MOVE_UP,
	SimConst.DOWN: InputActions.MOVE_DOWN,
	SimConst.JUMP: InputActions.JUMP,
	SimConst.ACT: InputActions.ACT,
	SimConst.REPORT: InputActions.REPORT,
}
const NAMES := {
	SimConst.LEFT: "LEFT",
	SimConst.RIGHT: "RIGHT",
	SimConst.UP: "UP",
	SimConst.DOWN: "DOWN",
	SimConst.JUMP: "JUMP",
	SimConst.ACT: "ACT",
	SimConst.REPORT: "REPORT",
}


## The bits whose actions are held now.
static func mask() -> int:
	var held := 0
	for bit: int in ACTIONS:
		var action: StringName = ACTIONS[bit]
		if InputMap.has_action(action) and Input.is_action_pressed(action):
			held |= bit
	return held


## `mask` as text, such as `RIGHT+JUMP`, or `NONE`.
static func mask_text(mask: int) -> String:
	var names: PackedStringArray = []
	for bit: int in NAMES:
		if (mask & bit) != 0:
			names.append(str(NAMES[bit]))
	return "NONE" if names.is_empty() else "+".join(names)
