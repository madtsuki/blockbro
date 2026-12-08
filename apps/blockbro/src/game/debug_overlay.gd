class_name DebugOverlay
extends CanvasLayer
## Debug (F1): the tick, state hash, held mask, frame rate, level and sim version, and the player's
## position and speed, for bug reports and tuning. The hash is worked out every HASH_EVERY ticks,
## as it is not free.

const HASH_EVERY := 15

var _label := Label.new()
var _hash := ""


func _init() -> void:
	layer = 100
	visible = false
	_label.position = Vector2(8, 8)
	_label.add_theme_color_override("font_color", Color.WHITE)
	_label.add_theme_color_override("font_outline_color", Color.BLACK)
	_label.add_theme_constant_override("outline_size", 4)
	add_child(_label)


func toggle() -> void:
	visible = not visible
	_hash = ""


func text() -> String:
	return _label.text


func show_state(recorder: RunRecorder) -> void:
	if not visible:
		return
	var state := recorder.state
	if _hash.is_empty() or state.tick % HASH_EVERY == 0:
		_hash = state.state_hash()
	var player := state.player
	var at := Vector2(player.x, player.y) / SimConst.SUBPIXEL
	var boost := "  boost %d" % player.boost_ticks if player.boost_ticks > 0 else ""
	var level := recorder.run_log.level_id()
	var fps := Engine.get_frames_per_second()
	var lines: PackedStringArray = [
		"tick %d  hash %s" % [state.tick, _hash],
		"mask %s" % PlayInput.mask_text(recorder.held_mask),
		"player (%.1f, %.1f)  v (%d, %d)%s" % [at.x, at.y, player.vx, player.vy, boost],
		"level %s  sim v%d  %d fps" % [level, SimConst.VERSION, fps],
	]
	_label.text = "\n".join(lines)
