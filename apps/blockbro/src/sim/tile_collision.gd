class_name TileCollision
## Moves an axis-aligned box through a SimWorld's tile grid and a list of solid rectangles (blocks,
## gates), one axis at a time. Boxes are in sub-pixels: top-left corner (x, y), size (w, h).
##
## A solid rectangle that already overlaps the box when a move starts is ignored for that move, so
## nothing can get stuck inside another body; it can only move out.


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


## True when `box` overlaps a solid tile or one of `solids`.
static func blocked(world: SimWorld, box: Rect2i, solids: Array[Rect2i]) -> bool:
	if hits_solid(world, box.position.x, box.position.y, box.size.x, box.size.y):
		return true
	for solid: Rect2i in solids:
		if box.intersects(solid):
			return true
	return false


## True when something solid is right under `box`: it stands on it.
static func on_ground(world: SimWorld, box: Rect2i, solids: Array[Rect2i]) -> bool:
	var below := Rect2i(box.position.x, box.position.y + 1, box.size.x, box.size.y)
	return blocked(world, below, _clear_of(solids, box))


## The new x after moving by `dx`, stopping flush against the first solid tile or rectangle. Moves
## in steps under one tile, so a fast box cannot pass through a wall.
static func move_x(
	world: SimWorld,
	x: int,
	y: int,
	w: int,
	h: int,
	dx: int,
	solids: Array[Rect2i],
) -> int:
	var others := _clear_of(solids, Rect2i(x, y, w, h))
	var pos := x
	var left := dx
	while left != 0:
		var stride := clampi(left, 1 - SimConst.TILE, SimConst.TILE - 1)
		var next := pos + stride
		var stop := next
		var stopped := false
		if hits_solid(world, next, y, w, h):
			stopped = true
			if stride > 0:
				stop = Fixed.div_floor(next + w - 1, SimConst.TILE) * SimConst.TILE - w
			else:
				stop = (Fixed.div_floor(next, SimConst.TILE) + 1) * SimConst.TILE
		var moved := Rect2i(next, y, w, h)
		for solid: Rect2i in others:
			if moved.intersects(solid):
				stopped = true
				if stride > 0:
					stop = mini(stop, solid.position.x - w)
				else:
					stop = maxi(stop, solid.end.x)
		if stopped:
			return stop
		pos = next
		left -= stride
	return pos


## The new y after moving by `dy`; see `move_x`.
static func move_y(
	world: SimWorld,
	x: int,
	y: int,
	w: int,
	h: int,
	dy: int,
	solids: Array[Rect2i],
) -> int:
	var others := _clear_of(solids, Rect2i(x, y, w, h))
	var pos := y
	var left := dy
	while left != 0:
		var stride := clampi(left, 1 - SimConst.TILE, SimConst.TILE - 1)
		var next := pos + stride
		var stop := next
		var stopped := false
		if hits_solid(world, x, next, w, h):
			stopped = true
			if stride > 0:
				stop = Fixed.div_floor(next + h - 1, SimConst.TILE) * SimConst.TILE - h
			else:
				stop = (Fixed.div_floor(next, SimConst.TILE) + 1) * SimConst.TILE
		var moved := Rect2i(x, next, w, h)
		for solid: Rect2i in others:
			if moved.intersects(solid):
				stopped = true
				if stride > 0:
					stop = mini(stop, solid.position.y - h)
				else:
					stop = maxi(stop, solid.end.y)
		if stopped:
			return stop
		pos = next
		left -= stride
	return pos


## `solids` without those already overlapping `box`.
static func _clear_of(solids: Array[Rect2i], box: Rect2i) -> Array[Rect2i]:
	var clear: Array[Rect2i] = []
	for solid: Rect2i in solids:
		if not box.intersects(solid):
			clear.append(solid)
	return clear
