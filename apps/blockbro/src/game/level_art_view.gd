class_name LevelArtView
extends Node2D
## The original art of a level (PrivateArt.level): its tiles, props and backdrops, in Unity's draw
## order. Two of these draw a level: one under the level's objects and one (`front`) over them.
## Positions are in level pixels. Cosmetic only.

## Draws the layers marked `front` instead of the others.
var front := false
## How many pieces this view draws (for tests).
var piece_count := 0

var _pieces: Array[Piece] = []


class Piece:
	var texture: Texture2D
	var region: Rect2
	var transform: Transform2D
	var colour: Color


	func _init(
		p_texture: Texture2D,
		p_region: Rect2,
		p_transform: Transform2D,
		p_colour: Color,
	) -> void:
		texture = p_texture
		region = p_region
		transform = p_transform
		colour = p_colour


func _init() -> void:
	# The art is painted, not pixel art, and drawn far smaller than it was made.
	texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS


## Shows `art` (a level's PrivateArt.level), or nothing for {}.
func show_art(art: Dictionary) -> void:
	_pieces.clear()
	var sprites: Array[PrivateArt.Sprite] = []
	for key: Variant in art.get("sprites", []):
		sprites.append(PrivateArt.sprite(str(key)))
	for layer: Variant in art.get("layers", []):
		if not layer is Dictionary or bool((layer as Dictionary).get("front", false)) != front:
			continue
		var tint := Color.WHITE
		var rgba: Array = (layer as Dictionary).get("colour", [])
		if rgba.size() == 4:
			tint = Color(float(rgba[0]), float(rgba[1]), float(rgba[2]), float(rgba[3]))
		var basis := Transform2D.IDENTITY
		for raw: Variant in (layer as Dictionary).get("pieces", []):
			var piece: Array = raw
			var index := int(piece[0])
			if piece.size() >= 7:
				basis = Transform2D(
					Vector2(float(piece[1]), float(piece[2])),
					Vector2(float(piece[3]), float(piece[4])),
					Vector2.ZERO,
				)
			var origin := Vector2(float(piece[piece.size() - 2]), float(piece[piece.size() - 1]))
			var sprite: PrivateArt.Sprite = sprites[index] if index < sprites.size() else null
			if sprite == null:
				continue
			var placed := Transform2D(basis.x, basis.y, origin)
			_pieces.append(Piece.new(sprite.texture, sprite.region, placed, tint))
	piece_count = _pieces.size()
	queue_redraw()


func _draw() -> void:
	for piece: Piece in _pieces:
		draw_set_transform_matrix(piece.transform)
		var area := Rect2(Vector2.ZERO, piece.region.size)
		draw_texture_rect_region(piece.texture, area, piece.region, piece.colour)
	draw_set_transform_matrix(Transform2D.IDENTITY)
