extends Node
## Tries the game inside a browser: goes to each place that is named, and tells how it went.
func wait(s: float) -> void: await get_tree().create_timer(s, true).timeout
func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	var a := OS.get_cmdline_user_args()
	RenderingServer.render_loop_enabled = false
	var g: Node3D = load("res://scenes/main.tscn").instantiate()
	add_child(g)
	while g.state != "title": await get_tree().process_frame
	print("TOUR title ", Time.get_ticks_msec())
	for m: Dictionary in Missions.ALL: g.done[m["id"]] = "gold"
	g.cash = 90000
	for id in a:
		var t0 := Time.get_ticks_msec()
		if id == "village": g._stand(Vector3(0, 0, 0) + g.me() + Vector3(1500, 60, 0), 0)
		else: g._go_to(id)
		await wait(0.6)
		while g.state != "play" or g.busy: await get_tree().process_frame
		var took := Time.get_ticks_msec() - t0
		await wait(4)
		var n := 0
		var slow := 0.0
		var t := Time.get_ticks_usec()
		while Time.get_ticks_usec() - t < 3000000:
			var q := Time.get_ticks_usec()
			await get_tree().process_frame
			slow = maxf(slow, (Time.get_ticks_usec() - q) / 1000.0)
			n += 1
		print("TOUR %s at %s: %d ms to get there, up %.2f, people %d, cars %d, %.0f MB, %.1f ms a frame, slowest %.0f" % [id, Town.id, took, g._up(), Folk.all.size(), Car.all.size(), OS.get_static_memory_usage() / 1048576.0, 3000.0 / n, slow])
		RenderingServer.render_loop_enabled = true
		await RenderingServer.frame_post_draw
		await RenderingServer.frame_post_draw
		print("SHOT ", id)
		await wait(1.5)
		RenderingServer.render_loop_enabled = false
	print("TOUR end")
