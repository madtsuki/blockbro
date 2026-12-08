class_name Synth
## Renders the game's sound effects from small recipes (SoundBank.SOUNDS), so every sound is our
## own and needs no file (docs/AUDIO.md). Mono, 16-bit, MIX_RATE samples a second. The same recipe
## always gives the same samples.
##
## A recipe: `wave` (square, triangle, sine or noise), `from` and optional `to` (Hz, an exponential
## sweep), or `notes` (Hz each, played one after another), `ms` (whole length), `volume` (0 to 1),
## `duty` (square only, 0 to 1) and `decay` (1 fades out evenly; higher fades faster).

const MIX_RATE := 22050
const ATTACK_MS := 4
const PEAK := 32767
const WAVES := ["square", "triangle", "sine", "noise"]
const SQUARE := 0
const TRIANGLE := 1
const SINE := 2
const NOISE := 3
## The noise generator's start (a plain LCG, so noise is the same every time).
const NOISE_SEED := 22222


static func render(recipe: Dictionary) -> AudioStreamWAV:
	var stream := AudioStreamWAV.new()
	stream.format = AudioStreamWAV.FORMAT_16_BITS
	stream.mix_rate = MIX_RATE
	stream.stereo = false
	stream.data = Synth.samples(recipe)
	return stream


## The recipe's samples as little-endian signed 16-bit numbers.
static func samples(recipe: Dictionary) -> PackedByteArray:
	var wave := maxi(0, WAVES.find(str(recipe.get("wave", "square"))))
	var volume := clampf(float(recipe.get("volume", 0.5)), 0.0, 1.0)
	var duty := float(recipe.get("duty", 0.5))
	var decay := float(recipe.get("decay", 1.0))
	var notes: Array[float] = []
	for hz: Variant in recipe.get("notes", [recipe.get("from", 440.0)]):
		notes.append(float(hz))
	var sweep_to := float(recipe.get("to", 0.0))
	var length := float(recipe.get("ms", 100)) * MIX_RATE / 1000.0
	var per_note := maxi(1, roundi(length / notes.size()))
	var attack := float(ATTACK_MS * MIX_RATE) / 1000.0
	var data := PackedByteArray()
	data.resize(per_note * notes.size() * 2)
	var phase := 0.0
	var noise := NOISE_SEED
	var held := 0.0
	var at := 0
	for start_hz: float in notes:
		var end_hz := sweep_to if sweep_to > 0.0 and notes.size() == 1 else start_hz
		for sample: int in per_note:
			var t := float(sample) / per_note
			phase += start_hz * pow(end_hz / start_hz, t) / MIX_RATE
			var wrapped := phase >= 1.0
			phase = fposmod(phase, 1.0)
			var value := 0.0
			match wave:
				SQUARE:
					value = 1.0 if phase < duty else -1.0
				TRIANGLE:
					value = 4.0 * absf(phase - 0.5) - 1.0
				SINE:
					value = sin(TAU * phase)
				NOISE:
					if wrapped:
						noise = (noise * 1103515245 + 12345) & 0x7fffffff
						held = float(noise) / 0x3fffffff - 1.0
					value = held
			var envelope := minf(1.0, sample / attack) * pow(1.0 - t, decay)
			data.encode_s16(at, roundi(value * envelope * volume * PEAK))
			at += 2
	return data
