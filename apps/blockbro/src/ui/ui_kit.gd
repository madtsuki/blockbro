class_name UiKit
## Builders for the screens made in code, so every screen shares the brand Theme, background and
## spacing.

const CENTISECONDS_PER_MINUTE := 6000


## Makes `root` a full-screen themed screen with the brand background behind it.
static func screen(root: Control) -> void:
	root.theme = Brand.theme()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var back := ColorRect.new()
	back.name = "Background"
	back.color = Brand.colour("color.background")
	back.mouse_filter = Control.MOUSE_FILTER_IGNORE
	back.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.add_child(back)


## A column in a card in the middle of `root`. Returns the column to fill.
static func card(root: Control) -> VBoxContainer:
	var centre := CenterContainer.new()
	centre.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.add_child(centre)
	var panel := PanelContainer.new()
	centre.add_child(panel)
	var column := VBoxContainer.new()
	column.add_theme_constant_override("separation", Brand.number("space.4"))
	panel.add_child(column)
	return column


static func heading(text: String) -> Label:
	var title := label(text)
	title.theme_type_variation = &"HeadingLabel"
	return title


static func label(text: String) -> Label:
	var line := Label.new()
	line.text = text
	line.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	return line


## A button that calls `action` when pressed.
static func button(text: String, action: Callable) -> Button:
	var pressed := Button.new()
	pressed.text = text
	pressed.pressed.connect(Sfx.play.bind("press"))
	pressed.pressed.connect(action)
	return pressed


## `ticks` as minutes, seconds and hundredths: 1:02.35.
static func clock(ticks: int) -> String:
	var centis := Fixed.div_floor(maxi(ticks, 0) * 100, SimConst.TICKS_PER_SECOND)
	var minutes := Fixed.div_floor(centis, CENTISECONDS_PER_MINUTE)
	var seconds := Fixed.div_floor(centis, 100) % 60
	return "%d:%02d.%02d" % [minutes, seconds, centis % 100]
