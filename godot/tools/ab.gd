extends Node
## What each part really costs a frame: switched off and on again many times, and the middle of the differences taken. … ab.tscn -- city
var g: Node3D
func pace(n: int) -> float:
	await get_tree().process_frame
	await get_tree().process_frame
	var l: Array[int] = []
	for i in n:
		var t := Time.get_ticks_usec()
		await get_tree().process_frame
		l.append(Time.get_ticks_usec() - t)
	l.sort()
	return l[n / 2] / 1000.0
func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	RenderingServer.render_loop_enabled = false
	g = load("res://scenes/main.tscn").instantiate(); g.bot = true; add_child(g)
	while g.state != "title": await get_tree().process_frame
	seed(5)
	g.free_play()
	while g.state != "play": await get_tree().process_frame
	var id: String = OS.get_cmdline_user_args()[0]
	if Town.id != id:
		await g._travel(id, ""); g.state = "play"
	if OS.get_cmdline_user_args().size() > 1: g._give_car(["sports", g.me() + Vector3(4, 0, 0), 0.0]); g._sit()
	await get_tree().create_timer(9).timeout
	var c := {"rail": 0, "asleep": 0, "awake": 0, "awake parked": 0, "bodies": PhysicsServer3D.get_process_info(PhysicsServer3D.INFO_ACTIVE_OBJECTS)}
	for q: Car in Car.all:
		if q.rails: c["rail"] += 1
		elif q.sleeping: c["asleep"] += 1
		elif q.driver or q.driven: c["awake"] += 1
		else: c["awake parked"] += 1
	print("ab ", id, ": ", snappedf(await pace(120), 0.01), " ms, people ", Folk.all.size(), " cars ", c, " nodes ", Performance.get_monitor(Performance.OBJECT_NODE_COUNT))
	var by := {}
	for n: Node in g.find_children("*", "", true, false):
		var k := ""
		if n.get_script() and (n.is_processing() or n.is_physics_processing()) and n != g: k = n.get_script().resource_path.get_file()
		elif n is AnimationPlayer and n.active: k = "animations"
		elif n is AudioStreamPlayer3D and n.playing: k = "sounds in the world"
		elif n is CPUParticles3D and n.emitting: k = "particles"
		if k != "": by.get_or_add(k, []).append(n)
	var parts := {"game itself": [func() -> void: g.set_process(false); g.set_physics_process(false), func() -> void: g.set_process(true); g.set_physics_process(true)],
		"physics engine": [func() -> void: PhysicsServer3D.set_active(false), func() -> void: PhysicsServer3D.set_active(true)],
		"smoothing between ticks": [func() -> void: get_tree().physics_interpolation = false, func() -> void: get_tree().physics_interpolation = true]}
	for k: String in by:
		var l: Array = by[k]
		var was := l.map(func(n: Variant) -> int: return n.process_mode)
		parts["%s x%d" % [k, l.size()]] = [func() -> void:
			for n: Variant in l:
				if is_instance_valid(n): n.process_mode = Node.PROCESS_MODE_DISABLED if not n is CollisionObject3D else n.process_mode; if n is CollisionObject3D: n.set_process(false); n.set_physics_process(false),
			func() -> void:
				for i in l.size():
					if is_instance_valid(l[i]): l[i].process_mode = was[i]; if l[i] is CollisionObject3D: l[i].set_process(true); l[i].set_physics_process(true)]
	var out := []
	for k: String in parts:
		var d: Array[float] = []
		for r in 5:
			var on := await pace(16)
			parts[k][0].call()
			var off := await pace(16)
			parts[k][1].call()
			d.append(on - off)
		d.sort()
		out.append([d[2], k])
	out.sort_custom(func(a: Array, b: Array) -> bool: return a[0] > b[0])
	for e: Array in out:
		if e[0] > 0.03: print("  %5.2f ms  %s" % e)
	get_tree().quit()
