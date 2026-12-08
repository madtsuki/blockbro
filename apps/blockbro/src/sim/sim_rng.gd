class_name SimRng
## Seeded random numbers for the sim: xorshift32 over a state int kept in SimState, so a run's
## randomness is part of its state and replays exactly.

const MASK_32 := 0xFFFFFFFF
## xorshift32 never leaves 0, so seed 0 maps to this instead.
const ZERO_SEED := 0x9E3779B9


## The first RNG state for a run seed.
static func seed_state(run_seed: int) -> int:
	var s := run_seed & MASK_32
	if s == 0:
		return ZERO_SEED
	return s


## The state after `s`, which is also the next random 32-bit value.
static func next_state(s: int) -> int:
	var x := s
	x ^= (x << 13) & MASK_32
	x ^= x >> 17
	x ^= (x << 5) & MASK_32
	return x


## Maps a 32-bit value to `[0, n)` by multiply-and-shift, so no value is favoured by modulo.
static func below(value: int, n: int) -> int:
	return (value * n) >> 32
