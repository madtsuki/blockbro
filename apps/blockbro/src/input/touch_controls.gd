class_name TouchControls
extends CanvasLayer
## On-screen buttons for touch screens (docs/GDD.md §6): left and right under the left thumb, Jump
## and Act under the right. Each presses its action in the Input Map, so the game reads touch like
## any other device. Shown only on touch screens.

## Button diameter and gap from the screen edge, in viewport pixels.
const SIZE := 112.0
const MARGIN := 32.0

## The on-screen buttons, by action.
var buttons := { }


func _init() -> void:
	layer = 50
	for action: StringName in [InputActions.MOVE_LEFT, InputActions.MOVE_RIGHT]:
		buttons[action] = _make_button(action)
	for action: StringName in [InputActions.JUMP, InputActions.ACT]:
		buttons[action] = _make_button(action)


func _ready() -> void:
	get_viewport().size_changed.connect(_place)
	_place()


## Lays the buttons out along the bottom of the screen.
func _place() -> void:
	var screen := get_viewport().get_visible_rect().size
	var row := screen.y - MARGIN - SIZE
	_move(InputActions.MOVE_LEFT, Vector2(MARGIN, row))
	_move(InputActions.MOVE_RIGHT, Vector2(MARGIN * 2 + SIZE, row))
	_move(InputActions.ACT, Vector2(screen.x - (MARGIN + SIZE) * 2, row))
	_move(InputActions.JUMP, Vector2(screen.x - MARGIN - SIZE, row - SIZE / 2))


func _move(action: StringName, at: Vector2) -> void:
	var button: TouchScreenButton = buttons[action]
	button.position = at


func _make_button(action: StringName) -> TouchScreenButton:
	var button := TouchScreenButton.new()
	button.action = action
	button.visibility_mode = TouchScreenButton.VISIBILITY_TOUCHSCREEN_ONLY
	button.texture_normal = _disc(Color(1, 1, 1, 0.25))
	button.texture_pressed = _disc(Color(1, 1, 1, 0.5))
	var shape := CircleShape2D.new()
	shape.radius = SIZE / 2
	button.shape = shape
	button.shape_centered = true
	button.name = str(action)
	add_child(button)
	return button


## A soft round button face, drawn without an image file.
static func _disc(colour: Color) -> GradientTexture2D:
	var gradient := Gradient.new()
	gradient.offsets = PackedFloat32Array([0.0, 0.9, 1.0])
	gradient.colors = PackedColorArray([colour, colour, Color(colour, 0.0)])
	var texture := GradientTexture2D.new()
	texture.gradient = gradient
	texture.fill = GradientTexture2D.FILL_RADIAL
	texture.fill_from = Vector2(0.5, 0.5)
	texture.fill_to = Vector2(1.0, 0.5)
	texture.width = int(SIZE)
	texture.height = int(SIZE)
	return texture
