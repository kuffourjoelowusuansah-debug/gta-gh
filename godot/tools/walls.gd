extends Node
## Looks for walls you cannot see, in every place: what stops a person but has nothing drawn there.
##   godot --headless --fixed-fps 60 --audio-driver Dummy --path . res://tools/walls.tscn -- accra kumasi ...
var g: Node3D
var _grid := {}
const CELL := 16.0
func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	RenderingServer.render_loop_enabled = false
	g = load("res://scenes/main.tscn").instantiate()
	g.bot = true
	add_child(g)
	while g.state != "title": await get_tree().process_frame
	g.cash = 900000
	g.free_play()
	while g.state != "play": await get_tree().process_frame
	for id in OS.get_cmdline_user_args():
		if Town.id != id:
			g._taxi(id)
			await get_tree().create_timer(0.5).timeout
			while g.state != "play" or g.busy: await get_tree().process_frame
		await get_tree().create_timer(3.0).timeout
		if Town.id != id: print("NOT THERE ", id, " ", Town.id)
		await look(id)
	get_tree().quit()

func _put(m: Mesh, t: Transform3D, n: String) -> void:
	var b := (t * m.get_aabb()).grow(0.3)
	if b.size.x > 3000: return
	for x in range(int(floorf(b.position.x / CELL)), int(floorf(b.end.x / CELL)) + 1):
		for z in range(int(floorf(b.position.z / CELL)), int(floorf(b.end.z / CELL)) + 1):
			var c := Vector2i(x, z)
			if not _grid.has(c): _grid[c] = []
			_grid[c].append([b, m, t, n])

func _seen(p: Vector3, d: Vector3) -> bool:
	for e: Array in _grid.get(Vector2i(int(floorf(p.x / CELL)), int(floorf(p.z / CELL))), []):
		if not (e[0] as AABB).grow(0.7).has_point(p): continue
		var tm: TriangleMesh = _tri(e[1])
		if tm == null: continue
		var i: Transform3D = (e[2] as Transform3D).affine_inverse()
		for o: Vector3 in [Vector3.ZERO, Vector3(0, 0.5, 0), Vector3(0, -0.35, 0), d.cross(Vector3.UP) * 0.3, -d.cross(Vector3.UP) * 0.3]:
			if not tm.intersect_segment(i * (p + o - d * 0.6), i * (p + o + d * 0.9)).is_empty(): return true
	return false
var _tris := {}
func _tri(m: Mesh) -> TriangleMesh:
	if not _tris.has(m): _tris[m] = m.generate_triangle_mesh()
	return _tris[m]

func _fill() -> void:
	_grid.clear()
	for n in g.get_tree().root.find_children("*", "GeometryInstance3D", true, false):
		if n is MeshInstance3D and n.mesh: _put(n.mesh, n.global_transform, n.name)
		elif n is MultiMeshInstance3D and n.multimesh and n.multimesh.mesh:
			for k in n.multimesh.instance_count: _put(n.multimesh.mesh, n.global_transform * n.multimesh.get_instance_transform(k), n.name)

func look(id: String) -> void:
	_grid.clear()
	_fill()
	var sp := g.get_world_3d().direct_space_state
	var bad := {}
	var all := 0
	var spots: Array = []
	for x in range(-420, 700, 9):
		for z in range(-420, 421, 9):
			var h := sp.intersect_ray(PhysicsRayQueryParameters3D.create(Vector3(x, 120, z), Vector3(x, -60, z), 1))
			if h and h["position"].y < Town.height(x, z) + 1.2: spots.append(h["position"])
	for x in range(530, 640, 3):
		for z in range(-120, 240, 3):
			if Town.spots.has("airport"): spots.append(Vector3(x, 0.1, z))
	var t0 := Time.get_ticks_msec()
	for p: Vector3 in spots:
		for k in 6:
			var d := Vector3.FORWARD.rotated(Vector3.UP, TAU * k / 6 + 0.1)
			for y: float in [0.62, 1.4]:
				var a := p + Vector3.UP * y
				var h := sp.intersect_ray(PhysicsRayQueryParameters3D.create(a, a + d * 9, 1))
				if h.is_empty() or absf(h["normal"].y) > 0.6: continue
				all += 1
				var body: CollisionObject3D = h["collider"]
				var c := "%d/%d" % [body.get_instance_id(), h["shape"]]
				if not bad.has(c):
					var o: Node3D = body.shape_owner_get_owner(body.shape_find_owner(h["shape"]))
					var sh: Shape3D = o.shape if o is CollisionShape3D else null
					bad[c] = [0, 0, h["position"].snapped(Vector3.ONE * 0.1), sh.size.snapped(Vector3.ONE * 0.1) if sh is BoxShape3D else sh, str(body.get_path()).right(34), []]
				bad[c][1] += 1
				if not _seen(h["position"], d):
					bad[c][0] += 1
					bad[c][5] = [h["position"].snapped(Vector3.ONE * 0.1), snappedf(rad_to_deg(d.signed_angle_to(Vector3.FORWARD, Vector3.UP)), 1)]
	var l := bad.values().filter(func(a: Array) -> bool: return a[0] >= 2 and (not a[3] is Vector3 or maxf(a[3].x, a[3].z) > 0.7))
	l.sort_custom(func(a: Array, b: Array) -> bool: return a[0] > b[0])
	print("WALLS ", id, " spots ", spots.size(), " hits ", all, " doubtful things ", l.size(), " in ", Time.get_ticks_msec() - t0, " ms")
	var gone := 0
	for e: Array in l.slice(0, int(OS.get_environment("MOST")) if OS.has_environment("MOST") else 40):
		var p: Vector3 = e[5][0]
		var d := Vector3.FORWARD.rotated(Vector3.UP, -deg_to_rad(e[5][1]))
		d = Vector3(d.x, 0, d.z)
		if e[1] > e[0] * 2: continue            # mostly drawn: only a gap in it
		g.player.global_position = p + Vector3(3, 0.3, 3)
		g.player.velocity = Vector3.ZERO
		await get_tree().create_timer(1.1).timeout
		_fill()
		var seen := 0
		for k in 8:
			var w := Vector3.FORWARD.rotated(Vector3.UP, TAU * k / 8)
			var h := sp.intersect_ray(PhysicsRayQueryParameters3D.create(p - w * 3, p + w, 1))
			if h.is_empty() or h["position"].distance_to(p) > 2.6 or _seen(h["position"], w): seen += 1
		if seen < 5:
			gone += 1
			print("   NOTHING THERE ", e, " seen ", seen)
	print("DONE ", id, " ", gone)
	await get_tree().process_frame
