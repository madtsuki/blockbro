class_name GalleryScreen
extends Control
## The art in the game, to look at: every character playing each of its animations, the
## level objects, and the scenery (tiles, props and skies) from the art pack. Hovering, focusing or
## pressing a tile shows it large in the spotlight beside the tabs. Cosmetic only: nothing here
## reaches the sim. With reduced motion on, the characters hold their first frame.

signal back_pressed

const TILE_SIZE := Vector2(120, 120)
const SPOTLIGHT_SIZE := Vector2(320, 320)
const TABS_SIZE := Vector2(640, 440)
const CHARACTER_COLUMNS := 3
const ART_COLUMNS := 4
## The character animations, in button order, and what the buttons call them.
const MOVES: Array[String] = ["idle", "run", "rise", "fall"]
const MOVE_NAMES: Array[String] = ["Idle", "Run", "Jump", "Fall"]
## Textures too small to be worth a tile (the 4x4 outline colour).
const HIDDEN_TEXTURES: Array[String] = ["ink"]

var tabs: TabContainer
## One tile per character, in Characters order; their icons play the chosen move.
var character_tiles: Array[Button] = []
## Tile per level object and per scenery texture, by name.
var object_tiles: Dictionary[String, Button] = { }
var scenery_tiles: Dictionary[String, Button] = { }
## One toggle per move in MOVES.
var move_buttons: Array[Button] = []
var carry_button: CheckButton
var spotlight_picture: TextureRect
var spotlight_name: Label
var spotlight_caption: Label
var back_button: Button
## The animation the characters play: one of MOVES, with `_carry` when carrying.
var move := "idle"
var carrying := false
## The character in the spotlight, or "" when it shows a still picture.
var spotlight_character := ""

var _time := 0.0


func _init() -> void:
	name = "GalleryScreen"
	UiKit.screen(self)
	var column := UiKit.card(self)
	column.add_child(UiKit.heading("Gallery"))
	var body := HBoxContainer.new()
	body.add_theme_constant_override("separation", Brand.number("space.6"))
	column.add_child(body)
	tabs = TabContainer.new()
	tabs.custom_minimum_size = TABS_SIZE
	_style_tabs(tabs)
	body.add_child(tabs)
	tabs.add_child(_characters_tab())
	tabs.add_child(_art_tab("Objects", PrivateArt.object_names(), object_tiles, _object_texture))
	var scenery: Array[String] = []
	for texture_name: String in PrivateArt.texture_names():
		if not HIDDEN_TEXTURES.has(texture_name):
			scenery.append(texture_name)
	tabs.add_child(_art_tab("Scenery", scenery, scenery_tiles, PrivateArt.texture_by_guid))
	body.add_child(_spotlight())
	back_button = UiKit.button("Back", back_pressed.emit)
	column.add_child(back_button)
	show_character(Characters.DEFAULT)


func _ready() -> void:
	character_tiles[0].grab_focus()


func _process(delta: float) -> void:
	if not Settings.reduced_motion:
		_time += delta
	_animate()


## Plays `p_move` (one of MOVES), carrying or not, on every character.
func choose_move(p_move: String, p_carrying: bool = carrying) -> void:
	move = p_move if MOVES.has(p_move) else MOVES[0]
	carrying = p_carrying
	for i: int in move_buttons.size():
		move_buttons[i].set_pressed_no_signal(MOVES[i] == move)
	carry_button.set_pressed_no_signal(carrying)
	_time = 0.0
	_animate()
	if not spotlight_character.is_empty():
		show_character(spotlight_character)


## Puts character `id` in the spotlight, playing the chosen move.
func show_character(id: String) -> void:
	var character := Characters.by_id(id)
	spotlight_character = character.id
	spotlight_name.text = character.display_name
	var frames := _frames(character.id)
	if frames == null:
		spotlight_picture.texture = CharacterSelect.portrait(character)
		spotlight_caption.text = "No art installed"
		return
	var shown := MOVE_NAMES[MOVES.find(move)]
	if carrying:
		shown += ", carrying"
	spotlight_caption.text = "%s: %d frames" % [shown, frames.frames.size()]
	_animate()


## Puts a still picture in the spotlight, with its name and size.
func show_picture(title: String, picture: Texture2D) -> void:
	spotlight_character = ""
	spotlight_name.text = title
	spotlight_picture.texture = picture
	if picture == null:
		spotlight_caption.text = "No art installed"
	else:
		spotlight_caption.text = "%d × %d px" % [picture.get_width(), picture.get_height()]


func _characters_tab() -> Control:
	var tab := VBoxContainer.new()
	tab.name = "Characters"
	tab.add_theme_constant_override("separation", Brand.number("space.4"))
	var moves := HBoxContainer.new()
	moves.alignment = BoxContainer.ALIGNMENT_CENTER
	moves.add_theme_constant_override("separation", Brand.number("space.2"))
	tab.add_child(moves)
	for i: int in MOVES.size():
		var pick := UiKit.button(
			MOVE_NAMES[i],
			func() -> void:
				choose_move(MOVES[i]),
		)
		pick.toggle_mode = true
		pick.button_pressed = MOVES[i] == move
		moves.add_child(pick)
		move_buttons.append(pick)
	carry_button = CheckButton.new()
	carry_button.text = "Carrying"
	carry_button.toggled.connect(
		func(on: bool) -> void:
			choose_move(move, on),
	)
	moves.add_child(carry_button)
	var grid := _grid(CHARACTER_COLUMNS)
	for character: CharacterDef in Characters.all():
		var tile := _tile(character.display_name, CharacterSelect.portrait(character))
		var spotlight := show_character.bind(character.id)
		tile.focus_entered.connect(spotlight)
		tile.mouse_entered.connect(spotlight)
		tile.pressed.connect(spotlight)
		grid.add_child(tile)
		character_tiles.append(tile)
	tab.add_child(_scroll(grid))
	return tab


## A tab of still pictures: one tile per name in `names`, its picture from `picture`.
func _art_tab(
	title: String,
	names: Array[String],
	tiles: Dictionary[String, Button],
	picture: Callable,
) -> Control:
	var grid := _grid(ART_COLUMNS)
	for art_name: String in names:
		var texture: Texture2D = picture.call(art_name)
		if texture == null:
			continue
		var label := art_name.capitalize()
		var tile := _tile(label, texture)
		var spotlight := show_picture.bind(label, texture)
		tile.focus_entered.connect(spotlight)
		tile.mouse_entered.connect(spotlight)
		tile.pressed.connect(spotlight)
		grid.add_child(tile)
		tiles[art_name] = tile
	if tiles.is_empty():
		grid.add_child(UiKit.label("No art installed"))
	var scroll := _scroll(grid)
	scroll.name = title
	return scroll


func _spotlight() -> Control:
	var panel := PanelContainer.new()
	panel.add_theme_stylebox_override("panel", _tile_box("color.muted", false))
	var column := VBoxContainer.new()
	column.add_theme_constant_override("separation", Brand.number("space.2"))
	panel.add_child(column)
	spotlight_picture = TextureRect.new()
	spotlight_picture.custom_minimum_size = SPOTLIGHT_SIZE
	spotlight_picture.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	spotlight_picture.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	column.add_child(spotlight_picture)
	spotlight_name = UiKit.label("")
	var bold := Brand.font("bold")
	if bold != null:
		spotlight_name.add_theme_font_override("font", bold)
	column.add_child(spotlight_name)
	spotlight_caption = UiKit.label("")
	spotlight_caption.theme_type_variation = &"CaptionLabel"
	column.add_child(spotlight_caption)
	return panel


## Shows the current frame of the chosen move on every character tile and in the spotlight.
func _animate() -> void:
	for i: int in character_tiles.size():
		var frames := _frames(Characters.IDS[i])
		if frames != null:
			character_tiles[i].icon = frames.frame_at(_time)
	if spotlight_character.is_empty():
		return
	var playing := _frames(spotlight_character)
	if playing != null:
		spotlight_picture.texture = playing.frame_at(_time)


## Character `id`'s chosen animation, or null without art.
func _frames(id: String) -> PrivateArt.Frames:
	var moves := PrivateArt.character(id)
	var key := move + ("_carry" if carrying else "")
	var found: Variant = moves.get(key, moves.get(move))
	return found as PrivateArt.Frames if found is PrivateArt.Frames else null


## Level object `object_name`'s picture cropped to the part that is not transparent, or null.
func _object_texture(object_name: String) -> Texture2D:
	var art := PrivateArt.object(object_name)
	if art == null:
		return null
	var cropped := AtlasTexture.new()
	cropped.atlas = art.texture
	cropped.region = art.visible
	return cropped


func _grid(columns: int) -> GridContainer:
	var grid := GridContainer.new()
	grid.columns = columns
	grid.add_theme_constant_override("h_separation", Brand.number("space.3"))
	grid.add_theme_constant_override("v_separation", Brand.number("space.3"))
	return grid


func _scroll(content: Control) -> ScrollContainer:
	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	scroll.follow_focus = true
	var centre := CenterContainer.new()
	centre.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	centre.add_child(content)
	scroll.add_child(centre)
	return scroll


## A card-coloured button with the picture above its name.
func _tile(title: String, picture: Texture2D) -> Button:
	var tile := Button.new()
	tile.text = title
	tile.icon = picture
	tile.expand_icon = true
	tile.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
	tile.vertical_icon_alignment = VERTICAL_ALIGNMENT_TOP
	tile.custom_minimum_size = TILE_SIZE
	tile.clip_text = true
	tile.add_theme_font_size_override("font_size", Brand.number("font_size.sm"))
	var ink := Brand.colour("color.foreground")
	for colour_name: String in [
		"font_color",
		"font_hover_color",
		"font_pressed_color",
		"font_focus_color",
	]:
		tile.add_theme_color_override(colour_name, ink)
	tile.add_theme_stylebox_override("normal", _tile_box("color.card", false))
	tile.add_theme_stylebox_override("hover", _tile_box("color.muted", false))
	tile.add_theme_stylebox_override("pressed", _tile_box("color.muted", false))
	tile.add_theme_stylebox_override("focus", _tile_box("color.card", true))
	tile.pressed.connect(Sfx.play.bind("press"))
	return tile


## The tabs in the brand's look: a sand panel, the chosen tab in the card colour.
func _style_tabs(container: TabContainer) -> void:
	container.add_theme_stylebox_override("panel", _tile_box("color.muted", false))
	container.add_theme_stylebox_override("tab_selected", _tab_box("color.card"))
	container.add_theme_stylebox_override("tab_hovered", _tab_box("color.background"))
	container.add_theme_stylebox_override("tab_unselected", _tab_box("color.muted"))
	container.add_theme_stylebox_override("tab_focus", _tile_box("color.card", true))
	var ink := Brand.colour("color.foreground")
	container.add_theme_color_override("font_selected_color", ink)
	container.add_theme_color_override("font_hovered_color", ink)
	container.add_theme_color_override(
		"font_unselected_color",
		Brand.colour("color.muted_foreground"),
	)
	container.add_theme_constant_override("side_margin", Brand.number("space.4"))


## A tab's box: rounded at the top, open at the bottom where it meets the panel.
func _tab_box(fill: String) -> StyleBoxFlat:
	var box := _tile_box(fill, false)
	box.border_width_bottom = 0
	box.corner_radius_bottom_left = 0
	box.corner_radius_bottom_right = 0
	box.content_margin_left = Brand.number("space.4")
	box.content_margin_right = Brand.number("space.4")
	return box


## A tile's box: `fill` behind a thick ink border, or the focus ring when `focus`.
func _tile_box(fill: String, focus: bool) -> StyleBoxFlat:
	var box := StyleBoxFlat.new()
	box.bg_color = Brand.colour(fill)
	box.set_corner_radius_all(Brand.number("radius.md"))
	box.set_content_margin_all(Brand.number("space.2"))
	if focus:
		box.draw_center = false
		box.border_color = Brand.colour("color.ring")
		box.set_border_width_all(Brand.number("border.chunky"))
	else:
		box.border_color = Brand.colour("color.border")
		box.set_border_width_all(Brand.number("border.thick"))
	return box
