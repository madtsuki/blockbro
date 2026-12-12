extends GutTest
## The screens build from the brand Theme, and the shared pieces behave.


func test_clock_shows_minutes_seconds_and_hundredths() -> void:
	assert_eq(UiKit.clock(0), "0:00.00")
	assert_eq(UiKit.clock(59), "0:00.98")
	assert_eq(UiKit.clock(3690), "1:01.50")
	assert_eq(UiKit.clock(-5), "0:00.00")


func test_every_character_loads() -> void:
	var names: Array[String] = []
	for character: CharacterDef in Characters.all():
		assert_not_null(character)
		assert_false(character.display_name.is_empty())
		assert_does_not_have(names, character.display_name)
		names.append(character.display_name)
	assert_eq(Characters.by_id("nobody").id, Characters.DEFAULT)


func test_portraits_come_from_the_art_pack() -> void:
	var packs: Array[String] = [PrivateArt.OPEN]
	PrivateArt.use_packs(packs)
	for character: CharacterDef in Characters.all():
		var portrait := CharacterSelect.portrait(character)
		assert_eq(portrait.get_height(), CharacterSelect.PORTRAIT_HEIGHT, character.id)
		assert_ne(portrait.get_size(), Vector2(48, 64), "%s has art" % character.id)
	PrivateArt.use(PrivateArt.NONE)
	var drawn := CharacterSelect.portrait(Characters.by_id("capbro"))
	assert_eq(drawn.get_size(), Vector2(48, 64), "the placeholder without art")
	PrivateArt.use_packs()


func test_the_main_menu_has_its_buttons() -> void:
	var menu := MainMenu.new()
	add_child_autofree(menu)
	assert_eq(menu.theme, Brand.theme())
	assert_eq(menu.play_button.text, "Play")
	assert_not_null(menu.quit_button, "headless is not the web")


func test_the_results_list_each_level() -> void:
	var run := AdventureRun.new(LevelGraph.read())
	run.clear(1, 600)
	var results := ResultsScreen.new(run, 1400)
	add_child_autofree(results)
	assert_eq(results.level_label.text, "Player level 1")
	assert_string_contains(results.total_label.text, "0:10.00")
	results.finish_fill()
	assert_eq(results.xp_bar.value, float(1400 + run.total_xp))


func test_the_hud_shows_both_clocks() -> void:
	var hud := RunHud.new()
	add_child_autofree(hud)
	hud.show_times("Dawn", 60, 660)
	assert_eq(hud.level_label.text, "Dawn  0:01.00")
	assert_eq(hud.total_label.text, "Run 0:11.00")
