class_name KeyMark
## The shape that goes with each key number (brand tokens `key.N.shape`: circle, triangle, square,
## diamond, star, heart, plus, crescent, drop), so keys and the doors they open can be told apart
## without seeing colour.

const STEPS := 12


## Draws key `number`'s shape on `canvas`, centred `at` and `radius` pixels from the middle to the
## tips, filled with `fill` and outlined in ink.
static func draw(canvas: CanvasItem, number: int, at: Vector2, radius: float, fill: Color) -> void:
	var points := shape(number, radius)
	for i: int in points.size():
		points.set(i, points[i] + at)
	canvas.draw_colored_polygon(points, fill)
	var closed := points.duplicate()
	closed.append(points[0])
	canvas.draw_polyline(closed, Brand.colour("palette.ink"), 1.0)


## The outline of key `number`'s shape around (0, 0), y down.
static func shape(number: int, radius: float) -> PackedVector2Array:
	match str(Brand.tokens().get("key.%d.shape" % number, "circle")):
		"triangle":
			return _star(3, radius, radius, -PI / 2)
		"square":
			return _star(4, radius, radius, PI / 4)
		"diamond":
			return _star(4, radius, radius, 0.0)
		"star":
			return _star(10, radius, radius * 0.45, -PI / 2)
		"heart":
			return _heart(radius)
		"plus":
			return _plus(radius)
		"crescent":
			return _crescent(radius)
		"drop":
			return _drop(radius)
	return _star(STEPS * 2, radius, radius, 0.0)


## `corners` points alternating between `outer` and `inner` radius, the first at `start` radians.
static func _star(corners: int, outer: float, inner: float, start: float) -> PackedVector2Array:
	var points := PackedVector2Array()
	for i: int in corners:
		var reach := outer if i % 2 == 0 else inner
		points.append(Vector2.from_angle(start + TAU * i / corners) * reach)
	return points


static func _heart(radius: float) -> PackedVector2Array:
	var points := PackedVector2Array()
	for i: int in STEPS * 2:
		var t := TAU * i / (STEPS * 2)
		var x := 16.0 * pow(sin(t), 3)
		var y := 13.0 * cos(t) - 5.0 * cos(2 * t) - 2.0 * cos(3 * t) - cos(4 * t)
		points.append(Vector2(x, -y - 2.0) * radius / 17.0)
	return points


static func _plus(radius: float) -> PackedVector2Array:
	var arm := radius * 0.35
	var corners := [
		Vector2(-arm, -radius),
		Vector2(arm, -radius),
		Vector2(arm, -arm),
		Vector2(radius, -arm),
		Vector2(radius, arm),
		Vector2(arm, arm),
		Vector2(arm, radius),
		Vector2(-arm, radius),
		Vector2(-arm, arm),
		Vector2(-radius, arm),
		Vector2(-radius, -arm),
		Vector2(-arm, -arm),
	]
	return PackedVector2Array(corners)


## The left part of a circle with a smaller circle cut out of its right: where the two circles
## (the cut is 0.8 as wide, half a radius to the right) cross, the outer one is at about 52°.
static func _crescent(radius: float) -> PackedVector2Array:
	var points := PackedVector2Array()
	var outer_from := deg_to_rad(52.4)
	var inner_from := deg_to_rad(82.1)
	for i: int in STEPS + 1:
		var angle := lerpf(outer_from, TAU - outer_from, float(i) / STEPS)
		points.append(Vector2.from_angle(angle) * radius)
	for i: int in STEPS + 1:
		var angle := lerpf(TAU - inner_from, inner_from, float(i) / STEPS)
		points.append(Vector2(radius * 0.5, 0) + Vector2.from_angle(angle) * radius * 0.8)
	return points


## A point at the top over a round bottom.
static func _drop(radius: float) -> PackedVector2Array:
	var points := PackedVector2Array([Vector2(0, -radius)])
	var bowl := radius * 0.6
	for i: int in STEPS + 1:
		var angle := lerpf(deg_to_rad(-30.0), deg_to_rad(210.0), float(i) / STEPS)
		points.append(Vector2(0, radius * 0.4) + Vector2.from_angle(angle) * bowl)
	return points
