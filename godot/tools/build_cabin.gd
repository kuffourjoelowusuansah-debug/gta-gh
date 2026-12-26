extends SceneTree
## The inside of the airliner: air/cabin.scn. Nose at +z, floor at y = 0, windows on both sides.
## godot --headless --path . -s tools/build_cabin.gd
const R := 1.98
const MID := 0.78              # height of the tube's middle above the floor
const PITCH := 0.86
const ROWS := 9
var surf := {}
var mats := {}

func mat(n: String, c: String, rough := 0.7, metal := 0.0) -> void:
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(c)
	m.roughness = rough
	m.metallic = metal
	m.resource_name = n
	mats[n] = m

func tri(n: String, a: Vector3, b: Vector3, c: Vector3, na := Vector3.ZERO, nb := Vector3.ZERO, nc := Vector3.ZERO) -> void:
	if not surf.has(n):
		surf[n] = SurfaceTool.new()
		surf[n].begin(Mesh.PRIMITIVE_TRIANGLES)
	var f := (b - a).cross(c - a).normalized()
	if f.length() < 0.5: return
	var st: SurfaceTool = surf[n]
	for e: Array in [[a, na], [c, nc], [b, nb]]:
		st.set_normal(e[1] if e[1] != Vector3.ZERO else f)
		st.add_vertex(e[0])

func quad(n: String, a: Vector3, b: Vector3, c: Vector3, d: Vector3, na := Vector3.ZERO, nb := Vector3.ZERO, nc := Vector3.ZERO, nd := Vector3.ZERO) -> void:
	tri(n, a, b, c, na, nb, nc)
	tri(n, a, c, d, na, nc, nd)

## A smooth outline (z, y) drawn out along x, closed at both ends.
func extrude(n: String, line: PackedVector2Array, x0: float, x1: float, at: Vector3, round := 0.05) -> void:
	var l := PackedVector2Array()                  # corners rounded off
	for i in line.size():
		var p := line[i]
		var a := (line[i - 1] - p)
		var b := (line[(i + 1) % line.size()] - p)
		var r := minf(round, minf(a.length(), b.length()) * 0.45)
		for k in 5:
			var t := k / 4.0
			var q0 := p + a.normalized() * r
			var q1 := p + b.normalized() * r
			l.append(q0.lerp(p, t).lerp(p.lerp(q1, t), t))
	var m := l.size()
	var nm: Array[Vector2] = []
	var turn := 0.0
	for i in m: turn += l[i].cross(l[(i + 1) % m])
	for i in m:
		var t := (l[(i + 1) % m] - l[i - 1]).normalized()
		nm.append(Vector2(t.y, -t.x) * signf(turn))
	var bev := minf(round * 0.7, (x1 - x0) * 0.2)
	var v := func(i: int, x: float, k: float) -> Vector3:
		var p := l[i % m] - nm[i % m] * k
		return at + Vector3(x, p.y, p.x)
	var N := func(i: int, x: float) -> Vector3: return Vector3(x, nm[i % m].y, nm[i % m].x).normalized()
	for i in m:
		for s: Array in [[x0, bev, x0 + bev, 0.0, -1.0, 0.0], [x0 + bev, 0.0, x1 - bev, 0.0, 0.0, 0.0], [x1 - bev, 0.0, x1, bev, 0.0, 1.0]]:
			var a: Vector3 = v.call(i, s[0], s[1]); var b: Vector3 = v.call(i + 1, s[0], s[1]); var c: Vector3 = v.call(i + 1, s[2], s[3]); var d: Vector3 = v.call(i, s[2], s[3])
			var na: Vector3 = N.call(i, s[4]); var nb: Vector3 = N.call(i + 1, s[4]); var nc: Vector3 = N.call(i + 1, s[5]); var nd: Vector3 = N.call(i, s[5])
			if (b - a).cross(c - a).dot(na + nc) < 0: quad(n, a, d, c, b, na, nd, nc, nb)
			else: quad(n, a, b, c, d, na, nb, nc, nd)
	for e: Array in [[x0, -1.0], [x1, 1.0]]:
		var flat := PackedVector2Array()
		for i in m: flat.append(l[i] - nm[i] * bev)
		var ix := Geometry2D.triangulate_polygon(flat)
		for i in range(0, ix.size(), 3):
			var a := at + Vector3(e[0], flat[ix[i]].y, flat[ix[i]].x); var b := at + Vector3(e[0], flat[ix[i + 1]].y, flat[ix[i + 1]].x); var c := at + Vector3(e[0], flat[ix[i + 2]].y, flat[ix[i + 2]].x)
			if (b - a).cross(c - a).x * float(e[1]) > 0: tri(n, a, b, c)
			else: tri(n, a, c, b)

## A point on the wall: u is the angle above the middle, on the side s.
func wall(u: float, z: float, s: float, r := R) -> Vector3: return Vector3(s * cos(u) * r, MID + sin(u) * r, z)

func panel(z0: float, s: float) -> void:
	var zc := z0 + PITCH * 0.5
	var uc := 0.27                                 # the middle of the window
	var hz := 0.185
	var hu := 0.128
	var lo := -0.42
	var hi := 0.60
	var hole: Array[Vector2] = []
	var outer: Array[Vector2] = []
	var steps := 40
	for i in steps:
		var a := TAU * i / steps + PI / 4
		var c := cos(a); var d := sin(a)
		var e := 2.0 / 4.2
		hole.append(Vector2(signf(c) * pow(absf(c), e) * hz, uc + signf(d) * pow(absf(d), e) * hu))
		var k := 1.0 / maxf(absf(c), absf(d))
		outer.append(Vector2(c * k * PITCH * 0.5, uc + (d * k * (hi - uc) if d > 0 else d * k * (uc - lo))))
	var inward := func(u: float) -> Vector3: return Vector3(-s * cos(u), -sin(u), 0)
	for i in steps:
		var j := (i + 1) % steps
		for r: Array in [[0.0, 0.5], [0.5, 1.0]]:
			var p: Array = []
			for e: Array in [[i, r[0]], [j, r[0]], [j, r[1]], [i, r[1]]]: p.append(hole[e[0]].lerp(outer[e[0]], e[1]))
			var q: Array = p.map(func(x: Vector2) -> Vector3: return wall(x.y, zc + x.x, s))
			var n: Array = p.map(func(x: Vector2) -> Vector3: return inward.call(x.y))
			_face("trim", q, n)
		# the frame goes outwards, a little wider, with a soft edge
		var ring: Array = [[1.0, 0.0], [1.0, 0.03], [0.86, 0.10], [0.84, 0.12]]
		for k in 3:
			var q: Array = []
			var n: Array = []
			for e: Array in [[i, k], [j, k], [j, k + 1], [i, k + 1]]:
				var h := hole[e[0]]
				var f: Array = ring[e[1]]
				q.append(wall(uc + (h.y - uc) * f[0], zc + h.x * f[0], s, R + f[1]))
				var t := Vector3(0, -(h.y - uc) / hu, -h.x / hz)
				n.append((t + (inward.call(uc) as Vector3) * 0.6).normalized())
			_face("frame", q, n)
		tri_pane(hole[i], hole[j], uc, zc, s)
	# the shade, pushed up
	# a seam between two panels
	for u in 8:
		var a := lerpf(lo, hi, u / 8.0); var b := lerpf(lo, hi, (u + 1) / 8.0)
		_face("seam", [wall(a, z0 - 0.006, s, R - 0.007), wall(a, z0 + 0.006, s, R - 0.007), wall(b, z0 + 0.006, s, R - 0.007), wall(b, z0 - 0.006, s, R - 0.007)], [inward.call(a), inward.call(a), inward.call(b), inward.call(b)])

func tri_pane(a: Vector2, b: Vector2, uc: float, zc: float, s: float) -> void:
	var p := func(h: Vector2) -> Vector3: return wall(uc + (h.y - uc) * 0.9, zc + h.x * 0.9, s, R + 0.09)
	var m := wall(uc, zc, s, R + 0.09)
	var n := Vector3(-s, 0, 0)
	_face3("glass", [m, p.call(a), p.call(b)], [n, n, n])

func _face3(n: String, q: Array, m: Array) -> void:
	if ((q[1] - q[0]) as Vector3).cross(q[2] - q[0]).dot(m[0]) < 0: tri(n, q[0], q[2], q[1], m[0], m[2], m[1])
	else: tri(n, q[0], q[1], q[2], m[0], m[1], m[2])

func _face(n: String, q: Array, m: Array) -> void:
	_face3(n, [q[0], q[1], q[2]], [m[0], m[1], m[2]])
	_face3(n, [q[0], q[2], q[3]], [m[0], m[2], m[3]])

func strip(n: String, us: Array, z0: float, z1: float, s: float) -> void:
	for i in us.size() - 1:
		var a := wall(us[i], z0, s); var b := wall(us[i], z1, s); var c := wall(us[i + 1], z1, s); var d := wall(us[i + 1], z0, s)
		var na := Vector3(-s * cos(us[i]), -sin(us[i]), 0); var nc := Vector3(-s * cos(us[i + 1]), -sin(us[i + 1]), 0)
		_face(n, [a, b, c, d], [na, na, nc, nc])

func seat(x: float, z: float) -> void:
	var at := Vector3(x, 0, z)
	extrude("cloth", PackedVector2Array([Vector2(-0.20, 0.32), Vector2(0.27, 0.35), Vector2(0.30, 0.45), Vector2(0.22, 0.485), Vector2(-0.18, 0.44)]), -0.225, 0.225, at)
	extrude("cloth", PackedVector2Array([Vector2(-0.16, 0.40), Vector2(-0.19, 0.62), Vector2(-0.235, 0.98), Vector2(-0.36, 0.98), Vector2(-0.31, 0.60), Vector2(-0.26, 0.40)]), -0.225, 0.225, at)
	extrude("head", PackedVector2Array([Vector2(-0.205, 0.95), Vector2(-0.23, 1.17), Vector2(-0.27, 1.19), Vector2(-0.365, 1.17), Vector2(-0.36, 0.95)]), -0.19, 0.19, at)
	extrude("shell", PackedVector2Array([Vector2(-0.31, 0.36), Vector2(-0.355, 0.62), Vector2(-0.40, 0.97), Vector2(-0.38, 0.97), Vector2(-0.30, 0.60), Vector2(-0.27, 0.36)]), -0.21, 0.21, at, 0.012)
	extrude("shell", PackedVector2Array([Vector2(-0.392, 0.70), Vector2(-0.405, 0.84), Vector2(-0.375, 0.84), Vector2(-0.35, 0.70)]), -0.18, 0.18, at, 0.01)      # the folded table
	for s: float in [-0.245, 0.215]: extrude("shell", PackedVector2Array([Vector2(-0.24, 0.62), Vector2(0.16, 0.62), Vector2(0.18, 0.65), Vector2(0.16, 0.67), Vector2(-0.24, 0.68)]), s, s + 0.03, at, 0.012)
	extrude("metal", PackedVector2Array([Vector2(-0.16, 0.0), Vector2(-0.12, 0.0), Vector2(-0.06, 0.33), Vector2(-0.12, 0.33)]), -0.03, 0.03, at, 0.008)
	extrude("metal", PackedVector2Array([Vector2(0.17, 0.0), Vector2(0.21, 0.0), Vector2(0.17, 0.33), Vector2(0.12, 0.33)]), -0.03, 0.03, at, 0.008)

func _initialize() -> void:
	mat("trim", "e6e4dd", 0.55); mat("frame", "f0eee8", 0.45); mat("seam", "b9b6ad"); mat("floor", "2b3a44", 0.95); mat("cloth", "27455e", 0.95); mat("head", "d9cfb8", 0.9)
	mat("shell", "a9adae", 0.5); mat("metal", "8b9092", 0.35, 0.7); mat("bin", "ecebe5", 0.4); mat("light", "fff4dc"); mat("sign", "f5c518")
	(mats["light"] as StandardMaterial3D).emission_enabled = true
	(mats["light"] as StandardMaterial3D).emission = Color("fff0d2")
	(mats["light"] as StandardMaterial3D).emission_energy_multiplier = 1.3
	for k: String in ["trim", "frame", "bin"]:
		(mats[k] as StandardMaterial3D).emission_enabled = true
		(mats[k] as StandardMaterial3D).emission = Color(mats[k].albedo_color, 1)
		(mats[k] as StandardMaterial3D).emission_energy_multiplier = 0.22
	mat("glass", "ffffff", 0.08)
	var g: StandardMaterial3D = mats["glass"]
	g.albedo_color = Color(0.75, 0.85, 0.9, 0.07)
	g.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	var z0 := -ROWS * PITCH * 0.5
	var z1 := -z0
	for i in ROWS:
		for s: float in [-1.0, 1.0]: panel(z0 + i * PITCH, s)
	for s: float in [-1.0, 1.0]:
		strip("trim", [-0.42, -0.36, -0.28], z0, z1, s) if false else strip("floor", [-0.45, -0.42], z0, z1, s)
		strip("trim", [0.60, 0.72, 0.86, 1.0, 1.15, 1.3, 1.45, PI / 2], z0, z1, s)
		# luggage bins along the whole cabin, with a line of light under them
		extrude_z("bin", PackedVector2Array([Vector2(s * 1.66, 1.98), Vector2(s * 1.05, 1.98), Vector2(s * 0.92, 2.14), Vector2(s * 0.95, 2.44), Vector2(s * 1.12, 2.56)]), z0, z1)
		_face("light", [Vector3(s * 1.60, 1.972, z0), Vector3(s * 1.60, 1.972, z1), Vector3(s * 1.50, 1.972, z1), Vector3(s * 1.50, 1.972, z0)], [Vector3.DOWN, Vector3.DOWN, Vector3.DOWN, Vector3.DOWN])
		for i in ROWS / 2 + 1:
			var z := z0 + i * PITCH * 2
			_face("seam", [Vector3(s * 0.918, 2.15, z - 0.006), Vector3(s * 0.918, 2.15, z + 0.006), Vector3(s * 0.945, 2.44, z + 0.006), Vector3(s * 0.945, 2.44, z - 0.006)], [Vector3(-s, 0, 0), Vector3(-s, 0, 0), Vector3(-s, 0, 0), Vector3(-s, 0, 0)])
		for i in ROWS:
			for k in 3: seat(s * (1.42 - k * 0.49), z0 + (i + 0.5) * PITCH - 0.22)
	_face("floor", [Vector3(-1.85, 0, z0), Vector3(-1.85, 0, z1), Vector3(1.85, 0, z1), Vector3(1.85, 0, z0)], [Vector3.UP, Vector3.UP, Vector3.UP, Vector3.UP])
	_face("light", [Vector3(-0.18, 2.70, z0), Vector3(-0.18, 2.70, z1), Vector3(0.18, 2.70, z1), Vector3(0.18, 2.70, z0)], [Vector3.DOWN, Vector3.DOWN, Vector3.DOWN, Vector3.DOWN])
	for e: Array in [[z1, -1.0], [z0, 1.0]]:                # the walls in front and behind, with a doorway curtain
		var n := Vector3(0, 0, e[1])
		var pts: Array = []
		for i in 25: pts.append(wall(-0.42 + (PI + 0.84) * i / 24.0, e[0], 1.0))
		for i in 24: _face3("trim", [Vector3(0, 1.2, e[0]), pts[i], pts[i + 1]], [n, n, n])
		_face3("trim", [Vector3(0, 1.2, e[0]), pts[24], pts[0]], [n, n, n])
		for i in 8:
			var x := -0.36 + i * 0.09
			var o: float = 0.02 + 0.03 * (i % 2)
			_face("cloth", [Vector3(x, 0.02, e[0] + e[1] * o), Vector3(x + 0.09, 0.02, e[0] + e[1] * (0.07 - o)), Vector3(x + 0.09, 2.0, e[0] + e[1] * (0.07 - o)), Vector3(x, 2.0, e[0] + e[1] * o)], [n, n, n, n])
		_face("sign", [Vector3(-0.2, 2.1, e[0] + e[1] * 0.03), Vector3(0.2, 2.1, e[0] + e[1] * 0.03), Vector3(0.2, 2.24, e[0] + e[1] * 0.03), Vector3(-0.2, 2.24, e[0] + e[1] * 0.03)], [n, n, n, n])
	var im := ImporterMesh.new()
	var t := 0
	for k: String in surf:
		var a: Array = (surf[k] as SurfaceTool).commit_to_arrays()
		t += a[Mesh.ARRAY_VERTEX].size() / 3
		var st := SurfaceTool.new()
		st.create_from_arrays(a)
		st.index()
		im.add_surface(Mesh.PRIMITIVE_TRIANGLES, st.commit_to_arrays(), [], {}, mats[k], k)
	var mi := MeshInstance3D.new()
	mi.name = "Cabin"
	mi.mesh = im.get_mesh()
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var ps := PackedScene.new()
	ps.pack(mi)
	print("cabin %d triangles, " % t, ResourceSaver.save(ps, "res://air/cabin.scn", ResourceSaver.FLAG_COMPRESS))
	quit()

func extrude_z(n: String, l: PackedVector2Array, z0: float, z1: float) -> void:
	for i in l.size() - 1:
		var d := (l[i + 1] - l[i]).normalized()
		var m := Vector3(d.y, -d.x, 0) * (signf(l[0].x) * -1.0)
		if m.dot(Vector3(-l[0].x, 0, 0)) < -0.3: m = -m
		if absf(d.y) < 0.2: m = Vector3.DOWN
		_face(n, [Vector3(l[i].x, l[i].y, z0), Vector3(l[i].x, l[i].y, z1), Vector3(l[i + 1].x, l[i + 1].y, z1), Vector3(l[i + 1].x, l[i + 1].y, z0)], [m, m, m, m])
