class_name ProfileScreen
extends Control
## The player's online profile: name, player level and XP, stats, and the recovery code that signs
## the same player in on another device. Offline it says so and shows the XP kept on this device.

signal back_pressed

var name_edit := LineEdit.new()
var rename_button: Button
var level_label: Label
var xp_bar := ProgressBar.new()
var stats_label: Label
var code_label: Label
var code_button: Button
var recover_edit := LineEdit.new()
var recover_button: Button
var status_label: Label
var back_button: Button


func _init() -> void:
	name = "ProfileScreen"
	UiKit.screen(self)
	var column := UiKit.card(self)
	column.add_child(UiKit.heading("Profile"))
	var naming := HBoxContainer.new()
	naming.add_theme_constant_override("separation", Brand.number("space.4"))
	name_edit.custom_minimum_size.x = 320
	name_edit.placeholder_text = "Your name on the leaderboards"
	name_edit.max_length = 24
	naming.add_child(name_edit)
	rename_button = UiKit.button("Save name", save_name)
	naming.add_child(rename_button)
	column.add_child(naming)
	level_label = UiKit.label("")
	column.add_child(level_label)
	xp_bar.show_percentage = false
	xp_bar.custom_minimum_size = Vector2(480, Brand.number("space.6"))
	column.add_child(xp_bar)
	stats_label = UiKit.label("")
	column.add_child(stats_label)
	code_label = UiKit.label("")
	code_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	code_label.custom_minimum_size.x = 480
	column.add_child(code_label)
	code_button = UiKit.button("Make a new recovery code", new_code)
	column.add_child(code_button)
	var recovering := HBoxContainer.new()
	recovering.add_theme_constant_override("separation", Brand.number("space.4"))
	recover_edit.custom_minimum_size.x = 320
	recover_edit.placeholder_text = "Recovery code from another device"
	recovering.add_child(recover_edit)
	recover_button = UiKit.button("Use code", use_code)
	recovering.add_child(recover_button)
	column.add_child(recovering)
	status_label = UiKit.label("")
	status_label.theme_type_variation = &"CaptionLabel"
	column.add_child(status_label)
	back_button = UiKit.button("Back", back_pressed.emit)
	column.add_child(back_button)


func _ready() -> void:
	back_button.grab_focus()
	show_player()
	if not Api.is_online():
		status_label.text = "Offline: your XP is kept on this device."
		return
	status_label.text = "Loading…"
	if not await Api.ensure_account():
		status_label.text = ApiResult.make(ApiResult.OFFLINE).message()
		return
	var result := await Api.refresh_player()
	if not is_inside_tree():
		return
	status_label.text = "" if result.is_ok() else result.message()
	show_player()


## Shows Api.player, or this device's XP when there is no online player.
func show_player() -> void:
	var online := not Api.player.is_empty()
	var xp := _whole(Api.player.get("xp")) if online else Settings.xp
	var level := Xp.level_for(xp)
	name_edit.text = str(Api.player.get("displayName", ""))
	for control: Control in [name_edit, rename_button, code_button, recover_edit, recover_button]:
		control.visible = Api.is_online()
	level_label.text = "Player level %d · %d XP" % [level, xp]
	xp_bar.min_value = Xp.level_start(level)
	xp_bar.max_value = Xp.level_end(level)
	xp_bar.value = xp
	stats_label.text = ProfileScreen.stats_text(Api.player.get("stats", { }))
	if not Api.recovery_code.is_empty():
		var code := "Recovery code: %s" % Api.recovery_code
		code_label.text = code + ". Write it down to play as you on another device."
	else:
		code_label.text = ""


func save_name() -> void:
	status_label.text = "Saving…"
	var result := await Api.rename(name_edit.text.strip_edges())
	status_label.text = "Saved." if result.is_ok() else result.message()
	show_player()


func new_code() -> void:
	var result := await Api.new_recovery_code()
	status_label.text = "" if result.is_ok() else result.message()
	show_player()


func use_code() -> void:
	status_label.text = "Checking…"
	var result := await Api.recover(recover_edit.text.strip_edges())
	status_label.text = "Welcome back." if result.is_ok() else result.message()
	show_player()


## The stats lines of a player (`stats` in the contracts), or "" when there are none.
static func stats_text(stats: Variant) -> String:
	if typeof(stats) != TYPE_DICTIONARY:
		return ""
	var values: Dictionary = stats
	var lines: PackedStringArray = []
	var finished := ProfileScreen._whole(values.get("adventuresCompleted"))
	lines.append("Adventures finished: %d" % finished)
	lines.append("Levels cleared: %d" % ProfileScreen._whole(values.get("levelsCleared")))
	var best: Variant = values.get("bestAdventureTicks")
	if typeof(best) == TYPE_INT:
		lines.append("Best adventure: %s" % UiKit.clock(best))
	return "\n".join(lines)


static func _whole(value: Variant) -> int:
	if typeof(value) != TYPE_INT:
		return 0
	var number: int = value
	return number
