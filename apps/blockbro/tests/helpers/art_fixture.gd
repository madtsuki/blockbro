extends RefCounted
## A small stand-in for the private art (PrivateArt), written to user://, with the same layout as
## madtsuki/blockbro-assets' game/ folder: plain-coloured pictures, one level's art, a character
## with two animations, and the level objects.

const ROOT := "user://test-private-art/"
const LEVEL := "door_room"
const SKY := "sky0"
const TILES := "tiles0"


## Writes the fixture and makes PrivateArt read it.
static func install() -> void:
	_picture("textures/%s.png" % SKY, Vector2i(16, 8), Color.SKY_BLUE)
	_picture("textures/%s.png" % TILES, Vector2i(8, 8), Color.SADDLE_BROWN)
	for i: int in 2:
		_picture("characters/blockbro/idle_%d.png" % i, Vector2i(16, 16), Color.RED)
		_picture("characters/blockbro/run_%d.png" % i, Vector2i(16, 16), Color.ORANGE)
	_picture("objects/block.png", Vector2i(8, 8), Color.BROWN)
	_picture("objects/key.png", Vector2i(8, 4), Color.GOLD)
	_picture("objects/door_closed.png", Vector2i(8, 16), Color.DIM_GRAY)
	_picture("objects/door_open.png", Vector2i(8, 16), Color.BLACK)
	_write(
		"sprites.json",
		{
			"%s:1" % TILES: { "texture": TILES, "rect": [0, 0, 4, 4] },
			"%s:2" % TILES: { "texture": TILES, "rect": [4, 4, 4, 4] },
		},
	)
	_write(
		"levels/%s.json" % LEVEL,
		{
			"format": 1,
			"sky": SKY,
			"sprites": ["%s:1" % TILES, "%s:2" % TILES, "missing:3"],
			"layers": [
				{ "front": false, "pieces": [[0, 1, 0, 0, 1, 0, 64], [1, 32, 64], [2, 0, 0]] },
				{ "front": true, "colour": [1, 1, 1, 0.5], "pieces": [[0, 2, 0, 0, 2, 96, 64]] },
			],
		},
	)
	var frames := func(state: String, seconds: Array) -> Dictionary:
		var paths: Array[String] = []
		for i: int in 2:
			paths.append("characters/blockbro/%s_%d.png" % [state, i])
		return { "frames": paths, "seconds": seconds, "loop": true }
	_write(
		"manifest.json",
		{
			"format": 1,
			"textures": { SKY: "textures/%s.png" % SKY, TILES: "textures/%s.png" % TILES },
			"sprites": "sprites.json",
			"levels": "levels",
			"character": { "feet": [8, 16], "body_height": 16 },
			"characters": {
				"blockbro": {
					"idle": frames.call("idle", [0.1, 0.2]),
					"run": frames.call("run", [0.05, 0.05]),
				},
			},
			"objects": {
				"block": { "texture": "objects/block.png", "visible": [0, 0, 8, 8] },
				"key": { "texture": "objects/key.png", "visible": [0, 0, 8, 4] },
				"door_closed": { "texture": "objects/door_closed.png", "visible": [0, 0, 8, 16] },
				"door_open": { "texture": "objects/door_open.png", "visible": [0, 0, 8, 16] },
			},
			"audio": { "music": { "stream": "audio/missing.ogg", "volume": 0.5, "pitch": 1.0 } },
		},
	)
	PrivateArt.use(ROOT)


## Removes the fixture and goes back to no art.
static func remove() -> void:
	PrivateArt.use(PrivateArt.NONE)
	_remove(ProjectSettings.globalize_path(ROOT))


static func _picture(path: String, size: Vector2i, colour: Color) -> void:
	var image := Image.create_empty(size.x, size.y, false, Image.FORMAT_RGBA8)
	image.fill(colour)
	var full := ROOT.path_join(path)
	DirAccess.make_dir_recursive_absolute(full.get_base_dir())
	image.save_png(full)


static func _write(path: String, data: Dictionary) -> void:
	var full := ROOT.path_join(path)
	DirAccess.make_dir_recursive_absolute(full.get_base_dir())
	var file := FileAccess.open(full, FileAccess.WRITE)
	file.store_string(JSON.stringify(data))
	file.close()


static func _remove(folder: String) -> void:
	if not DirAccess.dir_exists_absolute(folder):
		return
	for child: String in DirAccess.get_directories_at(folder):
		_remove(folder.path_join(child))
	for file: String in DirAccess.get_files_at(folder):
		DirAccess.remove_absolute(folder.path_join(file))
	DirAccess.remove_absolute(folder)
