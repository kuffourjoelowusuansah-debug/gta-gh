extends Node
## Looks for holes in the ground of every place, and prints where a mission really puts you.
##   godot --headless --fixed-fps 60 --audio-driver Dummy --path . res://tools/probe.tscn -- <place> [mission step]
func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	RenderingServer.render_loop_enabled = false
	var a := OS.get_cmdline_user_args()
	var g: Node3D = load("res://scenes/main.tscn").instantiate()
	g.bot = true
	add_child(g)
	while g.state != "title": await get_tree().process_frame
	if a.size() > 1:
		g.begin(int(a[1]), int(a[2]))
		while g.state != "play": await get_tree().process_frame
		for i in 5:
			print(g.player.global_position, " car ", g.car.global_position if g.car else 0, " busy ", g.busy, " floor ", g.player.is_on_floor(), " land ", Town.land(g.player.global_position.x, g.player.global_position.z), " jetty ", Town.spots.get("jetty"), " near ", g._nearest_car())
			for k in 25: await get_tree().physics_frame
	else:
		if Town.id != a[0]: await g._travel(a[0], a[0])
		var sp := g.get_world_3d().direct_space_state
		var n := 0
		var low := {}
		for x in range(-680, 880, 5):
			for z in range(-680, 681, 5):
				var h := sp.intersect_ray(PhysicsRayQueryParameters3D.create(Vector3(x + 1.7, 260, z + 2.3), Vector3(x + 1.7, -90, z + 2.3), 1))
				if h.is_empty() or h["position"].y < Town.land(x + 1.7, z + 2.3) - 1.0 and h["position"].y < Town.height(x + 1.7, z + 2.3) - 1.0:
					n += 1
					if low.size() < 6 and not low.has(Vector2i(x / 40, z / 40)): low[Vector2i(x / 40, z / 40)] = [x, z, h["position"].y if h else "nothing", snappedf(Town.land(x + 1.7, z + 2.3), 0.1)]
		print(a[0], " holes ", n, " ", low.values())
	get_tree().quit()
