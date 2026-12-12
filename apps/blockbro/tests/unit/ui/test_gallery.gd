extends GutTest
## The gallery shows every character, level object and scenery picture in the open art pack, and
## keeps working without art.


func after_each() -> void:
	PrivateArt.use(PrivateArt.NONE)


func test_the_gallery_has_a_tile_for_every_asset() -> void:
	PrivateArt.use_packs()
	var gallery := GalleryScreen.new()
	add_child_autofree(gallery)
	assert_eq(gallery.theme, Brand.theme())
	assert_eq(gallery.tabs.get_tab_count(), 3)
	assert_eq(gallery.character_tiles.size(), Characters.IDS.size())
	for object_name: String in PrivateArt.object_names():
		assert_has(gallery.object_tiles, object_name)
	assert_has(gallery.scenery_tiles, "sky_forest")
	assert_does_not_have(gallery.scenery_tiles, "ink", "too small to show")


func test_the_spotlight_follows_the_chosen_tile_and_move() -> void:
	PrivateArt.use_packs()
	var gallery := GalleryScreen.new()
	add_child_autofree(gallery)
	assert_eq(gallery.spotlight_name.text, Characters.by_id(Characters.DEFAULT).display_name)
	gallery.choose_move("run", true)
	assert_eq(gallery.move_buttons[1].button_pressed, true)
	assert_false(gallery.move_buttons[0].button_pressed)
	assert_string_starts_with(gallery.spotlight_caption.text, "Run, carrying")
	var frame := PrivateArt.character(Characters.DEFAULT)["run_carry"] as PrivateArt.Frames
	assert_eq(gallery.spotlight_picture.texture, frame.frame_at(0.0))
	gallery.object_tiles["key"].pressed.emit()
	assert_eq(gallery.spotlight_name.text, "Key")
	assert_eq(gallery.spotlight_character, "")
	assert_string_contains(gallery.spotlight_caption.text, "px")


func test_the_gallery_keeps_its_stand_ins_without_art() -> void:
	PrivateArt.use(PrivateArt.NONE)
	var gallery := GalleryScreen.new()
	add_child_autofree(gallery)
	assert_eq(gallery.character_tiles.size(), Characters.IDS.size())
	assert_true(gallery.object_tiles.is_empty())
	assert_eq(gallery.spotlight_caption.text, "No art installed")
	assert_not_null(gallery.spotlight_picture.texture, "the drawn portrait")


func test_back_leaves_the_gallery() -> void:
	var gallery := GalleryScreen.new()
	add_child_autofree(gallery)
	watch_signals(gallery)
	gallery.back_button.pressed.emit()
	assert_signal_emitted(gallery, "back_pressed")
