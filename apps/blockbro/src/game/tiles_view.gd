class_name TilesView
extends Node2D
## The level's terrain: the backdrop and every solid tile, drawn flat until the tileset lands
## (docs/MIGRATION.md, D2). Drawn once per level.

var _world: SimWorld


func show_world(world: SimWorld) -> void:
	_world = world
	queue_redraw()


func _draw() -> void:
	if _world == null:
		return
	var tile := float(SimConst.TILE_PX)
	var level := Vector2(_world.width, _world.height) * tile
	draw_rect(Rect2(Vector2.ZERO, level), ViewPalette.BACKGROUND)
	for ty: int in _world.height:
		for tx: int in _world.width:
			if not _world.is_solid(tx, ty):
				continue
			var cell := Rect2(Vector2(tx, ty) * tile, Vector2(tile, tile))
			draw_rect(cell, ViewPalette.TILE)
			if ty == 0 or not _world.is_solid(tx, ty - 1):
				draw_rect(Rect2(cell.position, Vector2(tile, 4)), ViewPalette.TILE_TOP)
