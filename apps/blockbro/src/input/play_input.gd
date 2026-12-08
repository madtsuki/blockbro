class_name PlayInput
## The input mask for this tick (docs/GDD.md §6). Keyboard only, on fixed keys, until the Input Map
## lands (docs/MIGRATION.md 2.6).

## Each mask bit with the physical keys that hold it.
const KEYS := {
	SimConst.LEFT: [KEY_LEFT, KEY_A],
	SimConst.RIGHT: [KEY_RIGHT, KEY_D],
	SimConst.UP: [KEY_UP, KEY_W],
	SimConst.DOWN: [KEY_DOWN, KEY_S],
	SimConst.JUMP: [KEY_SPACE, KEY_K],
	SimConst.ACT: [KEY_E, KEY_J],
}
## Mask bits in reading order, for `mask_text`.
const NAMES := {
	SimConst.LEFT: "LEFT",
	SimConst.RIGHT: "RIGHT",
	SimConst.UP: "UP",
	SimConst.DOWN: "DOWN",
	SimConst.JUMP: "JUMP",
	SimConst.ACT: "ACT",
	SimConst.REPORT: "REPORT",
}


## The bits whose keys are held now.
static func mask() -> int:
	var held := 0
	for bit: int in KEYS:
		for key: int in KEYS[bit]:
			if Input.is_physical_key_pressed(key as Key):
				held |= bit
	return held


## `mask` as text, such as `RIGHT+JUMP`, or `NONE`.
static func mask_text(mask: int) -> String:
	var names: PackedStringArray = []
	for bit: int in NAMES:
		if (mask & bit) != 0:
			names.append(str(NAMES[bit]))
	return "NONE" if names.is_empty() else "+".join(names)
