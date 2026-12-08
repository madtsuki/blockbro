class_name SimEntity
## One thing placed in a level (docs/LEVEL_FORMAT.md): what it is, where it starts and how it is
## set up. Read-only during a run; what changes lives in SimState.

const BLOCK := "block"

var kind: String
## Centre, in pixels.
var x: int
var y: int
## Size, in pixels.
var w: int
var h: int


func _init(p_kind: String, p_x: int, p_y: int, p_w: int, p_h: int) -> void:
	kind = p_kind
	x = p_x
	y = p_y
	w = p_w
	h = p_h


## Top-left corner and size, in sub-pixels.
func rect() -> Rect2i:
	return Rect2i(
		(2 * x - w) * SimConst.HALF_PX,
		(2 * y - h) * SimConst.HALF_PX,
		w * SimConst.SUBPIXEL,
		h * SimConst.SUBPIXEL,
	)


func to_dict() -> Dictionary:
	return { "kind": kind, "x": x, "y": y, "w": w, "h": h }
