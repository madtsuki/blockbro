extends GutTest
## Juice: squash and stretch, dust and bursts. View-only, and off with reduced motion.

var _juice: Juice
var _view: EntityView
var _saved_motion := false


func before_each() -> void:
	_saved_motion = Settings.reduced_motion
	Settings.reduced_motion = false
	_juice = Juice.new()
	add_child_autofree(_juice)
	_view = EntityView.new().setup(EntityView.PLAYER, Vector2(12, 20), Color.WHITE)
	add_child_autofree(_view)


func after_each() -> void:
	Settings.reduced_motion = _saved_motion


func test_a_landing_squashes_then_springs_back() -> void:
	_juice.squash(_view)
	assert_eq(_view.squash, Juice.SQUASH)
	_juice.advance(Juice.SPRING / 2)
	var halfway := Vector2.ONE.lerp(Juice.SQUASH, 0.5)
	assert_almost_eq(_view.squash, halfway, Vector2(0.001, 0.001))
	_juice.advance(Juice.SPRING)
	assert_eq(_view.squash, Vector2.ONE)


func test_a_jump_stretches() -> void:
	_juice.stretch(_view)
	assert_eq(_view.squash, Juice.STRETCH)


func test_dust_and_bursts_fade_away() -> void:
	_juice.dust(Vector2(10, 20))
	assert_eq(_juice.speck_count(), Juice.DUST_SPECKS)
	_juice.burst(Vector2.ZERO, Color.RED)
	assert_eq(_juice.speck_count(), Juice.DUST_SPECKS + Juice.BURST_SPECKS)
	_juice.advance(Juice.SPECK_LIFE / 2)
	assert_eq(_juice.speck_count(), Juice.DUST_SPECKS + Juice.BURST_SPECKS)
	_juice.advance(Juice.SPECK_LIFE)
	assert_eq(_juice.speck_count(), 0)


func test_reduced_motion_has_none() -> void:
	Settings.reduced_motion = true
	_juice.squash(_view)
	_juice.dust(Vector2.ZERO)
	_juice.burst(Vector2.ZERO, Color.RED)
	assert_eq(_view.squash, Vector2.ONE)
	assert_eq(_juice.speck_count(), 0)


func test_clear_ends_everything_at_once() -> void:
	_juice.stretch(_view)
	_juice.dust(Vector2.ZERO)
	_juice.clear()
	assert_eq(_view.squash, Vector2.ONE)
	assert_eq(_juice.speck_count(), 0)
