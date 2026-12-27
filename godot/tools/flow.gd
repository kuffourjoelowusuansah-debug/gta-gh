extends Node
## Watches the street for three minutes: do cars keep moving on the road, do people keep walking, does anything pile up?
var g: Node3D
func _ready() -> void:
	RenderingServer.render_loop_enabled = false
	seed(3)
	seed(int(OS.get_environment("SEED")) if OS.has_environment("SEED") else 7)
	g = load("res://scenes/main.tscn").instantiate()
	g.bot = true
	add_child(g)
	while g.state != "title": await get_tree().process_frame
	g.free_play()
	while g.state != "play": await get_tree().process_frame
	var n := 0; var still := 0; var off := 0; var stuck := {}; var worst := 0.0
	var fn := 0; var road := 0; var fast := 0.0
	var ft := {}
	for i in 180:
		await get_tree().create_timer(1.0).timeout
		for t: Variant in g.traffic.trips:
			var c: Car = t.car
			n += 1
			if absf(c.speed) < 0.4: still += 1
			if not Town.on_road(c.global_position): off += 1
			stuck[c] = stuck.get(c, 0.0) + 1.0 if absf(c.speed) < 0.4 else 0.0
			worst = maxf(worst, stuck[c])
			if OS.has_environment("WHY") and (stuck[c] == 15.0 or not Town.on_road(c.global_position) and i % 10 == 0):
				var r: Array = c.get_meta("room", [0, null])
				var held: Array = g.traffic._busy.get(t.b, [])
				print("WHY %d s car %d kind %s at %s leg %d>%d>%d left %.1f rails %s stop %.0f room %.1f by %s; crossing held by %s" % [i, c.get_instance_id() % 1000, c.kind if "kind" in c else "", c.global_position.snapped(Vector3.ONE * 0.1), t.a, t.b, t.c, t.stop - t.s, c.rails, stuck[c], r[0], str(r[1].get_instance_id() % 1000) + " " + str(r[1].global_position.snapped(Vector3.ONE)) + " " + str(g.traffic.trip_of(r[1]) != null if r[1] is Car else r[1].name) if is_instance_valid(r[1]) else "", held[0].car.get_instance_id() % 1000 if held.size() and is_instance_valid(held[0].car) else 0])
			fast = maxf(fast, absf(c.speed))
		for w in Folk.all:
			if w.role != "civ" or w.dead: continue
			fn += 1
			if Town.on_road(w.global_position): road += 1
		if i % 60 == 59: print("at %d s: %d cars, %d people, %d objects, %d nodes, %.0f MB" % [i + 1, g.traffic.trips.size(), Folk.all.size(), Performance.get_monitor(Performance.OBJECT_COUNT), Performance.get_monitor(Performance.OBJECT_NODE_COUNT), Performance.get_monitor(Performance.MEMORY_STATIC) / 1048576.0])
	print("cars standing %.0f%%, off the road %.1f%%, longest stop %.0f s, fastest %.0f km/h; people on the road %.0f%%; hp %.0f stars %d" % [100.0 * still / n, 100.0 * off / n, worst, fast * 3.6, 100.0 * road / fn, g.hp, g.police.stars])
	get_tree().quit()
