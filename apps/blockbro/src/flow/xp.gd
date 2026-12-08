class_name Xp
## XP for a cleared level and the player level it adds up to, the same integers the server works
## out (packages/contracts `xp.ts`, GDD §4): base XP × difficulty × target time ÷ player time, at
## least half the base XP.

## Entry n - 1 is the most XP a player can have and still be level n (the Unity API's
## `player-level.json`). Past the last entry a player stays at the last level.
const LEVEL_MAX_XP: Array[int] = [
	1500,
	4000,
	7500,
	12000,
	17500,
	24000,
	31500,
	40000,
	49500,
	60000,
	71500,
	84000,
	97500,
	112000,
	127500,
	144000,
	161500,
	180000,
	199500,
	220000,
	262500,
	286000,
	310500,
	336000,
	362500,
	390000,
	418500,
	448000,
	478500,
	510000,
	542500,
	576000,
	610500,
	646000,
	682500,
	720000,
	758500,
	798000,
	838500,
	880000,
	984000,
	1029000,
	1075000,
	1122000,
	1170000,
	1219000,
	1269000,
	1320000,
	1372000,
	1425000,
	1632000,
	1690000,
	1749000,
	1809000,
	1870000,
	1932000,
	1995000,
	2059000,
	2124000,
	2190000,
	2623000,
	2697000,
	2772000,
	2848000,
	2925000,
	3003000,
	3082000,
	3162000,
	3243000,
	3325000,
	3408000,
	3492000,
	3577000,
	3663000,
	3750000,
	3838000,
	3927000,
	4017000,
	4108000,
	4200000,
	5265000,
	5371000,
	5478000,
	5586000,
	5695000,
	5805000,
	5916000,
	6028000,
	6141000,
	6255000,
	6370000,
	6486000,
	6603000,
	6721000,
	6840000,
	6960000,
	7081000,
	7203000,
	7326000,
	7450000,
]


## XP for clearing `level` in `ticks` (at least 1). Difficulty is in hundredths, so the maths stays
## in integers and rounds down.
static func for_run(level: LevelInfo, ticks: int) -> int:
	if ticks < 1:
		return 0
	var scaled := level.base_xp * level.difficulty * level.target_ticks
	var earned := Fixed.div_floor(scaled, 100 * ticks)
	return maxi(earned, Fixed.div_floor(level.base_xp, 2))


## The player level for `total` XP, from 1 to the last level.
static func level_for(total: int) -> int:
	for i: int in LEVEL_MAX_XP.size():
		if total <= LEVEL_MAX_XP[i]:
			return i + 1
	return LEVEL_MAX_XP.size()


static func max_level() -> int:
	return LEVEL_MAX_XP.size()


## The XP at which `level` starts: 0 for level 1, one past the previous level's most.
static func level_start(level: int) -> int:
	if level <= 1:
		return 0
	return LEVEL_MAX_XP[mini(level, LEVEL_MAX_XP.size()) - 2] + 1


## The most XP `level` holds.
static func level_end(level: int) -> int:
	return LEVEL_MAX_XP[clampi(level, 1, LEVEL_MAX_XP.size()) - 1]
