class_name ViewPalette
## Placeholder colours for the code-drawn views, until our art lands (docs/MIGRATION.md, D2 and
## D3) and the brand tokens (phase 5.1) take over.

const BACKGROUND := Color("1b2330")
const TILE := Color("3b4a5a")
const TILE_TOP := Color("6b8a5a")
const PLAYER := Color("4fa3ff")
const PLAYER_BOOSTED := Color("ff8fd0")
const BLOCK := Color("b07a3c")
const KEY := Color("ffd23f")
const DOOR := Color("6a4a3a")
const DOOR_OPEN := Color("2a1a14")
const BUTTON := Color("e04848")
const GATE := Color("8a8f99")
const POWERUP := Color("ff6fb5")
const INK := Color("101418")
## Juice: dust where things land, and the burst when a level is cleared.
const DUST := Color("c8bfae", 0.8)
const CLEARED := Color("9cff7a")
const HITBOX := Color("40ff80")
const PORTALS := {
	"red": Color("ff5050"),
	"blue": Color("4f8bff"),
	"green": Color("4fd27a"),
	"pink": Color("ff7ad9"),
}


## The colour a portal of `name` is drawn in.
static func portal(name: String) -> Color:
	return PORTALS.get(name, Color.WHITE)
