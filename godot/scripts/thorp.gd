class_name Thorp
extends Burg
## A small village: a few houses of its region along a highway, or along a lane of its own.

var n1 := -1                             # its number in the list of villages
var folk: Array = []
var _people := false
var _way: Array = []                     # [where, direction, from the middle] along its street
var _spots: Array = []                   # where people stand

func start_at(n: int) -> void:
	n1 = n
	t = Earth.village(n)
	name = "Thorp_%d" % n
	ready_mats()
	style = Styles.of(t)
	mat("sign", Styles.look(style)["signs"])
	job = WorkerThreadPool.add_task(_raise_it, false, "village")

func outline() -> Array: return outlines

func _raise_it() -> void:
	_r.seed = n1 * 7919 + 13
	var k := kit(style)
	var look: Dictionary = Styles.look(style)
	var root := Node3D.new()
	solid = StaticBody3D.new()
	solid.name = "Solid"
	root.add_child(solid)
	var bit := Earth.bit(t.x - 170, t.z - 170, 340, 10)
	var half := 0.0
	# its street, as points counted from the middle
	var line: Array = []                  # [Vector2, height]
	if Earth.v_kind[n1] == 1:
		var w := Earth.way(Earth.v_ref[n1])
		var at := Earth.v_more[n1]
		half = 4.4
		for i in range(maxi(0, at - 4), mini(w.x.size(), at + 5)): line.append([Vector2(Earth.dx(w.x[i] * 0.1 - t.x), w.z[i] * 0.1 - t.z), w.y[i] - t.y])
	else:
		var e := Earth.lane(n1)
		half = 2.8
		line = [[-e, 0.0], [e, 0.0]]
	var many := Earth.v_many[n1]
	var long := 0.0
	for i in line.size() - 1: long += line[i][0].distance_to(line[i + 1][0])
	var mid := 0.0                         # how far along the middle lies
	var best := 1e9
	var run := 0.0
	for i in line.size() - 1:
		var q := Geometry2D.get_closest_point_to_segment(Vector2.ZERO, line[i][0], line[i + 1][0])
		if q.length() < best:
			best = q.length()
			mid = run + line[i][0].distance_to(q)
		run += line[i][0].distance_to(line[i + 1][0])
	var free: Array = k["houses"].filter(func(h: Dictionary) -> bool: return h["kind"] == "free" and h["deep"] < 15)
	var holy: Array = k["houses"].filter(func(h: Dictionary) -> bool: return h["kind"] == "holy" and h["w"] < 19 and h["deep"] < 26)
	if free.is_empty(): free = k["houses"].filter(func(h: Dictionary) -> bool: return h["kind"] == "free")
	while free.size() > 4: free.remove_at(_r.randi() % free.size())
	var yard: float = look.get("yard", 4.0)
	var spread := many * 5.2 + 8.0
	var bases: Array = []
	var x := maxf(4, mid - spread)
	var side := 1.0 if _r.randf() < 0.5 else -1.0
	var out_at := {1.0: x, -1.0: x + 5}
	var had := 0
	for i in many * 3:
		if had >= many: break
		side = 1.0 if out_at[1.0] <= out_at[-1.0] else -1.0
		var h: Dictionary = holy[0] if had == many / 2 and many > 6 and holy.size() else free[_r.randi() % free.size()]
		var u: float = out_at[side] + float(h["w"]) * 0.5
		if u + float(h["w"]) * 0.5 > minf(long - 3, mid + spread + 14): break
		var o := _along(line, u)
		var nrm := Streets.left_of(o[1]) * side
		var p: Vector2 = o[0] + nrm * (half + 2.6 + yard + _r.randf_range(0, 2.5))
		var turn := Basis(Vector3.UP, atan2(-nrm.x, -nrm.y))
		var lo := 1e9
		var hi := -1e9
		for q: Vector2 in [Vector2(-0.5, 0.05), Vector2(0.5, 0.05), Vector2(-0.5, -1), Vector2(0.5, -1), Vector2(0, -0.5)]:
			var c := turn * Vector3(q.x * h["w"], 0, q.y * h["deep"])
			var g := Earth.ground(bit, p.x + c.x + 170, p.y + c.z + 170)
			lo = minf(lo, g.x if g.y > 12 else -1e9)
			hi = maxf(hi, g.x)
		out_at[side] = u + float(h["w"]) * 0.5 + _r.randf_range(2.5, 9.0)
		if hi - lo > 3.4: continue
		var y := hi + 0.06 - t.y
		if not _place(h, Transform3D(turn, Vector3(p.x, y, p.y))): continue
		had += 1
		bases.append([h, turn, Vector3(p.x, y, p.y), hi - lo + 0.8])
		var f := p - nrm * 1.6
		_spots.append([Vector3(f.x, 0, f.y), atan2(-nrm.x, -nrm.y)])
		if _r.randf() < 0.75:
			var tr: Vector2 = p + o[1] * side * (float(h["w"]) * 0.5 + 2.2) + nrm * _r.randf_range(2, 8)
			var g := Earth.ground(bit, tr.x + 170, tr.y + 170)
			if g.y > 12: (trees if _r.randf() > look.get("palms", 0.0) and look.get("trees", "") != "" else palms).append(Transform3D(Basis(Vector3.UP, _r.randf() * TAU).scaled(Vector3.ONE * _r.randf_range(0.8, 1.15)), Vector3(tr.x, g.x - t.y - 0.05, tr.y)))
	for e: float in [-1.0, 1.0]:              # a board with its name where you come in
		var o := _along(line, clampf(mid + e * (spread + 10), 2, long - 2))
		_way.append([o[0] + Streets.left_of(o[1]) * (-e if not Styles.drives_left(t.land) else e) * (half + 2.4), o[1] * -e])
	# all of it as one thing to draw
	var shell := {}
	var signs := {}
	var shade := [PackedVector3Array(), PackedInt32Array()]
	for h: Array in houses:
		_join(shell, h[0]["shell"], h[1])
		_join(signs, h[0]["signs"], h[1])
		for b: Array in h[0]["shade"]: _shade(shade, b, h[1])
		for b: Array in h[0]["solids"]: _box(b[0], (h[1] as Transform3D) * (b[1] as Transform3D))
	for b: Array in bases:                    # they stand on a base that reaches into the slope
		var sz := Vector3(float(b[0]["w"]) + 0.5, b[3], float(b[0]["deep"]) + 0.6)
		var at := Transform3D(b[1], b[2]) * Transform3D(Basis(), Vector3(0, -float(b[3]) * 0.5 - 0.02, -float(b[0]["deep"]) * 0.5))
		_block(shell, sz, at)
		_box(sz, at)
	if houses.size():
		var node := Node3D.new()
		root.add_child(node)
		var a := MeshInstance3D.new()
		a.mesh = _mesh(shell)
		a.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		node.add_child(a)
		if signs.size():
			var s := MeshInstance3D.new()
			s.mesh = _mesh(signs)
			s.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			s.visibility_range_end = 220
			node.add_child(s)
		var arr := []
		arr.resize(Mesh.ARRAY_MAX)
		arr[Mesh.ARRAY_VERTEX] = shade[0]; arr[Mesh.ARRAY_INDEX] = shade[1]
		if shade[0].size():
			var am := ArrayMesh.new()
			am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
			am.surface_set_material(0, _mats["concrete"])
			var s := MeshInstance3D.new()
			s.mesh = am
			s.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY
			node.add_child(s)
		cells.append({"at": Vector3.ZERO, "list": houses, "node": node, "near": null, "job": -1, "mesh": null})
	var pl: Dictionary = Land.me.kit if Land.me else {}
	for e: Array in [[look.get("trees", ""), trees], ["palm", palms]]:
		if e[1].is_empty(): continue
		if not pl.has(e[0]): e[0] = "round"
		if not pl.has(e[0]): continue
		_group(root, pl[e[0]][0], e[1], 0, 110, true)
		_group(root, pl[e[0]][1], e[1], 110, 240 if pl[e[0]][2] else 0)
		if pl[e[0]][2]: _group(root, pl[e[0]][2], e[1], 240, 0)
	out.append(root)

static func _along(line: Array, u: float) -> Array:
	for i in line.size() - 1:
		var l: float = line[i][0].distance_to(line[i + 1][0])
		if u <= l or i == line.size() - 2: return [(line[i][0] as Vector2).lerp(line[i + 1][0], u / maxf(l, 0.1)), ((line[i + 1][0] - line[i][0]) as Vector2).normalized()]
		u -= l
	return [Vector2.ZERO, Vector2.RIGHT]

static func _block(into: Dictionary, size: Vector3, x: Transform3D) -> void:
	if not into.has("concrete"): into["concrete"] = [PackedVector3Array(), PackedVector3Array(), PackedVector2Array(), null, PackedColorArray(), PackedInt32Array()]
	var a: Array = into["concrete"]
	for f: Array in [[Vector3.RIGHT, Vector3.BACK], [Vector3.LEFT, Vector3.FORWARD], [Vector3.BACK, Vector3.LEFT], [Vector3.FORWARD, Vector3.RIGHT], [Vector3.UP, Vector3.RIGHT]]:
		var n: Vector3 = f[0]
		var u: Vector3 = f[1]
		var v := n.cross(u)
		var o: int = a[0].size()
		for c: Vector2 in [Vector2(-1, -1), Vector2(1, -1), Vector2(1, 1), Vector2(-1, 1)]:
			var p := (n + u * c.x + v * c.y) * size * 0.5
			a[0].append(x * p)
			a[1].append((x.basis * n).normalized())
			a[2].append(Vector2(p.dot(u), p.dot(v)))
			a[4].append(Color(0.62, 0.6, 0.56))
		a[5].append_array([o, o + 2, o + 1, o, o + 3, o + 2])

## Its boards, once it stands. They are put on the ground there.
func boards(wide: Wide) -> void:
	for e: Array in _way:
		var n := Node3D.new()
		var d: Vector2 = e[1]
		n.rotation.y = atan2(d.x, d.y)
		wide._board(n, {"text": t.name, "what": "sign"})
		var p := position + Vector3(e[0].x, 0, e[0].y)
		n.position = Vector3(e[0].x, wide.land.height(p.x, p.z) - position.y, e[0].y)
		add_child(n)

## A few people live here while you are close.
func people(eye: Vector3) -> void:
	var d := Vector2(eye.x - position.x, eye.z - position.z).length()
	if not _people and d < 120 and Folk.game and Folk.game.state == "play" and Folk.game.mission < 0:
		_people = true
		for i in mini(_spots.size(), 4):
			var s: Array = _spots[(i * 3) % _spots.size()]
			var p := position + (s[0] as Vector3)
			var w := Folk.spawn(Folk.look(Places.look(t.id)), "folk", Vector3(p.x, Land.me.height(p.x, p.z), p.z))
			w.rotation.y = s[1]
			Folk.game.world.add_child(w)
			w.doing = "stay"
			folk.append(w)
	elif _people and d > 190:
		_people = false
		for w: Variant in folk:
			if is_instance_valid(w): w.queue_free()
		folk.clear()
