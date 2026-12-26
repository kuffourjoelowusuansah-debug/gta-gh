extends Node
## Travels the world and checks every place: ground heights, traffic, people, memory.
##   godot --headless --fixed-fps 60 --audio-driver Dummy --path . res://tools/world.tscn -- <seconds per place> [places…]
var g: Node3D

func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	RenderingServer.render_loop_enabled = false
	var a := OS.get_cmdline_user_args()
	var secs := float(a[0]) if a.size() else 20.0
	var ids: Array = Array(a.slice(1)) if a.size() > 1 else Places.ORDER
	seed(5)
	g = load("res://scenes/main.tscn").instantiate()
	g.bot = true
	add_child(g)
	while g.state != "title": await get_tree().process_frame
	for id: String in ids:
		if Town.id != id: await g._travel(id, id)
		g.free_play()
		while g.state != "play": await get_tree().process_frame
		heights(id)
		await life(id, secs)
	get_tree().quit()

func heights(id: String) -> void:
	var sp := g.get_world_3d().direct_space_state
	var bad := 0
	var n := 0
	var worst := 0.0
	var at := Vector2.ZERO
	var road := 0
	for l: Dictionary in Town.links:
		var c: PackedVector2Array = l["line"]
		for i in c.size() - 1:
			for k in 6:
				for o: float in [-0.7, -0.3, 0.3, 0.7]:
					var d := (c[i + 1] - c[i]).normalized()
					var p := c[i].lerp(c[i + 1], (k + 0.5) / 6.0) + Vector2(-d.y, d.x) * o * float(l["h"])
					var y := Town.height(p.x, p.y)
					var h := sp.intersect_ray(PhysicsRayQueryParameters3D.create(Vector3(p.x, y + 1.6, p.y), Vector3(p.x, y - 5, p.y), 1))
					n += 1
					var e: float = absf(h["position"].y - y) if h else 9.0
					if e > worst: worst = e; at = p
					if e > 0.12:
						bad += 1
						if OS.has_environment("ALL"): print("  %s at %s along %s: ground %s, wanted %.2f, side %.1f, %s" % [id, p.snapped(Vector2.ONE * 0.1), d.snapped(Vector2.ONE * 0.1), h["position"].y if h else 99, y, o, l["open"]])
	for w: PackedVector3Array in Town.walks:
		for i in w.size():
			for k in 8:
				var p := w[i].lerp(w[(i + 1) % w.size()], k / 8.0)
				if Town.on_road(p): road += 1
	print("%s: road heights %d of %d wrong, worst %.2f at %s; pavement points on the road %d; home %s; sights %d" % [id, bad, n, worst, at, road, g.HOME.snapped(Vector3.ONE), Town.spots.get("sights", []).size()])

func life(id: String, secs: float) -> void:
	var t := 0.0
	var off := 0
	var still := 0
	var all := 0
	var low := 0
	var wet := 0
	var folk := 0
	var tilt := 0
	while t < secs:
		await get_tree().create_timer(0.5).timeout
		t += 0.5
		for x: Traffic.Trip in g.traffic.trips:
			all += 1
			var p := x.car.global_position
			if not Town.on_road(p): off += 1
			if x.v < 0.3: still += 1
			if absf(p.y - Town.height(p.x, p.z)) > 0.8: low += 1
			if x.car.global_basis.y.y < 0.9: tilt += 1
		for w in Folk.all:
			folk += 1
			if w.global_position.y < Town.sea: wet += 1
	print("%s: cars %d off road %.0f%% standing %.0f%% wrong height %d tilted %d; people %d in water %d; memory %d MB, nodes %d" % [id, g.traffic.trips.size(), 100.0 * off / maxi(all, 1), 100.0 * still / maxi(all, 1), low, tilt, Folk.all.size(), wet, OS.get_static_memory_usage() / 1048576, Performance.get_monitor(Performance.OBJECT_NODE_COUNT)])
