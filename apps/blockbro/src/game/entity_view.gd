class_name EntityView
extends Node2D
## One thing in a level, drawn over its hitbox. The node's position is the thing's top-left corner
## in pixels; Play moves it each tick and the engine's physics interpolation smooths it between
## ticks. With art (PrivateArt) every kind uses its pictures; without it, a drawn stand-in: a box
## sized like the hitbox, with a mark for what it is.

const PLAYER := "player"
## Below this speed (sub-pixels a tick) the player counts as standing still for its animation.
const RUN_SPEED := 32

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
## The player: the character's animations by state (PrivateArt.character); {} draws the stand-in.
var animations: Dictionary = { }
## The player: the animation playing (idle, run, rise, fall, each also `_carry`).
var animation := "idle"
## Its picture: doors and buttons the closed or raised one, gates a tile repeated over them, portals
## one in white that is tinted their colour. Null draws the stand-in.
var picture: PrivateArt.ObjectArt
## Doors: the open picture. Buttons: the pressed one.
var open_picture: PrivateArt.ObjectArt

var _clock := 0.0
var _frame: Texture2D


func _init() -> void:
	set_process(false)


func setup(p_kind: String, p_size: Vector2, p_colour: Color, p_label: String = "") -> EntityView:
	kind = p_kind
	size = p_size
	colour = p_colour
	label = p_label
	name = "%s_view" % kind
	queue_redraw()
	return self


## Gives the view the original art: `p_animations` for the player, pictures for the rest.
func use_art(
	p_animations: Dictionary,
	p_picture: PrivateArt.ObjectArt = null,
	p_open: PrivateArt.ObjectArt = null,
) -> void:
	animations = p_animations
	picture = p_picture
	open_picture = p_open
	var painted := not animations.is_empty() or picture != null
	# The art is painted, not pixel art, and drawn far smaller than it was made.
	texture_filter = TEXTURE_FILTER_LINEAR_WITH_MIPMAPS if painted else TEXTURE_FILTER_PARENT_NODE
	var tiled := kind == SimEntity.GATE
	texture_repeat = TEXTURE_REPEAT_ENABLED if tiled else TEXTURE_REPEAT_PARENT_NODE
	_clock = 0.0
	_frame = null
	set_process(not animations.is_empty())
	queue_redraw()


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


## Plays animation `p_animation` from its start, unless it is already playing.
func set_animation(p_animation: String) -> void:
	if p_animation == animation:
		return
	animation = p_animation
	_clock = 0.0
	queue_redraw()


## The animation for a player moving at (`vx`, `vy`) sub-pixels a tick.
static func animation_for(on_ground: bool, vx: int, vy: int, carrying: bool) -> String:
	var state := "idle"
	if not on_ground:
		state = "rise" if vy < 0 else "fall"
	elif absi(vx) >= RUN_SPEED:
		state = "run"
	return state + ("_carry" if carrying else "")


func _process(delta: float) -> void:
	_clock += delta
	if _current_frame() != _frame:
		queue_redraw()


func _draw() -> void:
	var box := Rect2(Vector2.ZERO, size)
	if squash != Vector2.ONE:
		draw_set_transform_matrix(_squash_transform())
	match kind:
		PLAYER:
			if not _draw_character():
				_draw_player(box)
		SimEntity.BLOCK:
			if picture != null:
				draw_texture_rect_region(picture.texture, box, picture.visible)
			else:
				_draw_block(box)
		SimEntity.KEY:
			if picture != null:
				_draw_fitted(picture, box)
				# Which door it opens: its mark, small, in the corner.
				for number: int in marks:
					KeyMark.draw(
						self,
						number,
						Vector2(size.x - 4, 4),
						4.0,
						Brand.key_colour(number),
					)
			else:
				draw_rect(box, colour)
				draw_rect(box, ViewPalette.INK, false, 1.0)
				var half := size.y / 2
				for number: int in marks:
					KeyMark.draw(self, number, Vector2(half, half), half - 3, ViewPalette.INK)
				_draw_label(Rect2(Vector2(half, 0), Vector2(size.x - half, size.y)))
		SimEntity.DOOR:
			var door := open_picture if active and open_picture != null else picture
			if door != null:
				_draw_fitted(door, box)
			else:
				draw_rect(box, ViewPalette.DOOR_OPEN if active else colour)
				draw_rect(box, ViewPalette.INK, false, 2.0)
				_draw_label(Rect2(Vector2(0, 18), Vector2(size.x, 16)))
			_draw_door_marks()
		SimEntity.BUTTON:
			var button := open_picture if active and open_picture != null else picture
			if button != null:
				draw_texture_rect_region(button.texture, box, button.visible)
			else:
				var height := size.y * (0.5 if active else 1.0)
				draw_rect(Rect2(Vector2(2, size.y - height), Vector2(size.x - 4, height)), colour)
		SimEntity.GATE:
			if picture != null:
				_draw_tiled(picture, box)
			else:
				draw_rect(box, colour)
				draw_rect(box, ViewPalette.INK, false, 2.0)
		SimEntity.PORTAL:
			if picture != null:
				_draw_fitted(picture, box, colour)
			else:
				draw_rect(box, Color(colour, 0.35))
				draw_rect(box.grow(-2), colour, false, 3.0)
		SimEntity.POWERUP:
			var middle := size.x / 2
			if picture != null:
				# The candy fills the box a little over; its stick hangs below.
				var wide := size.x * 1.3
				var shown := Vector2(wide, wide * picture.visible.size.y / picture.visible.size.x)
				var at := Vector2(middle - wide / 2, size.y / 2 - wide / 2)
				draw_texture_rect_region(picture.texture, Rect2(at, shown), picture.visible)
			else:
				draw_circle(size / 2, middle, colour)
				draw_line(Vector2(middle, size.y), Vector2(middle, size.y + 6), ViewPalette.INK)
		_:
			draw_rect(box, colour)
			draw_rect(box, ViewPalette.INK, false, 2.0)


## Juice's squash and stretch, about the middle of the bottom edge.
func _squash_transform() -> Transform2D:
	var feet := Vector2(size.x / 2, size.y)
	return Transform2D(0.0, squash, 0.0, feet * (Vector2.ONE - squash))


func _current_frame() -> Texture2D:
	var frames: PrivateArt.Frames = animations.get(animation, animations.get("idle"))
	return null if frames == null else frames.frame_at(_clock)


## The character's frame for its animation, scaled so its body fills the hitbox with its feet on
## the hitbox's bottom edge, turned the way it faces. False without the art.
func _draw_character() -> bool:
	_frame = _current_frame()
	var body := PrivateArt.character_body_height()
	if _frame == null or body <= 0.0:
		return false
	var feet := PrivateArt.character_feet()
	var scale_px := size.y / body
	var turned := scale_px * facing
	var frame := Transform2D(
		Vector2(turned, 0),
		Vector2(0, scale_px),
		Vector2(size.x / 2 - feet.x * turned, size.y - feet.y * scale_px),
	)
	var start := _squash_transform() if squash != Vector2.ONE else Transform2D.IDENTITY
	draw_set_transform_matrix(start * frame)
	var tint := Color.WHITE.lerp(ViewPalette.PLAYER_BOOSTED, 0.5) if active else Color.WHITE
	draw_texture(_frame, Vector2.ZERO, tint)
	draw_set_transform_matrix(start)
	return true


## The picture's visible part, as large as fits in `box` without stretching, standing on its
## bottom edge.
func _draw_fitted(art: PrivateArt.ObjectArt, box: Rect2, tint: Color = Color.WHITE) -> void:
	var fit := minf(box.size.x / art.visible.size.x, box.size.y / art.visible.size.y)
	var shown := art.visible.size * fit
	var at := Vector2(box.position.x + (box.size.x - shown.x) / 2, box.end.y - shown.y)
	draw_texture_rect_region(art.texture, Rect2(at, shown), art.visible, tint)


## The picture repeated over `box`, one picture to a tile, and outlined.
func _draw_tiled(art: PrivateArt.ObjectArt, box: Rect2) -> void:
	var scale_px := SimConst.TILE_PX / art.visible.size.x
	draw_set_transform_matrix(Transform2D.IDENTITY.scaled(Vector2(scale_px, scale_px)))
	draw_texture_rect(art.texture, Rect2(box.position / scale_px, box.size / scale_px), true)
	draw_set_transform_matrix(Transform2D.IDENTITY)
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
