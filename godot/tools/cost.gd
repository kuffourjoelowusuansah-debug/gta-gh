extends Node
## What each part of the game costs per frame: everything runs, then one part at a time is switched off.
var g: Node3D
func pace(n := 150) -> float:
	for i in 12: await get_tree().process_frame
	var t := Time.get_ticks_usec()
	for i in n: await get_tree().process_frame
	return (Time.get_ticks_usec() - t) / 1000.0 / n
func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	g = load("res://scenes/main.tscn").instantiate(); g.bot = true; add_child(g)
	while g.state != "title": await get_tree().process_frame
	g.free_play()
	while g.state != "play": await get_tree().process_frame
	var id: String = OS.get_cmdline_user_args()[0]
	if Town.id != id:
		await g._travel(id, ""); g.state = "play"
	await get_tree().create_timer(12).timeout
	var base := await pace()
	print("%s: all %.2f ms a frame, %d people, %d cars, %d nodes" % [id, base, Folk.all.size(), Car.all.size(), Performance.get_monitor(Performance.OBJECT_NODE_COUNT)])
	var by := {}
	for n: Node in g.find_children("*", "", true, false):
		if n == g.cam: continue
		if n.is_processing() or n.is_physics_processing() or n is AnimationPlayer or n is SkeletonModifier3D or n is RigidBody3D or n is CPUParticles3D or n is AudioStreamPlayer3D or n is PhysicalBone3D:
			var k: String = n.get_script().resource_path.get_file() if n.get_script() else n.get_class()
			if n is Control: k = "ui"
			by.get_or_add(k, []).append(n)
	by["game.gd"] = [g]
	for k: String in by:
		var was: Array = by[k].map(func(n: Node) -> int: return n.process_mode if is_instance_valid(n) else 0)
		var l: Array = by[k].filter(func(n: Variant) -> bool: return is_instance_valid(n))
		if k in ["game.gd"]: g.set_process(false); g.set_physics_process(false)
		else:
			for n: Node in l: n.set_process(false); n.set_physics_process(false); if n is AnimationPlayer: n.active = false
			if k == "hands.gd": for n in l: n.active = false
		var a := await pace(60)
		if absf(base - a) > 0.08: print("  %-26s x%-4d %.2f ms" % [k, by[k].size(), base - a])
		if k in ["game.gd"]: g.set_process(true); g.set_physics_process(true)
		else:
			for n: Variant in l:
				if is_instance_valid(n): n.set_process(true); n.set_physics_process(true); if n is AnimationPlayer: n.active = true
			if k == "hands.gd": for n: Variant in l: if is_instance_valid(n): n.active = true
	get_tree().quit()
