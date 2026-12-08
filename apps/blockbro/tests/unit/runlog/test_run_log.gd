extends GutTest
## Run logs survive a round trip through NDJSON, and broken logs are reported.

const Fixtures := preload("res://tests/helpers/sim_fixtures.gd")


func test_round_trip_keeps_every_record() -> void:
	var recorder := Fixtures.recorded(300)
	var original := recorder.finish(RunLog.RESULT_QUIT)
	var copy := RunLog.from_ndjson(original.to_ndjson())
	assert_true(copy.is_valid(), str(copy.errors))
	assert_eq_deep(copy.header, original.header)
	assert_eq_deep(copy.records, original.records)
	assert_eq(copy.length, 300)
	assert_eq(copy.result, RunLog.RESULT_QUIT)
	assert_eq(copy.final_hash, original.final_hash)


func test_numbers_come_back_as_ints() -> void:
	var copy := RunLog.from_ndjson(Fixtures.recorded(120).snapshot().to_ndjson())
	assert_eq(typeof(copy.header["seed"]), TYPE_INT)
	for record: Dictionary in copy.records:
		assert_eq(typeof(record["tick"]), TYPE_INT)


func test_header_comes_first_and_records_are_one_per_line() -> void:
	var run_log := Fixtures.recorded(120).snapshot()
	var lines := run_log.to_ndjson().strip_edges().split("\n")
	var first: Dictionary = JsonInts.parse(lines[0])["value"]
	var last: Dictionary = JsonInts.parse(lines[lines.size() - 1])["value"]
	assert_eq(first["type"], "header")
	assert_eq(last["type"], "end")
	assert_eq(lines.size(), run_log.records.size() + 2)


func test_inputs_are_written_only_when_they_change() -> void:
	var sim := Fixtures.make_sim(Fixtures.FLAT)
	var recorder := RunRecorder.start(sim, "flat", 1)
	for _i: int in 30:
		recorder.step(SimConst.RIGHT)
	for _i: int in 30:
		recorder.step(0)
	var inputs := recorder.run_log.records.filter(
		func(record: Dictionary) -> bool: return record["type"] == "input"
	)
	assert_eq(inputs.size(), 2)


func test_hash_every_sixty_ticks() -> void:
	var run_log := Fixtures.recorded(200).snapshot()
	var hashes := run_log.hashes()
	assert_has(hashes, 60)
	assert_has(hashes, 120)
	assert_has(hashes, 180)
	assert_has(hashes, 200)
	assert_eq(hashes.size(), 4)


func test_mask_per_tick_follows_the_changes() -> void:
	var sim := Fixtures.make_sim(Fixtures.FLAT)
	var recorder := RunRecorder.start(sim, "flat", 1)
	recorder.step(0)
	recorder.step(SimConst.RIGHT)
	recorder.step(SimConst.RIGHT)
	recorder.step(SimConst.JUMP)
	var masks := recorder.run_log.mask_per_tick()
	assert_eq_deep(Array(masks), [0, SimConst.RIGHT, SimConst.RIGHT, SimConst.JUMP])


func test_truncated_keeps_only_earlier_ticks() -> void:
	var run_log := Fixtures.recorded(300).snapshot()
	var cut := run_log.truncated(100)
	assert_eq(cut.length, 100)
	for record: Dictionary in cut.records:
		assert_true(int(record["tick"]) <= 100)


func test_broken_logs_are_reported() -> void:
	assert_false(RunLog.from_ndjson("").is_valid(), "empty")
	assert_false(RunLog.from_ndjson("{\"type\":\"input\",\"tick\":0}").is_valid(), "no header")
	var good := Fixtures.recorded(60).snapshot().to_ndjson()
	assert_false(RunLog.from_ndjson(good + "not json\n").is_valid(), "junk line")
	var header := good.split("\n")[0]
	var backwards := "%s\n%s\n%s\n" % [
		header,
		"{\"type\":\"input\",\"tick\":5,\"mask\":2}",
		"{\"type\":\"input\",\"tick\":3,\"mask\":0}",
	]
	assert_false(RunLog.from_ndjson(backwards).is_valid(), "ticks out of order")
