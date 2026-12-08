extends GutTest
## Integer helpers round the way their names say.


func test_div_floor_rounds_toward_negative_infinity() -> void:
	assert_eq(Fixed.div_floor(7, 2), 3)
	assert_eq(Fixed.div_floor(-7, 2), -4)
	assert_eq(Fixed.div_floor(7, -2), -4)
	assert_eq(Fixed.div_floor(-1, 256), -1)
	assert_eq(Fixed.div_floor(-256, 256), -1)
	assert_eq(Fixed.div_floor(0, 256), 0)


func test_div_trunc_rounds_toward_zero() -> void:
	assert_eq(Fixed.div_trunc(7, 2), 3)
	assert_eq(Fixed.div_trunc(-7, 2), -3)


func test_percent_is_symmetric() -> void:
	assert_eq(Fixed.percent(1621, 50), 810)
	assert_eq(Fixed.percent(-1621, 50), -810)


func test_approach_never_overshoots() -> void:
	assert_eq(Fixed.approach(0, 100, 30), 30)
	assert_eq(Fixed.approach(90, 100, 30), 100)
	assert_eq(Fixed.approach(0, -100, 30), -30)
	assert_eq(Fixed.approach(-90, -100, 30), -100)
	assert_eq(Fixed.approach(50, 50, 30), 50)


func test_to_px_rounds_down() -> void:
	assert_eq(Fixed.to_px(511), 1)
	assert_eq(Fixed.to_px(512), 2)
	assert_eq(Fixed.to_px(-1), -1)
