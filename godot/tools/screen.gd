extends Node
## Whole screens as on a phone: ... res://tools/screen.tscn -- out-prefix what …
var g: Node3D
var pre := ""
func secs(t: float) -> void: await get_tree().create_timer(t).timeout
func shot(n: String) -> void:
	RenderingServer.render_loop_enabled = true
	for i in 3: await get_tree().process_frame
	await RenderingServer.frame_post_draw
	print("picture ", n, ": ", RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME), " draws, ", RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME) / 1000, "k triangles")
	get_viewport().get_texture().get_image().save_png("%s_%s.png" % [pre, n])
	RenderingServer.render_loop_enabled = false
func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	RenderingServer.render_loop_enabled = false
	var a := OS.get_cmdline_user_args(); pre = a[0]
	seed(5)
	g = load("res://scenes/main.tscn").instantiate(); g.bot = true; add_child(g)
	while g.state != "title": await get_tree().process_frame
	g.ui.pad.touch = true
	if Town.id != a[1]:
		g.free_play()
		while g.state != "play": await get_tree().process_frame
		await g._travel(a[1], "")
	g.free_play()
	while g.state != "play": await get_tree().process_frame
	await secs(4)
	for m in a.slice(2): await call(m)
	get_tree().quit()
func street() -> void:
	g._yaw = g.frame.basis.get_euler().y + PI; await secs(5); await shot("street")
func street2() -> void:
	g._yaw = g.frame.basis.get_euler().y; await secs(3); await shot("street2")
func gun() -> void:
	g.take("rifle"); await secs(0.3); g._lock_on(); await secs(0.8); await shot("gun"); g._locked = null
func apron() -> void:
	g._stand(Vector3(574, 0.1, 13), PI / 2 - 0.35); g._yaw = PI / 2 + 0.1; await secs(3); await shot("apron")
func plane() -> void:
	var c: Craft = g.extras.planes[1]; g.player.global_position = c.global_position; g.car = c; g._sit()
	c.place(Transform3D(Basis(Vector3.UP, PI), Vector3(620, 90, 200)), 45); g._fly_self("hold"); await secs(1.5); await shot("plane")
func jet() -> void:
	var c: Craft = g.extras.planes[3]; g.car = c; g._sit()
	c.place(Transform3D(Basis(Vector3.UP, PI), Vector3(620, 120, 200)), 60); g._fly_self("hold"); await secs(1.5); await shot("jet")
func chute() -> void:
	var c: Craft = g.extras.planes[2]; g.car = c; g._sit()
	c.place(Transform3D(Basis(Vector3.UP, -PI / 2), Vector3(300, 160, 0)), 40); await secs(0.5); g._bail(); await secs(3.0); g._yaw = -PI / 2; g._pitch = 0.1; await secs(0.5); await shot("chute")
func seller() -> void:
	var s: Array = g.bustle.sellers[0]; g._stand(s[2] + Basis(Vector3.UP, s[3]) * Vector3(0.5, 0, 1.6), s[3] + PI); await secs(2.5); await shot("seller")
func boxes() -> void:
	var n: Vector3 = g.bustle.finds[0][0].global_position; var r: Vector3 = (Town.road_near(n)[0] as Vector3) - n; r.y = 0; g._stand(n + r.normalized() * 2.4, atan2(-r.x, -r.z)); g._pitch = -0.3
	for i in 3: (g.bustle.finds[i][0] as Node3D).global_position = n + Vector3(i * 0.9 - 0.9, 0, 0.3 - i * 0.7)
	await secs(1); await shot("boxes")
func vortex() -> void:
	g._give_car(["vortex", g.frame * Vector3(-1.9, 0, -3), g.frame.basis.get_euler().y]); g._leave(); g._sit(); g._pitch = -0.1; g._swing = 2.4; g._swing_rest = 9; await secs(1.5); await shot("vortex")
func cost() -> void:
	g._yaw = g.frame.basis.get_euler().y + PI; await secs(3)
	var on := func() -> Array:
		RenderingServer.render_loop_enabled = true
		for i in 3: await get_tree().process_frame
		await RenderingServer.frame_post_draw
		var r := [RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME), RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME) / 1000]
		RenderingServer.render_loop_enabled = false
		return r
	get_tree().paused = true
	var seen := {}
	for c: Car in Car.all:
		if seen.has(c.kind): continue
		seen[c.kind] = 1
		var l := []
		for m: MeshInstance3D in c.find_children("*", "MeshInstance3D", true, false):
			if m.is_visible_in_tree(): l.append("%s:%d%s" % [m.name, m.mesh.get_surface_count(), "" if m.cast_shadow else "-"])
		print("picture ", c.kind, " ", l)
	var by := {}
	for w: Folk in Folk.all: by[w.doing] = by.get(w.doing, 0) + 1
	print("picture people ", by, " loops ", g._loops.size(), " of ", Town.walks.size(), " dist ", Folk.all.map(func(w: Folk) -> int: return int(w.global_position.distance_to(g.me()))))
	for n: String in ["_map", "pad", "_frame"]:
		var c: Control = g.ui.get(n); c.visible = false; print("picture without ", n, " ", await on.call()); c.visible = true
	print("picture all ", await on.call())
	var kinds := {"people": Folk.all.duplicate(), "cars": Car.all.duplicate(), "place": [g.ground], "hud": [g.ui]}
	for k: String in kinds:
		for n: Variant in kinds[k]: n.visible = false
		print("picture without ", k, " ", await on.call())
		for n: Variant in kinds[k]: n.visible = true
	var sun: DirectionalLight3D = g.find_children("*", "DirectionalLight3D", true, false)[0]
	sun.shadow_enabled = false; print("picture without shadows ", await on.call())
	get_tree().paused = false
func walk() -> void:
	var l: Array = g._loops.duplicate()
	for n in 3:
		var p: PackedVector3Array = l[n % l.size()]
		var i := (n * 2) % p.size(); var a := p[i]; var b := p[(i + 1) % p.size()]
		var at := a.lerp(b, 0.3)
		g._stand(at, atan2(b.x - a.x, b.z - a.z)); await secs(8); g._stand(g.player.global_position, atan2(b.x - a.x, b.z - a.z)); g._pitch = -0.12; await secs(0.6)
		var seen := 0
		for w: Folk in Folk.all: if g.cam.is_position_in_frustum(w.global_position + Vector3.UP) and Town.clear(g.cam.global_position, w.global_position + Vector3.UP * 1.4): seen += 1
		var cars := 0
		for c: Car in Car.all: if g.cam.is_position_in_frustum(c.global_position + Vector3.UP) and Town.clear(g.cam.global_position, c.global_position + Vector3.UP * 2.0): cars += 1
		print("picture walk ", n, " sees ", seen, " people, ", cars, " cars")
		await shot("walk%d" % n)
func at_spot() -> void:
	var c := Camera3D.new(); c.far = 2000; add_child(c); g.ui.visible = false; g.set_process(false)
	var n := 0
	for a: Array in [[Vector3(124, 2.4, 113), Vector3(100, 1, 102)], [Vector3(124, 40, 130), Vector3(106, 0, 104)]]:
		c.make_current(); c.global_position = a[0]; c.look_at(a[1]); await secs(0.2); await shot("spot%d" % n); n += 1
