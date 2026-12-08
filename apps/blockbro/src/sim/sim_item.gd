class_name SimItem
## A block or key during a run: SimState.items[i] is the run's copy of SimWorld.items[i]. Position
## is the top-left corner, in sub-pixels.

var kind := SimEntity.BLOCK
var x := 0
var y := 0
var vx := 0
var vy := 0
var w := 0
var h := 0
## Keys: the key number. 0 for blocks.
var number := 0
var on_ground := false
## In the player's hands: it follows the player and nothing else moves it.
var carried := false


## A resting item where the level places it.
static func from_entity(entity: SimEntity) -> SimItem:
	var item := SimItem.new()
	item.kind = entity.kind
	item.number = entity.number
	var rect := entity.rect()
	item.x = rect.position.x
	item.y = rect.position.y
	item.w = rect.size.x
	item.h = rect.size.y
	return item


func rect() -> Rect2i:
	return Rect2i(x, y, w, h)


## Solid items (blocks) stop the player and other items; keys stop nothing.
func is_solid() -> bool:
	return kind == SimEntity.BLOCK


func to_dict() -> Dictionary:
	return {
		"kind": kind,
		"x": x,
		"y": y,
		"vx": vx,
		"vy": vy,
		"w": w,
		"h": h,
		"number": number,
		"on_ground": on_ground,
		"carried": carried,
	}


static func from_dict(values: Dictionary) -> SimItem:
	var item := SimItem.new()
	item.kind = values["kind"]
	item.x = values["x"]
	item.y = values["y"]
	item.vx = values["vx"]
	item.vy = values["vy"]
	item.w = values["w"]
	item.h = values["h"]
	item.number = values["number"]
	item.on_ground = values["on_ground"]
	item.carried = values["carried"]
	return item
