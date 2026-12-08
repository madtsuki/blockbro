class_name Juice
extends Node2D
## View-only effects (docs/GDD.md §9): the player squashes and stretches, dust puffs where things
## land, and specks burst when a door opens, a key or power-up is taken, or the level is cleared.
## Play feeds it from the sim's events; it never touches the sim. Reduced motion turns it off.
## Positions are in Play's pixels.

## The player's scale at the start of a jump and a landing; it eases back to 1 over SPRING seconds.
const STRETCH := Vector2(0.8, 1.25)
const SQUASH := Vector2(1.3, 0.75)
const SPRING := 0.16
const DUST_SPECKS := 6
const BURST_SPECKS := 14
## Seconds a speck lasts, fading out.
const SPECK_LIFE := 0.4
const SPECK_PX := 2.0
## Pixels per second per second pulling specks down.
const GRAVITY := 240.0
const DUST_SPEED := 40.0
const BURST_SPEED := 110.0

## Views squashing or stretching, each with [its starting scale, seconds left].
var _springs: Dictionary[EntityView, Array] = { }
var _specks: Array[Speck] = []
var _rng := RandomNumberGenerator.new()


## One square of dust or a burst.
class Speck:
	var at: Vector2
	var velocity: Vector2
	var colour: Color
	var life := SPECK_LIFE


	func _init(p_at: Vector2, p_velocity: Vector2, p_colour: Color) -> void:
		at = p_at
		velocity = p_velocity
		colour = p_colour


func _process(delta: float) -> void:
	advance(delta)


func enabled() -> bool:
	return not Settings.reduced_motion


## The player taking off: tall and thin for a moment.
func stretch(view: EntityView) -> void:
	_spring(view, STRETCH)


## The player landing: short and wide for a moment.
func squash(view: EntityView) -> void:
	_spring(view, SQUASH)


## A puff of dust rising sideways from `at` (the middle of something's bottom edge).
func dust(at: Vector2, colour: Color = ViewPalette.DUST) -> void:
	if not enabled():
		return
	for i: int in DUST_SPECKS:
		var side := -1.0 if i % 2 == 0 else 1.0
		var velocity := Vector2(side * _rng.randf_range(0.4, 1.0), -_rng.randf_range(0.2, 0.6))
		_specks.append(Speck.new(at, velocity * DUST_SPEED, colour))
	queue_redraw()


## Specks flying out from `at` in every direction.
func burst(at: Vector2, colour: Color, count: int = BURST_SPECKS) -> void:
	if not enabled():
		return
	for i: int in count:
		var angle := TAU * (i + _rng.randf()) / count
		var speed := BURST_SPEED * _rng.randf_range(0.6, 1.0)
		_specks.append(Speck.new(at, Vector2.from_angle(angle) * speed, colour))
	queue_redraw()


func speck_count() -> int:
	return _specks.size()


## Moves every effect on by `delta` seconds; finished ones go.
func advance(delta: float) -> void:
	for key: Variant in _springs.keys():
		if not is_instance_valid(key):
			_springs.erase(key)
			continue
		var view := key as EntityView
		var spring: Array = _springs[view]
		var left: float = spring[1] - delta
		if left <= 0.0:
			_springs.erase(view)
			view.set_squash(Vector2.ONE)
			continue
		spring[1] = left
		var start: Vector2 = spring[0]
		view.set_squash(Vector2.ONE.lerp(start, left / SPRING))
	if _specks.is_empty():
		return
	var alive: Array[Speck] = []
	for speck: Speck in _specks:
		speck.life -= delta
		if speck.life <= 0.0:
			continue
		speck.velocity.y += GRAVITY * delta
		speck.at += speck.velocity * delta
		alive.append(speck)
	_specks = alive
	queue_redraw()


## Ends every effect at once (a restart).
func clear() -> void:
	for key: Variant in _springs.keys():
		if is_instance_valid(key):
			(key as EntityView).set_squash(Vector2.ONE)
	_springs.clear()
	_specks.clear()
	queue_redraw()


func _spring(view: EntityView, start: Vector2) -> void:
	if not enabled():
		return
	_springs[view] = [start, SPRING]
	view.set_squash(start)


func _draw() -> void:
	var size := Vector2(SPECK_PX, SPECK_PX)
	for speck: Speck in _specks:
		var fade := clampf(speck.life / SPECK_LIFE, 0.0, 1.0)
		draw_rect(Rect2(speck.at - size / 2, size), Color(speck.colour, speck.colour.a * fade))
