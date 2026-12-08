class_name SoundBank
## Which sound each sim event makes, and the Synth recipe of every sound (frequencies in Hz).
## docs/AUDIO.md is the table in words; change both together.

## Item landings slower than this are soft and quieter (the same line Play uses for shake).
const HARD_LANDING := 4 * SimConst.SUBPIXEL
const SOFT_DB := -8.0

const SOUNDS := {
	"jump": { "wave": "square", "from": 260, "to": 560, "ms": 110, "volume": 0.3, "duty": 0.25 },
	"land": { "wave": "triangle", "from": 150, "to": 60, "ms": 70, "volume": 0.5, "decay": 2 },
	"fall": { "wave": "triangle", "from": 500, "to": 70, "ms": 520, "volume": 0.45 },
	"pick": { "wave": "square", "from": 330, "to": 660, "ms": 70, "volume": 0.25 },
	"key_pick": { "wave": "sine", "notes": [988, 1319], "ms": 160, "volume": 0.45 },
	"throw": { "wave": "noise", "from": 3000, "to": 900, "ms": 130, "volume": 0.3 },
	"block_land": { "wave": "noise", "from": 700, "to": 200, "ms": 90, "volume": 0.55 },
	"key_land": { "wave": "sine", "from": 1600, "to": 1200, "ms": 80, "volume": 0.35 },
	"respawn": { "wave": "sine", "from": 300, "to": 900, "ms": 220, "volume": 0.35 },
	"door_open": { "wave": "triangle", "notes": [523, 659, 784], "ms": 240, "volume": 0.5 },
	"door_refuse": { "wave": "square", "notes": [180, 140], "ms": 220, "volume": 0.25 },
	"clear": { "wave": "triangle", "notes": [523, 659, 784, 1047], "ms": 480 },
	"button_down": { "wave": "square", "from": 620, "to": 480, "ms": 45, "volume": 0.2 },
	"button_up": { "wave": "square", "from": 480, "to": 620, "ms": 45, "volume": 0.12 },
	"gate": { "wave": "noise", "from": 160, "to": 220, "ms": 300, "volume": 0.3 },
	"portal": { "wave": "sine", "from": 220, "to": 1400, "ms": 260, "volume": 0.4 },
	"powerup": { "wave": "square", "notes": [660, 880, 1175], "ms": 210, "volume": 0.22 },
	"powerup_end": { "wave": "sine", "from": 900, "to": 300, "ms": 260, "volume": 0.35 },
	"powerup_back": { "wave": "sine", "from": 600, "to": 900, "ms": 120, "volume": 0.2 },
	"press": { "wave": "square", "from": 700, "ms": 40, "volume": 0.12, "duty": 0.3 },
}

## Every sim event and its sound. Adding an event to SimEvent needs a line here (a test checks).
const EVENTS := {
	SimEvent.PLAYER_JUMPED: "jump",
	SimEvent.PLAYER_LANDED: "land",
	SimEvent.PLAYER_FELL: "fall",
	SimEvent.BLOCK_PICKED: "pick",
	SimEvent.KEY_PICKED: "key_pick",
	SimEvent.BLOCK_THROWN: "throw",
	SimEvent.KEY_THROWN: "throw",
	SimEvent.BLOCK_LANDED: "block_land",
	SimEvent.KEY_LANDED: "key_land",
	SimEvent.BLOCK_RESPAWNED: "respawn",
	SimEvent.KEY_RESPAWNED: "respawn",
	SimEvent.DOOR_OPENED: "door_open",
	SimEvent.DOOR_REFUSED: "door_refuse",
	SimEvent.LEVEL_CLEARED: "clear",
	SimEvent.BUTTON_DOWN: "button_down",
	SimEvent.BUTTON_UP: "button_up",
	SimEvent.GATE_MOVED: "gate",
	SimEvent.PORTAL_USED: "portal",
	SimEvent.POWERUP_TAKEN: "powerup",
	SimEvent.POWERUP_ENDED: "powerup_end",
	SimEvent.POWERUP_RESPAWNED: "powerup_back",
}


## The sound `event` makes, or "" for none.
static func sound_for(event: SimEvent) -> String:
	return str(EVENTS.get(event.type, ""))


## How loud, in dB from the recipe: soft item landings are quieter.
static func volume_for(event: SimEvent) -> float:
	if event.type in [SimEvent.BLOCK_LANDED, SimEvent.KEY_LANDED]:
		var speed: int = event.data.get("speed", 0)
		if speed < HARD_LANDING:
			return SOFT_DB
	return 0.0
