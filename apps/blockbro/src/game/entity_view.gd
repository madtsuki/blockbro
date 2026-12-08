class_name EntityView
extends Node2D
## A placeholder drawing of one thing in a level: a box sized like its hitbox, with a mark for what
## it is. The node's position is the thing's top-left corner in pixels; Play moves it each tick and
## the engine's physics interpolation smooths it between ticks. Real art replaces these in phase 9.

const PLAYER := "player"

## SimEntity.BLOCK, KEY, DOOR, BUTTON, GATE, PORTAL, POWERUP, or PLAYER.
var kind := ""
var size := Vector2.ZERO
var colour := Color.WHITE
## Drawn on top: key and door numbers.
var label := ""
## Keys: its number. Doors: the keys it opens for. Each is drawn as its KeyMark shape.
var marks: Array[int] = []
## Buttons: pressed. Doors: open. The player: boosted.
var active := false
## The player: -1 facing left, 1 facing right.
var facing := 1
## The player: the character's cap, hair or hat, drawn across the top. Transparent for none.
var trim := Color.TRANSPARENT
## Drawn scaled about the middle of its bottom edge (Juice's squash and stretch); the hitbox and the
## node's position stay as they are.
var squash := Vector2.ONE


func setup(p_kind: String, p_size: Vector2, p_colour: Color, p_label: String = "") -> EntityView:
	kind = p_kind
	size = p_size
	colour = p_colour
	label = p_label
	name = "%s_view" % kind
	queue_redraw()
	return self


func set_squash(p_squash: Vector2) -> void:
	if p_squash != squash:
		squash = p_squash
		queue_redraw()


## Redraws only when the look changes.
func set_look(p_active: bool, p_facing: int = 1) -> void:
	if p_active == active and p_facing == facing:
		return
	active = p_active
	facing = p_facing
	queue_redraw()


func _draw() -> void:
	var box := Rect2(Vector2.ZERO, size)
	if squash != Vector2.ONE:
		var feet := Vector2(size.x / 2, size.y)
		draw_set_transform(feet * (Vector2.ONE - squash), 0.0, squash)
	match kind:
		PLAYER:
			_draw_player(box)
		SimEntity.BLOCK:
			_draw_block(box)
		SimEntity.KEY:
			draw_rect(box, colour)
			draw_rect(box, ViewPalette.INK, false, 1.0)
			var half := size.y / 2
			for number: int in marks:
				KeyMark.draw(self, number, Vector2(half, half), half - 3, ViewPalette.INK)
			_draw_label(Rect2(Vector2(half, 0), Vector2(size.x - half, size.y)))
		SimEntity.DOOR:
			draw_rect(box, ViewPalette.DOOR_OPEN if active else colour)
			draw_rect(box, ViewPalette.INK, false, 2.0)
			_draw_door_marks()
			_draw_label(Rect2(Vector2(0, 18), Vector2(size.x, 16)))
		SimEntity.BUTTON:
			var height := size.y * (0.5 if active else 1.0)
			draw_rect(Rect2(Vector2(2, size.y - height), Vector2(size.x - 4, height)), colour)
		SimEntity.PORTAL:
			draw_rect(box, Color(colour, 0.35))
			draw_rect(box.grow(-2), colour, false, 3.0)
		SimEntity.POWERUP:
			var middle := size.x / 2
			draw_circle(size / 2, middle, colour)
			draw_line(Vector2(middle, size.y), Vector2(middle, size.y + 6), ViewPalette.INK)
		_:
			draw_rect(box, colour)
			draw_rect(box, ViewPalette.INK, false, 2.0)


func _draw_player(box: Rect2) -> void:
	draw_rect(box, ViewPalette.PLAYER_BOOSTED if active else colour)
	if trim.a > 0.0:
		draw_rect(Rect2(box.position, Vector2(size.x, size.y * 0.25)), trim)
	var eye_x := size.x * (0.7 if facing > 0 else 0.3)
	draw_circle(Vector2(eye_x, size.y * 0.3), 2.5, ViewPalette.INK)


## The shape of each key the door opens for, in the key's colour, in a row across the top.
func _draw_door_marks() -> void:
	var step := size.x / (marks.size() + 1)
	for i: int in marks.size():
		var number := marks[i]
		KeyMark.draw(self, number, Vector2(step * (i + 1), 10), 6.0, Brand.key_colour(number))


func _draw_block(box: Rect2) -> void:
	var ink := colour.darkened(0.35)
	draw_rect(box, colour)
	draw_rect(box.grow(-2), ink, false, 2.0)
	draw_line(Vector2(4, 4), size - Vector2(4, 4), ink, 2.0)
	draw_line(Vector2(size.x - 4, 4), Vector2(4, size.y - 4), ink, 2.0)


func _draw_label(box: Rect2) -> void:
	if label.is_empty():
		return
	var font := ThemeDB.fallback_font
	var font_size := 12
	var baseline := box.position.y + (box.size.y + font_size) / 2 - 2
	var at := Vector2(box.position.x, baseline)
	var centre := HORIZONTAL_ALIGNMENT_CENTER
	draw_string(font, at, label, centre, box.size.x, font_size, ViewPalette.INK)
