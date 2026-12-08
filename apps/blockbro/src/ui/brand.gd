class_name Brand
## The brand tokens (data/brand.json, generated from packages/brand) as Godot values, and the UI
## Theme built from them, so the game's menus match the website. Colours keep their token names:
## `Brand.colour("color.primary")`, `Brand.colour("palette.ink")`.

const PATH := "res://data/brand.json"
## Text size for menus and the HUD at the 1280x720 base resolution.
const BODY_SIZE := "font_size.xl"
const HEADING_SIZE := "font_size.4xl"
## Shown for a missing colour token, so it stands out.
const MISSING := Color.MAGENTA

## Text size in percent of the brand's (the text size option).
static var text_size := 100
static var _tokens: Dictionary = { }
static var _theme: Theme


## Every token, read once.
static func tokens() -> Dictionary:
	if _tokens.is_empty():
		var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(PATH))
		if typeof(parsed) == TYPE_DICTIONARY:
			_tokens = parsed
	return _tokens


static func colour(key: String) -> Color:
	var value: Variant = tokens().get(key)
	if typeof(value) != TYPE_STRING:
		return MISSING
	return Color.html(str(value))


static func number(key: String) -> int:
	var value: Variant = tokens().get(key)
	if typeof(value) != TYPE_FLOAT and typeof(value) != TYPE_INT:
		return 0
	return int(value)


## Key `n`'s colour (1 to 9). Each key also has a number and a shape, so colour is never the only
## way to tell keys apart.
static func key_colour(n: int) -> Color:
	return colour("key.%d.color" % n)


static func key_number_colour(n: int) -> Color:
	return colour("key.%d.number_color" % n)


## The font for `weight` (`regular`, `semibold` or `bold`), or null before it is imported.
static func font(weight: String) -> Font:
	var path := str(tokens().get("font.%s" % weight, ""))
	if path.is_empty() or not ResourceLoader.exists(path):
		return null
	return load(path) as Font


## The UI Theme, built once.
static func theme() -> Theme:
	if _theme == null:
		_theme = _build_theme()
	return _theme


## Scales every font size in the Theme to `percent` of the brand's. Screens using the Theme update.
static func set_text_size(percent: int) -> void:
	text_size = percent
	var built := theme()
	built.default_font_size = _scaled(BODY_SIZE)
	built.set_font_size("font_size", "HeadingLabel", _scaled(HEADING_SIZE))
	built.set_font_size("font_size", "CaptionLabel", _scaled("font_size.sm"))


static func _scaled(key: String) -> int:
	return Fixed.div_floor(number(key) * text_size, 100)


static func _build_theme() -> Theme:
	var built := Theme.new()
	var body := font("semibold")
	if body != null:
		built.default_font = body
	built.default_font_size = _scaled(BODY_SIZE)
	var ink := colour("color.foreground")
	built.set_color("font_color", "Label", ink)
	built.set_constant("outline_size", "Label", 0)
	built.set_stylebox("panel", "PanelContainer", _box("color.card", "radius.lg", "shadow.lg"))
	for state: String in ["normal", "hover", "pressed", "disabled", "focus"]:
		built.set_stylebox(state, "Button", _button_box(state))
	built.set_color("font_color", "Button", colour("color.primary_foreground"))
	built.set_color("font_hover_color", "Button", colour("color.primary_foreground"))
	built.set_color("font_pressed_color", "Button", colour("color.primary_foreground"))
	built.set_color("font_focus_color", "Button", colour("color.primary_foreground"))
	built.set_color("font_disabled_color", "Button", colour("color.muted_foreground"))
	built.set_type_variation("HeadingLabel", "Label")
	built.set_font_size("font_size", "HeadingLabel", _scaled(HEADING_SIZE))
	var heading := font("bold")
	if heading != null:
		built.set_font("font", "HeadingLabel", heading)
	built.set_type_variation("CaptionLabel", "Label")
	built.set_font_size("font_size", "CaptionLabel", _scaled("font_size.sm"))
	built.set_color("font_color", "CaptionLabel", colour("color.muted_foreground"))
	built.set_stylebox("background", "ProgressBar", _bar_box("color.muted"))
	built.set_stylebox("fill", "ProgressBar", _bar_box("color.success"))
	return built


## A filled box with the brand's thick ink border and a hard drop shadow.
static func _box(fill: String, radius: String, shadow: String) -> StyleBoxFlat:
	var box := StyleBoxFlat.new()
	box.bg_color = colour(fill)
	box.set_border_width_all(number("border.thick"))
	box.border_color = colour("color.border")
	box.set_corner_radius_all(number(radius))
	box.shadow_color = colour("%s.color" % shadow)
	box.shadow_size = 1
	box.shadow_offset = Vector2(number("%s.offset_x" % shadow), number("%s.offset_y" % shadow))
	box.set_content_margin_all(number("space.4"))
	return box


## A bar part: a filled box with the thick ink border and fully rounded ends.
static func _bar_box(fill: String) -> StyleBoxFlat:
	var box := StyleBoxFlat.new()
	box.bg_color = colour(fill)
	box.set_border_width_all(number("border.thick"))
	box.border_color = colour("color.border")
	box.set_corner_radius_all(number("radius.full"))
	return box


static func _button_box(state: String) -> StyleBoxFlat:
	var box := _box("color.primary", "radius.md", "shadow.md")
	box.content_margin_left = number("space.6")
	box.content_margin_right = number("space.6")
	match state:
		"hover":
			box.bg_color = colour("color.primary").lightened(0.1)
		"pressed":
			box.bg_color = colour("color.primary_pressed")
			box.shadow_offset = Vector2.ZERO
		"disabled":
			box.bg_color = colour("color.muted")
		"focus":
			box.draw_center = false
			box.border_color = colour("color.ring")
			box.set_border_width_all(number("border.chunky"))
	return box
