extends SceneTree
## Renders the website's pictures from the original art (docs/PRIVATE_ASSETS.md, "The website"):
## screenshots of real levels, played by a few scripted inputs, and BlockBro's idle frames side by
## side for the site's CSS animation. Needs the private assets installed, and a window: it does not
## run headless.
##
##   pnpm --filter @blockbro/game website-art -- --out <blockbro-assets checkout>/game/website
##
## The pictures are made from Asset Store art, so they belong in the PRIVATE repository; the website
## copies them in at build time.


func _initialize() -> void:
	var shooter: GDScript = load("res://tools/website_art_shooter.gd")
	root.add_child.call_deferred(shooter.new())
