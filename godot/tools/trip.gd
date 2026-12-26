extends Node
## Pictures of a flight and of the pages that belong to it.
##   … res://tools/trip.tscn -- <prefix> <to> <moments: desk map out over in land> 
var g: Node3D
var pre := ""

func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	var a := OS.get_cmdline_user_args()
	pre = a[0]
	var to := a[1]
	var what := Array(a.slice(2))
	RenderingServer.render_loop_enabled = false
	seed(4)
	g = load("res://scenes/main.tscn").instantiate()
	g.bot = true
	add_child(g)
	while g.state != "title": await get_tree().process_frame
	g.cash = 900
	if "tour" in what:
		for id: String in to.split(","):
			await g._travel(id, id)
			g.free_play()
			while g.state != "play": await get_tree().process_frame
			await wait(3.0)
			await shot(id)
			if "map" in what:
				g.pause(); g._open_map()
				await shot(id + "_map")
				g._resume()
		get_tree().quit()
		return
	g.free_play()
	while g.state != "play": await get_tree().process_frame
	await wait(1.0)
	if "map" in what:
		g.pause()
		g._open_map()
		await shot("map")
		g._resume()
	if "desk" in what:
		g._stand(Vector3(549.3, 0, 2.0), PI * 0.72)
		await wait(2.0)
		await shot("hall")
		g._departures()
		await shot("desk")
		g._resume()
	if not ("out" in what or "over" in what or "in" in what or "land" in what): get_tree().quit(); return
	g._fly(to)
	while g.state != "fly": await get_tree().process_frame
	var f: Flight = g.flight
	await wait(1.6)
	if "out" in what:
		await shot("o1")
		f.inside = false
		await get_tree().process_frame
		await shot("o2")
		f.inside = true
		await until(func() -> bool: return f.jet.position.y > 60)
		await shot("o3")
		await until(func() -> bool: return f.jet.position.x < 250 and f.jet.position.y > 100)
		await shot("o4")
		await until(func() -> bool: return f.jet.position.x < -240)
		await shot("o5")
		f.inside = false
		await get_tree().process_frame
		await shot("o6")
		f.inside = true
	else: f._s = f._way.get_baked_length() - 70
	await until(func() -> bool: return f.phase == "over")
	if "over" in what:
		await wait(5.0)
		await shot("v1")
		f.inside = false
		await get_tree().process_frame
		await shot("v2")
		f.inside = true
	f.ended = true
	await until(func() -> bool: return f.phase == "in")
	f.ended = false
	if "in" in what:
		await until(func() -> bool: return f.jet.position.y < 420)
		await shot("i1")
		await until(func() -> bool: return f.jet.position.z < 100)
		await shot("i2")
		await until(func() -> bool: return f.jet.position.x > 560)
		f.inside = false
		await get_tree().process_frame
		await shot("i3")
		await until(func() -> bool: return f.jet.position.y < 1)
		await shot("i4")
	f.ended = true
	while g.state != "play": await get_tree().process_frame
	await wait(2.5)
	if "land" in what: await shot("l1")
	print("arrived in ", Town.id, " cash ", g.cash)
	get_tree().quit()

func wait(s: float) -> void: await get_tree().create_timer(s, true).timeout

func until(c: Callable) -> void:
	while not c.call(): await get_tree().process_frame

func shot(n: String) -> void:
	for i in 3: await get_tree().process_frame
	RenderingServer.render_loop_enabled = true
	for i in 2: await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_jpg(pre + n + ".jpg", 0.9)
	print(n, " draws ", RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME), " tris ", RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME))
	RenderingServer.render_loop_enabled = false
