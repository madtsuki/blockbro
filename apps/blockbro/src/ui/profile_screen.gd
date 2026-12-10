class_name ProfileScreen
extends Control
## The player's online profile: name, player level and XP, stats, and the recovery code that signs
## the same player in on another device, and signing in with or linking a madtsuki.com account.
## Offline it says so and shows the XP kept on this device.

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
var madtsuki_row := HBoxContainer.new()
var link_button: Button
var madtsuki_button: Button
## Shown while a madtsuki sign-in waits for the player: the code and where to enter it.
var device_row := HBoxContainer.new()
var device_label: Label
var open_button: Button
var cancel_button: Button
var status_label: Label
var back_button: Button

var _device_link := ""
var _waiting := false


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
	madtsuki_row.add_theme_constant_override("separation", Brand.number("space.4"))
	link_button = UiKit.button("Link madtsuki account", link_madtsuki)
	link_button.tooltip_text = "Keep this player and sign in to it with madtsuki anywhere."
	madtsuki_row.add_child(link_button)
	madtsuki_button = UiKit.button("Sign in with madtsuki", sign_in_madtsuki)
	madtsuki_button.tooltip_text = "Play as your madtsuki player on this device."
	madtsuki_row.add_child(madtsuki_button)
	column.add_child(madtsuki_row)
	device_row.add_theme_constant_override("separation", Brand.number("space.4"))
	device_label = UiKit.label("")
	device_row.add_child(device_label)
	open_button = UiKit.button("Open madtsuki.com", open_device_page)
	device_row.add_child(open_button)
	cancel_button = UiKit.button("Cancel", Api.cancel_madtsuki)
	device_row.add_child(cancel_button)
	device_row.visible = false
	column.add_child(device_row)
	status_label = UiKit.label("")
	status_label.theme_type_variation = &"CaptionLabel"
	column.add_child(status_label)
	back_button = UiKit.button("Back", back_pressed.emit)
	column.add_child(back_button)


func _ready() -> void:
	Api.madtsuki_code_received.connect(_show_device_code)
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
	await Api.check_sign_ins()
	if not is_inside_tree():
		return
	status_label.text = "" if result.is_ok() else result.message()
	show_player()


func _exit_tree() -> void:
	if _waiting:
		Api.cancel_madtsuki()


## Shows Api.player, or this device's XP when there is no online player.
func show_player() -> void:
	var online := not Api.player.is_empty()
	var xp := _whole(Api.player.get("xp")) if online else Settings.xp
	var level := Xp.level_for(xp)
	name_edit.text = str(Api.player.get("displayName", ""))
	for control: Control in [name_edit, rename_button, code_button, recover_edit, recover_button]:
		control.visible = Api.is_online()
	madtsuki_row.visible = Api.has_madtsuki() and not Api.is_madtsuki_linked() and not _waiting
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


## Links a madtsuki account to this player (device flow on madtsuki.com).
func link_madtsuki() -> void:
	await _run_madtsuki(Api.link_madtsuki, "madtsuki account linked.")


## Switches this device to the madtsuki account's player (device flow on madtsuki.com).
func sign_in_madtsuki() -> void:
	await _run_madtsuki(Api.sign_in_with_madtsuki, "Signed in with madtsuki.")


## Opens the page where the player enters the code. A click, so it works on the web too.
func open_device_page() -> void:
	if not _device_link.is_empty():
		Api.open_url.call(_device_link)


## The stats lines of a player (`stats` in the contracts), or "" when there are none.
static func stats_text(stats: Variant) -> String:
	if typeof(stats) != TYPE_DICTIONARY:
		return ""
	var values: Dictionary = stats
	var lines: PackedStringArray = []
	var finished := _whole(values.get("adventuresCompleted"))
	lines.append("Adventures finished: %d" % finished)
	lines.append("Levels cleared: %d" % _whole(values.get("levelsCleared")))
	var best: Variant = values.get("bestAdventureTicks")
	if typeof(best) == TYPE_INT:
		lines.append("Best adventure: %s" % UiKit.clock(best))
	return "\n".join(lines)


func _run_madtsuki(action: Callable, done: String) -> void:
	_waiting = true
	show_player()
	status_label.text = "Starting madtsuki sign-in…"
	var result: ApiResult = await action.call()
	_waiting = false
	if not is_inside_tree():
		return
	device_row.visible = false
	_device_link = ""
	status_label.text = done if result.is_ok() else result.message()
	show_player()


func _show_device_code(code: DeviceCode) -> void:
	_device_link = code.link()
	var page := code.verification_uri.trim_prefix("https://").trim_prefix("http://")
	device_label.text = "Enter %s at %s" % [code.user_code, page]
	device_row.visible = true
	status_label.text = "Waiting for you to approve it on madtsuki.com…"
	open_button.grab_focus()


static func _whole(value: Variant) -> int:
	if typeof(value) != TYPE_INT:
		return 0
	var number: int = value
	return number
