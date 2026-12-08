extends GutTest
## Cleared levels wait in the run queue, in order, until the server has them; nothing is lost when
## the game closes.

const PATH := "user://test_run_queue.json"

var queue: RunQueue


func before_each() -> void:
	queue = RunQueue.new(PATH)


func after_each() -> void:
	DirAccess.remove_absolute(ProjectSettings.globalize_path(PATH))


func test_uploads_go_in_order() -> void:
	var key := queue.begin_run()
	queue.add(key, "dawn", 1, 600, "log 1")
	queue.add(key, "meadow", 2, 700, "log 2")
	assert_eq(queue.pending(), 2)
	var job := queue.next()
	assert_eq(job["upload"]["level"], "dawn")
	queue.sent(key)
	job = queue.next()
	assert_eq(job["upload"]["level"], "meadow")
	assert_eq(job["upload"]["exit"], 2)
	queue.sent(key)
	assert_eq(queue.pending(), 0)


func test_a_finished_run_leaves_once_sent() -> void:
	var key := queue.begin_run()
	queue.add(key, "dawn", 1, 600, "log")
	queue.finish(key)
	assert_false(queue.next().is_empty())
	queue.sent(key)
	assert_true(queue.next().is_empty())
	assert_eq(queue.runs.size(), 0)


func test_an_open_run_waits() -> void:
	queue.begin_run()
	assert_true(queue.next().is_empty())
	assert_eq(queue.runs.size(), 1)


func test_an_abandoned_run_is_closed_on_the_server() -> void:
	var key := queue.begin_run()
	queue.set_server_id(key, "a1")
	queue.abandon(key)
	var job := queue.next()
	assert_false(job.has("upload"))
	assert_eq(job["run"]["server_id"], "a1")
	assert_true(queue.server_ids().has("a1"))


func test_an_abandoned_run_never_started_just_leaves() -> void:
	var key := queue.begin_run()
	queue.abandon(key)
	assert_true(queue.next().is_empty())
	assert_eq(queue.runs.size(), 0)


func test_a_new_run_abandons_the_open_one() -> void:
	var first := queue.begin_run()
	var second := queue.begin_run()
	assert_ne(first, second)
	assert_true(queue.find(first)["abandoned"])
	assert_false(queue.find(second)["abandoned"])


func test_a_refused_upload_drops_the_rest() -> void:
	var key := queue.begin_run()
	queue.set_server_id(key, "a1")
	queue.add(key, "dawn", 1, 600, "log 1")
	queue.add(key, "meadow", 1, 700, "log 2")
	queue.give_up(key)
	assert_eq(queue.pending(), 0)
	assert_false(queue.next().has("upload"), "only the close is left")


func test_the_queue_is_kept_on_the_device() -> void:
	var key := queue.begin_run()
	queue.set_server_id(key, "a1")
	queue.add(key, "dawn", 1, 600, "log")
	var again := RunQueue.new(PATH)
	again.read()
	assert_eq(again.pending(), 1)
	assert_eq(again.find(key)["server_id"], "a1")
	assert_eq(again.next()["upload"]["ticks"], 600)
	assert_ne(again.begin_run(), key, "keys are not reused")
