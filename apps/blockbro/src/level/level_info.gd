class_name LevelInfo
## One level's entry in the door graph (data/levels.json, read by LevelGraph): its name, where its
## doors lead and the numbers its XP comes from.

var id := ""
var name := ""
## Door n leads to `exits[n - 1]`: a level id, LevelGraph.END, or "" where the level has no such
## door.
var exits: Array[String] = []
## Difficulty in hundredths (1.5 is 150), the way the server's XP formula takes it.
var difficulty := 0
var base_xp := 0
## The time the level's XP is measured against, in ticks.
var target_ticks := 0
## False for levels outside the adventure (Caves, Mistwood and Portalglade).
var in_adventure := false


## Where door `exit` (1 to SimConst.MAX_EXIT) leads, or "" when the level has no such door.
func next_level(exit: int) -> String:
	if exit < 1 or exit > exits.size():
		return ""
	return exits[exit - 1]
