extends Node3D
## Pictures of a place: view.tscn -- <place> <prefix> [name x y z  to x y z]...   Without cameras: a set of usual ones.
func _ready() -> void:
	var a := OS.get_cmdline_user_args()
	var t: Node3D = (load(Places.unpack(a[0])) as PackedScene).instantiate()
	add_child(t)
	DirAccess.remove_absolute("user://place-%d.scn" % OS.get_process_id())
	var day: Node3D = load("res://scripts/daylight.gd").new()
	if "place" in day: day.place = a[0]
	add_child(day)
	var cam := Camera3D.new()
	cam.far = 12000
	add_child(cam)
	cam.current = true
	var shots: Array = []
	if a.size() > 2:
		for i in range(2, a.size(), 7): shots.append([a[i], Vector3(float(a[i + 1]), float(a[i + 2]), float(a[i + 3])), Vector3(float(a[i + 4]), float(a[i + 5]), float(a[i + 6]))])
	else:
		var pl: Dictionary = t.get_meta("plan")
		shots.append(["sky", Vector3(-330, 250, 330), Vector3(0, 0, 0)])
		var l: Dictionary = pl["links"][5]
		var p: Vector2 = pl["nodes"][l["a"]]; var q: Vector2 = pl["nodes"][l["b"]]
		var o := (q - p).normalized()
		shots.append(["street", Vector3(p.x + o.x * 6 + o.y * 2, 2.2, p.y + o.y * 6 - o.x * 2), Vector3(q.x, 5, q.y)])
		for s: Array in pl["spots"].get("sights", []):
			var c: Vector3 = s[1]
			shots.append([str(s[0]).replace(" ", "_"), c + Vector3(16, 3, 22), c + Vector3(-20, 14, -20)])
		shots.append(["port", Vector3(505, 6, 30), Vector3(534, 5, -4)])
	RenderingServer.render_loop_enabled = false
	for s: Array in shots:
		cam.look_at_from_position(s[1], s[2])
		for k in 3: await get_tree().process_frame
		RenderingServer.render_loop_enabled = true
		for k in 2: await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_jpg("%s_%s.jpg" % [a[1], s[0]], 0.9)
		print("%s %s draws %d tris %dk" % [a[0], s[0], RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME), RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME) / 1000])
		RenderingServer.render_loop_enabled = false
	get_tree().quit()
