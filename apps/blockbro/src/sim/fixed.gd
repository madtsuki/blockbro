class_name Fixed
## Integer helpers for the sim. Every division in src/sim/ goes through here so the rounding
## direction is chosen on purpose: GDScript's `/` and `%` truncate toward zero.


## Floor division: rounds toward negative infinity. `div_floor(-1, 256) == -1`.
@warning_ignore("integer_division")
static func div_floor(a: int, b: int) -> int:
	var q := a / b
	if a % b != 0 and (a < 0) != (b < 0):
		q -= 1
	return q


## Truncating division: rounds toward zero, like `/`. `div_trunc(-1, 256) == 0`.
@warning_ignore("integer_division")
static func div_trunc(a: int, b: int) -> int:
	return a / b


## `value * pct / 100`, rounded toward zero, so a negative speed scales like a positive one.
static func percent(value: int, pct: int) -> int:
	return div_trunc(value * pct, 100)


## Moves `value` toward `target` by at most `amount` (amount >= 0), never past it.
static func approach(value: int, target: int, amount: int) -> int:
	if value < target:
		return mini(value + amount, target)
	return maxi(value - amount, target)


## Whole pixels from sub-pixels, rounded down.
static func to_px(sub: int) -> int:
	return div_floor(sub, SimConst.SUBPIXEL)
