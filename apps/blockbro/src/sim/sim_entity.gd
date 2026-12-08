class_name SimEntity
## One thing placed in a level (docs/LEVEL_FORMAT.md): what it is, where it starts and how it is
## set up. Read-only during a run; what changes lives in SimState.

const BLOCK := "block"
const KEY := "key"
const DOOR := "door"
const BUTTON := "button"
const GATE := "gate"
const PORTAL := "portal"
const POWERUP := "powerup"
## Portal colours and power-up kinds a level may use.
const PORTAL_COLOURS := ["red", "blue", "green", "pink"]
const POWERS := ["speed"]

var kind: String
## Centre, in pixels.
var x: int
var y: int
## Size, in pixels.
var w: int
var h: int
## Keys: the key number, 1 to SimConst.MAX_KEY.
var number := 0
## Doors: the key numbers it opens for.
var keys: Array[int] = []
## Doors: which door slot it is, 1 to SimConst.MAX_EXIT. data/levels.json says where it leads.
var exit := 0
## Buttons: indexes into SimWorld.gates of the gates it moves.
var gates: Array[int] = []
## Gates: the offset from closed to fully open, in pixels.
var travel := Vector2i.ZERO
## Portals: the pair number, the index of the other portal in SimWorld.portals, and the colour.
var pair := 0
var twin := -1
var colour := ""
## Power-ups: what it gives (POWERS).
var power := ""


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
	var values := { "kind": kind, "x": x, "y": y, "w": w, "h": h }
	if kind == KEY:
		values["number"] = number
	elif kind == DOOR:
		values["keys"] = keys.duplicate()
		values["exit"] = exit
	elif kind == BUTTON:
		values["gates"] = gates.duplicate()
	elif kind == GATE:
		values["travel"] = [travel.x, travel.y]
	elif kind == PORTAL:
		values["pair"] = pair
		values["twin"] = twin
		values["colour"] = colour
	elif kind == POWERUP:
		values["power"] = power
	return values
