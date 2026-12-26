extends Node
## Sets up a few moments of the game and takes a picture of each: res://tools/look.tscn -- <prefix> <moment> ...
var g: Node3D
var pre := ""
func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	RenderingServer.render_loop_enabled = false
	var a := OS.get_cmdline_user_args()
	pre = a[0]
	seed(5)
	g = load("res://scenes/main.tscn").instantiate()
	g.bot = true
	add_child(g)
	while g.state != "title": await get_tree().process_frame
	g.ui.pad.touch = true
	for m in a.slice(1): await call(m)
	get_tree().quit()
func secs(t: float) -> void: await get_tree().create_timer(t).timeout
func shot(n: String) -> void:
	RenderingServer.render_loop_enabled = true
	for i in 2: await get_tree().process_frame
	await RenderingServer.frame_post_draw
	print("picture ", n, ": ", RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME), " draws, ", RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME), " triangles")
	get_viewport().get_texture().get_image().save_png("%s_%s.png" % [pre, n])
	RenderingServer.render_loop_enabled = false
func roam() -> void:
	g.free_play()
	while g.state != "play": await get_tree().process_frame
func title() -> void:
	await secs(1); await shot("title")
func menus() -> void:
	g.ui._missions(); await shot("missions")
	await roam(); g.ui.fade(false, 0.01); g.pause(); g.ui._settings(func() -> void: pass); await shot("settings"); g._resume()
	g._shop(); await shot("shop"); g._resume()
func street() -> void:
	await roam(); await secs(9); g._yaw = PI; await secs(0.5); await shot("street")
	g._stand(Vector3(11.7, 0, -20), PI - 0.5); await secs(8); await shot("street2")
func gun() -> void:
	await roam(); g.guns = {"fists": 1, "pistol": 90, "rifle": 200, "shotgun": 50, "smg": 90}
	g._stand(Vector3(11.7, 0, 24), PI)
	var w := Folk.spawn(Folk.look(Folk.GANG[0]), "thug", Vector3(10.9, 0, 15)); g.world.add_child(w); w.arm("pistol"); w.begin_to("fight"); w.hp = 400; w._shot = 99
	g.take("rifle"); g._yaw = PI; g._raised = 5; await secs(0.8); g.bot_fire = true; await secs(0.12); await shot("gun"); g.bot_fire = false
	g._raised = 9; g.take("pistol"); g._raised = 9; await secs(0.6); w.hurt(500, Vector3(0, 0.5, -2), w.global_position + Vector3.UP * 1.3, true); await secs(0.35); await shot("fall")
	await secs(4); g._stand(w.body.lies_at() + Vector3(0.6, 0, 2.0), PI); g.take("fists"); g._raised = 0; g._pitch = -0.6; print("body ", w.body.lies_at(), " me ", g.player.global_position, w.body.skeleton.get_bone_global_pose(0).origin); await secs(0.6); await shot("body")
func fist() -> void:
	await roam(); g._stand(Vector3(11.7, 0, 24), PI)
	var w := Folk.spawn(Folk.look(Folk.GANG[2]), "thug", Vector3(11.6, 0, 22.7)); g.world.add_child(w); w.begin_to("fight"); w._shot = 0.3
	g._yaw = PI - 0.9; await secs(0.5); g.punch("cross"); await secs(0.27); await shot("fist")
func police() -> void:
	await roam(); g.car.global_position = Vector3(3.2, 0.3, 20); g._leave(); g._sit(); g.car.rotation.y = PI; g.car.reset_physics_interpolation(); g._yaw = PI
	g.police.set_stars(3); g.police._patrol(); await secs(7); g._swing = 0.4; g._swing_rest = 3; await shot("police")
	await secs(6); await shot("police2")
func bike() -> void:
	g.begin(2, 1)
	while g.state != "play": await get_tree().process_frame
	g.car.throttle = 1; await secs(2.2); g.car.steer = 0.5; await secs(0.5); await shot("bike"); g.car.steer = 0
func steal() -> void:
	await roam(); await secs(1)
	var c: Car = null
	for t in g.traffic.trips: if t.car.kind == "taxi": c = t.car
	g.traffic.trip_of(c).v = 0
	var p := c.global_transform * Vector3(1.8, 0, 0.3)
	g._stand(p, c.rotation.y); g._yaw = c.rotation.y + 0.9; g._get_in(c); await secs(0.95); await shot("steal"); await secs(1.5); await shot("steal2")
func door() -> void:
	g.begin(4, 1)
	while g.state != "play": await get_tree().process_frame
	await secs(4); g._yaw = 0.3; g._pitch = -0.05; await shot("door")
func blast() -> void:
	await roam(); var c := Car.make_kind("sedan"); g.world.add_child(c); c.global_position = Vector3(3, 0.3, 40); g._yaw = atan2(-7.0, -19.0); await secs(1); c.damage(200); await secs(1.5); await shot("fire"); c.explode(); await secs(0.25); await shot("blast")
## What costs the most to draw: counts with one kind of thing hidden at a time.
func cost() -> void:
	await roam(); g.car.global_position = Vector3(3.2, 0.3, 20); g._leave(); g._sit(); g.car.rotation.y = PI; g.car.reset_physics_interpolation(); g._yaw = PI
	g.police.set_stars(3); g.police._patrol(); await secs(9)
	var kinds := {"nothing": [], "your car": [g.car], "other cars": Car.all.filter(func(c: Car) -> bool: return c != g.car), "people": Folk.all.duplicate(), "town": [g.world.get_node_or_null("Town")]}
	for t in g.world.get_children(): print("in world ", t.name, " ", t.get_class())
	for k: String in kinds:
		for n: Variant in kinds[k]: if n: n.visible = false
		RenderingServer.render_loop_enabled = true
		for i in 3: await get_tree().process_frame
		await RenderingServer.frame_post_draw
		print("picture without ", k, " (", kinds[k].size(), "): ", RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME), " ", RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME))
		RenderingServer.render_loop_enabled = false
		for n: Variant in kinds[k]: if n: n.visible = true
	var sun: DirectionalLight3D = g.find_children("*", "DirectionalLight3D", true, false)[0]
	print("picture sun ", sun.directional_shadow_mode, " ", sun.directional_shadow_max_distance)
	for c in Car.all.slice(0, 14):
		var sf := 0; var tr := 0; var ms := 0; var cast := 0
		for m: MeshInstance3D in c.find_children("*", "MeshInstance3D", true, false):
			if not m.is_visible_in_tree(): continue
			ms += 1; sf += m.mesh.get_surface_count(); cast += int(m.cast_shadow != 0) * m.mesh.get_surface_count()
			for i in m.mesh.get_surface_count(): tr += m.mesh.surface_get_array_index_len(i) / 3
		print("picture ", c.kind, " meshes ", ms, " surfaces ", sf, " casting ", cast, " tris ", tr)
	for w in Folk.all.slice(0, 3):
		for m: MeshInstance3D in w.find_children("*", "MeshInstance3D", true, false):
			var tr := 0
			for i in m.mesh.get_surface_count(): tr += m.mesh.surface_get_array_index_len(i) / 3
			print("picture person ", m.name, " surf ", m.mesh.get_surface_count(), " tris ", tr, " cast ", m.cast_shadow)
