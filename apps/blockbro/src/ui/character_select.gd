class_name CharacterSelect
extends Control
## Choose who to play as. Every character has the same hitbox; only the look changes.

signal chosen(id: String)
signal back_pressed

## One button per character, in Characters order.
var buttons: Array[Button] = []
var back_button: Button

var _selected := Characters.DEFAULT


func _init(selected: String = Characters.DEFAULT) -> void:
	name = "CharacterSelect"
	_selected = selected
	UiKit.screen(self)
	var column := UiKit.card(self)
	column.add_child(UiKit.heading("Characters"))
	var grid := GridContainer.new()
	grid.columns = 3
	grid.add_theme_constant_override("h_separation", Brand.number("space.4"))
	grid.add_theme_constant_override("v_separation", Brand.number("space.4"))
	column.add_child(grid)
	for character: CharacterDef in Characters.all():
		var pick := UiKit.button(character.display_name, chosen.emit.bind(character.id))
		pick.toggle_mode = true
		pick.button_pressed = character.id == _selected
		pick.icon = CharacterSelect.portrait(character)
		pick.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
		pick.vertical_icon_alignment = VERTICAL_ALIGNMENT_TOP
		grid.add_child(pick)
		buttons.append(pick)
	back_button = UiKit.button("Back", back_pressed.emit)
	column.add_child(back_button)


func _ready() -> void:
	var index := maxi(0, Characters.IDS.find(_selected))
	buttons[index].grab_focus()


## How tall a portrait is, in pixels.
const PORTRAIT_HEIGHT := 112


## The character's first idle frame from the art pack (PrivateArt), cropped to the character and
## scaled down smoothly. Without art, a placeholder in the character's colours.
static func portrait(character: CharacterDef) -> Texture2D:
	var idle: PrivateArt.Frames = PrivateArt.character(character.id).get("idle")
	if idle == null or idle.frames.is_empty():
		return placeholder_portrait(character)
	var image := idle.frames[0].get_image()
	image.decompress()
	image.convert(Image.FORMAT_RGBA8)
	var part := image.get_region(image.get_used_rect())
	var width := maxi(1, roundi(part.get_width() * float(PORTRAIT_HEIGHT) / part.get_height()))
	part.resize(width, PORTRAIT_HEIGHT, Image.INTERPOLATE_LANCZOS)
	return ImageTexture.create_from_image(part)


## A placeholder portrait: the body colour with the trim across the top, outlined in ink.
static func placeholder_portrait(character: CharacterDef) -> Texture2D:
	var size := Vector2i(48, 64)
	var image := Image.create(size.x, size.y, false, Image.FORMAT_RGBA8)
	image.fill(Brand.colour("palette.ink"))
	image.fill_rect(Rect2i(Vector2i(3, 3), size - Vector2i(6, 6)), character.colour)
	image.fill_rect(Rect2i(3, 3, size.x - 6, 14), character.trim)
	image.fill_rect(Rect2i(14, 26, 6, 8), Brand.colour("palette.ink"))
	image.fill_rect(Rect2i(28, 26, 6, 8), Brand.colour("palette.ink"))
	return ImageTexture.create_from_image(image)
