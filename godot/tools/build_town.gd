extends SceneTree
## Lays roads and builds houses; build_city.gd goes on from here.
##   godot --headless --path godot -s tools/build_town.gd
## Change the numbers or lists here and run it again to get a different street.

const MAIN := 8.6          # half the avenue's width
const SIDE := 4.8          # half the width of the other streets
const WALK := 4.0          # pavement width
const XS := 74.0           # the side streets run at x = -74 and 74
const ZS := 118.0          # the cross streets run at z = -118, 0 and 118
const KERB := 0.16

const PAINT := ["efe3c8", "e6c98f", "c9d8dc", "d98f6a", "f3f0e8", "bcd3bd", "c8c4ba", "e9b9a0", "d7c07a", "9fb7c9", "f0d9b5", "b5684a"]
const TRIM := ["f3efe6", "8a3b25", "2f4d5c", "5c4433", "e9e4d8", "3f5d49"]
const CLOTH := ["7a1f2b", "123a6b", "0f5a3f", "c8531c", "d8a21c", "e9e4d8"]
const GOODS := ["c0392b", "e8b52a", "1f6fb2", "2e8b57", "f2f0ea", "e2711d", "6c3483", "111827", "9bd0e8", "8a5a2b"]

var rng := RandomNumberGenerator.new()
var town: Node3D
var mats := {}
var surf := {}             # the pieces of the mesh being made, by material
var xf := Transform3D.IDENTITY
var sign_no := 0
var placed: Array[int] = []
const HOTEL := 9
const SALON := 5
var solid: StaticBody3D
var lamps: Array[Transform3D] = []
var palms: Array[Transform3D] = []
var palms2: Array[Transform3D] = []
var trees: Array[Transform3D] = []
var tris := 0
var shade_boxes: Array = []   # [corner, corner, place]


func _initialize() -> void:
	push_error("Run tools/build_city.gd, which builds every place, this town included")
	quit(1)

func _start() -> void:
	rng.seed = 11
	town = Node3D.new()
	town.name = "Town"
	make_materials()
	solid = StaticBody3D.new()
	solid.name = "Solid"
	add(town, solid)

## The first town, as it is known from the missions.
func old_town() -> void:
	ground()
	streets()
	for sx: float in [-1.0, 1.0]:
		for sz: float in [-1.0, 1.0]:
			block(sx, sz)
	outer_ring()
	plants_and_poles()

func tex(n: String) -> Texture2D:
	return load("res://textures/%s.png" % n)

func shader_mat(n: String, photo: String, extra := {}) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = load("res://shaders/%s.gdshader" % n)
	m.set_shader_parameter("photo", tex(photo))
	for k: String in extra:
		m.set_shader_parameter(k, extra[k])
	return m

func plain(rough: float, metal := 0.0, photo := "", metres := 1.0, bumps := 1.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.vertex_color_use_as_albedo = true
	m.vertex_color_is_srgb = false
	m.roughness = rough
	m.metallic = metal
	if photo != "":
		m.albedo_texture = tex(photo)
		m.uv1_scale = Vector3.ONE / metres
		m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
		if ResourceLoader.exists("res://textures/%s_n.png" % photo):
			m.normal_enabled = true
			m.normal_texture = tex(photo + "_n")
			m.normal_scale = bumps
	return m

func make_materials() -> void:
	mats["wall"] = shader_mat("wall", "wall", {"bumps": tex("wall_n"), "noise": tex("noise")})
	mats["road"] = shader_mat("road", "asphalt", {"bumps": tex("asphalt_n"), "noise": tex("noise")})
	mats["concrete"] = plain(0.9, 0.0, "concrete", 2.0)
	mats["paving"] = plain(0.88, 0.0, "paving", 1.7)
	mats["ground"] = plain(0.97, 0.0, "ground", 5.0)
	mats["paint"] = plain(0.55)
	mats["metal"] = plain(0.42, 0.6)
	mats["plastic"] = plain(0.5)
	mats["shutter"] = plain(0.6, 0.25, "shutter")
	mats["sign"] = plain(0.5, 0.0, "signs")
	for i in 3:
		mats["far%d" % (i + 1)] = plain(0.9, 0.0, "far%d" % (i + 1))
	var glass := plain(0.06, 0.0)
	glass.metallic_specular = 0.9
	mats["glass"] = glass
	var tower := plain(0.05, 0.75)
	mats["tower"] = tower
	var inside := plain(0.8)
	inside.emission_enabled = true
	inside.emission = Color("ffe2b0")
	inside.emission_energy_multiplier = 0.06
	mats["inside"] = inside
	var lamp := plain(0.4)
	lamp.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mats["lamp"] = lamp
	for k: String in mats:
		mats[k].resource_name = k


# ---------------------------------------------------------------- mesh pieces
func col(hex: String, ao := 1.0) -> Color:
	var c := Color(hex).srgb_to_linear()
	c.a = ao
	return c

func shade(c: Color, k: float) -> Color:
	return Color(c.r * k, c.g * k, c.b * k, c.a)

## Four corners, anticlockwise when you look at the front.
func quad(m: String, a: Vector3, b: Vector3, c: Vector3, d: Vector3, ca: Color, cb: Variant = null, uv: Variant = null, uv2: Variant = null) -> void:
	if m in ["plastic", "metal"]:
		m = "paint"
	if not surf.has(m):
		surf[m] = {"v": PackedVector3Array(), "n": PackedVector3Array(), "t": PackedVector2Array(), "t2": PackedVector2Array(), "c": PackedColorArray(), "i": PackedInt32Array()}
	var s: Dictionary = surf[m]
	var top: Color = ca if cb == null else cb
	a = xf * a; b = xf * b; c = xf * c; d = xf * d
	var n := (b - a).cross(d - a).normalized()
	var o: int = s["v"].size()
	s["v"].append_array([a, b, c, d])
	s["n"].append_array([n, n, n, n])
	s["c"].append_array([ca, ca, top, top])
	if uv == null:
		var w := a.distance_to(b)
		var h := a.distance_to(d)
		var along := a.dot((b - a).normalized())
		var up := a.y if absf(n.y) < 0.7 else a.dot((d - a).normalized())
		s["t"].append_array([Vector2(along, -up), Vector2(along + w, -up), Vector2(along + w, -up - h), Vector2(along, -up - h)])
	else:
		var r: Rect2 = uv
		s["t"].append_array([Vector2(r.position.x, r.end.y), r.end, Vector2(r.end.x, r.position.y), r.position])
	if uv2 == null:
		s["t2"].append_array([Vector2.ZERO, Vector2.ZERO, Vector2.ZERO, Vector2.ZERO])
	else:
		s["t2"].append_array(uv2)
	s["i"].append_array([o, o + 2, o + 1])
	if not c.is_equal_approx(d): s["i"].append_array([o, o + 3, o + 2])

## A box from corner p to corner q. `skip` leaves faces out: l r (x), b t (y), k f (z back, front).
func box(m: String, p: Vector3, q: Vector3, c: Color, skip := "") -> void:
	var u := shade(c, 0.62)
	if not skip.contains("f"): quad(m, Vector3(p.x, p.y, q.z), Vector3(q.x, p.y, q.z), Vector3(q.x, q.y, q.z), Vector3(p.x, q.y, q.z), c)
	if not skip.contains("k"): quad(m, Vector3(q.x, p.y, p.z), Vector3(p.x, p.y, p.z), Vector3(p.x, q.y, p.z), Vector3(q.x, q.y, p.z), c)
	if not skip.contains("r"): quad(m, Vector3(q.x, p.y, q.z), Vector3(q.x, p.y, p.z), Vector3(q.x, q.y, p.z), Vector3(q.x, q.y, q.z), c)
	if not skip.contains("l"): quad(m, Vector3(p.x, p.y, p.z), Vector3(p.x, p.y, q.z), Vector3(p.x, q.y, q.z), Vector3(p.x, q.y, p.z), c)
	if not skip.contains("t"): quad(m, Vector3(p.x, q.y, q.z), Vector3(q.x, q.y, q.z), Vector3(q.x, q.y, p.z), Vector3(p.x, q.y, p.z), c)
	if not skip.contains("b"): quad(m, Vector3(p.x, p.y, p.z), Vector3(q.x, p.y, p.z), Vector3(q.x, p.y, q.z), Vector3(p.x, p.y, q.z), u)

## An upright round thing: list of [height, radius].
func turned(m: String, at: Vector3, rings: Array, c: Color, sides := 12) -> void:
	for k in rings.size() - 1:
		for i in sides:
			var a := TAU * i / sides
			var b := TAU * (i + 1) / sides
			var r0: float = rings[k][1]
			var r1: float = rings[k + 1][1]
			var y0: float = rings[k][0]
			var y1: float = rings[k + 1][0]
			quad(m, at + Vector3(sin(a) * r0, y0, cos(a) * r0), at + Vector3(sin(b) * r0, y0, cos(b) * r0), at + Vector3(sin(b) * r1, y1, cos(b) * r1), at + Vector3(sin(a) * r1, y1, cos(a) * r1), c)
			if r0 > 0.001 and r1 > 0.001:   # round, not faceted
				var key := "paint" if m in ["plastic", "metal"] else m
				var n: PackedVector3Array = surf[key]["n"]
				var o := n.size() - 4
				var na := (xf.basis * Vector3(sin(a), (r0 - r1) / maxf(0.01, y1 - y0), cos(a))).normalized()
				var nb := (xf.basis * Vector3(sin(b), (r0 - r1) / maxf(0.01, y1 - y0), cos(b))).normalized()
				n[o] = na; n[o + 1] = nb; n[o + 2] = nb; n[o + 3] = na
				surf[key]["n"] = n

func rod(m: String, a: Vector3, b: Vector3, r: float, c: Color) -> void:
	var d := (b - a).normalized()
	var u := d.cross(Vector3.UP if absf(d.y) < 0.9 else Vector3.RIGHT).normalized() * r
	var w := d.cross(u).normalized() * r
	var p := [u, w, -u, -w]
	for i in 4:
		var e: Vector3 = p[i]
		var f: Vector3 = p[(i + 1) % 4]
		quad(m, a + e, a + f, b + f, b + e, c)

func add(parent: Node, n: Node) -> void:
	parent.add_child(n)
	n.owner = town

## Simple boxes that throw the shadows of a whole row of buildings in one go.
func finish_shadows() -> void:
	if shade_boxes.is_empty(): return
	for b: Array in shade_boxes:
		xf = b[2]
		box("concrete", b[0], b[1], Color.WHITE)
	shade_boxes = []
	var mi := finish("Shade")
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY

func finish(n: String, parent: Node = null, far := 0.0, shadows := true) -> MeshInstance3D:
	var im := ImporterMesh.new()
	for m: String in surf:
		var s: Dictionary = surf[m]
		var a := []
		a.resize(Mesh.ARRAY_MAX)
		a[Mesh.ARRAY_VERTEX] = s["v"]; a[Mesh.ARRAY_NORMAL] = s["n"]; a[Mesh.ARRAY_TEX_UV] = s["t"]; a[Mesh.ARRAY_COLOR] = s["c"]; a[Mesh.ARRAY_INDEX] = s["i"]
		if m == "road":
			a[Mesh.ARRAY_TEX_UV2] = s["t2"]
		if m in ["wall", "road", "concrete", "paving", "ground", "brick", "stone", "slate", "tile", "plaster", "wood", "cobbles", "pavers", "waves", "grass", "land", "runway"]:
			var st := SurfaceTool.new()
			st.create_from_arrays(a)
			st.generate_tangents()
			a = st.commit_to_arrays()
		tris += s["i"].size() / 3
		if parent != null: im.add_surface(Mesh.PRIMITIVE_TRIANGLES, a, [], {}, mats[m], m, Mesh.ARRAY_FLAG_COMPRESS_ATTRIBUTES)      # a building: small, so half the memory shows no difference
		else: im.add_surface(Mesh.PRIMITIVE_TRIANGLES, a, [], {}, mats[m], m)
	if surf.is_empty(): return null
	surf = {}
	var mi := MeshInstance3D.new()
	mi.name = n
	mi.mesh = im.get_mesh()
	if far > 0:
		mi.visibility_range_end = far
		mi.visibility_range_end_margin = 6
	if not shadows:
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add(parent if parent else town, mi)
	return mi

func block_solid(size: Vector3, t: Transform3D, hide := false) -> void:
	var c := CollisionShape3D.new()
	var b := BoxShape3D.new()
	b.size = size
	c.shape = b
	c.transform = t
	add(solid, c)
	if hide:                      # nothing behind a big building needs drawing
		var o := OccluderInstance3D.new()
		var bo := BoxOccluder3D.new()
		bo.size = size - Vector3(1.4, 1.0, 1.4)
		o.occluder = bo
		o.transform = t
		add(town, o)


# ---------------------------------------------------------------- streets
func strip(m: String, x0: float, x1: float, z0: float, z1: float, y: float, c: Color, kerb_x := true) -> void:
	# cut across the width so that the shader knows how far the kerb is
	var cuts := 6 if m == "road" else 1
	for i in cuts:
		var a := float(i) / cuts
		var b := float(i + 1) / cuts
		var w := (x1 - x0) if kerb_x else (z1 - z0)
		var e := func(t: float) -> float: return minf(t, 1.0 - t) * w
		if kerb_x:
			var ea: float = e.call(a)
			var eb: float = e.call(b)
			quad(m, Vector3(lerpf(x0, x1, a), y, z1), Vector3(lerpf(x0, x1, b), y, z1), Vector3(lerpf(x0, x1, b), y, z0), Vector3(lerpf(x0, x1, a), y, z0), c, null, null, [Vector2(ea, 0), Vector2(eb, 0), Vector2(eb, 0), Vector2(ea, 0)])
		else:
			var ea: float = e.call(a)
			var eb: float = e.call(b)
			quad(m, Vector3(x0, y, lerpf(z0, z1, b)), Vector3(x1, y, lerpf(z0, z1, b)), Vector3(x1, y, lerpf(z0, z1, a)), Vector3(x0, y, lerpf(z0, z1, a)), c, null, null, [Vector2(eb, 0), Vector2(eb, 0), Vector2(ea, 0), Vector2(ea, 0)])

func ground() -> void:
	xf = Transform3D.IDENTITY
	quad("ground", Vector3(-139, -0.05, 179), Vector3(139, -0.05, 179), Vector3(139, -0.05, -179), Vector3(-139, -0.05, -179), col("b59a7a"))
	finish("Ground", null, 0, false)
	block_solid(Vector3(277, 2, 357), Transform3D(Basis(), Vector3(0, -1, 0)))

func pavement(x0: float, x1: float, z0: float, z1: float) -> void:
	var c := col("cfc9bd")
	strip("paving", x0 + 0.18, x1 - 0.18, z0 + 0.18, z1 - 0.18, KERB, c)
	for side: Array in [[Vector3(x0, 0, z1), Vector3(x1, 0, z1)], [Vector3(x1, 0, z0), Vector3(x0, 0, z0)], [Vector3(x1, 0, z1), Vector3(x1, 0, z0)], [Vector3(x0, 0, z0), Vector3(x0, 0, z1)]]:
		var a: Vector3 = side[0]
		var b: Vector3 = side[1]
		var d := (b - a).normalized()
		var inw := Vector3.UP.cross(d) * 0.18
		var n := maxi(1, int(a.distance_to(b) / 2.0))
		for i in n:
			var p := a.lerp(b, float(i) / n)
			var q := a.lerp(b, float(i + 1) / n)
			var k := col("d8d5cc") if i % 2 == 0 else col("2b2b2b")
			quad("concrete", p, q, q + Vector3.UP * KERB, p + Vector3.UP * KERB, shade(k, 0.8), k)
			quad("concrete", p + Vector3.UP * KERB, q + Vector3.UP * KERB, q + Vector3.UP * KERB + inw, p + Vector3.UP * KERB + inw, k)
	var hull := CollisionShape3D.new()
	var sh := ConvexPolygonShape3D.new()
	var e := 0.3
	sh.points = PackedVector3Array([Vector3(x0 - e, 0, z0 - e), Vector3(x1 + e, 0, z0 - e), Vector3(x1 + e, 0, z1 + e), Vector3(x0 - e, 0, z1 + e), Vector3(x0, KERB, z0), Vector3(x1, KERB, z0), Vector3(x1, KERB, z1), Vector3(x0, KERB, z1)])
	hull.shape = sh
	add(solid, hull)

func mark(x0: float, x1: float, z0: float, z1: float, c := "d9d6cb") -> void:
	quad("paint", Vector3(x0, 0.018, z1), Vector3(x1, 0.018, z1), Vector3(x1, 0.018, z0), Vector3(x0, 0.018, z0), shade(col(c), rng.randf_range(0.72, 0.95)))

func streets() -> void:
	var w := Color.WHITE
	for zc: float in [-ZS, 0.0, ZS]:
		strip("road", -XS - SIDE, XS + SIDE, zc - SIDE, zc + SIDE, 0.0, w, false)
	for s: float in [-1.0, 1.0]:
		var a := SIDE if s > 0 else -ZS + SIDE
		var b := ZS - SIDE if s > 0 else -SIDE
		strip("road", -MAIN, MAIN, a, b, 0.0, w)
		for x: float in [-XS, XS]:
			strip("road", x - SIDE, x + SIDE, a, b, 0.0, w)
	finish("Road", null, 0, false)

	# painted lines
	for s: float in [-1.0, 1.0]:
		for x: float in [-1.0, 1.0]:
			var z := 12.0
			while z < ZS - 13:
				mark(x * 4.9 - 0.06, x * 4.9 + 0.06, s * z - 1.5, s * z + 1.5)
				z += 7.0
			for edge: float in [1.42, 8.3]:
				mark(x * edge - 0.06, x * edge + 0.06, minf(s * 11.5, s * (ZS - 11.5)), maxf(s * 11.5, s * (ZS - 11.5)), "e3c24a" if edge < 2 else "d9d6cb")
		for x: float in [-XS, XS]:
			var z := 9.0
			while z < ZS - 9:
				mark(x - 0.06, x + 0.06, s * z - 1.2, s * z + 1.2)
				z += 6.0
	for zc: float in [-ZS, 0.0, ZS]:
		var x := 16.0
		while x < XS - 8:
			mark(x - 1.2, x + 1.2, zc - 0.06, zc + 0.06)
			mark(-x - 1.2, -x + 1.2, zc - 0.06, zc + 0.06)
			x += 6.0
	for zc: float in [-ZS + 7.4, -7.4, 7.4, ZS - 7.4]:      # zebra crossings on the avenue
		var x := -MAIN + 0.7
		while x < MAIN - 0.6:
			mark(x, x + 0.55, zc - 1.6, zc + 1.6)
			x += 1.12
	for sx: float in [-1.0, 1.0]:
		for zc: float in [-SIDE + 0.6, SIDE - 1.15]:
			pass
	finish("Lines", null, 0, false)

	# pavements round every block, and the planted strip in the middle of the avenue
	var shape := [[MAIN, XS - SIDE], [-XS + SIDE, -MAIN]]
	for sx: Array in shape:
		for sz: Array in [[SIDE, ZS - SIDE], [-ZS + SIDE, -SIDE]]:
			pavement(sx[0], sx[1], sz[0], sz[1])
	pavement(XS + SIDE, XS + SIDE + 60, -ZS - 60, -SIDE)          # the airport road leaves here
	pavement(XS + SIDE, XS + SIDE + 60, SIDE, ZS + 60)
	pavement(-XS - SIDE - 60, -XS - SIDE, -ZS - 60, ZS + 60)
	pavement(-XS - SIDE + 0.01, XS + SIDE - 0.01, ZS + SIDE, ZS + 60)
	pavement(-XS - SIDE + 0.01, XS + SIDE - 0.01, -ZS - 60, -ZS - SIDE)
	for s: float in [-1.0, 1.0]:
		pavement(-1.2, 1.2, minf(s * 12, s * (ZS - 12)), maxf(s * 12, s * (ZS - 12)))
		quad("ground", Vector3(-0.95, KERB + 0.02, maxf(s * 12.3, s * (ZS - 12.3))), Vector3(0.95, KERB + 0.02, maxf(s * 12.3, s * (ZS - 12.3))), Vector3(0.95, KERB + 0.02, minf(s * 12.3, s * (ZS - 12.3))), Vector3(-0.95, KERB + 0.02, minf(s * 12.3, s * (ZS - 12.3))), col("93a86a"))
	finish("Pavements", null, 0, false)


# ---------------------------------------------------------------- buildings
func pick(a: Array) -> Variant:
	return a[rng.randi() % a.size()]

## A stretch of buildings along one side of a street. `at` = left end seen from the street, `t` turns +z to the street.
func terrace(from: Vector3, angle: float, length: float, tall: float, depth := 15.0) -> void:
	var x := 0.0
	var turn := Basis(Vector3.UP, angle)
	var n := 0
	while x < length - 7:
		var w := rng.randf_range(11, 19)
		if length - x - w < 9:
			w = length - x
		var g := Node3D.new()
		g.name = "Building"
		add(town, g)
		xf = Transform3D(turn, from + turn * Vector3(x + w * 0.5, 0, 0))
		xf.origin.y = KERB
		var kind := rng.randf()
		if tall > 1.0 and kind < 0.3 and w > 13:
			tower(g, w, depth, rng.randi_range(7, 11))
		else:
			house(g, w, depth, clampi(int(rng.randf_range(2, 4.2) * tall), 1, 6))
		x += w
		n += 1
	finish_shadows()

func windowed(x0: float, x1: float, y0: float, y1: float, paint: Color, trim: Color, style: int, door: bool) -> void:
	# one bay of one floor: the wall round the opening, the reveal, the glass and its frame
	var cx := (x0 + x1) * 0.5
	var hw := minf((x1 - x0) * 0.5 - 0.45, [0.8, 1.05, 0.65][style])
	var wy0 := y0 + (0.12 if door else 0.95)
	var wy1 := y0 + 2.45
	var a := cx - hw
	var b := cx + hw
	var d := -0.2
	var low := shade(paint, 0.93)
	quad("wall", Vector3(x0, y0, 0), Vector3(a, y0, 0), Vector3(a, y1, 0), Vector3(x0, y1, 0), low, paint)
	quad("wall", Vector3(b, y0, 0), Vector3(x1, y0, 0), Vector3(x1, y1, 0), Vector3(b, y1, 0), low, paint)
	quad("wall", Vector3(a, y0, 0), Vector3(b, y0, 0), Vector3(b, wy0, 0), Vector3(a, wy0, 0), low, shade(paint, 0.86))
	quad("wall", Vector3(a, wy1, 0), Vector3(b, wy1, 0), Vector3(b, y1, 0), Vector3(a, y1, 0), paint)
	var r := shade(trim, 0.7)
	quad("paint", Vector3(a, wy0, 0), Vector3(a, wy0, d), Vector3(a, wy1, d), Vector3(a, wy1, 0), r)
	quad("paint", Vector3(b, wy0, d), Vector3(b, wy0, 0), Vector3(b, wy1, 0), Vector3(b, wy1, d), r)
	quad("paint", Vector3(a, wy1, d), Vector3(b, wy1, d), Vector3(b, wy1, 0), Vector3(a, wy1, 0), shade(trim, 0.4))
	quad("paint", Vector3(a, wy0, 0), Vector3(b, wy0, 0), Vector3(b, wy0, d), Vector3(a, wy0, d), trim)
	var g: Color = col(pick(["10181d", "16222a", "0d1418", "2b2620", "39424a"]))
	quad("glass", Vector3(a, wy0, d), Vector3(b, wy0, d), Vector3(b, wy1, d), Vector3(a, wy1, d), shade(g, 1.2), g)

func window_detail(x0: float, x1: float, y0: float, trim: Color, style: int, door: bool) -> void:
	var cx := (x0 + x1) * 0.5
	var hw := minf((x1 - x0) * 0.5 - 0.45, [0.8, 1.05, 0.65][style])
	var wy0 := y0 + (0.12 if door else 0.95)
	var wy1 := y0 + 2.45
	var z0 := -0.2
	var z1 := -0.14
	var t := 0.055
	for x: float in [cx - hw, cx - t * 0.5, cx + hw - t]:
		box("paint", Vector3(x, wy0, z0), Vector3(x + t, wy1, z1), trim, "kbt")
	for y: float in [wy0, wy1 - t, wy1 - 0.5]:
		box("paint", Vector3(cx - hw, y, z0), Vector3(cx + hw, y + t, z1), trim, "klr")
	if style == 2:        # louvre blades
		var y := wy0 + 0.1
		while y < wy1 - 0.55:
			quad("glass", Vector3(cx - hw, y, z1 + 0.04), Vector3(cx + hw, y, z1 + 0.04), Vector3(cx + hw, y + 0.1, z1 - 0.03), Vector3(cx - hw, y + 0.1, z1 - 0.03), col("5d7078"))
			y += 0.15
	if not door:
		box("concrete", Vector3(cx - hw - 0.12, wy0 - 0.09, 0), Vector3(cx + hw + 0.12, wy0, 0.13), shade(trim, 0.9), "k")

func shop(x0: float, x1: float, h: float, paint: Color, open: bool) -> void:
	# ground floor: pillars, then either a shutter or a shop that you can see into
	var p := 0.28
	box("wall", Vector3(x0, 0, -0.5), Vector3(x0 + p, h, 0), paint, "kbt")
	box("wall", Vector3(x1 - p, 0, -0.5), Vector3(x1, h, 0), paint, "kbt")
	var a := x0 + p
	var b := x1 - p
	var top := h - 1.0
	quad("wall", Vector3(a, top, 0), Vector3(b, top, 0), Vector3(b, h, 0), Vector3(a, h, 0), paint)
	quad("concrete", Vector3(a, top, -0.5), Vector3(b, top, -0.5), Vector3(b, top, 0), Vector3(a, top, 0), col("8a867c"))
	quad("concrete", Vector3(a, 0.02, 0), Vector3(b, 0.02, 0), Vector3(b, 0.02, -0.5), Vector3(a, 0.02, -0.5), col("b8b2a4"))
	if not open:
		quad("shutter", Vector3(a, 0, -0.4), Vector3(b, 0, -0.4), Vector3(b, top, -0.4), Vector3(a, top, -0.4), shade(col(pick(["ffffff", "b7c9d4", "d9c7a0", "9fb8a5"])), 0.9), null, Rect2(0, 0, 1, 1))
		return
	var z := -3.4
	var w: Color = col(pick(["d8d2c4", "a9c4c9", "d9c59c", "c9b7a8"]))
	quad("inside", Vector3(a, 0, z), Vector3(b, 0, z), Vector3(b, top, z), Vector3(a, top, z), shade(w, 0.55))
	quad("inside", Vector3(a, 0, -0.4), Vector3(a, 0, z), Vector3(a, top, z), Vector3(a, top, -0.4), shade(w, 0.5))
	quad("inside", Vector3(b, 0, z), Vector3(b, 0, -0.4), Vector3(b, top, -0.4), Vector3(b, top, z), shade(w, 0.5))
	quad("inside", Vector3(a, 0.03, -0.4), Vector3(b, 0.03, -0.4), Vector3(b, 0.03, z), Vector3(a, 0.03, z), col("7d7468"))
	quad("inside", Vector3(a, top, z), Vector3(b, top, z), Vector3(b, top, -0.4), Vector3(a, top, -0.4), col("8f8b82"))
	box("lamp", Vector3((a + b) * 0.5 - 0.6, top - 0.09, -2.0), Vector3((a + b) * 0.5 + 0.6, top - 0.03, -1.9), Color.WHITE, "t")

func shop_goods(x0: float, x1: float, h: float) -> void:
	var a := x0 + 0.32
	var b := x1 - 0.32
	for k in 4:                       # shelves along the back
		var y := 0.35 + k * 0.52
		if y + 0.4 > h - 1.0:
			break
		box("inside", Vector3(a, y, -3.35), Vector3(b, y + 0.04, -2.85), col("8d6b45"), "k")
		var x := a + 0.08
		var c: Color = col(pick(GOODS))
		while x < b - 0.2:
			var s := rng.randf_range(0.12, 0.26)
			if rng.randf() < 0.4:
				c = col(pick(GOODS))
			box("inside", Vector3(x, y + 0.04, -3.2), Vector3(x + s, y + 0.04 + rng.randf_range(0.18, 0.4), -2.95), c, "kb")
			x += s + 0.02
	box("inside", Vector3(a + 0.1, 0.03, -1.5), Vector3(lerpf(a, b, 0.55), 0.95, -1.05), col("6d4c30"), "b")
	box("inside", Vector3(a + 0.05, 0.95, -1.55), Vector3(lerpf(a, b, 0.57), 1.0, -1.0), col("d8d2c4"), "")
	for i in 5:                       # crates and buckets on the step
		var x := lerpf(a, b, 0.62) + i * 0.33
		if x > b - 0.3:
			break
		box("plastic", Vector3(x, 0.02, -0.42), Vector3(x + 0.28, 0.24, -0.1), col(pick(GOODS)), "b")

func sign_board(x0: float, x1: float, y: float) -> void:
	var w := minf(x1 - x0 - 0.3, 4.4)
	var h := w * 0.25
	var cx := (x0 + x1) * 0.5
	var i := sign_no % 16
	sign_no += 7
	if get("id") == "accra" and (i == HOTEL or i == SALON):             # the mission needs these two in one place only
		i = (i + 3) % 16
	var here := xf * Vector3(cx, 0, 0)
	if get("id") != "accra": pass
	elif Vector2(here.x, here.z).distance_to(Vector2(-12.6, 46)) < 5.5 and not HOTEL in placed:
		i = HOTEL
		placed.append(i)
	elif Vector2(here.x, here.z).distance_to(Vector2(-66.6, -58)) < 4.5 and not SALON in placed:
		i = SALON
		placed.append(i)
	if get("id") == "accra" and (i == HOTEL or i == SALON):
		print("sign ", i, " at ", here)
	var r := Rect2((i % 2) * 0.5, (i / 2) * 0.125, 0.5, 0.125)
	box("metal", Vector3(cx - w * 0.5 - 0.04, y - 0.04, 0), Vector3(cx + w * 0.5 + 0.04, y + h + 0.04, 0.12), col("3a3f42"), "k")
	quad("sign", Vector3(cx - w * 0.5, y, 0.125), Vector3(cx + w * 0.5, y, 0.125), Vector3(cx + w * 0.5, y + h, 0.125), Vector3(cx - w * 0.5, y + h, 0.125), Color.WHITE, null, r)

func house(g: Node3D, w: float, depth: float, floors: int) -> void:
	var paint := col(pick(PAINT))
	var trim := col(pick(TRIM))
	var gh := 3.9
	var fh := 3.15
	var bays := maxi(3, int(w / 3.3))
	var bw := w / bays
	var style := rng.randi() % 3
	var balcony := rng.randf() < 0.6 and floors > 1
	var shops := rng.randf() < 0.85
	var top := gh + (floors - 1) * fh
	var opens: Array[bool] = []
	for i in bays:
		opens.append(rng.randf() < 0.62)
		var a := -w * 0.5 + i * bw
		if shops:
			shop(a, a + bw, gh, paint, opens[i])
		else:
			windowed(a, a + bw, 0.3, gh, paint, trim, style, i == bays / 2)
			quad("concrete", Vector3(a, 0, 0.02), Vector3(a + bw, 0, 0.02), Vector3(a + bw, 0.32, 0.02), Vector3(a, 0.32, 0.02), col("8f8a7e"))
		for f in floors - 1:
			windowed(a, a + bw, gh + f * fh, gh + (f + 1) * fh, paint, trim, style, balcony and i % 2 == 0)
	# sides, back and roof
	for s: float in [-1.0, 1.0]:
		var x := s * w * 0.5
		if s > 0:
			quad("wall", Vector3(x, 0, 0), Vector3(x, 0, -depth), Vector3(x, top + 0.9, -depth), Vector3(x, top + 0.9, 0), shade(paint, 0.85), shade(paint, 0.95))
		else:
			quad("wall", Vector3(x, 0, -depth), Vector3(x, 0, 0), Vector3(x, top + 0.9, 0), Vector3(x, top + 0.9, -depth), shade(paint, 0.85), shade(paint, 0.95))
	quad("wall", Vector3(w * 0.5, 0, -depth), Vector3(-w * 0.5, 0, -depth), Vector3(-w * 0.5, top + 0.9, -depth), Vector3(w * 0.5, top + 0.9, -depth), shade(paint, 0.85))
	quad("concrete", Vector3(-w * 0.5, top, 0), Vector3(w * 0.5, top, 0), Vector3(w * 0.5, top, -depth), Vector3(-w * 0.5, top, -depth), col("9a958a"))
	quad("wall", Vector3(-w * 0.5, top, 0), Vector3(w * 0.5, top, 0), Vector3(w * 0.5, top + 0.9, 0), Vector3(-w * 0.5, top + 0.9, 0), paint)
	quad("wall", Vector3(w * 0.5, top, -0.18), Vector3(-w * 0.5, top, -0.18), Vector3(-w * 0.5, top + 0.9, -0.18), Vector3(w * 0.5, top + 0.9, -0.18), shade(paint, 0.8))
	box("concrete", Vector3(-w * 0.5 - 0.06, top + 0.9, -0.24), Vector3(w * 0.5 + 0.06, top + 1.02, 0.1), shade(trim, 0.9), "")
	for f in floors:                  # a ledge at every floor
		box("concrete", Vector3(-w * 0.5, gh + f * fh - 0.12, 0), Vector3(w * 0.5, gh + f * fh + 0.05, 0.1), shade(trim, 0.92), "k")
	if balcony:
		for f in floors - 1:
			var y := gh + f * fh
			box("concrete", Vector3(-w * 0.5 + 0.1, y - 0.1, 0), Vector3(w * 0.5 - 0.1, y + 0.08, 1.25), shade(trim, 0.95), "k")
	# things on the roof
	if rng.randf() < 0.8:
		var p := Vector3(rng.randf_range(-w * 0.3, w * 0.3), top, -depth * 0.6)
		box("concrete", p + Vector3(-0.9, 0, -0.9), p + Vector3(0.9, 1.6, 0.9), col("a7a196"), "b")
		turned("plastic", p + Vector3(0, 1.6, 0), [[0, 0.85], [0.5, 0.9], [1.4, 0.88], [1.65, 0.5], [1.72, 0.32], [1.8, 0.0]], col("15171a"), 14)
	if floors > 2:
		var x := -w * 0.5 + 2.0
		box("wall", Vector3(x, top, -depth + 1), Vector3(x + 3, top + 2.6, -depth + 4.5), shade(paint, 0.9), "b")
	finish("Shell", g, 0, false)
	shade_boxes.append([Vector3(-w * 0.5 + 0.05, 0, -depth + 0.05), Vector3(w * 0.5 - 0.05, top + 0.85, -0.26), xf])
	if balcony:
		for f in floors - 1:
			shade_boxes.append([Vector3(-w * 0.5 + 0.1, gh + f * fh - 0.08, 0), Vector3(w * 0.5 - 0.1, gh + f * fh + 0.05, 1.22), xf])
			shade_boxes.append([Vector3(-w * 0.5 + 0.1, gh + f * fh + 1.0, 1.17), Vector3(w * 0.5 - 0.1, gh + f * fh + 1.08, 1.22), xf])

	# close-up parts, only drawn near you
	for i in bays:
		var a := -w * 0.5 + i * bw
		if shops and opens[i]:
			shop_goods(a, a + bw, gh)
		if not shops:
			window_detail(a, a + bw, 0.3, trim, style, i == bays / 2)
		for f in floors - 1:
			window_detail(a, a + bw, gh + f * fh, trim, style, balcony and i % 2 == 0)
			if not balcony and rng.randf() < 0.3:      # air conditioner
				var x := a + bw - 0.45
				var y := gh + f * fh + 0.35
				box("plastic", Vector3(x - 0.4, y, 0.02), Vector3(x + 0.4, y + 0.55, 0.34), col("dcdad2"), "k")
				turned("metal", Vector3(x - 0.1, y + 0.28, 0.34), [[0, 0.0]], col("333333"))
				box("plastic", Vector3(x - 0.33, y + 0.05, 0.34), Vector3(x + 0.1, y + 0.5, 0.35), col("4a4d4f"), "k")
	if balcony:
		for f in floors - 1:
			var y := gh + f * fh + 0.08
			var l := -w * 0.5 + 0.14
			var r := w * 0.5 - 0.14
			var c := shade(trim, 0.7)
			box("metal", Vector3(l, y + 0.95, 1.17), Vector3(r, y + 1.0, 1.22), c, "")
			box("metal", Vector3(l, y + 0.1, 1.18), Vector3(r, y + 0.13, 1.21), c, "")
			var x := l
			while x < r:
				quad("metal", Vector3(x, y, 1.2), Vector3(x + 0.03, y, 1.2), Vector3(x + 0.03, y + 0.97, 1.2), Vector3(x, y + 0.97, 1.2), c)
				quad("metal", Vector3(x + 0.03, y, 1.18), Vector3(x, y, 1.18), Vector3(x, y + 0.97, 1.18), Vector3(x + 0.03, y + 0.97, 1.18), c)
				x += 0.15
			if rng.randf() < 0.5:                       # washing on a line
				var x2 := rng.randf_range(l + 1, r - 3.5)
				for k in 5:
					var c2 := col(pick(CLOTH))
					quad("inside", Vector3(x2, y + 0.75, 0.8), Vector3(x2 + 0.5, y + 0.75, 0.8), Vector3(x2 + 0.5, y + 1.65, 0.8), Vector3(x2, y + 1.65, 0.8), c2)
					quad("inside", Vector3(x2 + 0.5, y + 0.75, 0.79), Vector3(x2, y + 0.75, 0.79), Vector3(x2, y + 1.65, 0.79), Vector3(x2 + 0.5, y + 1.65, 0.79), shade(c2, 0.8))
					x2 += 0.62
	if not surf.is_empty():
		finish("Detail", g, 75, false)
	if shops:
		var i := 0
		while i < bays:
			var span := 2 if rng.randf() < 0.45 and i + 1 < bays else 1
			var a := -w * 0.5 + i * bw
			sign_board(a, a + bw * span, gh - 0.95)
			if rng.randf() < 0.5:                      # a tin or cloth roof over the step
				var c := col(pick(CLOTH))
				var y := gh - 1.05
				var n := int(bw * span / 0.45)
				for k in n:
					var x0 := a + 0.1 + (bw * span - 0.2) * k / n
					var x1 := a + 0.1 + (bw * span - 0.2) * (k + 1) / n
					var cc := c if k % 2 == 0 else col("ece7da")
					quad("paint", Vector3(x0, y - 0.5, 1.5), Vector3(x1, y - 0.5, 1.5), Vector3(x1, y, 0.02), Vector3(x0, y, 0.02), cc)
					quad("paint", Vector3(x1, y - 0.51, 1.5), Vector3(x0, y - 0.51, 1.5), Vector3(x0, y - 0.01, 0.02), Vector3(x1, y - 0.01, 0.02), shade(cc, 0.6))
					if k == 0:
						shade_boxes.append([Vector3(a + 0.1, y - 0.42, 0.1), Vector3(a + bw * span - 0.1, y - 0.36, 1.45), xf])
					quad("paint", Vector3(x0, y - 0.72, 1.5), Vector3(x1, y - 0.72, 1.5), Vector3(x1, y - 0.5, 1.5), Vector3(x0, y - 0.5, 1.5), cc)
			i += span
		finish("Signs", g, 160, false)
	block_solid(Vector3(w, top + 1, depth - 0.4), xf * Transform3D(Basis(), Vector3(0, (top + 1) * 0.5, -depth * 0.5 - 0.2)), true)

func tower(g: Node3D, w: float, depth: float, floors: int) -> void:
	var white := col(pick(["f0ede4", "d9d5cb", "c9c2b4"]))
	var tint := col(pick(["2c4a5a", "1f3b40", "3b4650", "35506b"]))
	var gh := 5.0
	var fh := 3.5
	var top := gh + floors * fh
	for s: float in [-1.0, 1.0]:
		box("concrete", Vector3(s * (w * 0.5 - 0.5) - 0.5, 0, -depth), Vector3(s * (w * 0.5 - 0.5) + 0.5, top + 1.2, 0.35), white, "b")
	quad("tower", Vector3(-w * 0.5 + 1, 0.2, -1.6), Vector3(w * 0.5 - 1, 0.2, -1.6), Vector3(w * 0.5 - 1, gh, -1.6), Vector3(-w * 0.5 + 1, gh, -1.6), shade(tint, 0.6))
	quad("concrete", Vector3(-w * 0.5 + 1, 0.03, 0.3), Vector3(w * 0.5 - 1, 0.03, 0.3), Vector3(w * 0.5 - 1, 0.03, -1.6), Vector3(-w * 0.5 + 1, 0.03, -1.6), col("c9c3b6"))
	quad("concrete", Vector3(-w * 0.5 + 1, gh, -1.6), Vector3(w * 0.5 - 1, gh, -1.6), Vector3(w * 0.5 - 1, gh, 0), Vector3(-w * 0.5 + 1, gh, 0), shade(white, 0.7))
	var n := maxi(3, int((w - 2) / 1.6))
	for f in floors:
		var y := gh + f * fh
		for i in n:           # every pane sits a little differently, so the sky breaks up in them
			var x0 := lerpf(-w * 0.5 + 1, w * 0.5 - 1, float(i) / n)
			var x1 := lerpf(-w * 0.5 + 1, w * 0.5 - 1, float(i + 1) / n)
			var j := rng.randf_range(-0.012, 0.012)
			quad("tower", Vector3(x0, y + 0.75, j), Vector3(x1, y + 0.75, -j), Vector3(x1, y + fh, -j), Vector3(x0, y + fh, j), shade(tint, rng.randf_range(0.8, 1.15)))
		box("concrete", Vector3(-w * 0.5 + 1, y, 0.0), Vector3(w * 0.5 - 1, y + 0.75, 0.16), white, "k")
	quad("concrete", Vector3(-w * 0.5, top, 0.3), Vector3(w * 0.5, top, 0.3), Vector3(w * 0.5, top, -depth), Vector3(-w * 0.5, top, -depth), col("9a958a"))
	quad("concrete", Vector3(w * 0.5, 0, -depth), Vector3(-w * 0.5, 0, -depth), Vector3(-w * 0.5, top, -depth), Vector3(w * 0.5, top, -depth), shade(white, 0.85))
	box("concrete", Vector3(-w * 0.5, top, -0.1), Vector3(w * 0.5, top + 1.2, 0.35), white, "b")
	box("concrete", Vector3(-3, top, -depth + 2), Vector3(3, top + 3.2, -depth + 8), shade(white, 0.9), "b")
	rod("metal", Vector3(2, top + 3.2, -depth + 5), Vector3(2, top + 9, -depth + 5), 0.06, col("c23b2e"))
	for s: float in [-1.0, 1.0]:      # strips of windows down the sides
		var x := s * (w * 0.5 + 0.02)
		for f in floors:
			var y := gh + f * fh + 0.9
			for k in 4:
				var z0 := -2.0 - k * (depth - 3.5) / 4
				var z1 := z0 - (depth - 3.5) / 4 + 0.7
				if s > 0: quad("tower", Vector3(x, y, z0), Vector3(x, y, z1), Vector3(x, y + 1.9, z1), Vector3(x, y + 1.9, z0), shade(tint, rng.randf_range(0.6, 1.1)))
				else: quad("tower", Vector3(x, y, z1), Vector3(x, y, z0), Vector3(x, y + 1.9, z0), Vector3(x, y + 1.9, z1), shade(tint, rng.randf_range(0.6, 1.1)))
	finish("Shell", g, 0, false)
	shade_boxes.append([Vector3(-w * 0.5 + 0.05, 0, -depth), Vector3(w * 0.5 - 0.05, top + 1.1, -1.7), xf])
	shade_boxes.append([Vector3(-w * 0.5 + 0.05, gh, -1.7), Vector3(w * 0.5 - 0.05, top + 1.1, -0.1), xf])
	for i in n + 1:
		var x := lerpf(-w * 0.5 + 1, w * 0.5 - 1, float(i) / n)
		box("metal", Vector3(x - 0.035, gh, 0), Vector3(x + 0.035, top, 0.2), col("aeb4b6"), "kbt")
		box("metal", Vector3(x - 0.04, 0.2, -1.6), Vector3(x + 0.04, gh, -1.5), col("30363a"), "kbt")
	for s: float in [-1.0, 1.0]:
		turned("concrete", Vector3(s * w * 0.22, 0, -0.2), [[0, 0.32], [gh, 0.32]], white, 16)
		block_solid(Vector3(0.56, gh, 0.56), xf * Transform3D(Basis(), Vector3(s * w * 0.22, gh * 0.5, -0.2)))
		block_solid(Vector3(1.0, gh, 2.0), xf * Transform3D(Basis(), Vector3(s * (w * 0.5 - 0.5), gh * 0.5, -0.65)))
	sign_board(-w * 0.5, w * 0.5, gh - 0.9)
	finish("Detail", g, 170, false)
	block_solid(Vector3(w, top, depth - 1.6), xf * Transform3D(Basis(), Vector3(0, top * 0.5, -depth * 0.5 - 0.8)), true)

func block(sx: float, sz: float) -> void:
	var x0 := MAIN + WALK
	var x1 := XS - SIDE - 2.6
	var z0 := SIDE + 3.0
	var z1 := ZS - SIDE - 3.0
	var d := 15.0
	# the avenue side, the back street side, then the two ends between them
	if sx > 0:
		terrace(Vector3(x0, 0, z0 if sz > 0 else -z1), -PI / 2, z1 - z0, 1.35, d)
		terrace(Vector3(x1, 0, z1 if sz > 0 else -z0), PI / 2, z1 - z0, 0.8, 13)
	else:
		terrace(Vector3(-x0, 0, z1 if sz > 0 else -z0), PI / 2, z1 - z0, 1.35, d)
		terrace(Vector3(-x1, 0, z0 if sz > 0 else -z1), -PI / 2, z1 - z0, 0.8, 13)
	var a := x0 + d
	var b := x1 - 13.0
	var lo := a if sx > 0 else -b
	var hi := b if sx > 0 else -a
	for end: float in [z0, z1]:
		var z := end * sz
		var faces_plus := (end == z1) == (sz > 0)
		if faces_plus:
			terrace(Vector3(lo, 0, z), 0, hi - lo, 0.8, 12)
		else:
			terrace(Vector3(hi, 0, z), PI, hi - lo, 0.8, 12)

func outer_ring() -> void:
	var x := XS + SIDE + 2.8
	var z := ZS + SIDE + 2.8
	terrace(Vector3(x, 0, -z), -PI / 2, z - 14, 0.95)
	terrace(Vector3(x, 0, 14), -PI / 2, z - 14, 0.95)
	terrace(Vector3(-x, 0, z), PI / 2, z * 2, 0.95)
	terrace(Vector3(x, 0, z), PI, x * 2, 1.2)
	terrace(Vector3(-x, 0, -z), 0, x * 2, 1.2)

func skyline() -> void:
	xf = Transform3D.IDENTITY
	for i in 46:
		var a := TAU * i / 46 + rng.randf_range(-0.05, 0.05)
		var r := rng.randf_range(210, 330)
		var p := Vector3(sin(a) * r, 0, cos(a) * r * 1.15)
		var w := rng.randf_range(16, 30)
		var h: float = pick([12.0, 18.0, 24.0, 32.0, 46.0, 60.0])
		var m := "far%d" % (1 + rng.randi() % 3)
		xf = Transform3D(Basis(Vector3.UP, a + PI + rng.randf_range(-0.3, 0.3)), p)
		var c := shade(Color.WHITE, rng.randf_range(0.75, 1.0))
		var uv := Rect2(0, 0, w / 24.0, h / 24.0)
		for k in 4:
			quad(m, Vector3(-w / 2, 0, w / 2), Vector3(w / 2, 0, w / 2), Vector3(w / 2, h, w / 2), Vector3(-w / 2, h, w / 2), c, null, uv)
			xf.basis = xf.basis * Basis(Vector3.UP, PI / 2)
		quad("concrete", Vector3(-w / 2, h, w / 2), Vector3(w / 2, h, w / 2), Vector3(w / 2, h, -w / 2), Vector3(-w / 2, h, -w / 2), col("9a958a"))
	finish("Skyline", null, 0, false)


# ---------------------------------------------------------------- plants, lamps, wires, stalls
func many(n: String, mesh: Mesh, at: Array[Transform3D], far := 0.0) -> void:
	var p: Node3D = load("res://scripts/planted.gd").new()
	p.name = n
	p.mesh = mesh
	p.spots = at
	p.far = far
	add(town, p)

func obj_mesh(path: String, m: Material) -> ArrayMesh:
	var src: Mesh = load(path)
	var out := ArrayMesh.new()
	for i in src.get_surface_count():
		var a := src.surface_get_arrays(i)
		var c := PackedColorArray()
		for v: Vector3 in a[Mesh.ARRAY_VERTEX]:
			c.append(Color.WHITE)
		a[Mesh.ARRAY_COLOR] = c
		out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
		out.surface_set_material(i, m)
	return out

func round_tree() -> ArrayMesh:
	# trunk and boughs, then some two hundred leafy twigs whose light falls as on one round crown
	xf = Transform3D.IDENTITY
	var bark := col("6b5a48")
	turned("concrete", Vector3.ZERO, [[0, 0.3], [0.4, 0.2], [2.2, 0.15], [3.4, 0.11]], bark, 9)
	var tips: Array[Vector3] = []
	for i in 7:
		var a := i * 2.4
		var tip := Vector3(sin(a) * rng.randf_range(1.0, 2.0), rng.randf_range(3.8, 5.6), cos(a) * rng.randf_range(1.0, 2.0))
		rod("concrete", Vector3(0, 2.0 + i * 0.18, 0), tip, 0.05, bark)
		tips.append(tip)
	var im := ArrayMesh.new()
	var s: Dictionary = surf["concrete"]
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = s["v"]; arr[Mesh.ARRAY_NORMAL] = s["n"]; arr[Mesh.ARRAY_TEX_UV] = s["t"]; arr[Mesh.ARRAY_COLOR] = s["c"]; arr[Mesh.ARRAY_INDEX] = s["i"]
	var st := SurfaceTool.new()
	st.create_from_arrays(arr)
	st.generate_tangents()
	im.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, st.commit_to_arrays())
	im.surface_set_material(0, mats["concrete"])
	surf = {}
	var v := PackedVector3Array(); var n := PackedVector3Array(); var t := PackedVector2Array(); var c := PackedColorArray(); var ix := PackedInt32Array()
	for i in 230:
		var tip: Vector3 = tips[i % 7]
		var p := tip + Vector3(rng.randfn(0, 0.62), rng.randfn(0, 0.42), rng.randfn(0, 0.62))
		var out := (p - Vector3(0, 3.7, 0)).normalized()
		var b := Basis(Vector3(rng.randfn(), rng.randfn(), rng.randfn()).normalized(), rng.randf() * TAU)
		var size := rng.randf_range(0.42, 0.62)
		var o := v.size()
		var q := Vector2(0.0 if rng.randf() < 0.75 else 0.5, 0.5 * (rng.randi() % 2))
		var dark := clampf(0.45 + p.distance_to(Vector3(0, 4.2, 0)) * 0.28, 0.4, 1.1)
		for k in 4:
			var e := Vector2([-1, 1, 1, -1][k], [-1, -1, 1, 1][k])
			v.append(p + b * Vector3(e.x, e.y, 0) * size)
			n.append(out)
			t.append(q + Vector2(e.x * 0.25 + 0.25, 0.25 - e.y * 0.25))
			c.append(Color(dark * 1.25, dark * 1.25, dark))
		ix.append_array([o, o + 2, o + 1, o, o + 3, o + 2])
	var l := []
	l.resize(Mesh.ARRAY_MAX)
	l[Mesh.ARRAY_VERTEX] = v; l[Mesh.ARRAY_NORMAL] = n; l[Mesh.ARRAY_TEX_UV] = t; l[Mesh.ARRAY_COLOR] = c; l[Mesh.ARRAY_INDEX] = ix
	im.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, l)
	im.surface_set_material(1, shader_mat("leaves", "leaves", {"sway": 0.06, "base": 2.5, "depth": 3.0}))
	return im

func post(p: Vector3, r: float, h: float) -> void:
	var c := CollisionShape3D.new()
	var s := CylinderShape3D.new()
	s.radius = r
	s.height = h
	c.shape = s
	c.position = p + Vector3.UP * h * 0.5
	add(solid, c)

func plants_and_poles() -> void:
	var turn := func(s: float) -> Basis: return Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3.ONE * s)
	for s: float in [-1.0, 1.0]:
		var z := 17.0
		var k := 0
		while z < ZS - 14:
			var p := Vector3(rng.randf_range(-0.15, 0.15), KERB, s * z)
			var t := Transform3D(turn.call(rng.randf_range(0.036, 0.046)), p)
			if rng.randf() < 0.75: palms.append(t)
			else: palms2.append(t)
			post(p, 0.25, 4)
			z += 11.5
			k += 1
		for x: float in [-1.0, 1.0]:
			z = 14.0
			while z < ZS - 10:
				var p := Vector3(x * (MAIN + 0.75), KERB, s * z)
				lamps.append(Transform3D(Basis(Vector3.UP, -x * PI / 2), p))
				post(p, 0.12, 5)
				if z + 13 < ZS - 12 and rng.randf() < 0.7:
					var q := Vector3(x * (MAIN + 1.1), KERB, s * (z + 13))
					trees.append(Transform3D(turn.call(rng.randf_range(0.75, 1.0)), q))
					post(q, 0.25, 3)
				z += 26
	var palm_mat := shader_mat("leaves", "palm", {"sway": 0.22, "base": 5.0, "depth": 4.0})
	many("Palms", obj_mesh("res://plants/palm_straight.obj", palm_mat), palms)
	many("PalmsBent", obj_mesh("res://plants/palm_bend.obj", palm_mat), palms2)
	many("Trees", round_tree(), trees)

	# street lamp
	xf = Transform3D.IDENTITY
	var grey := col("7f8a8c")
	turned("metal", Vector3.ZERO, [[0, 0.17], [0.5, 0.15], [0.55, 0.09], [7.2, 0.06]], grey, 10)
	rod("metal", Vector3(0, 7.1, 0), Vector3(0, 7.8, 1.0), 0.05, grey)
	rod("metal", Vector3(0, 7.8, 1.0), Vector3(0, 8.0, 2.2), 0.045, grey)
	box("metal", Vector3(-0.14, 7.93, 2.0), Vector3(0.14, 8.05, 2.8), col("585f61"), "")
	quad("lamp", Vector3(-0.1, 7.925, 2.1), Vector3(0.1, 7.925, 2.1), Vector3(0.1, 7.925, 2.7), Vector3(-0.1, 7.925, 2.7), Color.WHITE)
	var lm := finish("LampModel")
	var mesh := lm.mesh
	town.remove_child(lm)
	lm.free()
	many("Lamps", mesh, lamps, 200)

	# wooden power poles and sagging wires on the back streets
	for x: float in [-1.0, 1.0]:
		var last: Array[Vector3] = []
		var z := -ZS + 12
		while z < ZS:
			if absf(z) < 7:
				z = 9
			var p := Vector3(x * (XS - SIDE - 0.6), KERB, z)
			turned("concrete", p, [[0, 0.16], [8.2, 0.11]], col("6a5341"), 8)
			box("concrete", p + Vector3(-1.0, 7.4, -0.06), p + Vector3(1.0, 7.52, 0.06), col("5a4636"), "")
			post(p, 0.16, 6)
			var now: Array[Vector3] = []
			for o: float in [-0.9, -0.3, 0.3, 0.9]:
				now.append(p + Vector3(o, 7.6, 0))
				if not last.is_empty():
					var a := last[now.size() - 1]
					var b := now[now.size() - 1]
					for i in 8:
						var f := func(t: float) -> Vector3: return a.lerp(b, t) - Vector3.UP * sin(t * PI) * 0.7
						rod("plastic", f.call(i / 8.0), f.call((i + 1) / 8.0), 0.014, col("16181a"))
			last = now
			z += 27.0
	finish("Wires", null, 0, false)

	# market stalls: a table of fruit under a parasol
	for i in 9:
		var x: float = [-1.0, 1.0][i % 2] * (MAIN + 1.7)
		var z := -ZS + 24.0 + i * 24.5
		if absf(z) < 14: z += 14 * signf(z + 0.01)
		xf = Transform3D(Basis(Vector3.UP, rng.randf_range(-0.15, 0.15)), Vector3(x, KERB, z))
		for lx: float in [-0.75, 0.7]:
			for lz: float in [-0.4, 0.35]:
				box("concrete", Vector3(lx, 0, lz), Vector3(lx + 0.05, 0.72, lz + 0.05), col("7b5a3a"), "b")
		box("concrete", Vector3(-0.85, 0.72, -0.5), Vector3(0.85, 0.77, 0.5), col("8f6b45"), "")
		var c := col(pick(CLOTH))
		quad("inside", Vector3(-0.86, 0.35, 0.51), Vector3(0.86, 0.35, 0.51), Vector3(0.86, 0.775, 0.51), Vector3(-0.86, 0.775, 0.51), shade(c, 0.8), c)
		for k in 6:
			var fruit := col(["d9601a", "e9b51d", "b8321f", "6f9a2c", "e2902a", "8a2f1d"][k])
			var o := Vector3(-0.62 + (k % 3) * 0.56, 0.77, -0.22 + (k / 3) * 0.45)
			turned("plastic", o, [[0, 0.2], [0.09, 0.24]], col(pick(GOODS)), 12)
			for j in 13:
				var a := j * 2.4
				var r := 0.055 * sqrt(j)
				turned("plastic", o + Vector3(sin(a) * r, 0.07 + 0.09 * (1.0 - j / 13.0), cos(a) * r), [[0, 0.02], [0.02, 0.05], [0.055, 0.058], [0.09, 0.04], [0.105, 0.0]], shade(fruit, rng.randf_range(0.8, 1.15)), 7)
		rod("metal", Vector3(0, 0, -0.62), Vector3(0, 2.5, -0.62), 0.025, col("b9bcbc"))
		for k in 8:
			var a0 := TAU * k / 8
			var a1 := TAU * (k + 1) / 8
			var cc := c if k % 2 == 0 else col("f0ebdf")
			var top := Vector3(0, 2.55, -0.62)
			var p0 := Vector3(sin(a0) * 1.35, 2.05, cos(a0) * 1.35 - 0.62)
			var p1 := Vector3(sin(a1) * 1.35, 2.05, cos(a1) * 1.35 - 0.62)
			quad("paint", p0, p1, top, top, cc)
			quad("paint", p1, p0, top, top, shade(cc, 0.55))
			quad("paint", p0 - Vector3.UP * 0.14, p1 - Vector3.UP * 0.14, p1, p0, cc)
		finish("Stall", null, 120)
		block_solid(Vector3(1.7, 1.0, 1.0), xf * Transform3D(Basis(), Vector3(0, 0.5, 0)))

	# lights at the big crossing
	for s: float in [-1.0, 1.0]:
		for x: float in [-1.0, 1.0]:
			var p := Vector3(x * (MAIN + 0.7), KERB, s * (SIDE + 0.8))
			xf = Transform3D(Basis(Vector3.UP, 0.0 if s * x > 0 else PI), p)
			turned("metal", Vector3.ZERO, [[0, 0.09], [3.4, 0.07]], col("e0b81f"), 10)
			box("plastic", Vector3(-0.17, 2.5, 0.08), Vector3(0.17, 3.45, 0.3), col("15181a"), "")
			for k in 3:
				var cc := Color(["ff3b2a", "3a2c0a", "0a2c14"][k]).srgb_to_linear()
				turned_disc("lamp" if k == 0 else "plastic", Vector3(0, 3.28 - k * 0.3, 0.305), 0.1, cc)
			post(p, 0.1, 3)
	finish("TrafficLights", null, 140)

func turned_disc(m: String, at: Vector3, r: float, c: Color) -> void:
	for i in 10:
		var a := TAU * i / 10
		var b := TAU * (i + 1) / 10
		quad(m, at + Vector3(cos(a), sin(a), 0) * r, at + Vector3(cos(b), sin(b), 0) * r, at, at, c)
