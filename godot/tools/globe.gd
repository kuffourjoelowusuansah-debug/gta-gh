extends Node3D
## Pictures of any place on the Earth: globe.tscn -- <prefix> [name lat lon height yaw pitch]...   Or a town's id in place of lat and lon: name id - height yaw pitch
func _ready() -> void:
	var a := OS.get_cmdline_user_args()
	var t0 := Time.get_ticks_msec()
	Earth.load_all()
	print("loaded in %d ms" % (Time.get_ticks_msec() - t0))
	var land := Land.new()
	add_child(land)
	var day: Node3D = load("res://scripts/daylight.gd").new()
	day.place = "london"
	add_child(day)
	var cam := Camera3D.new()
	cam.far = 12000
	add_child(cam)
	cam.current = true
	land.focus = cam
	var burg: Burg
	RenderingServer.render_loop_enabled = false
	for i in range(1, a.size(), 6):
		var t: Earth.Town1 = Earth.by_id.get(a[i + 1])
		var x := t.x if t else float(a[i + 2]) * Earth.M
		var z := t.z if t else -float(a[i + 1]) * Earth.M
		Earth.ox = x; Earth.oz = z; Earth.oy = t.y if t else maxf(0, Earth.ground(Earth.bit(x, z, 10), 0, 0).x)
		land.settle()
		var yaw := deg_to_rad(float(a[i + 4]))
		if t == null and a[i + 3] == "road":           # beside the nearest highway, looking along it
			var best := 1e18
			for n: int in Earth.roads_near(x, z, 9000):
				var w := Earth.way(n)
				for q in range(12, w.x.size() - 12):
					if a[i].begins_with("bridge") and w.over[q + 1] == 0: continue
					var d := Vector2(w.x[q] * 0.1 - x, w.z[q] * 0.1 - z).length()
					if d < best:
						best = d
						Earth.ox = w.x[q] * 0.1; Earth.oz = w.z[q] * 0.1; Earth.oy = w.y[q]
						a[i + 4] = str(rad_to_deg(atan2(w.x[q + 3] - w.x[q], -(w.z[q + 3] - w.z[q]))))
			land.settle()
			yaw = deg_to_rad(float(a[i + 4]))
			a[i + 3] = "3.2"
		cam.position = Vector3(-sin(yaw), 0, cos(yaw)) * ((t.r + 60 if float(a[i + 3]) > 15 else 34.0) if t else 0.0) + Vector3(0, float(a[i + 3]), 0)
		cam.rotation = Vector3(deg_to_rad(float(a[i + 5])), -yaw, 0)
		var t1 := Time.get_ticks_msec()
		land.look()
		if burg: burg.queue_free()
		burg = null
		if t and not t.great:
			burg = Burg.new()
			add_child(burg)
			burg.start(t)
			burg.wait()
			print("  town %d ms" % (Time.get_ticks_msec() - t1))
			burg.collect()
			for q in 80:
				burg.near(cam.position, 1.0)
				await get_tree().process_frame
				if not burg.busy(): break
			print("  %s, %d houses, all %d ms" % [burg.style, burg.houses.size(), Time.get_ticks_msec() - t1])
		while not land.close_by() and Time.get_ticks_msec() - t1 < 30000: await get_tree().process_frame
		for k in 3: await get_tree().process_frame
		var t2 := Time.get_ticks_msec()
		RenderingServer.render_loop_enabled = true
		for k in 2: await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_jpg("%s_%s.jpg" % [a[0], a[i]], 0.9)
		print("%s: %d ms, %d pieces, draws %d tris %dk, height %.1f, %s, %s" % [a[i], t2 - t1, land.pieces.size(), RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME), RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME) / 1000, Earth.oy, Earth.life_at(x, z), Earth.lands[Earth.land_at(x, z)][0] if Earth.land_at(x, z) >= 0 else "sea"])
		RenderingServer.render_loop_enabled = false
	get_tree().quit()
