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
	var trees: Array = []
	for n: Node in g.ground.find_children("*", "", true, false):
		if n is Node3D and (n.name.begins_with("Far_") or n.name.begins_with("Wild_")): trees.append(n)
	var others := {}
	for n: Node in g.ground.find_children("*", "GeometryInstance3D", true, false):
		var o := n
		while o.get_parent() and o.name.begins_with("@") : o = o.get_parent()
		others.get_or_add(str(o.name).rstrip("0123456789"), []).append(n)
	var kinds := {"trees": trees, "wild": [g.wild], "people": Folk.all.duplicate(), "cars": Car.all.duplicate(), "place": [g.ground], "hud": [g.ui]}
	for k: String in kinds:
		for n: Variant in kinds[k]: n.visible = false
		print("picture without ", k, " ", await on.call())
		for n: Variant in kinds[k]: n.visible = true
	var sun: DirectionalLight3D = g.find_children("*", "DirectionalLight3D", true, false)[0]
	sun.shadow_enabled = false; print("picture without shadows ", await on.call())
	var last: Array = await on.call()
	for k: String in others:
		for n: Variant in others[k]: n.visible = false
		var now: Array = await on.call()
		if last[0] - now[0] > 8 or last[1] - now[1] > 8: print("picture  part ", k, " x", others[k].size(), " ", last[0] - now[0], " draws ", last[1] - now[1], "k")
		last = now
	for k: String in ["people", "cars"]:
		for n: Variant in kinds[k]: n.visible = false
		print("picture  and without ", k, " ", await on.call())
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
func _ride(kind: String, n: String) -> void:
	g._give_car([kind, g.frame * Vector3(-1.9, 0, -3), g.frame.basis.get_euler().y]); g._leave(); g._sit(); await secs(1.2); await shot(n)
	print("picture ", n, " ", g.ui.pad._plan().map(func(a: Array) -> String: return "%s:%s" % [a[0], Rect2i((a[1] as Rect2).position / 1.3333, (a[1] as Rect2).size / 1.3333)]))
	g._leave()
func ride_car() -> void: await _ride("sports", "car")
func ride_police() -> void: await _ride("interceptor", "police")
func ride_bike() -> void: await _ride("superbike", "bike")
## Which things the picture is made of: triangles and draws by name, for what is in view.
func parts() -> void:
	g._yaw = g.frame.basis.get_euler().y + PI; await secs(3)
	var by := {}
	for m: GeometryInstance3D in g.find_children("*", "GeometryInstance3D", true, false):
		if not m.is_visible_in_tree(): continue
		var d := maxf(0.0, m.global_position.distance_to(g.cam.global_position))
		if m is MeshInstance3D and m.mesh:
			var a := m.global_transform * m.get_aabb()
			d = (a.get_center() - g.cam.global_position).length() - a.size.length() * 0.5
			if m.visibility_range_end > 0 and d > m.visibility_range_end: continue
			var see := false
			for i in 8: if g.cam.is_position_in_frustum(a.get_endpoint(i)) or a.has_point(g.cam.global_position): see = true
			if not see and (m.cast_shadow == 0 or d > 80): continue
			_tally(by, m, m.mesh, 1, d, see)
		elif m is MultiMeshInstance3D and m.multimesh and m.multimesh.mesh:
			if m.visibility_range_end > 0 and (m.global_transform * m.get_aabb()).get_center().distance_to(g.cam.global_position) > m.visibility_range_end: continue
			_tally(by, m, m.multimesh.mesh, m.multimesh.instance_count, d, true)
	var l := by.keys(); l.sort_custom(func(a: String, b: String) -> bool: return by[a][1] > by[b][1])
	for k: String in l.slice(0, 32): print("picture ", k, " x%d  %dk tris  %d draws  shadow %dk/%d" % [by[k][0], by[k][1] / 1000, by[k][2], by[k][3] / 1000, by[k][4]])
	l.sort_custom(func(a: String, b: String) -> bool: return by[a][2] > by[b][2])
	print("picture DRAWS ", l.slice(0, 22).map(func(k: String) -> String: return "%s %d" % [k, by[k][2]]))
func _tally(by: Dictionary, m: Node, mesh: Mesh, n: int, d: float, see: bool) -> void:
	var o := m; var top := m.name
	while o and o != g:
		if o is Folk: top = "FOLK"; break
		if o is Car: top = "CAR " + o.kind; break
		o = o.get_parent()
	if not top.begins_with("CAR") and top != "FOLK": top = str(g.get_path_to(m)).replace("@", "").rstrip("0123456789").right(46)
	var t := 0
	for s in mesh.get_surface_count():
		var c: int = mesh.surface_get_array_index_len(s) if mesh is ArrayMesh else 0
		t += (c if c else (mesh.surface_get_array_len(s) if mesh is ArrayMesh else 300)) / 3
	var e: Array = by.get_or_add(top, [0, 0, 0, 0, 0])
	e[0] += 1
	if see: e[1] += t * n; e[2] += mesh.get_surface_count()
	if m.cast_shadow and d < 80: e[3] += t * n; e[4] += mesh.get_surface_count()
func big() -> void:
	for m: MultiMeshInstance3D in g.ground.find_children("*", "MultiMeshInstance3D", true, false):
		var mesh := m.multimesh.mesh; var t := 0
		for s in mesh.get_surface_count(): t += (mesh.surface_get_array_index_len(s) if mesh is ArrayMesh and mesh.surface_get_array_index_len(s) else (mesh.surface_get_array_len(s) if mesh is ArrayMesh else 0)) / 3
		if t * m.multimesh.instance_count > 40000: print("picture ", m.get_parent().name, " ", m.get_parent().get_script().resource_path if m.get_parent().get_script() else "", " tris ", t, " x", m.multimesh.instance_count, " lods ", (mesh as ArrayMesh).surface_get_format(0), " range ", m.visibility_range_begin, "-", m.visibility_range_end, " shadow ", m.cast_shadow, " aabb ", m.get_aabb().size.round(), " ", mesh.resource_path, " ", mesh.surface_get_material(0).resource_name if mesh.surface_get_material(0) else "")
## What the picture is made of, by switching each sort of thing off in turn.
func sorts() -> void:
	RenderingServer.render_loop_enabled = true
	g._yaw = g.frame.basis.get_euler().y + PI; await secs(2)
	get_tree().paused = true
	var got := func() -> Array:
		for i in 2:
			await get_tree().process_frame
			await RenderingServer.frame_post_draw
		return [RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME), RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME) / 1000]
	var by := {}
	for m: Node in g.find_children("*", "GeometryInstance3D", true, false):
		if not m.is_visible_in_tree(): continue
		var k := str(g.get_path_to(m))
		var o := m
		while o != g and not o is Folk and not o is Car: o = o.get_parent()
		if o is Folk: k = "people"
		elif o is Car: k = "car " + o.kind
		else:
			var b := RegEx.create_from_string("[0-9]+").sub(k.replace("@", ""), "", true).split("/")
			k = "/".join(b.slice(maxi(0, b.size() - 4)))
		by.get_or_add(k, []).append(m)
	var last: Array = await got.call()
	print("picture ALL ", last)
	for k: String in by:
		if by[k].size() < 6 and k.count("/") > 2 and not k.contains("Town"): continue
		for m: Node3D in by[k]: m.visible = false
		var now: Array = await got.call()
		if last[0] - now[0] > 9 or last[1] - now[1] > 9: print("picture %4d draws %4dk  x%d %s" % [last[0] - now[0], last[1] - now[1], by[k].size(), k])
		last = now
	print("picture LEFT ", last)
	get_tree().paused = false
func shells() -> void:
	var seen := {}; var n := 0; var surf := 0; var shad := {}
	for m: Node in g.find_children("*Shell*", "MeshInstance3D", true, false):
		n += 1
		for s in m.mesh.get_surface_count():
			surf += 1
			var mt: Material = m.get_active_material(s)
			seen[mt] = seen.get(mt, 0) + 1
			var sh: String = mt.shader.resource_path if mt is ShaderMaterial else mt.get_class()
			shad[sh] = shad.get(sh, 0) + 1
	print("picture shells ", n, " surfaces ", surf, " materials ", seen.size(), " ", shad)
	for mt: Material in seen.keys().slice(0, 3):
		if mt is ShaderMaterial: print("picture ", mt.shader.get_shader_uniform_list().map(func(u: Dictionary) -> String: return "%s=%s" % [u["name"], str(mt.get_shader_parameter(u["name"])).left(40)]))
func beasts() -> void:
	RenderingServer.render_loop_enabled = false
	var n := 0
	for k: String in g.wild._by:
		for b: Variant in g.wild._by[k]:
			var a := n * 0.22 - 0.8
			b.at = g.me() + (g.frame.basis * Vector3(sin(a), 0, cos(a)) * (9 if n % 2 else 27)) ; n += 1
			b.at.y = Town.land(b.at.x, b.at.z)
	g._yaw = g.frame.basis.get_euler().y + PI; await secs(0.4); await shot("beasts")
func boards() -> void:
	g.ui.wait("Flying to Paris"); await secs(0.4); await shot("load"); g.ui.wait("")
	await secs(1); g._departures(); g.ui._black.visible = false; await secs(1.5); await shot("departures")

## The street after dark, and the people in it from close by.
func night() -> void:
	g._day.hour = 21.5; await secs(2); await shot("night"); g._day.hour = 16.0; await secs(1.5)
func faces() -> void:
	g._yaw = g.player.rotation.y; g._pitch = -0.08; await secs(0.5)
	var c := Camera3D.new(); c.fov = 40; add_child(c); g.ui.visible = false; g.set_process(false)
	var p: Vector3 = g.player.global_position; var f: Vector3 = g.player.global_basis.z
	c.make_current(); c.look_at_from_position(p + f * 2.6 + Vector3(0.6, 1.5, 0), p + Vector3.UP * 1.1); await secs(0.3); await shot("faces")
	g.set_process(true); g.ui.visible = true; c.queue_free()
func paused() -> void:
	g._give_car(["sports", g.frame * Vector3(-1.9, 0, -3), g.frame.basis.get_euler().y]); g._leave(); g._sit(); await secs(1.2); await shot("drive")
	g.pause(); await secs(0.6); await shot("paused"); get_tree().paused = false

