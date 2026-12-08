extends GutHookScript
## Runs before any test: tests start without the private art, so they pass the same whether or not
## it is installed. Tests that need art build their own (art_fixture.gd).


func run() -> Variant:
	PrivateArt.use(PrivateArt.NONE)
	return null
