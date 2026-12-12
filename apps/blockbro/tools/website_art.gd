extends SceneTree
## Renders the website's pictures from the open art pack (res://assets/art/, art-src/README.md):
## screenshots of a real level, played by a few scripted inputs, BlockBro's idle frames side by side
## for the site's CSS animation, and the door and block on their own. Needs a window: it does not
## run headless.
##
##   pnpm --filter @blockbro/game website-art [-- --out <folder>]
##
## It writes into apps/website/public/art/ unless `--out` says otherwise. The pictures are ours
## (CC BY 4.0, like the pack), so they are committed with the website.


func _initialize() -> void:
	var shooter: GDScript = load("res://tools/website_art_shooter.gd")
	root.add_child.call_deferred(shooter.new())
