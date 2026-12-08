class_name AdventureRun
## One adventure run: from the graph's start level through the doors the player takes to The End.
## Each cleared level adds its time and XP; the run's totals are their sums, the same way the server
## adds up the level runs it is sent (phase 5.3). Restarting a level does not add to the time: a
## level's time counts from the first input of the attempt that clears it.

var graph: LevelGraph
## The level being played; "" once the run is over.
var level := ""
## Cleared levels in order.
var cleared: Array[ClearedLevel] = []
var total_ticks := 0
var total_xp := 0


func _init(p_graph: LevelGraph) -> void:
	graph = p_graph
	level = graph.start


func is_over() -> bool:
	return level.is_empty()


## Records clearing the current level through door `exit` in `ticks`, and moves on to where that
## door leads. Returns the cleared level, or null when there is no level to clear or the door leads
## nowhere.
func clear(exit: int, ticks: int) -> ClearedLevel:
	var info := graph.info(level)
	if info == null:
		return null
	var next := info.next_level(exit)
	if next.is_empty():
		return null
	var done := ClearedLevel.new()
	done.level = level
	done.name = info.name
	done.exit = exit
	done.ticks = ticks
	done.xp = Xp.for_run(info, ticks)
	cleared.append(done)
	total_ticks += ticks
	total_xp += done.xp
	level = "" if next == LevelGraph.END else next
	return done


## The name of the level being played.
func level_name() -> String:
	var info := graph.info(level)
	return level if info == null else info.name


## A level of the run that has been cleared.
class ClearedLevel:
	var level := ""
	var name := ""
	var exit := 0
	var ticks := 0
	var xp := 0
