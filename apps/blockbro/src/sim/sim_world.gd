class_name SimWorld
## A level as the sim sees it: a grid of solid and empty tiles, the spawn point and the entities
## placed in it. Read-only during a run. Built from a level file (docs/LEVEL_FORMAT.md, through
## LevelLibrary) or from ASCII rows (tests and quick experiments).
##
## Outside the grid, columns to the left and right are solid walls; rows above and below are empty,
## so a player can jump above the top and fall out of the bottom.

const EMPTY := 0
const SOLID := 1
const FORMAT := 1
## Terrain characters, in ASCII rows and in level files.
const CHAR_SOLID := "#"
const CHAR_EMPTY := "."
## The spawn tile: the player starts with its feet on the middle of the tile's bottom edge.
const CHAR_SPAWN := "P"
## ASCII rows only: a block centred in the tile.
const CHAR_BLOCK := "B"
## ASCII rows only: key number 1 centred in the tile.
const CHAR_KEY := "K"
## ASCII rows only: a door for key 1, exit 1, standing on the tile's bottom edge (two tiles tall).
const CHAR_DOOR := "D"
## ASCII rows only: a speed power-up centred in the tile.
const CHAR_POWERUP := "S"

## Size in tiles.
var width := 0
var height := 0
## Row-major, `width * height` entries of EMPTY or SOLID.
var tiles: PackedByteArray = []
## Where the player's feet start (bottom centre of its hitbox), in pixels.
var spawn := Vector2i.ZERO
## Things that can be carried (blocks, then keys, in level order). A run's SimState.items follow
## the same order.
var items: Array[SimEntity] = []
var doors: Array[SimEntity] = []
## Pressure plates on the floor; each lists the gates it opens.
var buttons: Array[SimEntity] = []
## Solid slabs that slide open while one of their buttons is pressed.
var gates: Array[SimEntity] = []
## Paired teleporters; SimEntity.twin is the other end.
var portals: Array[SimEntity] = []
var powerups: Array[SimEntity] = []
## Why the level could not be read. Empty when valid.
var errors: Array[String] = []


## Reads ASCII rows, top row first: `#` solid, `.` empty, `P` spawn, `B` block, `K` key 1, `D` door
## for key 1, `S` speed power-up. Check `is_valid()`.
static func from_ascii(rows: PackedStringArray) -> SimWorld:
	var world := SimWorld.new()
	var spawns := world.fill_rows(rows, true)
	if spawns != 1:
		world.errors.append("expected one %s, found %d" % [CHAR_SPAWN, spawns])
	return world


## Reads a parsed level file (docs/LEVEL_FORMAT.md). Numbers must already be ints
## (JsonInts.parse). Check `is_valid()`.
static func from_level(values: Dictionary) -> SimWorld:
	var world := SimWorld.new()
	if values.get("format") != FORMAT:
		world.errors.append("format must be %d" % FORMAT)
		return world
	var rows := PackedStringArray()
	for row: Variant in world.list_of(values, "rows"):
		rows.append(str(row))
	var spawns := world.fill_rows(rows, false)
	if values.has("spawn"):
		spawns += 1
		world.spawn = world.point_of(values["spawn"], "spawn")
	if spawns != 1:
		world.errors.append("expected one spawn (P or `spawn`), found %d" % spawns)
	for value: Variant in world.list_of(values, "blocks"):
		world.add_block(world.point_of(value, "block"))
	for value: Variant in world.list_of(values, "keys"):
		var key := world.object_of(value, "key")
		world.add_key(world.point_of(key.get("at"), "key"), world.number_of(key, "number", "key"))
	for value: Variant in world.list_of(values, "doors"):
		var door := world.object_of(value, "door")
		var keys: Array[int] = []
		for number: Variant in world.list_of(door, "keys"):
			keys.append(world.number_of({ "n": number }, "n", "door key"))
		var exit := world.int_of(door, "exit", "door exit", 1, SimConst.MAX_EXIT)
		world.add_door(world.point_of(door.get("at"), "door"), keys, exit)
	world.read_gates_and_buttons(values)
	world.read_portals(values)
	for value: Variant in world.list_of(values, "powerups"):
		var powerup := world.object_of(value, "powerup")
		var power := str(powerup.get("kind", ""))
		if not SimEntity.POWERS.has(power):
			world.errors.append("unknown power-up kind '%s'" % power)
		world.add_powerup(world.point_of(powerup.get("at"), "powerup"), power)
	return world


func is_valid() -> bool:
	return errors.is_empty()


func is_solid(tx: int, ty: int) -> bool:
	if tx < 0 or tx >= width:
		return true
	if ty < 0 or ty >= height:
		return false
	return tiles[ty * width + tx] == SOLID


## The terrain as ASCII rows with `P` on the spawn tile: the inverse of `from_ascii` for levels
## with no entities.
func to_rows() -> PackedStringArray:
	var spawn_tile := spawn_tile_of(spawn)
	var rows: PackedStringArray = []
	for y: int in height:
		var row := ""
		for x: int in width:
			if Vector2i(x, y) == spawn_tile:
				row += CHAR_SPAWN
			elif is_solid(x, y):
				row += CHAR_SOLID
			else:
				row += CHAR_EMPTY
		rows.append(row)
	return rows


## Short hash of the level's content, for run log headers.
func content_hash() -> String:
	var entities: Array[Dictionary] = []
	for entity: SimEntity in items + doors + buttons + gates + portals + powerups:
		entities.append(entity.to_dict())
	var content := { "rows": Array(to_rows()), "spawn": [spawn.x, spawn.y], "entities": entities }
	return JSON.stringify(content, "", true).sha256_text().left(16)


## The tile a feet point stands in.
static func spawn_tile_of(feet: Vector2i) -> Vector2i:
	return Vector2i(
		Fixed.div_floor(feet.x, SimConst.TILE_PX),
		Fixed.div_floor(feet.y - 1, SimConst.TILE_PX),
	)


## Reader helper: fills the grid from `rows`; with `with_entities`, also reads entity characters.
## Returns how many spawn tiles it saw.
func fill_rows(rows: PackedStringArray, with_entities: bool) -> int:
	height = rows.size()
	width = 0 if rows.is_empty() else rows[0].length()
	if width == 0:
		errors.append("the level has no tiles")
		return 0
	var grid := PackedByteArray()
	grid.resize(width * height)
	var spawns := 0
	var half := SimConst.TILE_PX >> 1
	for y: int in height:
		var row := rows[y]
		if row.length() != width:
			errors.append("row %d has %d tiles, expected %d" % [y, row.length(), width])
			continue
		for x: int in width:
			var cell := row[x]
			grid[y * width + x] = SOLID if cell == CHAR_SOLID else EMPTY
			var centre := Vector2i(x * SimConst.TILE_PX + half, y * SimConst.TILE_PX + half)
			var bottom := (y + 1) * SimConst.TILE_PX
			if cell == CHAR_SOLID or cell == CHAR_EMPTY:
				continue
			if cell == CHAR_SPAWN:
				spawn = Vector2i(centre.x, bottom)
				spawns += 1
			elif with_entities and cell == CHAR_BLOCK:
				add_block(centre)
			elif with_entities and cell == CHAR_KEY:
				add_key(centre, 1)
			elif with_entities and cell == CHAR_POWERUP:
				add_powerup(centre, "speed")
			elif with_entities and cell == CHAR_DOOR:
				var key_one: Array[int] = [1]
				add_door(Vector2i(centre.x, bottom - (SimConst.DOOR_H_PX >> 1)), key_one, 1)
			else:
				errors.append("unknown tile '%s' at %d,%d" % [cell, x, y])
	tiles = grid
	return spawns


## Reader helper: a block centred on `at` (pixels).
func add_block(at: Vector2i) -> void:
	var size := SimConst.BLOCK_PX
	items.append(SimEntity.new(SimEntity.BLOCK, at.x, at.y, size, size))


## Reader helper: key `number` centred on `at`.
func add_key(at: Vector2i, number: int) -> void:
	var key := SimEntity.new(SimEntity.KEY, at.x, at.y, SimConst.KEY_W_PX, SimConst.KEY_H_PX)
	key.number = number
	items.append(key)


## Reader helper: a door centred on `at` that opens for `keys` and leads out through `exit`.
func add_door(at: Vector2i, keys: Array[int], exit: int) -> void:
	var door := SimEntity.new(SimEntity.DOOR, at.x, at.y, SimConst.DOOR_W_PX, SimConst.DOOR_H_PX)
	door.keys = keys
	door.exit = exit
	doors.append(door)


## Reader helper: a power-up centred on `at`.
func add_powerup(at: Vector2i, power: String) -> void:
	var size := SimConst.POWERUP_PX
	var powerup := SimEntity.new(SimEntity.POWERUP, at.x, at.y, size, size)
	powerup.power = power
	powerups.append(powerup)


## Reader helper: `gates`, then `buttons` with gate indexes checked.
func read_gates_and_buttons(values: Dictionary) -> void:
	for value: Variant in list_of(values, "gates"):
		var gate := object_of(value, "gate")
		var at := point_of(gate.get("at"), "gate")
		var size := point_of(gate.get("size"), "gate size")
		if size.x <= 0 or size.y <= 0:
			errors.append("gate size must be positive, got %s" % size)
		var entity := SimEntity.new(SimEntity.GATE, at.x, at.y, size.x, size.y)
		entity.travel = point_of(gate.get("travel"), "gate travel")
		gates.append(entity)
	for value: Variant in list_of(values, "buttons"):
		var button := object_of(value, "button")
		var at := point_of(button.get("at"), "button")
		var w := SimConst.BUTTON_W_PX
		var entity := SimEntity.new(SimEntity.BUTTON, at.x, at.y, w, SimConst.BUTTON_H_PX)
		for index: Variant in list_of(button, "gates"):
			entity.gates.append(int_of({ "n": index }, "n", "button gate", 0, gates.size() - 1))
		buttons.append(entity)


## Reader helper: `portals`, each pair number used by exactly two portals.
func read_portals(values: Dictionary) -> void:
	for value: Variant in list_of(values, "portals"):
		var portal := object_of(value, "portal")
		var at := point_of(portal.get("at"), "portal")
		var size := Vector2i(SimConst.PORTAL_W_PX, SimConst.PORTAL_H_PX)
		var entity := SimEntity.new(SimEntity.PORTAL, at.x, at.y, size.x, size.y)
		entity.pair = int_of(portal, "pair", "portal pair", 0, 999)
		entity.colour = str(portal.get("colour", ""))
		if not SimEntity.PORTAL_COLOURS.has(entity.colour):
			errors.append("unknown portal colour '%s'" % entity.colour)
		portals.append(entity)
	for i: int in portals.size():
		for j: int in portals.size():
			if i != j and portals[i].pair == portals[j].pair:
				if portals[i].twin >= 0:
					errors.append("portal pair %d has more than two portals" % portals[i].pair)
				portals[i].twin = j
		if portals[i].twin < 0:
			errors.append("portal pair %d has one portal" % portals[i].pair)


## Reader helper: `values[key]` as a list; missing means empty.
func list_of(values: Dictionary, key: String) -> Array:
	var value: Variant = values.get(key, [])
	if typeof(value) != TYPE_ARRAY:
		errors.append("%s must be a list" % key)
		return []
	return value


## Reader helper: `value` as an object.
func object_of(value: Variant, what: String) -> Dictionary:
	if typeof(value) != TYPE_DICTIONARY:
		errors.append("%s must be an object, got %s" % [what, str(value)])
		return { }
	return value


## Reader helper: `values[key]`, an int from `low` to `high`.
func int_of(values: Dictionary, key: String, what: String, low: int, high: int) -> int:
	var value: Variant = values.get(key)
	if typeof(value) != TYPE_INT or int(value) < low or int(value) > high:
		errors.append("%s must be a whole number from %d to %d, got %s" % [what, low, high, value])
		return low
	return int(value)


## Reader helper: a key number.
func number_of(values: Dictionary, key: String, what: String) -> int:
	return int_of(values, key, what, 1, SimConst.MAX_KEY)


## Reader helper: an `[x, y]` pair of ints.
func point_of(value: Variant, what: String) -> Vector2i:
	if typeof(value) == TYPE_ARRAY:
		var pair: Array = value
		if pair.size() == 2 and typeof(pair[0]) == TYPE_INT and typeof(pair[1]) == TYPE_INT:
			return Vector2i(pair[0], pair[1])
	errors.append("%s position must be [x, y] in whole pixels, got %s" % [what, str(value)])
	return Vector2i.ZERO
