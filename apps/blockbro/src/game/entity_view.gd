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
## Buttons: pressed. Doors: open. The player: boosted.
var active := false
## The player: -1 facing left, 1 facing right.
var facing := 1
## The player: the character's cap, hair or hat, drawn across the top. Transparent for none.
var trim := Color.TRANSPARENT


func setup(p_kind: String, p_size: Vector2, p_colour: Color, p_label: String = "") -> EntityView:
	kind = p_kind
	size = p_size
	colour = p_colour
	label = p_label
	name = "%s_view" % kind
	queue_redraw()
	return self


## Redraws only when the look changes.
func set_look(p_active: bool, p_facing: int = 1) -> void:
	if p_active == active and p_facing == facing:
		return
	active = p_active
	facing = p_facing
	queue_redraw()


func _draw() -> void:
	var box := Rect2(Vector2.ZERO, size)
	match kind:
		PLAYER:
			_draw_player(box)
		SimEntity.BLOCK:
			_draw_block(box)
		SimEntity.KEY:
			draw_rect(box, colour)
			draw_rect(Rect2(2, 2, 6, size.y - 4), ViewPalette.INK)
			_draw_label(box)
		SimEntity.DOOR:
			draw_rect(box, ViewPalette.DOOR_OPEN if active else colour)
			draw_rect(box, ViewPalette.INK, false, 2.0)
			_draw_label(Rect2(box.position, Vector2(size.x, 24)))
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
