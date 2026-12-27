extends Node
## Where the game's own thinking goes, per frame, on this machine: whole frames, then one part at a time by itself.
var g: Node3D
func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	RenderingServer.render_loop_enabled = false
	g = load("res://scenes/main.tscn").instantiate(); g.bot = true; add_child(g)
	while g.state != "title": await get_tree().process_frame
	g.free_play()
	while g.state != "play": await get_tree().process_frame
	var id: String = OS.get_cmdline_user_args()[0]
	if Town.id != id:
		await g._travel(id, ""); g.state = "play"
	await get_tree().create_timer(12).timeout
	var l: Array[float] = []
	for i in 400:
		var t := Time.get_ticks_usec(); await get_tree().process_frame; l.append((Time.get_ticks_usec() - t) / 1000.0)
	var sorted := l.duplicate(); sorted.sort()
	print("%s: middle %.2f ms, one in twenty over %.2f, worst %s; %d people %d cars" % [id, sorted[200], sorted[380], sorted.slice(394), Folk.all.size(), Car.all.size()])
	# which part is behind the long frames: drive on and note them
	if OS.get_cmdline_user_args().size() > 1:
		var was := {}
		for i in 1500:
			var n0 := [Folk.all.size(), Car.all.size(), get_tree().get_node_count()]
			var t := Time.get_ticks_usec(); await get_tree().process_frame
			var ms := (Time.get_ticks_usec() - t) / 1000.0
			if ms > sorted[200] * 1.8: print("long %5.1f ms at %d: folk %+d cars %+d nodes %+d, process %.1f physics %.1f" % [ms, i, Folk.all.size() - n0[0], Car.all.size() - n0[1], get_tree().get_node_count() - n0[2], Performance.get_monitor(Performance.TIME_PROCESS) * 1000, Performance.get_monitor(Performance.TIME_PHYSICS_PROCESS) * 1000])
			if OS.get_cmdline_user_args()[1] == "move":
				var p: Vector3 = g.player.global_position + Vector3(0.58, 0, 0.0)
				p.y = Town.land(p.x, p.z) + 0.3
				g.player.global_position = p
				g.player.velocity = Vector3.ZERO
		get_tree().quit()
		return
	get_tree().paused = true
	var dt := 1.0 / 60
	var time := func(what: String, f: Callable) -> void:
		var t := Time.get_ticks_usec()
		for i in 60: f.call()
		print("  %6.3f ms  %s" % [(Time.get_ticks_usec() - t) / 60000.0, what])
	g.set_process(false)
	time.call("folk", func() -> void:
		for w in Folk.all: w._process(dt))
	time.call("traffic", func() -> void: g.traffic._physics_process(dt))
	time.call("cars", func() -> void:
		for c in Car.all: c._process(dt))
	time.call("cars tick", func() -> void:
		for c in Car.all: c._physics_process(dt))
	time.call("police", func() -> void: g.police._physics_process(dt))
	time.call("bustle", func() -> void: g.bustle._process(dt))
	time.call("wild", func() -> void: g.wild._process(dt))
	time.call("wild fly", func() -> void: g.wild._fly(dt, g.cam.global_position))
	time.call("wild swim", func() -> void: g.wild._swim(dt, g.cam.global_position))
	time.call("wild wander", func() -> void: g.wild._wander(g.me()))
	time.call("at hand", func() -> void: g._at_hand())
	time.call("dots", func() -> void: g._dots(g.me()))
	time.call("who", func() -> void: g._who_is_it())
	time.call("where", func() -> void: g.where_words())
	time.call("target", func() -> void: g.target())
	time.call("sights", func() -> void: g._next_sight())
	time.call("ui", func() -> void: g.ui._process(dt))
	for n: String in ["_tricks", "_controls", "_fight", "_mission", "_mood", "_travelled", "_ambience", "_camera"]:
		time.call(n, func() -> void: g.call(n, dt))
	for n: String in ["_signs", "_edge", "_run_down", "_water", "_clean_up"]: time.call(n, func() -> void: g.call(n))
	time.call("_people", func() -> void: g._people(true))
	time.call("traffic.keep", func() -> void: g.traffic.keep(g._cars(), g.cam))
	get_tree().quit()
