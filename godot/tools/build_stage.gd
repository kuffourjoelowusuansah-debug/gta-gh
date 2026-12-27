extends "res://tools/build_city.gd"
## Builds what no street plan can make: the wooden jetty, the launch pad, the space station's surroundings and the Moon.
##   godot --headless --path . -s tools/build_stage.gd [-- jetty pad station moon]
## The station and the Moon are written as places, so that the game opens them like any town.

const N_MOON := 321
const CELL := 4.0
const HALF := 640.0

func v(x: float, y: float, z: float) -> Vector3: return Vector3(x, y, z)

func _initialize() -> void:
	var a := OS.get_cmdline_user_args()
	for p: String in (a if a.size() else PackedStringArray(["jetty", "jetty_low", "pad", "booster", "capsule", "station", "moon"])):
		id = p
		surf = {}; mats = {}; tris = 0; shade_boxes = []; spots = {}
		_start()
		id = "accra"
		more_materials()
		id = p
		mats["gold"] = plain(0.28, 0.85)
		mats["gold"].resource_name = "gold"
		call("_" + p)
		print("%s: %d triangles" % [p, tris])
	quit()

func save(path: String) -> void:
	var ps := PackedScene.new()
	ps.pack(town)
	print(path, " ", error_string(ResourceSaver.save(ps, path, ResourceSaver.FLAG_COMPRESS)))
	town.free()

func save_place(heights: PackedFloat32Array, n: int, cell: float, corner: Vector2) -> void:
	town.set_meta("plan", {"id": id, "nodes": PackedVector2Array(), "links": [], "hull": PackedVector2Array(), "walks": [], "spots": spots, "left": false, "medians": false,
		"heights": heights, "grid": Vector2i(n, n), "cell": cell, "corner": corner, "sea": -100.0, "gate": 0, "wild": true})
	var ps := PackedScene.new()
	ps.pack(town)
	var loose := "user://made-%s.scn" % id
	ResourceSaver.save(ps, loose)
	print("%s packed %.1f MB" % [id, load("res://scripts/places.gd").pack(loose, id) / 1048576.0])
	DirAccess.remove_absolute(loose)
	town.free()

## Weathered planks: from the shore at z = 0 down a ramp to a landing at z = 9…20. y = 0 is the landing.
func _jetty() -> void:
	_wharf(2.0, 20.0, "jetty")

func _jetty_low() -> void: _wharf(0.6, 34.0, "jetty_low")        # for flat beaches

func _wharf(up: float, long: float, file: String) -> void:
	var wood := ["8a7457", "7d684d", "967f60", "857052"]
	var y := func(z: float) -> float: return up if z < 1.5 else lerpf(up, 0.0, clampf((z - 1.5) / 7.5, 0, 1))
	var z := -3.0
	while z < long:
		var y0: float = y.call(z)
		var y1: float = y.call(z + 0.24)
		var c := shade(col(wood[rng.randi() % 4]), rng.randf_range(0.75, 1.1))
		quad("concrete", v(-1.25, y1, z + 0.24), v(1.25, y1, z + 0.24), v(1.25, y0, z), v(-1.25, y0, z), c)
		quad("concrete", v(-1.25, y1 - 0.07, z + 0.24), v(1.25, y1 - 0.07, z + 0.24), v(1.25, y1, z + 0.24), v(-1.25, y1, z + 0.24), shade(c, 0.6))
		for s: float in [-1.0, 1.0]:
			if s > 0: quad("concrete", v(1.25, y1 - 0.2, z + 0.24), v(1.25, y0 - 0.2, z), v(1.25, y0, z), v(1.25, y1, z + 0.24), shade(c, 0.7))
			else: quad("concrete", v(-1.25, y0 - 0.2, z), v(-1.25, y1 - 0.2, z + 0.24), v(-1.25, y1, z + 0.24), v(-1.25, y0, z), shade(c, 0.7))
		z += 0.265
	var posts := int((long + 0.5) / 2.9) + 1
	for k in posts:
		for s: float in [-1.0, 1.0]:
			var pz := -0.5 + k * 2.9
			var py: float = y.call(pz)
			turned("concrete", v(s * 1.34, 0, pz), [[-5.0, 0.13], [py + 1.0, 0.12], [py + 1.02, 0.0]], shade(col("6b573f"), rng.randf_range(0.8, 1.1)), 9)
			if k < posts - 1:
				var qy: float = y.call(pz + 2.9)
				for h: float in [0.5, 0.92]: rod("concrete", v(s * 1.34, py + h, pz), v(s * 1.34, qy + h, pz + 2.9), 0.02, col("cfc4a8"))
	for e: Array in [[1.34, long - 8.0], [1.34, long - 3.0]]:       # bollards and rubber rings for the boat
		turned("metal", v(e[0] - 0.35, 0, e[1]), [[0, 0.09], [0.22, 0.07], [0.24, 0.13], [0.32, 0.13], [0.33, 0]], col("2b3034"), 10)
	finish("Wood")
	block_solid(v(2.6, 0.4, 4.6), Transform3D(Basis(), v(0, up - 0.2, -0.8)))
	block_solid(v(2.6, 0.4, 7.9), Transform3D(Basis(Vector3.RIGHT, atan2(up, 7.5)), v(0, up * 0.5 - 0.19, 5.25)))
	block_solid(v(2.6, 0.4, long - 8.6), Transform3D(Basis(), v(0, -0.2, 8.9 + (long - 8.6) / 2)))
	save("res://space/%s.scn" % file)

## The pad stands on flat ground; the rocket stands at 0, 1.2, 0. The tower is on its -x side.
func _pad() -> void:
	var grey := col("a9a69d")
	turned("concrete", Vector3.ZERO, [[-0.3, 17.0], [0.9, 16.0], [1.2, 15.6]], grey, 40)
	for i in 40:
		var a := TAU * i / 40
		var b := TAU * (i + 1) / 40
		quad("concrete", v(0, 1.2, 0), v(sin(a) * 15.6, 1.2, cos(a) * 15.6), v(sin(b) * 15.6, 1.2, cos(b) * 15.6), v(0, 1.2, 0), grey)
		if i % 2 == 0: quad("paint", v(sin(a) * 14.6, 1.225, cos(a) * 14.6), v(sin(a) * 15.3, 1.225, cos(a) * 15.3), v(sin(b) * 15.3, 1.225, cos(b) * 15.3), v(sin(b) * 14.6, 1.225, cos(b) * 14.6), col("f5c518"))
		quad("paint", v(sin(a) * 3.3, 1.22, cos(a) * 3.3), v(sin(a) * 5.6, 1.22, cos(a) * 5.6), v(sin(b) * 5.6, 1.22, cos(b) * 5.6), v(sin(b) * 3.3, 1.22, cos(b) * 3.3), col("4a4742"))
	for k in 40: block_solid(v(4.0, 1.5, 11.0), Transform3D(Basis(Vector3.UP, TAU * k / 40), v(0, 0.45, 0) + Basis(Vector3.UP, TAU * k / 40).z * 10.0)) if k % 2 == 0 else null
	block_solid(v(12, 1.5, 12), Transform3D(Basis(), v(0, 0.45, 0)))
	for k in 4:                                    # steps up on four sides
		xf = Transform3D(Basis(Vector3.UP, PI / 2 * k), Vector3.ZERO)
		for i in 5: box("concrete", v(-1.6, -0.2, 15.2 + i * 0.42), v(1.6, 1.0 - i * 0.2, 15.7 + i * 0.42), shade(grey, 0.95 - i * 0.03), "b")
		xf = Transform3D.IDENTITY
		block_solid(v(3.2, 0.3, 3.1), Transform3D(Basis(Vector3.UP, PI / 2 * k), Vector3.ZERO) * Transform3D(Basis(Vector3.RIGHT, 0.46), v(0, 0.42, 16.6)))
	finish("Pad")
	# service tower: a lattice with floors, a lift shaft and an arm to the hatch
	var red := col("c4432f")
	var at := v(-7.6, 1.2, 0)
	var H := 46.0
	for sx: float in [-1.0, 1.0]:
		for sz: float in [-1.0, 1.0]: box("metal", at + v(sx * 2.0 - 0.14, 0, sz * 2.0 - 0.14), at + v(sx * 2.0 + 0.14, H, sz * 2.0 + 0.14), red, "b")
	for f in 15:
		var y := f * 3.0
		for s: float in [-1.0, 1.0]:
			rod("metal", at + v(-2, y, s * 2), at + v(2, y + 3, s * 2), 0.06, red)
			rod("metal", at + v(2, y, s * 2), at + v(-2, y + 3, s * 2), 0.06, red)
			rod("metal", at + v(s * 2, y, -2), at + v(s * 2, y + 3, 2), 0.06, red)
			rod("metal", at + v(s * 2, y, 2), at + v(s * 2, y + 3, -2), 0.06, red)
			box("metal", at + v(-2.1, y + 2.9, s * 2 - 0.08), at + v(2.1, y + 3.06, s * 2 + 0.08), red, "")
			box("metal", at + v(s * 2 - 0.08, y + 2.9, -2.1), at + v(s * 2 + 0.08, y + 3.06, 2.1), red, "")
		box("concrete", at + v(-2, y + 2.92, -2), at + v(2, y + 3.0, 2), col("6d7072"), "")
		box("lamp", at + v(1.9, y + 2.6, -0.4), at + v(2.02, y + 2.75, 0.4), col("fff2cf"), "")
	box("paint", at + v(-1.9, 0, -0.9), at + v(-0.4, H, 0.9), col("dcdad2"), "b")
	for e: Array in [[38.2, 1.6, "f0eee8"], [18.0, 0.7, "5c666b"]]:       # the arms: a covered one for people, a thin one for the hoses
		var y: float = e[0]
		var w: float = e[1]
		box("paint", at + v(1.9, y, -w * 0.5), at + v(5.4, y + (2.2 if w > 1 else 0.5), w * 0.5), col(e[2]), "")
		if w > 1:
			for x: float in [2.6, 3.8]: box("glass", at + v(x, y + 0.9, -w * 0.5 - 0.02), at + v(x + 0.7, y + 1.7, w * 0.5 + 0.02), col("22343c"), "lrbt")
	rod("metal", at + v(0, H, 0), at + v(0, H + 9, 0), 0.09, col("d8d6ce"))
	box("lamp", at + v(-0.15, H + 9, -0.15), at + v(0.15, H + 9.3, 0.15), col("ff4030"), "")
	block_solid(v(4.4, H, 4.4), Transform3D(Basis(), at + v(0, H * 0.5, 0)))
	finish("Gantry")
	# tanks, a low bunker and lightning masts round the field
	for k in 2:
		var p := v(-26, 0, -9 + k * 18)
		turned("paint", p, [[0, 0.4], [0.7, 3.0], [2.2, 4.2], [4.4, 4.9], [6.6, 4.2], [8.1, 3.0], [9.0, 0.0]], col("f0eee8"), 28)
		for i in 6: rod("metal", p + Basis(Vector3.UP, TAU * i / 6) * v(0, 0, 4.4), p + Basis(Vector3.UP, TAU * i / 6) * v(0, 3.4, 4.5), 0.14, col("8d9499"))
		rod("metal", p + v(4, 0.6, 0), v(-12, 0.6, p.z * 0.3), 0.16, col("b9bcbc"))
		block_solid(v(8.4, 9, 8.4), Transform3D(Basis(), p + v(0, 4.5, 0)))
	box("concrete", v(-32, 0, 24), v(-18, 3.4, 32), col("b5b1a6"), "b")
	box("glass", v(-30.5, 1.5, 23.96), v(-19.5, 2.3, 24.02), col("1c2a30"), "lrbt")
	block_solid(v(14, 3.4, 8), Transform3D(Basis(), v(-25, 1.7, 28)))
	for p: Vector3 in [v(-21, 0, -21), v(17, 0, 22), v(17, 0, -22)]:
		for i in 14:
			var y := i * 4.0
			var r0 := 0.9 - i * 0.055
			var r1 := 0.9 - (i + 1) * 0.055
			for k in 3:
				var d0 := Basis(Vector3.UP, TAU * k / 3) * Vector3.FORWARD
				var d1 := Basis(Vector3.UP, TAU * (k + 1) / 3) * Vector3.FORWARD
				rod("metal", p + d0 * r0 + v(0, y, 0), p + d0 * r1 + v(0, y + 4, 0), 0.05, col("e8e6df"))
				rod("metal", p + d0 * r0 + v(0, y, 0), p + d1 * r1 + v(0, y + 4, 0), 0.03, col("c4432f"))
		post(p, 0.9, 6)
	finish("Field")
	shade_boxes.append([at + v(-2, 0, -2), at + v(2, H, 2), Transform3D.IDENTITY])
	finish_shadows()
	save("res://space/pad.scn")

## The space station from outside gets its solar wings; the cabin is inside its modules.
func _station() -> void:
	for f: String in ["iss_out", "iss_in"]:
		var s: Node3D = load("res://space/%s.scn" % f).instantiate()
		s.name = "Outside" if f == "iss_out" else "Inside"
		for c in s.get_children():
			if c is MeshInstance3D and c.mesh.get_aabb().size.length() < 0.01:
				s.remove_child(c)
				c.free()
		town.add_child(s)
		s.owner = town
		for c in s.get_children(): c.owner = town
		s.scene_file_path = ""
	var at: Array[Transform3D] = []
	for sx: float in [-1.0, 1.0]:
		at.append(Transform3D(Basis.from_scale(v(12, 1, 3.2)), v(sx * 9.6, 1.45, -37.2)))
		for x0: float in [35.0, 49.5]:
			var tilt := sx * 0.42
			for sz: float in [-1.0, 1.0]:
				for o: float in [-2.85, 2.85]:
					at.append(Transform3D(Basis(Vector3.BACK, tilt) * Basis.from_scale(v(4.6, 1, 33)), v(sx * x0 + o * cos(tilt), 6.4 + o * sin(tilt), -3.6 + sz * 20.4)))
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for t in at:
		var w := t.basis.x.length()
		var l := t.basis.z.length()
		for c: Vector2 in [Vector2(0, 0), Vector2(1, 0), Vector2(1, 1), Vector2(0, 0), Vector2(1, 1), Vector2(0, 1)]:
			st.set_normal(t.basis.y.normalized())
			st.set_uv(Vector2(c.x * w, c.y * l))
			st.add_vertex(t * v(c.x - 0.5, 0, c.y - 0.5))
	st.index()
	var skin := ShaderMaterial.new()
	skin.shader = load("res://shaders/cells.gdshader")
	st.set_material(skin)
	var g := MeshInstance3D.new()
	g.name = "Wings"
	g.mesh = st.commit()
	add(town, g)
	spots = {"sights": []}
	var h := PackedFloat32Array()
	h.resize(4)
	h.fill(-900.0)
	save_place(h, 2, 4000.0, Vector2(-2000, -2000))

# ---------------------------------------------------------------- the Moon
var craters: Array = []        # [x, z, radius, deep]
var flats: Array = [[0.0, 0.0, 46.0], [78.0, 66.0, 22.0], [330.0, -270.0, 60.0], [-300.0, 180.0, 26.0]]
var m1 := FastNoiseLite.new()
var m2 := FastNoiseLite.new()

func rough(x: float, z: float) -> float:
	var y := m1.get_noise_2d(x, z) * 13.0 + m2.get_noise_2d(x, z) * 1.5
	var out := maxf(absf(x), absf(z))
	y += pow(clampf((Vector2(x, z).length() - 470) / 260.0, 0, 2.2), 1.5) * (52.0 + 40.0 * m1.get_noise_2d(x * 0.6 + 900, z * 0.6))      # hills all round
	for c: Array in craters:
		var d := Vector2(x - c[0], z - c[1]).length() / float(c[2])
		if d > 1.9: continue
		var r: float = c[2]
		var bowl := (pow(d, 2.0) - 1.0) * r * float(c[3]) if d < 1.0 else 0.0
		var rim := r * 0.075 * exp(-pow((d - 1.0) / 0.24, 2.0))
		y += bowl + rim
	return y

func high(x: float, z: float) -> float:
	var y := rough(x, z)
	for f: Array in flats:
		var d := Vector2(x - f[0], z - f[1]).length()
		if d < f[2] * 1.9: y = lerpf(float(f[3]), y, smoothstep(float(f[2]) * 0.9, float(f[2]) * 1.9, d))
	return y

func _moon() -> void:
	m1.seed = 5; m1.frequency = 0.0034; m1.fractal_octaves = 4
	m2.seed = 9; m2.frequency = 0.035; m2.fractal_octaves = 3
	rng.seed = 21
	craters = [[-150.0, -150.0, 95.0, 0.2], [210.0, 60.0, 62.0, 0.24], [60.0, -330.0, 80.0, 0.22], [-330.0, -30.0, 55.0, 0.25], [120.0, 330.0, 90.0, 0.2]]
	for i in 210:
		var r := 3.5 + pow(rng.randf(), 3.0) * 34.0
		var p := Vector2(rng.randf_range(-600, 600), rng.randf_range(-600, 600))
		if flats.any(func(f: Array) -> bool: return Vector2(f[0], f[1]).distance_to(p) < f[2] + r * 1.5): continue
		craters.append([p.x, p.y, r, rng.randf_range(0.17, 0.3)])
	for f: Array in flats: f.append(rough(f[0], f[1]) * 0.6)
	var h := PackedFloat32Array()
	h.resize(N_MOON * N_MOON)
	for j in N_MOON:
		for i in N_MOON: h[j * N_MOON + i] = high(-HALF + i * CELL, -HALF + j * CELL)
	var mat := ShaderMaterial.new()
	mat.shader = load("res://shaders/moon.gdshader")
	for k: String in ["sand", "sand_n", "rock", "noise"]: mat.set_shader_parameter(k, tex(k))
	var nrm := func(i: int, j: int) -> Vector3:
		var a := h[j * N_MOON + mini(i + 1, N_MOON - 1)] - h[j * N_MOON + maxi(i - 1, 0)]
		var b := h[mini(j + 1, N_MOON - 1) * N_MOON + i] - h[maxi(j - 1, 0) * N_MOON + i]
		return v(-a, CELL * 2, -b).normalized()
	var step := 40
	for cj in 8:
		for ci in 8:
			var vs := PackedVector3Array(); var ns := PackedVector3Array(); var cs := PackedColorArray(); var ix := PackedInt32Array(); var ts := PackedFloat32Array(); var uv := PackedVector2Array()
			for j in step + 1:
				for i in step + 1:
					var gi := ci * step + i
					var gj := cj * step + j
					var p := v(-HALF + gi * CELL, h[gj * N_MOON + gi], -HALF + gj * CELL)
					vs.append(p); ns.append(nrm.call(gi, gj)); uv.append(Vector2(p.x, p.z)); ts.append_array([1, 0, 0, 1])
					var bright := 0.5
					for c: Array in craters:
						var d: float = Vector2(p.x - c[0], p.z - c[1]).length() / float(c[2])
						if d < 1.5: bright += 0.35 * exp(-pow((d - 1.0) / 0.2, 2.0)) - (0.14 if d < 0.8 else 0.0)
					cs.append(Color(clampf(bright, 0, 1), 0, 0))
			for j in step:
				for i in step:
					var o := j * (step + 1) + i
					ix.append_array([o, o + 1, o + step + 1, o + 1, o + step + 2, o + step + 1])
			_sheet("Land%d_%d" % [ci, cj], vs, ns, cs, ix, ts, uv, mat)
	# far hills, falling away with the curve of a small world
	var vs := PackedVector3Array(); var ns := PackedVector3Array(); var cs := PackedColorArray(); var ix := PackedInt32Array(); var ts := PackedFloat32Array(); var uv := PackedVector2Array()
	var rings := [1.0, 1.06, 1.2, 1.45, 1.9, 2.6, 3.6, 5.0]
	var far := func(k: int, r: float) -> Vector3:
		var q := k % 160
		var e: Vector2 = [Vector2(-HALF + q % 40 * 32.0, -HALF), Vector2(HALF, -HALF + q % 40 * 32.0), Vector2(HALF - q % 40 * 32.0, HALF), Vector2(-HALF, HALF - q % 40 * 32.0)][q / 40]
		var s: float = rings[int(r)]
		var o := e * s
		var y := high(e.x, e.y) if r == 0 else (rough(o.x, o.y) * lerpf(1.0, 0.6, (s - 1) / 4) - 30.0 * (s - 1.0) - 26.0 * pow(s - 1.0, 2.0))
		return v(o.x, y, o.y)
	for r in rings.size():
		for k in 161:
			var p: Vector3 = far.call(k, r)
			var a: Vector3 = far.call((k + 1) % 160, r)
			var b: Vector3 = far.call(k, mini(r + 1, rings.size() - 1))
			vs.append(p); uv.append(Vector2(p.x, p.z)); ts.append_array([1, 0, 0, 1]); cs.append(Color(0.5, 0, 0))
			var n := (a - p).cross(b - p)
			if r == rings.size() - 1 or n.length() < 0.01: n = Vector3.UP
			ns.append((n * signf(n.y)).normalized())
			if r < rings.size() - 1 and k < 160:
				var o := r * 161 + k
				ix.append_array([o, o + 161, o + 1, o + 1, o + 161, o + 162])
	_sheet("Far", vs, ns, cs, ix, ts, uv, mat)
	var hm := HeightMapShape3D.new()
	hm.map_width = N_MOON
	hm.map_depth = N_MOON
	var sc := h.duplicate()
	for i in sc.size(): sc[i] /= CELL
	hm.map_data = sc
	var cs2 := CollisionShape3D.new()
	cs2.shape = hm
	cs2.scale = Vector3.ONE * CELL
	add(solid, cs2)
	stones(h, mat)
	home_base(flats[0][3])
	landing(v(78, flats[1][3], 66))
	crane_base(v(330, flats[2][3], -270))
	first_flag(v(-300, flats[3][3], 180))
	spots["sights"] = [["Moon base", v(0, flats[0][3], 0), 20.0], ["First landing place", v(-300, flats[3][3], 180), 16.0], ["Great crater", v(-150, 0, -150), 60.0], ["Crane's base", v(330, flats[2][3], -270), 40.0]]
	spots["rocket"] = v(78, flats[1][3] + 0.35, 66)
	spots["home"] = v(20, flats[0][3], 12)
	save_place(h, N_MOON, CELL, Vector2(-HALF, -HALF))

func _sheet(n: String, vs: PackedVector3Array, ns: PackedVector3Array, cs: PackedColorArray, ix: PackedInt32Array, ts: PackedFloat32Array, uv: PackedVector2Array, mat: Material) -> void:
	var a := []
	a.resize(Mesh.ARRAY_MAX)
	a[Mesh.ARRAY_VERTEX] = vs; a[Mesh.ARRAY_NORMAL] = ns; a[Mesh.ARRAY_COLOR] = cs; a[Mesh.ARRAY_INDEX] = ix; a[Mesh.ARRAY_TANGENT] = ts; a[Mesh.ARRAY_TEX_UV] = uv
	var m := ArrayMesh.new()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
	m.surface_set_material(0, mat)
	tris += ix.size() / 3
	var mi := MeshInstance3D.new()
	mi.name = n
	mi.mesh = m
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF if n == "Far" else GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	add(town, mi)

func _stone(sd: int) -> ArrayMesh:
	var n := FastNoiseLite.new()
	n.seed = sd; n.frequency = 0.9
	var s := SphereMesh.new()
	s.radius = 1; s.height = 2; s.radial_segments = 14; s.rings = 8
	var st := SurfaceTool.new()
	st.create_from(s, 0)
	var a := st.commit_to_arrays()
	var vs: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
	for i in vs.size(): vs[i] = vs[i] * v(1.1, 0.7, 0.9) * (1.0 + n.get_noise_3dv(vs[i]) * 0.75)
	a[Mesh.ARRAY_VERTEX] = vs
	var cs := PackedColorArray()
	cs.resize(vs.size())
	cs.fill(Color(0.45, 0, 0))
	a[Mesh.ARRAY_COLOR] = cs
	var m := ArrayMesh.new()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
	st = SurfaceTool.new()
	st.create_from(m, 0)
	st.generate_normals()
	st.generate_tangents()
	return st.commit()

func stones(h: PackedFloat32Array, mat: Material) -> void:
	for k in 3:
		var at: Array[Transform3D] = []
		for i in [420, 420, 90][k]:
			var x := rng.randf_range(-560, 560)
			var z := rng.randf_range(-560, 560)
			if flats.any(func(f: Array) -> bool: return Vector2(f[0], f[1]).distance_to(Vector2(x, z)) < f[2] * 1.05): continue
			var s: float = [rng.randf_range(0.12, 0.5), rng.randf_range(0.2, 0.9), rng.randf_range(1.2, 3.6)][k]
			var g := Vector2(x + HALF, z + HALF) / CELL
			var y := h[int(g.y + 0.5) * N_MOON + int(g.x + 0.5)]
			at.append(Transform3D(Basis.from_euler(v(rng.randf_range(-0.3, 0.3), rng.randf() * TAU, rng.randf_range(-0.3, 0.3))).scaled(Vector3.ONE * s), v(x, y + s * 0.1, z)))
			if k == 2: block_solid(v(1.6, 1.0, 1.4) * s, Transform3D(Basis(Vector3.UP, 0.0), v(x, y + s * 0.2, z)))
		var m := _stone(k + 3)
		m.surface_set_material(0, mat)
		many("Stones%d" % k, m, at, 260 if k < 2 else 0)

## A dome with ribs and round windows.
func dome(at: Vector3, r: float, c: String, door := 0.0) -> void:
	turned("paint", at, [[-0.6, r * 1.02], [0.5, r * 1.02], [0.9, r * 0.98]], col("6d7276"), 32)
	var rings: Array = []
	for i in 9: rings.append([0.9 + sin(PI / 2 * i / 8) * r * 0.72, cos(PI / 2 * i / 8) * r * 0.98])
	turned("paint", at, rings, col(c), 32)
	for k in 8:
		var b := Basis(Vector3.UP, TAU * k / 8 + 0.2)
		for i in 8:
			var a0 := PI / 2 * i / 8
			var a1 := PI / 2 * (i + 1) / 8
			rod("metal", at + b * v(0, 0.9 + sin(a0) * r * 0.725, cos(a0) * r * 0.99), at + b * v(0, 0.9 + sin(a1) * r * 0.725, cos(a1) * r * 0.99), 0.07, col("b9bcbc"))
		if k % 2 == 0:
			var o := at + Basis(Vector3.UP, TAU * k / 8 + 0.6) * v(0, 2.0, r * 0.93)
			xf = Transform3D(Basis(Vector3.UP, TAU * k / 8 + 0.6) * Basis(Vector3.RIGHT, PI / 2 - 0.18), o)
			turned("gold", Vector3.ZERO, [[-0.1, 0.62], [0.16, 0.6], [0.16, 0.48]], col("c79a48"), 18)
			turned("lamp", Vector3.ZERO, [[0.1, 0.48], [0.1, 0.0]], col("ffe3ae"), 18)
			xf = Transform3D.IDENTITY
	# the airlock
	xf = Transform3D(Basis(Vector3.UP, door), at)
	for i in 14:
		var a0 := PI * i / 14
		var a1 := PI * (i + 1) / 14
		quad("paint", v(cos(a0) * 1.5, 0.1 + sin(a0) * 2.6, r + 2.6), v(cos(a0) * 1.5, 0.1 + sin(a0) * 2.6, r - 1.5), v(cos(a1) * 1.5, 0.1 + sin(a1) * 2.6, r - 1.5), v(cos(a1) * 1.5, 0.1 + sin(a1) * 2.6, r + 2.6), col("d8d6ce"))
		quad("paint", v(0, 0.1, r + 2.5), v(cos(a0) * 1.5, 0.1 + sin(a0) * 2.6, r + 2.5), v(cos(a1) * 1.5, 0.1 + sin(a1) * 2.6, r + 2.5), v(0, 0.1, r + 2.5), col("5c666b"))
	box("paint", v(-0.6, 0.15, r + 2.45), v(0.6, 2.15, r + 2.58), col("d9762b"), "b")
	box("lamp", v(-0.35, 1.45, r + 2.58), v(0.35, 1.85, r + 2.6), col("ffe3ae"), "")
	box("concrete", v(-1.6, -0.3, r + 2.4), v(1.6, 0.12, r + 4.0), col("8d8f8e"), "b")
	xf = Transform3D.IDENTITY
	for k in 6: block_solid(v(r * 1.1, r * 0.8, r * 1.72), Transform3D(Basis(Vector3.UP, PI * k / 6), at + v(0, r * 0.4, 0)))
	block_solid(v(3, 2.7, 3.6), Transform3D(Basis(Vector3.UP, door), at + Basis(Vector3.UP, door) * v(0, 1.35, r + 0.8)))

func tunnel(a: Vector3, b: Vector3) -> void:
	var d := (b - a)
	xf = Transform3D(Basis(Vector3.UP, atan2(d.x, d.z)), a)
	var l := d.length()
	for i in 12:
		var a0 := PI * i / 12
		var a1 := PI * (i + 1) / 12
		quad("paint", v(cos(a0) * 1.3, sin(a0) * 2.3, l), v(cos(a0) * 1.3, sin(a0) * 2.3, 0), v(cos(a1) * 1.3, sin(a1) * 2.3, 0), v(cos(a1) * 1.3, sin(a1) * 2.3, l), col("cfcdc6"))
		for z in range(1, int(l / 2)): quad("metal", v(cos(a0) * 1.36, sin(a0) * 2.36, z * 2 + 0.12), v(cos(a0) * 1.36, sin(a0) * 2.36, z * 2 - 0.12), v(cos(a1) * 1.36, sin(a1) * 2.36, z * 2 - 0.12), v(cos(a1) * 1.36, sin(a1) * 2.36, z * 2 + 0.12), col("8d9499"))
	block_solid(v(2.6, 2.3, l), xf * Transform3D(Basis(), v(0, 1.15, l * 0.5)))
	xf = Transform3D.IDENTITY

func panels(at: Vector3, rows: int, cols: int) -> void:
	for r in rows:
		for c in cols:
			var o := at + v(c * 5.4, 0, r * 5.0)
			xf = Transform3D(Basis(Vector3.RIGHT, 0.7), o + v(0, 1.7, 0))
			box("metal", v(-2.4, -0.06, -1.5), v(2.4, 0.0, 1.5), col("b9bcbc"), "")
			for i in 6:
				for j in 4: box("glass", v(-2.32 + i * 0.78, 0.0, -1.43 + j * 0.73), v(-1.62 + i * 0.78, 0.015, -0.77 + j * 0.73), shade(col("16325c"), rng.randf_range(0.8, 1.2)), "b")
			xf = Transform3D.IDENTITY
			for s: float in [-1.6, 1.6]: rod("metal", o + v(s, -0.2, 0), o + v(s, 1.7, 0), 0.07, col("8d9499"))
			block_solid(v(4.6, 1.8, 2.0), Transform3D(Basis(), o + v(0, 1.0, 0)))

func dish(at: Vector3, r: float, lean: float, c := "eceae4") -> void:
	turned("metal", at, [[0, r * 0.32], [r * 0.9, r * 0.14]], col("8d9499"), 12)
	xf = Transform3D(Basis(Vector3.UP, 0.8) * Basis(Vector3.RIGHT, lean), at + v(0, r * 1.0, 0))
	var rings: Array = []
	for i in 9: rings.append([pow(i / 8.0, 2.0) * r * 0.42, i / 8.0 * r])
	turned("paint", Vector3.ZERO, rings, shade(col(c), 0.7), 32)
	rings.reverse()
	turned("paint", v(0, 0.05, 0), rings, col(c), 32)
	for k in 3: rod("metal", Basis(Vector3.UP, TAU * k / 3) * v(0, r * 0.4, r * 0.95), v(0, r * 0.85, 0), 0.05, col("b9bcbc"))
	turned("metal", v(0, r * 0.75, 0), [[0, 0.1], [r * 0.12, r * 0.09], [r * 0.2, 0]], col("5c666b"), 10)
	xf = Transform3D.IDENTITY
	block_solid(v(r * 0.7, r * 1.6, r * 0.7), Transform3D(Basis(), at + v(0, r * 0.8, 0)))

func home_base(y: float) -> void:
	dome(v(0, y, 0), 9.0, "efede6", PI / 2)
	dome(v(-22, y, 14), 6.5, "e4e2da", PI / 2)
	dome(v(-18, y, -18), 6.5, "e9e7e0", 1.2)
	tunnel(v(-6.5, y, 4), v(-17, y, 11))
	tunnel(v(-5.5, y, -6), v(-14, y, -14))
	finish("Domes")
	# a glass house with green rows
	var g := v(2, y, -26)
	for k in 5: box("paint", g + v(-3.4 + k * 1.5, 0, -5.6), g + v(-2.6 + k * 1.5, 0.7, 5.6), col("6b573f"), "b")
	for k in 90: turned("paint", g + v(-3.0 + (k % 5) * 1.5 + rng.randf_range(-0.2, 0.2), 0.68, rng.randf_range(-5.4, 5.4)), [[0, 0.03], [0.25, 0.24], [0.5, 0.0]], shade(col("4d8c3a"), rng.randf_range(0.6, 1.2)), 5)
	finish("Garden")
	for i in 14:
		var a0 := PI * i / 14
		var a1 := PI * (i + 1) / 14
		for s: float in [0.0, 1.0]:
			var p := [g + v(cos(a0) * 4.6, sin(a0) * 3.6, 6), g + v(cos(a0) * 4.6, sin(a0) * 3.6, -6), g + v(cos(a1) * 4.6, sin(a1) * 3.6, -6), g + v(cos(a1) * 4.6, sin(a1) * 3.6, 6)]
			if s > 0: p.reverse()
			quad("pane", p[0], p[1], p[2], p[3], Color(0.5, 0.62, 0.66, 0.24))
	finish("GardenGlass", null, 0, false)
	for z: float in [-6.0, -3.0, 0.0, 3.0, 6.0]:
		for i in 14: rod("metal", g + v(cos(PI * i / 14) * 4.62, sin(PI * i / 14) * 3.62, z), g + v(cos(PI * (i + 1) / 14) * 4.62, sin(PI * (i + 1) / 14) * 3.62, z), 0.07, col("d8d6ce"))
	block_solid(v(8.8, 3.4, 12), Transform3D(Basis(), g + v(0, 1.7, 0)))
	panels(v(-30, y, -40), 2, 5)
	dish(v(16, y, -14), 3.4, 0.6)
	for k in 7:                                    # crates and gas bottles
		var p := v(14 + k % 3 * 1.7, y, -4 + k / 3 * 1.6)
		box("paint", p + v(-0.7, 0, -0.6), p + v(0.7, 1.0 + k % 2 * 0.4, 0.6), col(["d9762b", "eceae4", "2c6fa8"][k % 3]), "b")
		block_solid(v(1.4, 1.2, 1.2), Transform3D(Basis(), p + v(0, 0.6, 0)))
	for k in 6: turned("paint", v(-10 + k * 0.7, y, 21), [[0, 0.28], [1.5, 0.28], [1.75, 0.1], [1.8, 0]], col("c9d3d6"), 12)
	for p: Vector3 in [v(24, y, -8), v(24, y, 24), v(-6, y, 30), v(-34, y, 2)]:
		rod("metal", p, p + v(0, 5.4, 0), 0.06, col("b9bcbc"))
		box("lamp", p + v(-0.5, 5.3, -0.14), p + v(0.5, 5.5, 0.14), col("fff2cf"), "")
	finish("Yard")

func landing(at: Vector3) -> void:
	turned("concrete", at, [[-1.0, 15.0], [0.3, 14.6]], col("9b9a96"), 40)
	for i in 40:
		var a := TAU * i / 40
		var b := TAU * (i + 1) / 40
		quad("concrete", at + v(0, 0.3, 0), at + v(sin(a) * 14.6, 0.3, cos(a) * 14.6), at + v(sin(b) * 14.6, 0.3, cos(b) * 14.6), at + v(0, 0.3, 0), col("9b9a96"))
		if i % 2 == 0:
			quad("paint", at + v(sin(a) * 12.6, 0.32, cos(a) * 12.6), at + v(sin(a) * 13.4, 0.32, cos(a) * 13.4), at + v(sin(b) * 13.4, 0.32, cos(b) * 13.4), at + v(sin(b) * 12.6, 0.32, cos(b) * 12.6), col("d9762b"))
		if i % 5 == 0: box("lamp", at + v(sin(a) * 14.2 - 0.12, 0.3, cos(a) * 14.2 - 0.12), at + v(sin(a) * 14.2 + 0.12, 0.5, cos(a) * 14.2 + 0.12), col("6fd0ff"), "")
	for k in 10: block_solid(v(4.6, 1.3, 29), Transform3D(Basis(Vector3.UP, PI * k / 10), at + v(0, -0.35, 0)))
	finish("Landing")

func crane_base(at: Vector3) -> void:
	dome(at + v(-14, 0, -10), 8.0, "3a3f45", 0.6)
	dome(at + v(14, 0, -14), 6.0, "33383d", -0.4)
	tunnel(at + v(-7, 0, -11), at + v(9, 0, -13))
	# the great mirror that pushes rocks
	dish(at + v(0, 0, 20), 9.0, 0.5, "8c2f2a")
	for k in 6:
		var a := TAU * k / 6
		var p := at + v(sin(a) * 34, 0, cos(a) * 34)
		rod("metal", p, p + v(0, 7, 0), 0.12, col("26292c"))
		box("lamp", p + v(-0.5, 6.8, -0.5), p + v(0.5, 7.1, 0.5), col("ff5a3c"), "")
	for k in 8:
		var p := at + v(-26 + k * 3.4, 0, 6 + (k % 3) * 2.6)
		box("paint", p + v(-1.0, 0, -0.9), p + v(1.0, 1.5, 0.9), col(["26292c", "5c2a26", "3d4348"][k % 3]), "b")
		block_solid(v(2, 1.5, 1.8), Transform3D(Basis(), p + v(0, 0.75, 0)))
	panels(at + v(20, 0, 14), 3, 2)
	finish("CraneBase")
	spots["crane"] = at

func first_flag(at: Vector3) -> void:
	# the lower half of an old landing craft, a flag, prints of boots
	for k in 8:
		var a := TAU * k / 8
		var b := TAU * (k + 1) / 8
		quad("gold", at + v(sin(a) * 2.1, 1.0, cos(a) * 2.1), at + v(sin(b) * 2.1, 1.0, cos(b) * 2.1), at + v(sin(b) * 2.1, 2.5, cos(b) * 2.1), at + v(sin(a) * 2.1, 2.5, cos(a) * 2.1), shade(col("d2a043"), 0.8 + 0.2 * (k % 2)))
		quad("gold", at + v(0, 2.5, 0), at + v(sin(a) * 2.1, 2.5, cos(a) * 2.1), at + v(sin(b) * 2.1, 2.5, cos(b) * 2.1), at + v(0, 2.5, 0), col("b9bcbc"))
	for k in 4:
		var d := Basis(Vector3.UP, TAU * k / 4 + 0.4) * Vector3.BACK
		rod("metal", at + d * 1.9 + v(0, 2.1, 0), at + d * 4.0 + v(0, 0.1, 0), 0.09, col("d2a043"))
		rod("metal", at + d * 1.9 + v(0, 1.1, 0), at + d * 4.0 + v(0, 0.1, 0), 0.06, col("d2a043"))
		turned("gold", at + d * 4.0, [[0, 0.45], [0.12, 0.42], [0.14, 0]], col("d2a043"), 14)
	turned("metal", at, [[0.25, 0.9], [1.0, 0.35]], col("4a4742"), 18)
	rod("metal", at + v(6, 0, 3), at + v(6, 2.4, 3), 0.03, col("eceae4"))
	for s in 2:
		for i in 7:
			var c := col("c4432f" if i % 2 == 0 else "f4f1e8")
			var p := [at + v(6, 1.4 + i * 0.13, 3), at + v(7.5, 1.4 + i * 0.13, 3.1), at + v(7.5, 1.53 + i * 0.13, 3.1), at + v(6, 1.53 + i * 0.13, 3)]
			if s: p.reverse()
			quad("paint", p[0], p[1], p[2], p[3], c)
	block_solid(v(3.6, 2.6, 3.6), Transform3D(Basis(), at + v(0, 1.3, 0)))
	finish("Flag")

## The big lower stage of the rocket: 26 m tall, engines at the bottom, y = 0.
func _booster() -> void:
	var white := col("efeee9")
	turned("paint", Vector3.ZERO, [[2.2, 2.35], [2.6, 2.05], [24.6, 2.05]], white, 36)
	turned("paint", Vector3.ZERO, [[24.6, 2.05], [24.7, 2.07], [26.0, 2.07], [26.0, 1.5]], col("26292c"), 36)
	for y: float in [8.0, 16.0]: turned("paint", Vector3.ZERO, [[y, 2.06], [y + 0.5, 2.06]], col("c4432f"), 36)
	for k in 4:
		var a := TAU * k / 4 + PI / 4
		xf = Transform3D(Basis(Vector3.UP, a), Vector3.ZERO)
		box("paint", v(-0.16, 2.0, 1.9), v(0.16, 10.5, 2.3), col("d6d4cc"), "b")          # folded legs
		quad("paint", v(-0.05, 1.4, 2.0), v(-0.05, 1.4, 4.0), v(-0.05, 3.2, 3.6), v(-0.05, 5.6, 2.0), col("c4432f"))
		quad("paint", v(0.05, 1.4, 4.0), v(0.05, 1.4, 2.0), v(0.05, 5.6, 2.0), v(0.05, 3.2, 3.6), col("c4432f"))
		quad("paint", v(-0.05, 1.4, 4.0), v(0.05, 1.4, 4.0), v(0.05, 3.2, 3.6), v(-0.05, 3.2, 3.6), col("a53826"))
		xf = Transform3D.IDENTITY
	for k in 9:
		var p := Vector3.ZERO if k == 8 else Basis(Vector3.UP, TAU * k / 8) * v(0, 0, 1.45)
		turned("paint", p, [[0.0, 0.52], [0.5, 0.42], [1.1, 0.24], [2.3, 0.2]], col("3a3633"), 16)
		turned("paint", p, [[1.1, 0.2], [0.5, 0.38], [0.02, 0.48]], col("1a1614"), 16)
	quad("paint", v(-2, 2.21, -2), v(2, 2.21, -2), v(2, 2.21, 2), v(-2, 2.21, 2), col("26292c"))
	finish("Booster")
	save("res://space/booster.scn")

## Where the crew sits: a round cabin, seats, screens and two big windows. The floor is at y = 0, the front at +z.
func _capsule() -> void:
	var wall := col("e4e2db")
	var R := 1.75
	var n := 28
	for i in n:
		var a := TAU * i / n
		var b := TAU * (i + 1) / n
		var mid := (a + b) * 0.5
		var win := absf(angle_difference(mid, 0.0)) < 0.5 or absf(angle_difference(mid, PI / 2 + 0.3)) < 0.36 or absf(angle_difference(mid, -PI / 2 - 0.3)) < 0.36
		var p := v(sin(a) * R, 0, cos(a) * R)
		var q := v(sin(b) * R, 0, cos(b) * R)
		var up := func(o: Vector3, y: float) -> Vector3: return v(o.x * (1.0 - maxf(0, y - 1.7) * 0.42), y, o.z * (1.0 - maxf(0, y - 1.7) * 0.42))
		for r: Array in ([[0.0, 0.95], [1.85, 2.5]] if win else [[0.0, 0.95], [0.95, 1.85], [1.85, 2.5]]):
			quad("paint", up.call(q, r[0]), up.call(p, r[0]), up.call(p, r[1]), up.call(q, r[1]), shade(wall, 0.55 if r[0] == 0.0 else 0.8), shade(wall, 0.8 if r[0] == 0.0 else 0.95))
		if win:
			for y: float in [0.95, 1.85]: rod("gold", up.call(p, y), up.call(q, y), 0.03, col("c79a48"))
		quad("paint", v(0, 2.5, 0), up.call(q, 2.5), up.call(p, 2.5), v(0, 2.5, 0), shade(wall, 0.7))
		quad("concrete", v(0, 0, 0), p, q, v(0, 0, 0), col("5c6266"))
	for x: float in [-0.52, 0.52, 0.8, -0.8]:
		rod("paint", v(sin(x) * R * 0.99, 0.95, cos(x) * R * 0.99), v(sin(x) * R * 0.94, 1.85, cos(x) * R * 0.94), 0.045, col("b9b7b0"))
	# the desk under the front window
	for k in 5:
		var x := -0.74 + k * 0.37
		xf = Transform3D(Basis(Vector3.UP, x * 0.55) * Basis(Vector3.RIGHT, -0.55), v(x, 0.78, 1.32 - absf(x) * 0.28))
		box("paint", v(-0.18, -0.13, -0.04), v(0.18, 0.13, 0.03), col("23282c"), "")
		quad("lamp", v(0.15, -0.1, -0.045), v(-0.15, -0.1, -0.045), v(-0.15, 0.1, -0.045), v(0.15, 0.1, -0.045), shade(col(["1c6a86", "1a7a4e", "1c6a86", "8a5a1c", "1a7a4e"][k]), 0.55))
		for i in 5: quad("lamp", v(0.12, -0.075 + i * 0.034, -0.047), v(0.12 - rng.randf_range(0.06, 0.22), -0.075 + i * 0.034, -0.047), v(0.12 - 0.1, -0.063 + i * 0.034, -0.047), v(0.12, -0.063 + i * 0.034, -0.047), col("bfe8f2"))
		xf = Transform3D.IDENTITY
	for s: Array in [[-0.46, 0.35], [0.46, 0.35], [-0.46, -0.75], [0.46, -0.75]]:
		var c := v(s[0], 0, s[1])
		box("paint", c + v(-0.24, 0.3, -0.25), c + v(0.24, 0.42, 0.25), col("2b3034"), "")
		box("paint", c + v(-0.24, 0.3, -0.38), c + v(0.24, 1.28, -0.24), col("2b3034"), "")
		box("paint", c + v(-0.15, 1.28, -0.36), c + v(0.15, 1.5, -0.25), col("2b3034"), "")
		for e: float in [-0.13, 0.13]: box("paint", c + v(e - 0.025, 0.42, -0.24), c + v(e + 0.025, 1.24, -0.225), col("d9762b"), "k")
		rod("paint", c + v(0, 0, -0.1), c + v(0, 0.3, -0.1), 0.08, col("8d9499"))
	for k in 16:
		var a := PI + (k - 7.5) * 0.12
		if k % 4 != 3: box("paint", v(sin(a) * 1.6 - 0.08, 0.5 + (k % 2) * 0.55, cos(a) * 1.6 - 0.08), v(sin(a) * 1.6 + 0.08, 0.95 + (k % 2) * 0.5, cos(a) * 1.6 + 0.08), col(["b9bcbc", "8d9499", "d9762b"][k % 3]), "")
	finish("Cabin", null, 0, false)
	save("res://space/capsule.scn")
