extends GutTest
## The original art (PrivateArt) loads from the private assets when they are installed, and every
## view keeps its drawn stand-in when they are not.

const ArtFixture := preload("res://tests/helpers/art_fixture.gd")
const Fixtures := preload("res://tests/helpers/sim_fixtures.gd")
const DOOR_ROOM := ["#..........#", "#..........#", "#P.K......D#", "############"]


func after_each() -> void:
	ArtFixture.remove()


func test_without_the_private_assets_there_is_no_art() -> void:
	assert_false(PrivateArt.available())
	assert_eq(PrivateArt.level(ArtFixture.LEVEL), { })
	assert_null(PrivateArt.sprite("%s:1" % ArtFixture.TILES))
	assert_eq(PrivateArt.character(Characters.DEFAULT), { })
	assert_null(PrivateArt.object("block"))
	assert_null(PrivateArt.sound("music"))


func test_the_private_assets_load() -> void:
	ArtFixture.install()
	assert_true(PrivateArt.available())
	var art := PrivateArt.level(ArtFixture.LEVEL)
	assert_eq(str(art.get("sky")), ArtFixture.SKY)
	assert_eq(PrivateArt.texture_by_guid(ArtFixture.SKY).get_size(), Vector2(16, 8))
	var sprite := PrivateArt.sprite("%s:2" % ArtFixture.TILES)
	assert_eq(sprite.region, Rect2(4, 4, 4, 4))
	assert_null(PrivateArt.sprite("missing:3"))
	assert_eq(PrivateArt.level("no_such_level"), { })
	assert_eq(PrivateArt.character_feet(), Vector2(8, 16))
	assert_eq(PrivateArt.character_body_height(), 16.0)
	var key := PrivateArt.object("key")
	assert_eq(key.visible, Rect2(0, 0, 8, 4))
	assert_null(PrivateArt.object("gate"))
	assert_null(PrivateArt.sound("music"), "its file is missing")


func test_animations_time_their_frames() -> void:
	ArtFixture.install()
	var moves := PrivateArt.character(Characters.DEFAULT)
	assert_eq(moves.keys(), ["idle", "run"])
	var idle: PrivateArt.Frames = moves["idle"]
	assert_eq(idle.frames.size(), 2)
	assert_eq(idle.frame_at(0.05), idle.frames[0])
	assert_eq(idle.frame_at(0.15), idle.frames[1])
	assert_eq(idle.frame_at(0.35), idle.frames[0], "loops after 0.3 s")
	idle.loop = false
	assert_eq(idle.frame_at(0.35), idle.frames[1], "a finished animation holds its last frame")
	assert_eq(PrivateArt.character("nobody"), { })


func test_level_art_splits_into_back_and_front() -> void:
	ArtFixture.install()
	var art := PrivateArt.level(ArtFixture.LEVEL)
	var back: LevelArtView = autofree(LevelArtView.new())
	back.show_art(art)
	var front: LevelArtView = autofree(LevelArtView.new())
	front.front = true
	front.show_art(art)
	assert_eq(back.piece_count, 2, "the piece with the missing sprite is left out")
	assert_eq(front.piece_count, 1)
	back.show_art({ })
	assert_eq(back.piece_count, 0)


func test_play_shows_the_art_in_place_of_the_tiles() -> void:
	ArtFixture.install()
	var play := _play()
	assert_eq(play.art_pieces(), 3)
	assert_false(play.shows_tiles())
	assert_true(play.shows_sky())
	assert_false(play.player_view.animations.is_empty())
	assert_not_null(play.item_views[0].picture, "the key")
	assert_not_null(play.door_views[0].open_picture)
	assert_eq(play.player_view.animation, "idle")
	for _i: int in 20:
		play.tick(SimConst.RIGHT)
	assert_eq(play.player_view.animation, "run")
	play.tick(SimConst.RIGHT | SimConst.ACT)
	assert_eq(play.player_view.animation, "run_carry")


func test_play_draws_the_tiles_without_the_art() -> void:
	var play := _play()
	assert_eq(play.art_pieces(), 0)
	assert_true(play.shows_tiles())
	assert_false(play.shows_sky())
	assert_true(play.player_view.animations.is_empty())
	assert_null(play.item_views[0].picture)


func test_the_player_animation_follows_its_state() -> void:
	var run := EntityView.RUN_SPEED
	assert_eq(EntityView.animation_for(true, 0, 0, false), "idle")
	assert_eq(EntityView.animation_for(true, run, 0, false), "run")
	assert_eq(EntityView.animation_for(true, -run, 0, true), "run_carry")
	assert_eq(EntityView.animation_for(false, 0, -1, false), "rise")
	assert_eq(EntityView.animation_for(false, run, 1, true), "fall_carry")


func test_running_plays_no_footsteps_without_them() -> void:
	Sfx.set_running(true)
	assert_false(Sfx.is_running())
	Sfx.play("jump")
	assert_eq(Sfx.played.back(), "jump", "the drawn jump sound plays instead")
	assert_false(Music.play_track(), "no music without the private assets")
	assert_false(Music.is_playing())


func _play() -> Play:
	var play := Play.new()
	play.running = false
	add_child_autofree(play)
	play.start(Fixtures.world(DOOR_ROOM), Fixtures.tuning(), ArtFixture.LEVEL)
	return play


func test_art_and_audio_come_from_the_first_pack_that_has_them() -> void:
	ArtFixture.install()
	var packs: Array[String] = [PrivateArt.NONE, ArtFixture.ROOT]
	PrivateArt.use_packs(packs)
	assert_true(PrivateArt.available())
	assert_eq(PrivateArt.art_root, ArtFixture.ROOT, "a missing pack is skipped")
	assert_eq(PrivateArt.audio_root, ArtFixture.ROOT)
	assert_false(PrivateArt.level(ArtFixture.LEVEL).is_empty())


func test_the_open_art_pack_has_every_character_object_and_level() -> void:
	PrivateArt.use_packs()
	assert_true(PrivateArt.available())
	assert_eq(PrivateArt.art_root, PrivateArt.OPEN)
	for skin: String in Characters.IDS:
		var moves := PrivateArt.character(skin)
		assert_eq(moves.size(), 8, "%s has all eight animations" % skin)
	var objects: Array[String] = ["block", "key", "door_closed", "door_open", "button_up"]
	objects.append_array(["button_down", "gate", "portal", "powerup_speed"])
	for name: String in objects:
		assert_not_null(PrivateArt.object(name), name)
	for file: String in DirAccess.get_files_at("res://levels"):
		if not file.ends_with(".json"):
			continue
		var art := PrivateArt.level(file.get_basename())
		assert_false(art.is_empty(), "%s has scenery (python art-src/pack.py)" % file)
		assert_not_null(PrivateArt.texture_by_guid(str(art.get("sky"))), "%s has a sky" % file)
