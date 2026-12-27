extends RefCounted
## The land round a place: hills, dunes, canyons, water, woods, roadside houses and what stands on the horizon.

const CELL := 8.0
const N := Vector2i(201, 177)
const CORNER := Vector2(-700, -704)

var b: SceneTree
var heights := PackedFloat32Array()
var woods := PackedFloat32Array()
var sea_level := -100.0
var n1 := FastNoiseLite.new()
var n2 := FastNoiseLite.new()
var roads: Array = []           # [a, b, y at a, y at b]
var pads: Array = []            # [middle, height, how far, turned]
var line := PackedVector2Array()
var meshes := {}

func w(c: float, from: float, to: float) -> float: return smoothstep(from, to, c)

## The land as it would lie without any town.
func natural(x: float, z: float) -> float:
	var big := n1.get_noise_2d(x, z)
	var small := n2.get_noise_2d(x, z)
	var away := w(Vector2(x, z).length(), 260, 900)
	var h := 0.0
	match b.plan["relief"]:
		"savanna":
			h = big * 9 + small * 2.5 + away * 10
			h += pow(maxf(0, n1.get_noise_2d(x + 900, z * 1.3) - 0.42) * 3.2, 1.3) * 60 * away
		"downs": h = 5 + big * 15 + small * 2 + away * (12 + big * 24)
		"wooded": h = 7 + big * 20 + small * 4 + away * (28 + big * 60)
		"peaks":
			h = 8 + big * 14 + small * 5 + away * 14
		"dunes":
			var r := 1.0 - absf(n1.get_noise_2d(x * 0.9 + z * 0.35, z * 1.9)) * 2.4
			h = maxf(0, r) * 13 + big * 6 + small * 0.8 + away * 8
			# a canyon in red rock, north to south of nothing but sand
			var mid := 420 + sin(x / 115.0) * 55 + sin(x / 47.0) * 14
			var d := absf(z - mid)
			var plateau := w(z, 260, 350) * 30
			plateau = floorf(plateau / 7.5) * 7.5 + w(fposmod(plateau, 7.5), 4.5, 7.5) * 7.5
			h = lerpf(h, plateau + small * 2.4, w(z, 250, 300))
			var wall := clampf((d - 17 - small * 9) / 34.0, 0, 1) * 4
			h -= (h + 9) * (1.0 - clampf((floorf(wall) + w(fposmod(wall, 1), 0.55, 1.0)) / 4.0, 0, 1)) * w(z, 280, 340)
		"bush":
			h = 6 + big * 13 + small * 4 + away * 14
			var up := w(-z, 270, 360) * 52
			var mid := -440 + sin(x / 130.0) * 60 + sin(x / 51.0) * 16
			var d := absf(z - mid)
			up = floorf(up / 13) * 13 + w(fposmod(up, 13), 9, 13) * 13
			h += up
			var wall := clampf((d - 22 - small * 12) / 40.0, 0, 1) * 3
			h -= (h + 1) * (1.0 - clampf((floorf(wall) + w(fposmod(wall, 1), 0.6, 1.0)) / 3.0, 0, 1)) * w(-z, 290, 350)
	return h

func peaks(x: float, z: float) -> float:
	var h := -100.0
	for p: Array in b.plan.get("peaks", []):
		var d := Vector2(x - p[0], z - p[1]).length() / float(p[3])
		d += n2.get_noise_2d(x * 0.8, z * 0.8) * 0.16
		if d < 1.6: h = maxf(h, float(p[2]) * (1.0 / (1.0 + pow(maxf(0, d) * 1.35, 3.4)) - 0.09) + n2.get_noise_2d(x * 2.0, z * 2.0) * 5)
	return h

## The bed of the sea or river; 100 where there is none.
func bed(x: float, z: float) -> float:
	if not b.plan.has("water"): return 100.0
	var q: Dictionary = b.plan["water"]
	if q["kind"] == "sea":
		var shore: float = q["x"] + n1.get_noise_2d(z * 1.3, 5) * 40 * w(absf(z), 210, 420)
		if b.id == "rio": return sea_level + clampf((x - shore) * 0.075, -14, 100)
		var far := clampf((-560 + n1.get_noise_2d(z * 1.5, 90) * 70 - x) * 0.12, -10, 100)
		return sea_level + maxf(clampf((x - shore) * 0.16 - 3 * (1 - w(absf(z), 190, 260)), -12, 100), far)
	var mid: float = q["x"] + sin(z / 210.0) * float(q["wave"])
	var east: float = mid + float(q["wide"])
	if b.id != "paris": east = lerpf(-108, east, w(absf(z), 215, 380))
	return sea_level + maxf(maxf((x - east) * 0.3, (mid - float(q["wide"]) - x) * 0.3), -6.0)

func shape() -> void:
	n1.seed = hash(b.id) & 0xffff
	n1.frequency = 0.0042
	n1.fractal_octaves = 3
	n2.seed = n1.seed + 7
	n2.frequency = 0.021
	n2.fractal_octaves = 3
	roads = []; pads = []; meshes = {}
	sea_level = -2.4 if b.plan.has("water") else -100.0
	line = PackedVector2Array()
	if b.plan.has("old"): line = PackedVector2Array([Vector2(-138.8, -178), Vector2(138.8, -178), Vector2(138.8, 178), Vector2(-138.8, 178)])
	else:
		for f: Array in b.faces:
			var sides: Array = f[0]
			if f[1] < 0 and not sides.all(func(s: RefCounted) -> bool: return s.open):
				for i in sides.size():
					if not sides[i].open or not sides[(i + 1) % sides.size()].open: line.append(b.far_corner(sides, i))
	# how high every street runs
	for l: Dictionary in b.links:
		var p: PackedVector2Array = b.line_of(l)
		var ys := PackedFloat32Array()
		ys.resize(p.size())
		if l.has("country"):
			for i in p.size(): ys[i] = maxf(ground_at(p[i].x, p[i].y), sea_level + 1.8)
			for k in 60:
				var was := ys.duplicate()
				for i in range(1, p.size() - 1): ys[i] = was[i] * 0.4 + (was[i - 1] + was[i + 1]) * 0.3
				ys[0] = 0; ys[-1] = 0
			for k in 3:
				for i in range(1, p.size()): ys[i] = clampf(ys[i], ys[i - 1] - 0.09 * p[i].distance_to(p[i - 1]), ys[i - 1] + 0.09 * p[i].distance_to(p[i - 1]))
				for i in range(p.size() - 2, -1, -1): ys[i] = clampf(ys[i], ys[i + 1] - 0.09 * p[i].distance_to(p[i + 1]), ys[i + 1] + 0.09 * p[i].distance_to(p[i + 1]))
				ys[0] = 0; ys[-1] = 0
		l["ys"] = ys
		if l["open"]:
			for i in p.size() - 1: roads.append([p[i], p[i + 1], ys[i], ys[i + 1]])
	pads.append_array(b.marks.level())
	# ground made level for houses along the country road
	for l: Dictionary in b.links:
		if not l.has("country"): continue
		var p: PackedVector2Array = b.line_of(l)
		var side := 1.0
		for i in range(4, p.size() - 4, 3):
			side = -side
			if b.rng.randf() < 0.35: continue
			var d := (p[i + 1] - p[i]).normalized()
			var o := Vector2(-d.y, d.x) * side
			var at := p[i] + o * 25.0
			if off(at) < 26 or at.x > 440 or near_road(at)[0] < 17: continue
			if bed(at.x, at.y) < 2: continue
			if b.marks.level().any(func(q: Array) -> bool: return at.distance_to(q[0]) < q[2] + 34): continue
			pads.append([at, l["ys"][i] + 0.1, 9.0, atan2(-o.x, -o.y)])
	heights.resize(N.x * N.y)
	woods.resize(N.x * N.y)
	for j in N.y:
		for i in N.x:
			var x := CORNER.x + i * CELL
			var z := CORNER.y + j * CELL
			var h := ground_at(x, z)
			var rd := near_road(Vector2(x, z))
			h = lerpf(rd[1] - 0.35, h, w(rd[0], 13, 40))
			for p: Array in pads:
				var d := Vector2(x, z).distance_to(p[0])
				if d < p[2] + 24: h = lerpf(p[1] - 0.12, h, w(d, p[2] + 5, p[2] + 24))
			if off(Vector2(x, z)) < -2: h = minf(h, -0.12)
			heights[j * N.x + i] = h
			var wood := n1.get_noise_2d(x * 1.7 + 400, z * 1.7) * 0.9 + 0.5
			if b.plan["relief"] in ["wooded", "peaks", "bush"]: wood += 0.25
			if b.plan["relief"] in ["dunes", "savanna"]: wood -= 0.2
			woods[j * N.x + i] = clampf(wood * w(off(Vector2(x, z)), 10, 60) * w(rd[0], 8, 22), 0, 1)

## The finished land, but for roads and house plots: flat at the town and at the airport, wet where there is water.
func ground_at(x: float, z: float) -> float:
	var p := Vector2(x, z)
	var h := natural(x, z)
	var o := off(p)
	h = lerpf(-0.1, h, w(o, 6, 120))
	var port := maxf(maxf(450 - x, x - 720), absf(z) - 500)
	h = lerpf(-0.1, h, w(port, 0, 90))
	var q := bed(x, z)
	if q < h:
		if q < 0: h = q
		else: h = minf(h, q * 1.6 + 0.2)
	h = maxf(h, peaks(x, z))
	# nothing high where planes come in
	var low := maxf(0.0, absf(z) - 500) * 0.045
	return minf(h, lerpf(low, maxf(h, low), smoothstep(60.0, 170.0, absf(x - 655)))) if absf(z) > 480 and h > 0 else h

## How far a point lies outside the town (less than 0 inside).
func off(p: Vector2) -> float:
	var best := 1e9
	for i in line.size():
		best = minf(best, p.distance_to(Geometry2D.get_closest_point_to_segment(p, line[i], line[(i + 1) % line.size()])))
	return -best if Geometry2D.is_point_in_polygon(p, line) else best

func near_road(p: Vector2) -> Array:
	var best := 1e9
	var y := 0.0
	for r: Array in roads:
		var a: Vector2 = r[0]
		if absf(a.x - p.x) > 90 or absf(a.y - p.y) > 90: continue
		var c := Geometry2D.get_closest_point_to_segment(p, a, r[1])
		var d := c.distance_to(p)
		if d < best:
			best = d
			y = lerpf(r[2], r[3], a.distance_to(c) / maxf(0.01, a.distance_to(r[1])))
	return [best, y]

func height(p: Vector2) -> float:
	var g := (p - CORNER) / CELL
	var i := clampi(int(g.x), 0, N.x - 2)
	var j := clampi(int(g.y), 0, N.y - 2)
	var u := clampf(g.x - i, 0, 1)
	var v := clampf(g.y - j, 0, 1)
	var a := heights[j * N.x + i]; var c := heights[j * N.x + i + 1]; var d := heights[(j + 1) * N.x + i]; var e := heights[(j + 1) * N.x + i + 1]
	if u + v < 1: return a + (c - a) * u + (d - a) * v
	return e + (d - e) * (1 - u) + (c - e) * (1 - v)

func steep(p: Vector2) -> float: return maxf(absf(height(p + Vector2(4, 0)) - height(p - Vector2(4, 0))), absf(height(p + Vector2(0, 4)) - height(p - Vector2(0, 4)))) / 8.0


# ---------------------------------------------------------------- meshes
func build() -> void:
	land_material()
	near_land()
	water()
	grow()
	for p: Array in pads:
		if p.size() < 4: continue
		b.front.cottage(Transform3D(Basis(Vector3.UP, p[3]), Vector3(p[0].x, p[1], p[0].y) + Basis(Vector3.UP, p[3]) * Vector3(0, 0, 4)))
	skyline()

func land_material() -> void:
	var g: Array = b.plan["ground"]
	var m := ShaderMaterial.new()
	m.shader = load("res://shaders/land.gdshader")
	for k: Array in [["low", b.tex(g[0])], ["low_n", b.tex(g[0] + "_n")], ["wood", b.tex(g[2])], ["rock", b.tex("rock")], ["noise", b.tex("noise")], ["shore", sea_level]]: m.set_shader_parameter(k[0], k[1])
	if g[2] == "sand": m.set_shader_parameter("green", 0.0)
	for k: Array in [["low_tint", g[1]], ["wood_tint", g[3]], ["rock_tint", b.plan["rock"]]]: m.set_shader_parameter(k[0], Color(k[1]).lightened(0.12))
	m.set_shader_parameter("gain", {"grass": 0.95, "sand": 1.0}.get(g[0], 0.95))
	m.resource_name = "land"
	b.mats["land"] = m

func normal(i: int, j: int) -> Vector3:
	var at := func(x: int, y: int) -> float: return heights[clampi(y, 0, N.y - 1) * N.x + clampi(x, 0, N.x - 1)]
	return Vector3(at.call(i - 1, j) - at.call(i + 1, j), 2 * CELL, at.call(i, j - 1) - at.call(i, j + 1)).normalized()

func mesh_of(v: PackedVector3Array, n: PackedVector3Array, c: PackedColorArray, ix: PackedInt32Array, name: String) -> void:
	var a := []
	a.resize(Mesh.ARRAY_MAX)
	var t := PackedFloat32Array()
	for k in v.size(): t.append_array([1, 0, 0, 1])
	a[Mesh.ARRAY_VERTEX] = v; a[Mesh.ARRAY_NORMAL] = n; a[Mesh.ARRAY_COLOR] = c; a[Mesh.ARRAY_INDEX] = ix; a[Mesh.ARRAY_TANGENT] = t
	var im := ImporterMesh.new()
	im.add_surface(Mesh.PRIMITIVE_TRIANGLES, a, [], {}, b.mats["land"], "land")
	if name.begins_with("Land"): im.generate_lods(25, 60, [])
	var mi := MeshInstance3D.new()
	mi.name = name
	mi.mesh = im.get_mesh()
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	b.add(b.town, mi)
	b.tris += ix.size() / 3

func near_land() -> void:
	var step := 40
	var inside := PackedByteArray()
	inside.resize(heights.size())
	for j in N.y:
		for i in N.x: inside[j * N.x + i] = 1 if off(CORNER + Vector2(i, j) * CELL) < -60.0 else 0       # it runs on a little under the edge of the town
	for cj in range(0, N.y - 1, step):
		for ci in range(0, N.x - 1, step):
			var v := PackedVector3Array(); var n := PackedVector3Array(); var c := PackedColorArray(); var ix := PackedInt32Array()
			var ex := mini(ci + step, N.x - 1)
			var ey := mini(cj + step, N.y - 1)
			for j in range(cj, ey + 1):
				for i in range(ci, ex + 1):
					v.append(Vector3(CORNER.x + i * CELL, heights[j * N.x + i], CORNER.y + j * CELL))
					n.append(normal(i, j))
					c.append(Color(woods[j * N.x + i], 0, 0))
			var wide := ex - ci + 1
			var f := PackedVector3Array()
			for j in range(cj, ey):
				for i in range(ci, ex):
					if inside[j * N.x + i] + inside[j * N.x + i + 1] + inside[(j + 1) * N.x + i] + inside[(j + 1) * N.x + i + 1] == 4: continue
					var o := (j - cj) * wide + i - ci
					for q: int in [o, o + 1, o + wide, o + 1, o + wide + 1, o + wide]:
						ix.append(q)
						f.append(v[q])
			if ix.is_empty(): continue
			mesh_of(v, n, c, ix, "Land%d_%d" % [ci, cj])
			var cs := CollisionShape3D.new()
			var s := ConcavePolygonShape3D.new()
			s.backface_collision = true
			s.set_faces(f)
			cs.shape = s
			b.add(b.solid, cs)

## Coarse land beyond the edge, seen from the air and on the horizon.
func far_land() -> void:
	var cell := 80.0
	var half := 45
	var at := func(i: int, j: int) -> Vector3:
		var x := 100.0 + i * cell
		var z := j * cell
		var h := natural(x, z) * 1.15
		var q := bed(x, z)
		if q < h: h = q if q < 0 else minf(h, q * 1.6 + 0.2)
		h = maxf(h, peaks(x, z))
		if x > -690 and x < 890 and absf(z) < 690: h -= 60
		elif x > -790 and x < 990 and absf(z) < 790: h -= 1.5
		return Vector3(x, h, z)
	var v := PackedVector3Array(); var n := PackedVector3Array(); var c := PackedColorArray(); var ix := PackedInt32Array()
	var wide := half * 2 + 1
	for j in range(-half, half + 1):
		for i in range(-half, half + 1):
			var p: Vector3 = at.call(i, j)
			v.append(p)
			n.append(Vector3((at.call(i - 1, j) as Vector3).y - (at.call(i + 1, j) as Vector3).y, 2 * cell, (at.call(i, j - 1) as Vector3).y - (at.call(i, j + 1) as Vector3).y).normalized() if maxf(absf(p.x - 100), absf(p.z)) > 950 else Vector3.UP)
			c.append(Color(clampf(n1.get_noise_2d(p.x * 1.7 + 400, p.z * 1.7) * 0.9 + (0.75 if b.plan["relief"] in ["wooded", "peaks", "bush"] else (0.5 if b.plan["relief"] == "downs" else 0.25)), 0, 1), 0, 0))
	for j in wide - 1:
		for i in wide - 1:
			var o := j * wide + i
			if v[o].x > -680 and v[o + 1].x < 880 and v[o].z > -680 and v[o + wide].z < 680: continue
			ix.append_array([o, o + 1, o + wide, o + 1, o + wide + 1, o + wide])
	mesh_of(v, n, c, ix, "FarLand")
	if b.plan.has("fuji"):
		b.xf = Transform3D(Basis(), Vector3(-2300, -30, -1500))
		var snow: Color = b.col("f2f4f6")
		var rock: Color = b.col("5f6f7c")
		var rings := [[0, 1500], [70, 1050], [170, 700], [310, 430], [430, 270], [560, 140], [640, 75], [650, 62]]
		for k in rings.size() - 1: b.turned("paint", Vector3.ZERO, [rings[k], rings[k + 1]], rock if k < 3 else (rock.lerp(snow, 0.55) if k == 3 else snow), 40)
		b.xf = Transform3D.IDENTITY
		b.finish("Fuji", null, 0, false)

func water() -> void:
	if sea_level < -50: return
	var mi := MeshInstance3D.new()
	mi.name = "Water"
	var p := PlaneMesh.new()
	p.size = Vector2(1544, 1352)          # the wide Earth has its own water beyond this
	p.subdivide_width = 12
	p.subdivide_depth = 12
	mi.mesh = p
	mi.position = Vector3(100, sea_level, 0)
	var m: ShaderMaterial = b.mats["water"]
	if b.plan["water"]["kind"] == "river":
		m.set_shader_parameter("deep", Color("1c2f2a"))
		m.set_shader_parameter("pale", Color("4d5f49") if b.id != "newyork" else Color("35544f"))
		m.set_shader_parameter("rough_sea", 0.55)
	mi.material_override = m
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	b.add(b.town, mi)
	b.spots["water"] = true


# ---------------------------------------------------------------- what grows
func grow() -> void:
	var r := RandomNumberGenerator.new()
	r.seed = 77
	var list: Array = b.plan["plants"]
	for p: Array in list:
		var near: Array[Transform3D] = []
		var tries := 0
		while near.size() < p[1] and tries < p[1] * 30:
			tries += 1
			var at := Vector2(r.randf_range(-660, 860), r.randf_range(-660, 660))
			if r.randf() < 0.6: at = at * 0.55 + Vector2(20, 0)
			var o := off(at)
			if o < 9 or (at.x > 470 and at.x < 735 and absf(at.y) < 490): continue
			var rd: float = near_road(at)[0]
			if rd < 9.5: continue
			var h := height(at)
			if h < sea_level + 1.4 or steep(at) > (0.75 if p[0] in ["jungle", "gum", "fir"] else 0.45): continue
			if h > 130: continue
			var g := (at - CORNER) / CELL
			var wood := woods[int(g.y) * N.x + int(g.x)]
			var lone: bool = p[0] in ["palm", "acacia", "scrub", "blossom"]
			if r.randf() > (0.35 + wood if lone else wood * 1.6 - 0.35): continue
			var near_pad := false
			for q: Array in pads: near_pad = near_pad or at.distance_to(q[0]) < q[2] + 2
			if near_pad: continue
			var s := r.randf_range(0.75, 1.35)
			if p[0] == "palm": s = r.randf_range(0.032, 0.048)
			near.append(Transform3D(Basis(Vector3.UP, r.randf() * TAU).scaled(Vector3(s, s * r.randf_range(0.9, 1.15), s)), Vector3(at.x, h - 0.1, at.y)))
			if o < 130 and p[0] != "scrub": b.post(Vector3(at.x, h, at.y), 0.28, 4)
		if near.is_empty(): continue
		if p[0] == "palm": b.many("Wild_palm", b.obj_mesh("res://plants/palm_straight.obj", b.shader_mat("leaves", "palm", {"sway": 0.22, "base": 5.0, "depth": 4.0})), near, 420)
		else:
			b.many("Wild_" + p[0], tree(p[0]), near, 95 if p[0] != "scrub" else 160)
			if p[0] != "scrub":
				b.many("Far_" + p[0], tree(p[0], true), near, 1100)
				b.town.get_child(-1).near = 95.0
	# grass and flowers where people drive and walk
	var tufts: Array[Transform3D] = []
	for q: Array in roads:
		var d: Vector2 = (q[1] - q[0]).normalized()
		var l: float = q[0].distance_to(q[1])
		var x := 0.0
		while x < l:
			for s: float in [-1.0, 1.0]:
				for k in 3:
					var at: Vector2 = q[0] + d * (x + r.randf() * 2) + Vector2(-d.y, d.x) * s * r.randf_range(7.0, 21.0)
					if off(at) < 1 or (at.x > 455 and absf(at.y) < 60) or near_road(at)[0] < 6.4: continue
					var h := height(at)
					if h < sea_level + 1 or (b.id == "cairo" and r.randf() < 0.75): continue
					var z := r.randf_range(0.5, 1.15)
					tufts.append(Transform3D(Basis(Vector3.UP, r.randf() * TAU).scaled(Vector3.ONE * z), Vector3(at.x, h - 0.04, at.y)))
			x += 2.6
	b.many("Tufts", tuft(), tufts, 62)
	if b.plan.get("hedges", false):
		var hedge: Array[Transform3D] = []
		for k in 22:
			var a := Vector2(r.randf_range(150, 430), r.randf_range(-480, 480)) if k % 2 == 0 else Vector2(r.randf_range(-560, 420), (1 if k % 4 == 1 else -1) * r.randf_range(210, 520))
			var d := Vector2.from_angle(0.35 + (k % 2) * PI / 2 + r.randf_range(-0.1, 0.1))
			for j in r.randi_range(35, 70):
				var at := a + d * j * 2.1
				if off(at) < 14 or near_road(at)[0] < 9 or at.x > 450 or height(at) < sea_level + 1.5: continue
				hedge.append(Transform3D(Basis(Vector3.UP, r.randf() * TAU).scaled(Vector3(1.1, r.randf_range(0.75, 1.0), 1.1)), Vector3(at.x, height(at) - 0.1, at.y)))
		b.many("Hedges", tree("scrub"), hedge, 330)

func tuft() -> Mesh:
	var v := PackedVector3Array(); var n := PackedVector3Array(); var t := PackedVector2Array(); var c := PackedColorArray(); var ix := PackedInt32Array()
	var tint: Color = Color(b.plan["tuft"]).lightened(0.35)
	for i in 3:
		var a := PI * i / 3
		var d := Vector3(cos(a), 0, sin(a)) * 0.5
		var q := Vector2(0, 0) if i < 2 else Vector2(0.5, 0)
		var o := v.size()
		v.append_array([-d, d, d + Vector3.UP, -d + Vector3.UP])
		n.append_array([Vector3.UP, Vector3.UP, Vector3.UP, Vector3.UP])
		t.append_array([q + Vector2(0.02, 0.49), q + Vector2(0.48, 0.49), q + Vector2(0.48, 0.01), q + Vector2(0.02, 0.01)])
		var low := tint * 0.6
		low.a = 1
		c.append_array([low, low, tint, tint])
		ix.append_array([o, o + 2, o + 1, o, o + 3, o + 2])
	var l := []
	l.resize(Mesh.ARRAY_MAX)
	l[Mesh.ARRAY_VERTEX] = v; l[Mesh.ARRAY_NORMAL] = n; l[Mesh.ARRAY_TEX_UV] = t; l[Mesh.ARRAY_COLOR] = c; l[Mesh.ARRAY_INDEX] = ix
	var im := ArrayMesh.new()
	im.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, l)
	im.surface_set_material(0, b.shader_mat("leaves", "tufts", {"sway": 0.08, "base": 0.1, "depth": 1.0}))
	return im

#             height, spread, bark, sheet, twigs, twig size, light, how flat
const KINDS := {
	"oak": [8.5, 3.6, "6b5a48", "leaves", 210, 0.95, "cdd3b4", 0.75], "round": [5.2, 2.0, "6b5a48", "leaves", 130, 0.75, "d8dcc0", 0.8],
	"fir": [11.0, 2.5, "5a4636", "fir", 120, 1.1, "c8d8c0", 0.0], "gum": [12.0, 3.4, "cfc3b0", "gum", 170, 0.95, "eef0dc", 0.6],
	"jungle": [11.0, 3.8, "5c5040", "jungle", 170, 1.35, "a9bd92", 0.7], "acacia": [5.6, 3.6, "5a4636", "leaves", 150, 0.75, "e8dca8", 0.16],
	"blossom": [5.2, 2.6, "4a3a34", "leaves", 190, 0.72, "blossom", 0.6], "scrub": [1.5, 0.95, "6b5a48", "leaves", 46, 0.62, "e0dcb8", 0.75],
	"birch": [9.5, 2.3, "d9d6cc", "leaves", 170, 0.72, "d2dea8", 1.15], "cypress": [9.0, 0.95, "5a4636", "leaves", 150, 0.6, "8fa386", 3.3],
	"low": [0.7, 0.85, "6b5a48", "leaves", 26, 0.5, "d8c08a", 0.4]}

func tree(kind: String, far := false) -> ArrayMesh:
	var key := kind + str(far)
	if meshes.has(key): return meshes[key]
	var r := RandomNumberGenerator.new()
	r.seed = hash(kind)
	var k: Array = KINDS[kind]
	var high: float = k[0]
	var wide: float = k[1]
	b.xf = Transform3D.IDENTITY
	var bark: Color = b.col(k[2])
	var crown := high * (0.66 if kind not in ["scrub", "low"] else 0.5) * (0.62 if kind == "cypress" else 1.0)
	var thick := high * 0.035
	if kind == "fir": b.turned("concrete", Vector3.ZERO, [[0, 0.24], [high * 0.95, 0.03]], bark, 5 if far else 8)
	elif kind not in ["scrub", "low"]:
		b.turned("concrete", Vector3.ZERO, [[0, thick * 1.5], [0.5, thick], [crown * 0.9, thick * 0.6]], bark, 4 if far else 9)
		if not far:
			for i in 8:
				var a := i * 2.4
				b.rod("concrete", Vector3(0, crown * (0.45 + i * 0.06), 0), Vector3(sin(a) * wide * 0.62, crown + r.randf_range(-0.1, 0.35) * wide * float(k[7]), cos(a) * wide * 0.62), thick * 0.35, bark)
	var im := ArrayMesh.new()
	if not b.surf.is_empty():
		var s: Dictionary = b.surf["concrete"]
		var arr := []
		arr.resize(Mesh.ARRAY_MAX)
		arr[Mesh.ARRAY_VERTEX] = s["v"]; arr[Mesh.ARRAY_NORMAL] = s["n"]; arr[Mesh.ARRAY_TEX_UV] = s["t"]; arr[Mesh.ARRAY_COLOR] = s["c"]; arr[Mesh.ARRAY_INDEX] = s["i"]
		var st := SurfaceTool.new()
		st.create_from_arrays(arr)
		st.generate_tangents()
		im.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, st.commit_to_arrays())
		im.surface_set_material(0, b.mats["concrete"])
	b.surf = {}
	var v := PackedVector3Array(); var n := PackedVector3Array(); var t := PackedVector2Array(); var c := PackedColorArray(); var ix := PackedInt32Array()
	var many: int = k[4] if not far else maxi(18, int(k[4] / 7))
	var size: float = k[5] * (1.0 if not far else 2.1)
	var pink := kind == "blossom"
	var tint := Color(1.0, 0.56, 0.7) if pink else Color(k[6])
	for i in many:
		var p: Vector3
		var turn: Basis
		var out: Vector3
		if kind == "fir":           # boughs in rings that shrink to the top, drooping
			var u := pow((i + 0.5) / many, 0.8)
			var a := i * 2.39996
			var rr := wide * (1.0 - u) + 0.12
			out = Vector3(sin(a), 0, cos(a))
			p = Vector3(0, high * (0.12 + 0.84 * u), 0) + out * rr * 0.5
			size = maxf(0.45, rr * (0.62 if not far else 0.95))
			turn = Basis(Vector3.UP, a) * Basis(Vector3.RIGHT, PI / 2 + 0.35 + r.randf_range(-0.1, 0.1))
			out = (out + Vector3.UP * 0.7).normalized()
		else:
			var dir := Vector3(r.randfn(), r.randfn(), r.randfn()).normalized()
			var rr := pow(r.randf(), 0.35)
			var flat: float = k[7]
			p = Vector3(0, crown + wide * flat * 0.45, 0) + dir * rr * Vector3(wide, wide * flat, wide)
			if kind in ["gum", "jungle"]:             # leaves in separate clumps
				var a := float(i % 6) * 2.4
				p = Vector3(sin(a) * wide * 0.55, crown + (i % 6) * 0.45 - 0.6, cos(a) * wide * 0.55) + dir * rr * Vector3(wide * 0.5, wide * 0.32, wide * 0.5)
			out = (p - Vector3(0, crown - wide * 0.3, 0)).normalized()
			turn = Basis(Vector3(r.randfn(), r.randfn(), r.randfn()).normalized(), r.randf() * TAU)
			if kind == "jungle": turn = Basis(Vector3.UP, r.randf() * TAU) * Basis(Vector3.RIGHT, r.randf_range(0.5, 2.0))
		var s := size * r.randf_range(0.8, 1.2) * 0.75
		var q := Vector2(0.5 * (r.randi() % 2), 0.5 * (r.randi() % 2))
		if k[3] == "leaves": q.x = 0.0 if r.randf() < 0.75 else 0.5
		var dark := clampf(0.5 + (p - Vector3(0, crown, 0)).length() / wide * 0.5, 0.45, 1.1)
		var cc := Color(tint.r * dark * 1.2, tint.g * dark * 1.2, tint.b * dark)
		var o := v.size()
		for e: Vector2 in [Vector2(-1, -1), Vector2(1, -1), Vector2(1, 1), Vector2(-1, 1)]:
			v.append(p + turn * Vector3(e.x, e.y, 0) * s)
			n.append(out)
			t.append(q + Vector2(e.x * 0.245 + 0.25, 0.25 - e.y * 0.245))
			c.append(cc)
		ix.append_array([o, o + 2, o + 1, o, o + 3, o + 2])
	var l := []
	l.resize(Mesh.ARRAY_MAX)
	l[Mesh.ARRAY_VERTEX] = v; l[Mesh.ARRAY_NORMAL] = n; l[Mesh.ARRAY_TEX_UV] = t; l[Mesh.ARRAY_COLOR] = c; l[Mesh.ARRAY_INDEX] = ix
	im.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, l)
	var m: ShaderMaterial = b.shader_mat("leaves", k[3], {"sway": 0.06 if not far else 0.0, "base": high * 0.4, "depth": high * 0.6})
	if pink: m.set_shader_parameter("grey", 1.0)
	im.surface_set_material(im.get_surface_count() - 1, m)
	meshes[key] = im
	return im


# ---------------------------------------------------------------- the edge
## The rest of the city, as far as you can see it.
func skyline() -> void:
	var f: Array = b.plan.get("far", [46, 9, 22] if b.id != "accra" else [60, 6, 26])
	var r := RandomNumberGenerator.new()
	r.seed = 5
	var spots: Array = []
	var tries := 0
	while spots.size() < f[0] and tries < 4000:
		tries += 1
		var a := r.randf() * TAU
		var d := r.randf_range(230, 470)
		var p := Vector2(cos(a) * d, sin(a) * d)
		if b.id == "newyork" and r.randf() < 0.45: p = Vector2(r.randf_range(-560, -400), r.randf_range(-420, 420))
		if b.id == "sydney" and r.randf() < 0.35: p = Vector2(r.randf_range(-680, -590), r.randf_range(-260, 260))
		var wd := r.randf_range(14, 26)
		if off(p) < 20 + wd or near_road(p)[0] < 16 + wd or (p.x > 250 and absf(p.y) < 520) or height(p) < 0 or steep(p) > 0.25: continue
		if b.id == "cairo" and (p.x < -150 or p.y > 230): continue
		if b.id in ["rio", "sydney"] and p.y < -240: continue
		var ok := true
		for q: Array in spots: ok = ok and p.distance_to(q[0]) > wd + q[1] + 4
		for q: Array in pads: ok = ok and p.distance_to(q[0]) > wd + q[2] + 6
		if ok: spots.append([p, wd])
	for q: Array in spots:
		var wd: float = q[1]
		var h := lerpf(f[1], f[2], pow(r.randf(), 2.0))
		var y := height(q[0]) - 3.0
		b.xf = Transform3D(Basis(Vector3.UP, r.randf_range(-0.25, 0.25)), Vector3(q[0].x, y, q[0].y))
		var m := "far%d" % (1 + r.randi() % 3)
		var c: Color = b.shade(b.col(b.look["paint"][b.look["walls"][0]][0]).lerp(Color.WHITE, 0.55), r.randf_range(0.75, 1.0))
		var tall := h + 3
		var turned: Transform3D = b.xf
		for part: Array in ([[1.0, 0.0, 1.0]] if tall < 45 else [[1.0, 0.0, 0.6], [0.78, 0.6, 0.85], [0.55, 0.85, 1.0]]):
			var u: float = wd * 0.5 * part[0]
			var y0: float = tall * part[1]
			var y1: float = tall * part[2]
			b.xf = turned
			for k in 4:
				b.quad(m, Vector3(-u, y0, u), Vector3(u, y0, u), Vector3(u, y1, u), Vector3(-u, y1, u), c, null, Rect2(0, 0, u / 12.0, (y1 - y0) / 24.0))
				b.xf.basis = b.xf.basis * Basis(Vector3.UP, PI / 2)
			b.quad("concrete", Vector3(-u, y1, u), Vector3(u, y1, u), Vector3(u, y1, -u), Vector3(-u, y1, -u), b.col("9a958a"))
		b.block_solid(Vector3(wd, tall, wd), turned * Transform3D(Basis(), Vector3(0, tall * 0.5, 0)))
		b.shade_boxes.append([Vector3(-wd * 0.5, 0, -wd * 0.5), Vector3(wd * 0.5, tall * 0.98, wd * 0.5), turned])
	# the suburbs: small houses with gardens between them
	var homes := 0
	tries = 0
	var walls: Array = b.look["paint"].values()
	while homes < 260 and tries < 5000:
		tries += 1
		var a := r.randf() * TAU
		var p := Vector2(cos(a), sin(a)) * r.randf_range(190, 560)
		if off(p) < 18 or near_road(p)[0] < 19 or (p.x > 420 and absf(p.y) < 540) or p.x < -670 or absf(p.y) > 660 or height(p) < 0.2 or steep(p) > 0.22: continue
		if b.id == "cairo" and (p.x < -150 or p.y > 230): continue
		var ok := true
		for q: Array in spots: ok = ok and p.distance_to(q[0]) > 11 + q[1]
		for q: Array in pads: ok = ok and p.distance_to(q[0]) > 15 + q[2]
		if not ok: continue
		spots.append([p, 9.0])
		homes += 1
		var u := r.randf_range(4, 7)
		var e := r.randf_range(4, 5.5)
		var h := r.randf_range(3.2, 6.8)
		b.xf = Transform3D(Basis(Vector3.UP, a + r.randf_range(-0.2, 0.2) + (r.randi() % 4) * PI / 2), Vector3(p.x, height(p) - 1.5, p.y))
		var w0: Array = walls[r.randi() % walls.size()]
		var c: Color = b.shade(b.col(w0[r.randi() % w0.size()]).lerp(Color.WHITE, 0.15), r.randf_range(0.8, 1.0))
		b.box("plaster", Vector3(-u, 0, -e), Vector3(u, h + 1.5, e), c, "b")
		for s: float in [-1.0, 1.0]:
			for k in 2:
				for up in (2 if h > 5 else 1):
					var x := (k * 2 - 1) * u * 0.5
					var y := 2.6 + up * 2.8
					if s > 0: b.quad("glass", Vector3(x - 0.6, y, e + 0.02), Vector3(x + 0.6, y, e + 0.02), Vector3(x + 0.6, y + 1.3, e + 0.02), Vector3(x - 0.6, y + 1.3, e + 0.02), b.col("1b2529"))
					else: b.quad("glass", Vector3(x + 0.6, y, -e - 0.02), Vector3(x - 0.6, y, -e - 0.02), Vector3(x - 0.6, y + 1.3, -e - 0.02), Vector3(x + 0.6, y + 1.3, -e - 0.02), b.col("1b2529"))
		if b.id != "cairo":
			var rc: Color = b.shade(b.col({"rio": "b5633d", "accra": "9a5a42", "tokyo": "3f4a52", "sydney": "a4553c", "paris": "9a6048"}.get(b.id, "5a5f66")), r.randf_range(0.8, 1.15))
			var y := h + 1.4
			var t := y + e * 0.75
			b.quad("slate", Vector3(-u - 0.3, y, e + 0.4), Vector3(u + 0.3, y, e + 0.4), Vector3(u + 0.3, t, 0), Vector3(-u - 0.3, t, 0), rc)
			b.quad("slate", Vector3(u + 0.3, y, -e - 0.4), Vector3(-u - 0.3, y, -e - 0.4), Vector3(-u - 0.3, t, 0), Vector3(u + 0.3, t, 0), rc)
			b.quad("plaster", Vector3(u, y, e), Vector3(u, y, -e), Vector3(u, t - 0.1, 0), Vector3(u, t - 0.1, 0), c)
			b.quad("plaster", Vector3(-u, y, -e), Vector3(-u, y, e), Vector3(-u, t - 0.1, 0), Vector3(-u, t - 0.1, 0), c)
		b.block_solid(Vector3(u * 2, h + 1.5, e * 2), b.xf * Transform3D(Basis(), Vector3(0, (h + 1.5) * 0.5, 0)))
		if absf(p.x) < 300: b.shade_boxes.append([Vector3(-u, 0, -e), Vector3(u, h + 1.4, e), b.xf])
	b.xf = Transform3D.IDENTITY
	b.finish("Skyline", null, 0, false)
	b.finish_shadows()

func edges() -> void:
	for e: Array in [[Vector3(-690, 100, 0), Vector3(4, 500, 1400)], [Vector3(890, 100, 0), Vector3(4, 500, 1400)], [Vector3(100, 100, -692), Vector3(1600, 500, 4)], [Vector3(100, 100, 692), Vector3(1600, 500, 4)]]:
		b.block_solid(e[1], Transform3D(Basis(), e[0]))
