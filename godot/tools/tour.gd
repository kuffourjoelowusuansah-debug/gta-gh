extends Node
## Goes from town to town by airliner (the first one) and by taxi, and watches the memory and the pace.
func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	var a := OS.get_cmdline_user_args()
	RenderingServer.render_loop_enabled = false
	var g: Node3D = load("res://scenes/main.tscn").instantiate()
	g.bot = true
	add_child(g)
	while g.state != "title": await get_tree().process_frame
	g.cash = 90000
	g.free_play()
	while g.state != "play": await get_tree().process_frame
	for i in a.size():
		var t0 := Time.get_ticks_msec()
		if i == 0:
			g._book(a[0])
			while g.state != "fly": await get_tree().process_frame
			print("  in the air after ", Time.get_ticks_msec() - t0)
			await get_tree().create_timer(3.0).timeout
			g.flight.call("skip") if g.flight.has_method("skip") else null
		else: g._taxi(a[i])
		await get_tree().create_timer(0.5).timeout
		var n := 0
		while g.state != "play" or g.busy:
			await get_tree().process_frame
			n += 1
			if n > 40000: break
		await get_tree().create_timer(4.0).timeout
		var slow := 0.0
		for f in 120:
			var q := Time.get_ticks_usec()
			await get_tree().process_frame
			slow = maxf(slow, (Time.get_ticks_usec() - q) / 1000.0)
		print("TOUR ", a[i], " at ", Town.id, " state ", g.state, " over ground %.2f, %d ms, static %.0f MB, nodes %d, orphans %d, people %d cars %d, slowest frame %.0f ms" % [g._up(), Time.get_ticks_msec() - t0, OS.get_static_memory_usage() / 1048576.0, Performance.get_monitor(Performance.OBJECT_NODE_COUNT), Performance.get_monitor(Performance.OBJECT_ORPHAN_NODE_COUNT), Folk.all.size(), Car.all.size(), slow])
	get_tree().quit()
