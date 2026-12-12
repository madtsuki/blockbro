class_name PrivateArt
extends RefCounted
## The game's art, animation and audio. The art (characters, level objects, each level's scenery
## and sky) comes from the open pack in res://assets/art/, which is ours and committed
## (art-src/pack.py builds it). The audio still comes from the PRIVATE repository
## madtsuki/blockbro-assets (docs/PRIVATE_ASSETS.md): `pnpm --filter @blockbro/game private-assets`
## copies its game/ folder into res://assets/private/, which git ignores. Both packs share one
## manifest format; the art is read from the first pack that has art and the audio from the first
## that has audio. Whatever no pack has keeps its drawn stand-in. Cosmetic only: nothing here
## reaches the sim.

## The open art pack, committed with the game.
const OPEN := "res://assets/art/"
## The private pack: the audio, and the original art, which the open pack now replaces.
const ROOT := "res://assets/private/"
## The manifest's entries that are art (the rest, `audio`, is sound).
const ART_ENTRIES: Array[String] = [
	"character",
	"characters",
	"objects",
	"levels",
	"sprites",
	"textures",
]
## A folder that never exists: tests start from it, so they do not depend on what is installed.
const NONE := "res://tests/no-private-art/"


## A sprite: a region of a texture.
class Sprite:
	var texture: Texture2D
	var region: Rect2


	func _init(p_texture: Texture2D, p_region: Rect2) -> void:
		texture = p_texture
		region = p_region


## One of a character's animations: frames, how long each shows, and whether it loops.
class Frames:
	var frames: Array[Texture2D] = []
	var seconds: Array[float] = []
	var loop := true


	## The frame `time` seconds into the animation; a finished one holds its last frame.
	func frame_at(time: float) -> Texture2D:
		if frames.is_empty():
			return null
		var total := 0.0
		for length: float in seconds:
			total += length
		var at := fmod(time, total) if loop and total > 0.0 else time
		for i: int in frames.size():
			at -= seconds[i] if i < seconds.size() else 0.0
			if at < 0.0:
				return frames[i]
		return frames[frames.size() - 1]


## A level object's picture and the part of it that is not transparent.
class ObjectArt:
	var texture: Texture2D
	var visible: Rect2


	func _init(p_texture: Texture2D, p_visible: Rect2) -> void:
		texture = p_texture
		visible = p_visible


## A sound and how loud and how high Unity played it.
class Sound:
	var stream: AudioStream
	var volume_db := 0.0
	var pitch := 1.0


	## Makes the stream start again when it ends.
	func loop() -> void:
		if stream is AudioStreamOggVorbis:
			(stream as AudioStreamOggVorbis).loop = true
		elif stream is AudioStreamMP3:
			(stream as AudioStreamMP3).loop = true
		elif stream is AudioStreamWAV:
			(stream as AudioStreamWAV).loop_mode = AudioStreamWAV.LOOP_FORWARD


## The packs read, in order; `use` changes them.
static var roots: Array[String] = [OPEN, ROOT]
## The pack the art is read from, and the one the audio is read from ("" for none).
static var art_root := ""
static var audio_root := ""
static var _manifest: Dictionary = { }
static var _read := false
static var _sprites: Dictionary = { }
static var _textures: Dictionary[String, Texture2D] = { }
static var _levels: Dictionary[String, Dictionary] = { }
static var _characters: Dictionary[String, Dictionary] = { }
static var _sounds: Dictionary[String, Sound] = { }


## Reads only from `p_root` from now on and forgets everything read before.
static func use(p_root: String) -> void:
	var packs: Array[String] = [p_root]
	use_packs(packs)


## Reads from `p_roots`, in order, from now on (the open pack, then the private one, by default) and
## forgets everything read before.
static func use_packs(p_roots: Array[String] = [OPEN, ROOT]) -> void:
	roots = p_roots.duplicate()
	art_root = ""
	audio_root = ""
	_manifest = { }
	_read = false
	_sprites = { }
	_textures.clear()
	_levels.clear()
	_characters.clear()
	_sounds.clear()


static func available() -> bool:
	return not _get_manifest().is_empty()


## The level's art (tools/unity-level-converter, `LevelArt`), or {} when there is none.
static func level(id: String) -> Dictionary:
	if _levels.has(id):
		return _levels[id]
	var art: Dictionary = { }
	if available():
		art = _json(art_root, "%s/%s.json" % [str(_get_manifest().get("levels", "levels")), id])
	_levels[id] = art
	return art


## Sprite `key` ("<texture guid>:<file id>"), or null when there is no such sprite.
static func sprite(key: String) -> Sprite:
	if _sprites.is_empty() and available():
		_sprites = _json(art_root, str(_get_manifest().get("sprites", "sprites.json")))
	var entry: Variant = _sprites.get(key)
	if not entry is Dictionary:
		return null
	var found := texture_by_guid(str((entry as Dictionary).get("texture", "")))
	var rect: Array = (entry as Dictionary).get("rect", [])
	if found == null or rect.size() != 4:
		return null
	return Sprite.new(found, Rect2(float(rect[0]), float(rect[1]), float(rect[2]), float(rect[3])))


## The texture with Unity GUID `guid`, or null.
static func texture_by_guid(guid: String) -> Texture2D:
	var textures: Dictionary = _get_manifest().get("textures", { })
	return texture(str(textures.get(guid, ""))) if textures.has(guid) else null


## The texture at `path` in the art's pack, or null. Imported textures load as resources; others
## (tests) are read as images.
static func texture(path: String) -> Texture2D:
	if path.is_empty():
		return null
	if _textures.has(path):
		return _textures[path]
	_get_manifest()
	var full := art_root.path_join(path)
	var found: Texture2D = null
	if ResourceLoader.exists(full):
		found = load(full) as Texture2D
	elif FileAccess.file_exists(full):
		var image := Image.load_from_file(full)
		if image != null:
			image.generate_mipmaps()
			found = ImageTexture.create_from_image(image)
	_textures[path] = found
	return found


## Character `skin`'s animations by state (idle, run, rise, fall, each also `_carry`), or {}.
static func character(skin: String) -> Dictionary:
	if _characters.has(skin):
		return _characters[skin]
	var found: Dictionary = { }
	var all: Dictionary = _get_manifest().get("characters", { })
	var states: Variant = all.get(skin)
	if states is Dictionary:
		for state: String in (states as Dictionary).keys():
			var entry: Dictionary = (states as Dictionary)[state]
			var animation := Frames.new()
			animation.loop = bool(entry.get("loop", true))
			for frame: Variant in entry.get("frames", []):
				var image := texture(str(frame))
				if image != null:
					animation.frames.append(image)
			for length: Variant in entry.get("seconds", []):
				animation.seconds.append(float(length))
			if not animation.frames.is_empty():
				found[state] = animation
	_characters[skin] = found
	return found


## Where the feet are in every character frame, in frame pixels.
static func character_feet() -> Vector2:
	var rig: Dictionary = _get_manifest().get("character", { })
	var feet: Array = rig.get("feet", [0, 0])
	return Vector2(float(feet[0]), float(feet[1]))


## How tall the character's body is in frame pixels (it is drawn so this fills the hitbox).
static func character_body_height() -> float:
	var rig: Dictionary = _get_manifest().get("character", { })
	return float(rig.get("body_height", 0))


## Level object `name` (block, key, door_closed, door_open), or null.
static func object(name: String) -> ObjectArt:
	var objects: Dictionary = _get_manifest().get("objects", { })
	var entry: Variant = objects.get(name)
	if not entry is Dictionary:
		return null
	var image := texture(str((entry as Dictionary).get("texture", "")))
	var part: Array = (entry as Dictionary).get("visible", [])
	if image == null:
		return null
	var visible := Rect2(Vector2.ZERO, image.get_size())
	if part.size() == 4:
		visible = Rect2(float(part[0]), float(part[1]), float(part[2]), float(part[3]))
	return ObjectArt.new(image, visible)


## The level objects' names, in the manifest's order (for the gallery).
static func object_names() -> Array[String]:
	return _keys("objects")


## The scenery textures' names (tiles, props and skies), in the manifest's order.
static func texture_names() -> Array[String]:
	return _keys("textures")


## Sound `name` (music, jump, run), or null.
static func sound(name: String) -> Sound:
	if _sounds.has(name):
		return _sounds[name]
	var found: Sound = null
	var sounds: Dictionary = _get_manifest().get("audio", { })
	var entry: Variant = sounds.get(name)
	var stream: AudioStream = null
	if entry is Dictionary:
		stream = _stream(str((entry as Dictionary).get("stream", "")))
	if stream != null:
		found = Sound.new()
		found.stream = stream
		var volume := float((entry as Dictionary).get("volume", 1.0))
		found.volume_db = linear_to_db(maxf(volume, 0.0001))
		found.pitch = float((entry as Dictionary).get("pitch", 1.0))
	_sounds[name] = found
	return found


static func _stream(path: String) -> AudioStream:
	if path.is_empty():
		return null
	var full := audio_root.path_join(path)
	if ResourceLoader.exists(full):
		return load(full) as AudioStream
	if not FileAccess.file_exists(full):
		return null
	if path.ends_with(".mp3"):
		return AudioStreamMP3.load_from_file(full)
	if path.ends_with(".ogg"):
		return AudioStreamOggVorbis.load_from_file(full)
	return null


## The art's entries from the first pack that has art, and the audio from the first that has audio.
static func _get_manifest() -> Dictionary:
	if _read:
		return _manifest
	_read = true
	_manifest = { }
	for pack: String in roots:
		var found := _json(pack, "manifest.json")
		if found.is_empty():
			continue
		if int(found.get("format", 0)) != 1:
			push_warning("art pack %s: unknown manifest format; skipping it" % pack)
			continue
		if art_root.is_empty() and found.has("characters"):
			art_root = pack
			for key: String in ART_ENTRIES:
				if found.has(key):
					_manifest[key] = found[key]
		if audio_root.is_empty() and found.has("audio"):
			audio_root = pack
			_manifest["audio"] = found["audio"]
	return _manifest


static func _keys(entry: String) -> Array[String]:
	var names: Array[String] = []
	var found: Variant = _get_manifest().get(entry, { })
	if found is Dictionary:
		for key: Variant in (found as Dictionary).keys():
			names.append(str(key))
	return names


static func _json(pack: String, path: String) -> Dictionary:
	if pack.is_empty():
		return { }
	var full := pack.path_join(path)
	if not FileAccess.file_exists(full):
		return { }
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(full))
	return parsed if parsed is Dictionary else { }
