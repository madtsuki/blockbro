extends SceneTree
## Pictures for reviewing the art in the game itself (art-src/, the `iterate-art` skill): whole
## levels, or a character played through Playground in real time. Needs a window: it does not run
## headless.
##
##   pnpm --filter @blockbro/game art-review -- levels <out folder> [level ids, all by default]
##   pnpm --filter @blockbro/game art-review -- play <out.png> [character id, blockbro by default]


func _initialize() -> void:
	var shooter: GDScript = load("res://tools/art_review_shooter.gd")
	root.add_child.call_deferred(shooter.new())
