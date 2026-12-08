extends RefCounted
## Worlds and helpers shared by the sim tests. Rows use SimWorld's ASCII: `#` solid, `.` empty,
## `P` spawn, `B` block.

## A 16-tile room with a floor and walls; the spawn stands on the floor.
const FLAT := [
	"#..............#",
	"#..............#",
	"#..............#",
	"#P.............#",
	"################",
]
## A ledge three tiles above a lower floor, for walking off.
const LEDGE := [
	"#..........#",
	"#..........#",
	"#P.........#",
	"###........#",
	"#..........#",
	"#..........#",
	"############",
]
## The spawn is in the air, four tiles above the floor.
const DROP := ["#P...#", "#....#", "#....#", "#....#", "######"]
## A ceiling one tile above the spawn.
const LOW_CEILING := ["#######", "#.....#", "#P....#", "#######"]
## No floor: the player falls out of the level.
const PIT := ["#P.#", "#..#"]
## Platforms, a pit and walls, for runs of random input.
const COURSE := [
	"#..........................#",
	"#..........................#",
	"#...........####...........#",
	"#..........................#",
	"#......###.........###.....#",
	"#..........................#",
	"#P...........#.............#",
	"##########...########..#####",
]
## COURSE with blocks: on the floor, stacked, and on a platform.
const BLOCK_COURSE := [
	"#..........................#",
	"#..........................#",
	"#...........####...........#",
	"#.......B..................#",
	"#......###.........###.....#",
	"#...............B..........#",
	"#P..B...........BB.........#",
	"##########...########..#####",
]
const RANDOM_MASKS := [
	0,
	SimConst.LEFT,
	SimConst.RIGHT,
	SimConst.JUMP,
	SimConst.LEFT | SimConst.JUMP,
	SimConst.RIGHT | SimConst.JUMP,
	SimConst.ACT,
	SimConst.RIGHT | SimConst.ACT,
	SimConst.LEFT | SimConst.JUMP | SimConst.ACT,
]


static func tuning() -> Tuning:
	return TuningFile.read()


static func world(rows: Array) -> SimWorld:
	return SimWorld.from_ascii(PackedStringArray(rows))


static func make_sim(rows: Array) -> Sim:
	return Sim.new(world(rows), tuning())


## Steps `ticks` times holding `mask`; returns every event.
static func hold(sim: Sim, state: SimState, mask: int, ticks: int) -> Array[SimEvent]:
	var events: Array[SimEvent] = []
	for _i: int in ticks:
		events.append_array(sim.step(state, mask))
	return events


static func types(events: Array[SimEvent]) -> Array[String]:
	var names: Array[String] = []
	for event: SimEvent in events:
		names.append(event.type)
	return names


## Steps `ticks` times with input that changes every 8 ticks, chosen by an RNG seeded with
## `input_seed` (separate from the run's own RNG).
static func random_run(sim: Sim, state: SimState, input_seed: int, ticks: int) -> void:
	var rng := SimRng.seed_state(input_seed)
	var mask := 0
	for i: int in ticks:
		if i % 8 == 0:
			rng = SimRng.next_state(rng)
			mask = RANDOM_MASKS[SimRng.below(rng, RANDOM_MASKS.size())]
		sim.step(state, mask)


## A recorder that has played `ticks` ticks of the same seeded random input as `random_run`, on
## COURSE with run seed 7.
static func recorded(ticks: int) -> RunRecorder:
	var recorder := RunRecorder.start(make_sim(COURSE), "course", 7)
	var rng := SimRng.seed_state(42)
	var mask := 0
	for i: int in ticks:
		if i % 8 == 0:
			rng = SimRng.next_state(rng)
			mask = RANDOM_MASKS[SimRng.below(rng, RANDOM_MASKS.size())]
		recorder.step(mask)
	return recorder


## Deletes a test's folder of files, if it is there.
static func remove_folder(path: String) -> void:
	if not DirAccess.dir_exists_absolute(path):
		return
	for file: String in DirAccess.get_files_at(path):
		DirAccess.remove_absolute(path.path_join(file))
	DirAccess.remove_absolute(path)
