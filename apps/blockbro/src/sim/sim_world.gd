class_name SimWorld
## A level as the sim sees it: a grid of solid and empty tiles and a spawn point. Read-only during
## a run. Built from a level scene (phase 3) or from ASCII rows (tests and the agent CLI).
##
## Outside the grid, columns to the left and right are solid walls; rows above and below are empty,
## so a player can jump above the top and fall out of the bottom.

const EMPTY := 0
const SOLID := 1
## ASCII rows: `#` solid, `.` empty, `P` the spawn tile (empty).
const CHAR_SOLID := "#"
const CHAR_EMPTY := "."
const CHAR_SPAWN := "P"

## Size in tiles.
var width: int
var height: int
## Row-major, `width * height` entries of EMPTY or SOLID.
var tiles: PackedByteArray = []
## The tile the player starts in, standing on its bottom edge.
var spawn_tile := Vector2i.ZERO
## Why the rows could not be read. Empty when valid.
var errors: Array[String] = []


## Reads ASCII rows, top row first. Check `is_valid()` before using the result.
static func from_ascii(rows: PackedStringArray) -> SimWorld:
	var world := SimWorld.new()
	world.height = rows.size()
	world.width = 0 if rows.is_empty() else rows[0].length()
	if world.width == 0:
		world.errors.append("the level has no tiles")
		return world
	var grid := PackedByteArray()
	grid.resize(world.width * world.height)
	var spawns := 0
	for y: int in world.height:
		var row := rows[y]
		if row.length() != world.width:
			world.errors.append("row %d has %d tiles, expected %d" % [y, row.length(), world.width])
			continue
		for x: int in world.width:
			var cell := row[x]
			if cell == CHAR_SOLID:
				grid[y * world.width + x] = SOLID
			elif cell == CHAR_EMPTY or cell == CHAR_SPAWN:
				grid[y * world.width + x] = EMPTY
				if cell == CHAR_SPAWN:
					world.spawn_tile = Vector2i(x, y)
					spawns += 1
			else:
				world.errors.append("unknown tile '%s' at %d,%d" % [cell, x, y])
	world.tiles = grid
	if spawns != 1:
		world.errors.append("expected one %s, found %d" % [CHAR_SPAWN, spawns])
	return world


func is_valid() -> bool:
	return errors.is_empty()


func is_solid(tx: int, ty: int) -> bool:
	if tx < 0 or tx >= width:
		return true
	if ty < 0 or ty >= height:
		return false
	return tiles[ty * width + tx] == SOLID


## The level as ASCII rows, the inverse of `from_ascii`.
func to_rows() -> PackedStringArray:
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
	return JSON.stringify({ "rows": Array(to_rows()) }, "", true).sha256_text().left(16)
