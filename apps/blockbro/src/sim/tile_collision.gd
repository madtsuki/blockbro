class_name TileCollision
## Moves an axis-aligned box through a SimWorld's tile grid, one axis at a time. Boxes are in
## sub-pixels: top-left corner (x, y), size (w, h).


## True when the box overlaps a solid tile.
static func hits_solid(world: SimWorld, x: int, y: int, w: int, h: int) -> bool:
	var col_first := Fixed.div_floor(x, SimConst.TILE)
	var col_last := Fixed.div_floor(x + w - 1, SimConst.TILE)
	var row_first := Fixed.div_floor(y, SimConst.TILE)
	var row_last := Fixed.div_floor(y + h - 1, SimConst.TILE)
	for ty: int in range(row_first, row_last + 1):
		for tx: int in range(col_first, col_last + 1):
			if world.is_solid(tx, ty):
				return true
	return false


## The new x after moving by `dx`, stopping flush against the first solid tile. Moves in steps
## under one tile, so a fast box cannot pass through a wall.
static func move_x(world: SimWorld, x: int, y: int, w: int, h: int, dx: int) -> int:
	var pos := x
	var left := dx
	while left != 0:
		var stride := clampi(left, 1 - SimConst.TILE, SimConst.TILE - 1)
		var next := pos + stride
		if hits_solid(world, next, y, w, h):
			if stride > 0:
				return Fixed.div_floor(next + w - 1, SimConst.TILE) * SimConst.TILE - w
			return (Fixed.div_floor(next, SimConst.TILE) + 1) * SimConst.TILE
		pos = next
		left -= stride
	return pos


## The new y after moving by `dy`; see `move_x`.
static func move_y(world: SimWorld, x: int, y: int, w: int, h: int, dy: int) -> int:
	var pos := y
	var left := dy
	while left != 0:
		var stride := clampi(left, 1 - SimConst.TILE, SimConst.TILE - 1)
		var next := pos + stride
		if hits_solid(world, x, next, w, h):
			if stride > 0:
				return Fixed.div_floor(next + h - 1, SimConst.TILE) * SimConst.TILE - h
			return (Fixed.div_floor(next, SimConst.TILE) + 1) * SimConst.TILE
		pos = next
		left -= stride
	return pos
