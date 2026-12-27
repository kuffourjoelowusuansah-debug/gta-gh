class_name Burg
extends Node3D
## One town of the wide Earth, put together from its street plan and the building set of its region while you travel. Work is done on another core.

const CELL := 110.0

static var _kits := {}                  # style: what the file holds; the last few are kept
static var _mats := {}                  # material name: material; "sign:xx" for each language
static var _lock := Mutex.new()
static var _plans := {}

var t: Earth.Town1
var style := ""
var job := -1
var made := false
var cells: Array = []                    # {at, shell, fine: [[variant, transform]], node, near, job}
var houses: Array = []                  # [variant, transform, scale]
var solid: StaticBody3D
var streets: Streets
var out: Array = []                      # nodes made on the other core
var hard := PackedVector3Array()
var outlines: Array = []
var lamps: Array = []
var roots: Node3D
var mark_at := Vector3.INF               # before the famous building, if there is one
var _busy := {}
var _tick := 0.0

static func plan_of(town: Earth.Town1) -> Streets:
	_lock.lock()
	var s: Streets = _plans.get(town.n)
	_lock.unlock()
	if s: return s
	s = Streets.new(town, Styles.look(Styles.of(town)))
	s.lay()
	_lock.lock()
	if _plans.size() > 14: _plans.erase(_plans.keys()[0])
	_plans[town.n] = s
	_lock.unlock()
	return s

static func kit(style: String) -> Dictionary:
	_lock.lock()
	if not _kits.has(style):
		var f := FileAccess.open_compressed("res://earth/kits/%s.kit" % style, FileAccess.READ, FileAccess.COMPRESSION_ZSTD)
		if _kits.size() > 3:
			for k: String in _kits.keys():
				if k != "common":
					_kits.erase(k)
					break
		_kits[style] = f.get_var()
	var k: Dictionary = _kits[style]
	_lock.unlock()
	return k

static func _photo(shader: String, photo: String, extra := {}) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = load("res://shaders/%s.gdshader" % shader)
	m.set_shader_parameter("photo", load("res://textures/%s.png" % photo))
	m.set_shader_parameter("bumps", load("res://textures/%s_n.png" % photo))
	m.set_shader_parameter("noise", load("res://textures/noise.png"))
	for k: String in extra: m.set_shader_parameter(k, extra[k])
	return m

static func _plain(rough: float, metal := 0.0, photo := "", metres := 1.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.vertex_color_use_as_albedo = true
	m.roughness = rough
	m.metallic = metal
	if photo != "":
		m.albedo_texture = load("res://textures/%s.png" % photo)
		m.uv1_scale = Vector3.ONE / metres
		m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
		if ResourceLoader.exists("res://textures/%s_n.png" % photo):
			m.normal_enabled = true
			m.normal_texture = load("res://textures/%s_n.png" % photo)
	return m

## The same materials the great cities were built with. Called once from the main core.
static func ready_mats() -> void:
	if _mats.size(): return
	for k: Array in [["brick", Vector2(2.25, 2.4), 1.75, 0.35, 0.88], ["stone", Vector2(4.5, 3.6), 1.75, 0.45, 0.88], ["tile", Vector2(1.6, 1.6), 1.75, 0.2, 0.45], ["slate", Vector2(4.2, 6.0), 1.7, 0.1, 0.7]]:
		_mats[k[0]] = _photo("masonry", k[0], {"metres": k[1], "gain": k[2], "dirt": k[3], "rough": k[4]})
	_mats["plaster"] = _photo("masonry", "wall", {"metres": Vector2(4.2, 6.4), "gain": 1.5, "dirt": 0.5, "rough": 0.88})
	_mats["wood"] = _photo("masonry", "boards_wall", {"metres": Vector2(1.6, 1.6), "gain": 1.9, "dirt": 0.25, "rough": 0.8})
	_mats["wall"] = _photo("wall", "wall")
	_mats["road"] = _photo("road", "asphalt")
	_mats["concrete"] = _plain(0.9, 0.0, "concrete", 2.0)
	_mats["paving"] = _plain(0.88, 0.0, "paving", 1.7)
	_mats["cobbles"] = _plain(0.85, 0.0, "cobbles", 1.6)
	_mats["pavers"] = _plain(0.88, 0.0, "pavers", 1.3)
	_mats["grass"] = _plain(0.97, 0.0, "grass", 3.6)
	_mats["paint"] = _plain(0.55)
	_mats["metal"] = _plain(0.42, 0.6)
	_mats["plastic"] = _plain(0.5)
	_mats["shutter"] = _plain(0.6, 0.25, "shutter")
	_mats["glass"] = Glow.pane(0.0)
	_mats["tower"] = Glow.pane(0.75)
	Glow.pool()
	var i := _plain(0.8)
	i.emission_enabled = true; i.emission = Color("ffe2b0"); i.emission_energy_multiplier = 0.06
	_mats["inside"] = i
	var l := _plain(0.4)
	l.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_mats["lamp"] = l
	var p := _plain(0.05)
	p.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	p.metallic_specular = 0.9
	_mats["pane"] = p
	for k: Array in [["board", "boards"], ["upright", "upright"]]:
		var b := _plain(0.4, 0.0, k[1])
		b.emission_enabled = true; b.emission = Color.WHITE; b.emission_texture = b.albedo_texture; b.emission_energy_multiplier = 0.45
		_mats[k[0]] = b

static func mat(m: String, signs := "") -> Material:
	if m != "sign": return _mats.get(m, _mats["paint"])
	var k := "sign:" + signs
	if not _mats.has(k): _mats[k] = _plain(0.5, 0.0, "signs_" + signs)
	return _mats[k]


func start(town: Earth.Town1) -> void:
	t = town
	name = "Burg_" + t.id.validate_node_name()
	ready_mats()
	style = Styles.of(t)
	mat("sign", Styles.look(style)["signs"])
	job = WorkerThreadPool.add_task(_build, false, "town")

func wait() -> void:
	if job >= 0: WorkerThreadPool.wait_for_task_completion(job)
	job = -1
	for c: Dictionary in _busy.values(): WorkerThreadPool.wait_for_task_completion(c["job"])
	_busy.clear()

func _exit_tree() -> void:
	wait()
	for n: Node in out: n.free()
	out.clear()

## Hangs up what is ready. Returns true once the town stands.
func collect() -> bool:
	if made: return true
	if job >= 0:
		if not WorkerThreadPool.is_task_completed(job): return false
		WorkerThreadPool.wait_for_task_completion(job)
		job = -1
	roots = out[0]
	out.clear()
	add_child(roots)
	made = true
	return true

# ---------------------------------------------------------------- on another core
func _build() -> void:
	streets = plan_of(t)
	var k := kit(style)
	var root := Node3D.new()
	var flat := {}
	for m: String in streets.surf:
		var a: Array = streets.surf[m]
		flat[m] = a
		if m != "paint":
			for i: int in a[5]: hard.append(a[0][i])
	var mi := MeshInstance3D.new()
	mi.name = "Streets"
	mi.mesh = _mesh(flat, 2.0)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	root.add_child(mi)
	_settle(k)
	# buildings go into squares, each drawn as one
	var of := {}
	for h: Array in houses:
		var o: Vector3 = (h[1] as Transform3D).origin
		var c := Vector2i(int(floorf(o.x / CELL)), int(floorf(o.z / CELL)))
		if not of.has(c): of[c] = []
		of[c].append(h)
	for c: Vector2i in of:
		var list: Array = of[c]
		var mid := Vector3.ZERO
		for h: Array in list: mid += h[1].origin / list.size()
		var n := Node3D.new()
		n.position = mid
		root.add_child(n)
		var shell := {}
		var signs := {}
		var shade := [PackedVector3Array(), PackedInt32Array()]
		for h: Array in list:
			var x := Transform3D(h[1].basis, h[1].origin - mid) * Transform3D(Basis().scaled(Vector3(h[2], 1, 1)), Vector3.ZERO)
			_join(shell, h[0]["shell"], x)
			_join(signs, h[0]["signs"], x)
			for b: Array in h[0]["shade"]: _shade(shade, b, x)
		var a := MeshInstance3D.new()
		a.mesh = _mesh(shell)
		a.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		n.add_child(a)
		if signs.size():
			var s := MeshInstance3D.new()
			s.mesh = _mesh(signs)
			s.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			s.visibility_range_end = 230 + CELL * 0.5
			n.add_child(s)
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
			n.add_child(s)
		cells.append({"at": mid, "list": list, "node": n, "near": null, "job": -1, "mesh": null})
	_things(root, k)
	out.append(root)

static func _shade(s: Array, b: Array, x: Transform3D) -> void:
	var p: Vector3 = b[0]
	var q: Vector3 = b[1]
	var y: Transform3D = x * (b[2] as Transform3D)
	var o: int = s[0].size()
	for i in 8: s[0].append(y * Vector3(q.x if i & 1 else p.x, q.y if i & 2 else p.y, q.z if i & 4 else p.z))
	for i: int in [0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5]: s[1].append(o + i)

static func _join(into: Dictionary, parts: Dictionary, x: Transform3D) -> void:
	var turn := Transform3D(x.basis.orthonormalized(), Vector3.ZERO)
	for m: String in parts:
		var p: Array = parts[m]
		if not into.has(m): into[m] = [PackedVector3Array(), PackedVector3Array(), PackedVector2Array(), null, PackedColorArray(), PackedInt32Array()]
		var a: Array = into[m]
		var o: int = a[0].size()
		a[0].append_array(x * (p[0] as PackedVector3Array))
		a[1].append_array(turn * (p[1] as PackedVector3Array))
		a[2].append_array(p[2])
		a[4].append_array(p[3])
		var ix: PackedInt32Array = p[4].duplicate()
		if o > 0:
			for i in ix.size(): ix[i] += o
		a[5].append_array(ix)

const BUMPY := ["brick", "stone", "tile", "slate", "plaster", "wood", "wall", "road", "concrete", "paving", "cobbles", "pavers", "grass"]

func _mesh(parts: Dictionary, _scale := 1.0) -> ArrayMesh:
	var am := ArrayMesh.new()
	var signs: String = Styles.look(style)["signs"]
	for m: String in parts:
		var p: Array = parts[m]
		var arr := []
		arr.resize(Mesh.ARRAY_MAX)
		arr[Mesh.ARRAY_VERTEX] = p[0]; arr[Mesh.ARRAY_NORMAL] = p[1]; arr[Mesh.ARRAY_TEX_UV] = p[2]; arr[Mesh.ARRAY_COLOR] = p[4]; arr[Mesh.ARRAY_INDEX] = p[5]
		if m == "road": arr[Mesh.ARRAY_TEX_UV2] = p[3]
		if m in BUMPY:
			var st := SurfaceTool.new()
			st.create_from_arrays(arr)
			st.generate_tangents()
			arr = st.commit_to_arrays()
		var bare: bool = m in ["paint", "metal", "plastic", "glass", "lamp", "inside", "pane", "tower"]
		if bare: arr[Mesh.ARRAY_TEX_UV] = null
		am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr, [], {}, 0 if m == "road" or bare else Mesh.ARRAY_FLAG_COMPRESS_ATTRIBUTES)
		am.surface_set_material(am.get_surface_count() - 1, mat(m, signs))
	return am


# ---- which house stands where
var _r := RandomNumberGenerator.new()
var _kinds := {}

func _settle(k: Dictionary) -> void:
	_r.seed = hash(t.id) ^ 0x51ed
	for h: Dictionary in k["houses"]:
		if not _kinds.has(h["kind"]): _kinds[h["kind"]] = []
		_kinds[h["kind"]].append(h)
	# a town uses only some of the houses, so that neighbours in the same country still differ
	for q: Array in [["row", 5], ["free", 4], ["corner", 2], ["tower", 3]]:
		var l: Array = _kinds.get(q[0], [])
		while l.size() > q[1]: l.remove_at(_r.randi() % l.size())
	if t.port: outlines.append(PackedVector2Array([Vector2(440, -500), Vector2(720, -500), Vector2(720, 500), Vector2(440, 500)]))
	for i in streets.faces.size():
		var sides: Array = streets.faces[i][0]
		var outer: bool = streets.faces[i][1] < 0
		if i == streets.square:
			_square(sides)
			continue
		if outer:
			if sides.all(func(s: Streets.Stretch) -> bool: return s.open): continue
		elif sides.any(func(s: Streets.Stretch) -> bool: return s.open): continue
		var room := 1e9
		var mid := Vector2.ZERO
		if not outer:
			for s: Streets.Stretch in sides: mid += s.a / sides.size()
			for s: Streets.Stretch in sides: room = minf(room, absf((mid - s.a).dot(Streets.left_of(s.d))) - s.h)
		for q in sides.size(): _row(sides, q, room, outer)
		if not outer and room > 27: _trees_in(mid, room - 20)
	_outskirts()

## Houses along the roads out of town.
func _outskirts() -> void:
	var yard: float = streets.look.get("yard", 4.0)
	for l in streets.links:
		if not l["country"] or l["b"] >= streets.nodes.size(): continue
		var line := streets.line_of(l)
		var x := 14.0
		var side := 1.0
		var long := 0.0
		for k in line.size() - 1: long += line[k].distance_to(line[k + 1])
		while x < long - 4:
			side = -side
			var u := x
			var k := 0
			while k < line.size() - 2 and u > line[k].distance_to(line[k + 1]):
				u -= line[k].distance_to(line[k + 1])
				k += 1
			var d := (line[k + 1] - line[k]).normalized()
			var n := Streets.left_of(d) * side
			var p: Vector2 = line[k] + d * u + n * (float(l["h"]) + 3.0 + yard)
			var h: Dictionary = _kinds["free"][_r.randi() % _kinds["free"].size()]
			if (p + n * float(h["deep"])).length() < t.r + 9: _place(h, Transform3D(Basis(Vector3.UP, atan2(-n.x, -n.y)), Vector3(p.x, 0.02, p.y)), 1.0, 2.6)
			x += 9.5

var trees: Array = []
var palms: Array = []

func _trees_in(mid: Vector2, r: float) -> void:
	for i in 4:
		var p := mid + Vector2(_r.randf_range(-r, r), _r.randf_range(-r, r)) * 0.7
		if _free(p, 2.5): _tree(Vector3(p.x, Streets.KERB, p.y))

func _tree(p: Vector3) -> void:
	var look := streets.look
	var x := Transform3D(Basis(Vector3.UP, _r.randf() * TAU).scaled(Vector3.ONE * _r.randf_range(0.8, 1.2)), p)
	if _r.randf() < look.get("palms", 0.0) or look.get("trees", "") == "":
		if look.get("palms", 0.0) > 0: palms.append(x)
	else: trees.append(x)

## Whether nothing stands at a place yet.
func _free(p: Vector2, r: float) -> bool:
	for o: PackedVector2Array in outlines:
		if o[0].distance_squared_to(p) > 2500: continue
		if Geometry2D.is_point_in_polygon(p, o): return false
		for k in 4:
			if Geometry2D.get_closest_point_to_segment(p, o[k], o[(k + 1) % 4]).distance_to(p) < r: return false
	return true

func _off_roads(o: PackedVector2Array, more: float) -> bool:
	for l in streets.links:
		var line := streets.line_of(l)
		for k in line.size() - 1:
			for e in 4:
				var a := o[e]; var b := o[(e + 1) % 4]
				var q := Geometry2D.get_closest_points_between_segments(a, b, line[k], line[k + 1])
				if q[0].distance_to(q[1]) < l["h"] + more: return false
	return true

func _place(h: Dictionary, at: Transform3D, wide := 1.0, check := 0.0) -> bool:
	var w: float = h["w"] * wide
	var o := PackedVector2Array()
	for k: Vector2 in [Vector2(-0.5, 0), Vector2(0.5, 0), Vector2(0.5, -1), Vector2(-0.5, -1)]:
		var p := at * Vector3(k.x * w, 0, k.y * float(h["deep"]) + (float(h.get("reach", 0)) if k.y == 0 else 0.0))
		o.append(Vector2(p.x, p.z))
	if check > 0:
		if not _off_roads(o, check): return false
		var small := PackedVector2Array()
		var c := (o[0] + o[2]) * 0.5
		for p in o: small.append(c + (p - c) * 0.93)
		for x: PackedVector2Array in outlines:
			if x[0].distance_squared_to(o[0]) > 6400: continue
			if Geometry2D.intersect_polygons(small, x).size(): return false
	outlines.append(o)
	houses.append([h, at, wide])
	return true

func _row(sides: Array, i: int, room: float, outer: bool) -> void:
	var s: Streets.Stretch = sides[i]
	if s.open: return
	var u: Streets.Stretch = sides[(i + 1) % sides.size()]
	var r: Streets.Stretch = sides[i - 1]
	var look := streets.look
	var W := Streets.WALK
	var a := Streets.meet(r.b + Streets.left_of(r.d) * (r.h + (W if not r.open else 5.0)), r.d, s.a + Streets.left_of(s.d) * (s.h + W), s.d)
	var b := Streets.meet(s.b + Streets.left_of(s.d) * (s.h + W), s.d, u.a + Streets.left_of(u.d) * (u.h + (W if not u.open else 5.0)), u.d)
	var l := (b - a).dot(s.d)
	if l < 7: return
	var mid := (s.a + s.b) * 0.5
	var out_there := mid.length() / t.r                    # 0 in the middle, 1 at the edge
	var loose: bool = look.get("loose", false) and (out_there > 0.42 or t.k < 2) and s.h < 7
	if t.k < 2 and outer and _r.randf() < 0.6: loose = true
	var yaw := atan2(s.d.y, -s.d.x)
	var turn := Basis(Vector3.UP, yaw)
	var n := Streets.left_of(s.d)
	var deep := 40.0 if outer else room - 4.0
	var at := func(x: float, back: float) -> Transform3D:         # x from the end b, as seen from the street
		var p: Vector2 = b - s.d * x + n * back
		return Transform3D(turn, Vector3(p.x, Streets.KERB, p.y))
	var tall: float = 0.0 if outer else look.get("tower", 0.0) * [0, 0, 0, 0.7, 1.0][t.k] * clampf(1.15 - out_there * 1.3, 0, 1) * (1.3 if s.h > 7 else 0.8)
	if loose:
		var yard: float = look.get("yard", 4.0)
		var x := _r.randf_range(1.5, 4.0)
		while x < l - 8:
			var h: Dictionary = _kinds["free"][_r.randi() % _kinds["free"].size()]
			var w: float = h["w"]
			if x + w > l - 0.5 or h["deep"] + yard > deep + 2:
				x += 3
				continue
			if _place(h, at.call(x + w * 0.5, yard + _r.randf_range(0, 1.5)), 1.0, 2.2):
				if _r.randf() < 0.6:
					var q: Transform3D = at.call(x - 1.2, yard * 0.6)
					var p := Vector2(q.origin.x, q.origin.z)
					if _free(p, 1.0): _tree(q.origin)
				x += w + _r.randf_range(3.0, 7.0)
			else: x += 4
		return
	var x := 0.0
	var fits: Array = _kinds["row"].filter(func(h: Dictionary) -> bool: return h["deep"] <= deep + 0.6)
	if fits.is_empty():
		if deep < 7: return
		fits = _kinds["row"]
	# at a corner a house that shows two sides, if the block is deep enough
	var cut := 0.0
	var bend := s.turn
	if not outer and bend < PI - 0.05 and not u.open: cut = 11.0 * (1 + cos(bend)) / maxf(0.3, sin(bend)) if bend > 1.2 else 13.0
	if not outer:
		x = maxf(0, cut) if absf(bend - PI) > 0.1 else 0.0
	else: x = 0.3
	var end := l - 0.2
	if r.turn < PI + 0.3 and end - x > 14:              # the first house as you walk along: the corner
		var h: Dictionary = _kinds["corner"][_r.randi() % _kinds["corner"].size()]
		if h["deep"] <= deep + 1 and _place(h, at.call(end - h["w"] * 0.5, 0.0), 1.0, 3.0): end -= h["w"]
	var pick: Array = []
	var sum := 0.0
	while true:
		var left := end - x - sum
		if tall > 0 and deep >= 17 and left > 26 and _r.randf() < tall:
			var h: Dictionary = _kinds["tower"][_r.randi() % _kinds["tower"].size()]
			if h["w"] < left - 8:
				pick.append(h)
				sum += h["w"]
				continue
		var ok := fits.filter(func(h: Dictionary) -> bool: return h["w"] <= left * 1.1)
		if ok.is_empty(): break
		var h: Dictionary = ok[_r.randi() % ok.size()]
		pick.append(h)
		sum += h["w"]
		if t.k < 2 and _r.randf() < 0.3: 
			sum += 3.0                       # a gap now and then in small places
			pick.append({})
	if pick.is_empty(): return
	var wide := clampf((end - x) / maxf(sum, 1), 0.88, 1.12)
	for h: Dictionary in pick:
		if h.is_empty():
			x += 3.0 * wide
			continue
		var w: float = h["w"] * wide
		_place(h, at.call(x + w * 0.5, 0.0), wide, 3.0 if outer else 0.9)
		x += w

## Finds a place on the square where the whole building stays off the roads.
func _fit(h: Dictionary, mid: Vector2, n: Vector2, room: float) -> bool:
	for wide: float in [1.0, 0.8, 0.65]:
		for step: float in [0.0, 0.2, 0.4, 0.6, 0.85]:
			for a in 12:
				for turn in 12:
					var m := n.rotated(turn * PI / 6)
					var c: Vector2 = mid + n.rotated(a * TAU / 12) * room * step
					var o: Vector2 = c + m * float(h["deep"]) * 0.5
					if _place(h, Transform3D(Basis(Vector3.UP, atan2(-m.x, -m.y)), Vector3(o.x, Streets.KERB, o.y)), wide, 1.0): return true
				if step == 0.0: break
	return false

func _square(sides: Array) -> void:
	var mid := streets.middle
	var k := 0                                      # it faces the longest side
	for i in sides.size():
		if sides[i].a.distance_to(sides[i].b) > sides[k].a.distance_to(sides[k].b): k = i
	var n := Streets.left_of(sides[k].d)
	var turn := Basis(Vector3.UP, atan2(-n.x, -n.y))
	var room := 1e9
	for s: Streets.Stretch in sides: room = minf(room, absf((mid - s.a).dot(Streets.left_of(s.d))) - s.h)
	if Landmarks.OF.has(t.id):
		var h: Dictionary = kit("mark-" + Landmarks.OF[t.id][0])["houses"][0]
		houses.append([h, Transform3D(turn, Vector3(mid.x, Streets.KERB, mid.y)), 1.0])
		mark_at = Vector3(mid.x, 0, mid.y) + turn * Vector3(0, 0, h["deep"] * 0.5 + 4)
		var o := PackedVector2Array()
		for c: Vector2 in [Vector2(-0.5, 0.5), Vector2(0.5, 0.5), Vector2(0.5, -0.5), Vector2(-0.5, -0.5)]:
			var p := turn * Vector3(c.x * h["w"], 0, c.y * h["deep"])
			o.append(mid + Vector2(p.x, p.z))
		outlines.append(o)
	else:
		var h: Dictionary = _kinds["holy"][0]
		if not _fit(h, mid, n, room):
			for q: Dictionary in _kinds["holy"].slice(1) + _kinds["free"]:
				if _fit(q, mid, n, room): break
		if room > 17:
			var stalls: Array = kit("common")["houses"].filter(func(x: Dictionary) -> bool: return x["kind"] == "stall")
			for i in 7:
				var p := mid - n * (room - 7) + Streets.left_of(n) * (i - 3) * 5.2
				if absf(i - 3) * 5.2 > room - 5 or not _r.randf() < 0.75: continue
				_place(stalls[_r.randi() % 3], Transform3D(turn, Vector3(p.x, Streets.KERB, p.y)))
	for i in sides.size():                      # trees round it
		var s: Streets.Stretch = sides[i]
		var ln := s.from.distance_to(s.to)
		var x := 9.0
		while x < ln - 8:
			var p := s.from + s.d * x + Streets.left_of(s.d) * 4.6
			if _free(p, 2.4): _tree(Vector3(p.x, Streets.KERB, p.y))
			x += 9.5


# ---- lamps, trees, benches
func _things(root: Node3D, k: Dictionary) -> void:
	var props: Dictionary = k["props"]
	var kinds: Array = props.keys().filter(func(x: String) -> bool: return not x.ends_with("?") and not x in ["lamp", "lights"])
	var put := {"lamp": [], "lights": []}
	solid = StaticBody3D.new()
	solid.name = "Solid"
	root.add_child(solid)
	for i in streets.faces.size():
		var sides: Array = streets.faces[i][0]
		if streets.faces[i][1] > 0 and sides.any(func(s: Streets.Stretch) -> bool: return s.open): continue
		for s: Streets.Stretch in sides:
			if s.open: continue
			var l := s.from.distance_to(s.to)
			var inw := Streets.left_of(s.d)
			var turn := Basis(Vector3.UP, atan2(-inw.x, -inw.y))
			var x := 10.0 + _r.randf() * 3
			var q := _r.randi() % 3
			while x < l - 9:
				var p2 := s.from + s.d * x + inw * 0.85
				var p := Vector3(p2.x, Streets.KERB, p2.y)
				x += 8.8
				q += 1
				if not _off(p2, 1.0): continue
				if q % 3 == 0:
					put["lamp"].append(Transform3D(turn, p))
					_post(p, 0.12, 5)
				elif s.h > 7 or _r.randf() < 0.4:
					_tree(p)
					_post(p, 0.25, 3)
			x = 14.0 + _r.randf() * 6
			while x < l - 12:
				var p2 := s.from + s.d * x + inw * 1.25
				x += _r.randf_range(14, 30) * (1.0 if t.k > 1 else 1.8)
				if kinds.is_empty() or not _off(p2, 1.6): continue
				var w: String = kinds[_r.randi() % kinds.size()]
				if not put.has(w): put[w] = []
				var y := Transform3D(turn, Vector3(p2.x, Streets.KERB, p2.y))
				put[w].append(y)
				var sz: Vector3 = props.get(w + "?", Vector3.ZERO)
				if sz != Vector3.ZERO: _box(sz, y * Transform3D(Basis(), Vector3(0, sz.y * 0.5, 0)))
			if s.h > 7 and s.turn < PI - 0.5 and l > 40:
				var p2 := s.to - s.d * 4.2 + inw * 0.6
				put["lights"].append(Transform3D(Basis(Vector3.UP, atan2(-s.d.x, -s.d.y)), Vector3(p2.x, Streets.KERB, p2.y)))
				_post(Vector3(p2.x, Streets.KERB, p2.y), 0.1, 3)
	for h: Array in houses:
		for b: Array in h[0]["solids"]:
			var x: Transform3D = h[1] * Transform3D(Basis(), Vector3((b[1] as Transform3D).origin.x * float(h[2]), b[1].origin.y, b[1].origin.z)) * Transform3D(b[1].basis, Vector3.ZERO)
			_box(Vector3(b[0].x * float(h[2]), b[0].y, b[0].z), x)
	lamps = put["lamp"]
	_group(root, Glow.pool(), lamps, 0, 230)
	for w: String in put:
		if put[w].size() and props.has(w):
			var parts := {}
			_join(parts, props[w], Transform3D.IDENTITY)
			_group(root, _mesh(parts), put[w], 0, 200.0 if w in ["lamp", "lights"] else 130.0)
	var pl: Dictionary = Land.me.kit if Land.me else {}
	for e: Array in [[streets.look.get("trees", ""), trees], ["palm", palms]]:
		if e[1].is_empty() or not pl.has(e[0]): 
			if e[0] == "blossom" and pl.has("round"): e[0] = "round"
			else: continue
		_group(root, pl[e[0]][0], e[1], 0, 110, true)
		if pl[e[0]][2]:
			_group(root, pl[e[0]][1], e[1], 110, 240)
			_group(root, pl[e[0]][2], e[1], 240, 0)
		else: _group(root, pl[e[0]][1], e[1], 110, 0)
	var c := CollisionShape3D.new()
	var f := ConcavePolygonShape3D.new()
	f.backface_collision = true
	f.set_faces(hard)
	c.shape = f
	solid.add_child(c)
	hard = PackedVector3Array()
	if t.port:
		var a: Node3D = (load("res://earth/airport.scn") as PackedScene).instantiate()
		for e in a.find_children("*", "Label3D", true, false):
			if e.text == "Airport": e.text = t.name + " Airport"
			elif e.text == t.name: e.text = "Accra"
		root.add_child(a)

func _off(p: Vector2, r: float) -> bool:                    # clear of every road that crosses the pavement
	for l in streets.links:
		if not l["open"]: continue
		var line := streets.line_of(l)
		for k in line.size() - 1:
			if Geometry2D.get_closest_point_to_segment(p, line[k], line[k + 1]).distance_to(p) < l["h"] + r: return false
	return true

func _post(p: Vector3, r: float, h: float) -> void: _box(Vector3(r * 2, h, r * 2), Transform3D(Basis(), p + Vector3.UP * h * 0.5))

func _box(size: Vector3, x: Transform3D) -> void:
	var c := CollisionShape3D.new()
	var b := BoxShape3D.new()
	b.size = size
	c.shape = b
	c.transform = x
	solid.add_child(c)

## Many of the same, in groups that stand close together.
func _group(root: Node3D, mesh: Mesh, list: Array, from: float, to: float, shadow := false) -> void:
	var of := {}
	for x: Transform3D in list:
		var c := Vector2i(int(floorf(x.origin.x / 100)), int(floorf(x.origin.z / 100)))
		if not of.has(c): of[c] = []
		of[c].append(x)
	for c: Vector2i in of: Land.me._many(root, mesh, of[c], from, to, shadow) if Land.me else null


# ---------------------------------------------------------------- while you are there
## Frames, balconies and shop goods are made for the squares next to you.
func near(eye: Vector3, dt: float) -> void:
	_tick -= dt
	if not made or _tick > 0: return
	_tick = 0.25
	for i in cells.size():
		var c: Dictionary = cells[i]
		var d := Vector2(eye.x - position.x - c["at"].x, eye.z - position.z - c["at"].z).length()
		if _busy.has(i):
			if WorkerThreadPool.is_task_completed(c["job"]):
				WorkerThreadPool.wait_for_task_completion(c["job"])
				_busy.erase(i)
				var m := MeshInstance3D.new()
				m.mesh = c["mesh"]
				c["mesh"] = null
				m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
				c["node"].add_child(m)
				c["near"] = m
		elif d < 130 + CELL * 0.3 and c["near"] == null and _busy.size() < 2:
			c["job"] = WorkerThreadPool.add_task(_fine.bind(c), false, "town detail")
			_busy[i] = c
		elif d > 210 + CELL * 0.5 and c["near"] != null:
			c["near"].queue_free()
			c["near"] = null

func busy() -> bool: return not made or _busy.size() > 0

func _fine(c: Dictionary) -> void:
	var parts := {}
	for h: Array in c["list"]:
		var x := Transform3D(h[1].basis, h[1].origin - c["at"]) * Transform3D(Basis().scaled(Vector3(h[2], 1, 1)), Vector3.ZERO)
		_join(parts, h[0]["fine"], x)
	c["mesh"] = _mesh(parts)

func outline() -> Array: return outlines
