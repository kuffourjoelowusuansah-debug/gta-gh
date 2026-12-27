class_name Land
extends Node3D
## The open Earth round you: ground, sea, lakes, rivers, highways and plants, made in pieces by the other processor cores as you move.
## Far pieces are large and coarse; they are cut into four as you come near.

const ROOT := 6000.0
const DEEP := 5                      # level 5 is a root, level 0 the finest: 187.5 m
const N := 32
const SIZE0 := ROOT / 32.0
const FAR := 9000.0

class Piece:
	var key: Vector3i                # level, column, row
	var size := 0.0
	var x0 := 0.0                    # its corner in the world
	var z0 := 0.0
	var node: Node3D
	var heights := PackedFloat32Array()
	var top := 0.0                   # highest and lowest ground on it
	var low := 0.0
	var made := false
	var job := -1
	var parts := {}
	var body: StaticBody3D
	var faces := PackedVector3Array()
	var kids: Array = []

var pieces := {}
var roots := {}
var focus: Node3D                    # what the land is laid round
var kit := {}                        # plants: kind: [near, middle, flat picture]
var mats := {}
var quick := 3
var _wait: Array = []
var _busy: Array = []
var _seen := 0.0
var _bits := {}
static var me: Land

func _init() -> void: me = self

func _ready() -> void:
	name = "Land"
	Earth.load_all()
	quick = clampi(OS.get_processor_count() - 2, 1, 4)
	var g := ShaderMaterial.new()
	g.shader = load("res://shaders/country.gdshader")
	for k: Array in [["grass", "grass"], ["grass_n", "grass_n"], ["wood", "forest"], ["sand", "sand"], ["rock", "rock"], ["earth", "ground"], ["noise", "noise"]]: g.set_shader_parameter(k[0], load("res://textures/%s.png" % k[1]))
	mats["land"] = g
	var w := ShaderMaterial.new()
	w.shader = load("res://shaders/water.gdshader")
	w.set_shader_parameter("noise", load("res://textures/noise.png"))
	mats["sea"] = w
	var v: ShaderMaterial = w.duplicate()
	v.set_shader_parameter("deep", Color("1d332c"))
	v.set_shader_parameter("pale", Color("4b6150"))
	v.set_shader_parameter("rough_sea", 0.5)
	mats["river"] = v
	var r := ShaderMaterial.new()
	r.shader = load("res://shaders/road.gdshader")
	for k: Array in [["photo", "asphalt"], ["bumps", "asphalt_n"], ["noise", "noise"]]: r.set_shader_parameter(k[0], load("res://textures/%s.png" % k[1]))
	mats["road"] = r
	var c := StandardMaterial3D.new()
	c.vertex_color_use_as_albedo = true
	c.albedo_texture = load("res://textures/concrete.png")
	c.uv1_triplanar = true
	c.uv1_world_triplanar = true
	c.uv1_scale = Vector3.ONE * 0.4
	c.roughness = 0.9
	mats["stone"] = c
	var p := StandardMaterial3D.new()
	p.vertex_color_use_as_albedo = true
	p.roughness = 0.6
	mats["paint"] = p
	if ResourceLoader.exists("res://earth/plants.res"): 
		var pl: Resource = load("res://earth/plants.res")
		kit = pl.get_meta("kit")
		(pl.get_meta("flat") as ShaderMaterial).set_shader_parameter("photo", load("res://textures/trees_far.png"))

func _exit_tree() -> void:
	for p: Piece in _busy: WorkerThreadPool.wait_for_task_completion(p.job)
	_busy.clear()
	if me == self: me = null

## The drawn world has moved: put every piece where it belongs now.
func settle() -> void:
	for k: Vector3i in pieces:
		var p: Piece = pieces[k]
		if p.node:
			p.node.position = Earth.local(p.x0, p.z0)
			p.node.reset_physics_interpolation()
	RenderingServer.global_shader_parameter_set("shift", Vector2(fposmod(Earth.ox, 960.0), fposmod(Earth.oz, 960.0)))

func _process(dt: float) -> void:
	_collect()
	_seen -= dt
	if _seen > 0 or focus == null: return
	_seen = 0.15
	look()

func eye() -> Vector3:
	return focus.global_position if focus else Vector3.ZERO

func look() -> void:
	var e := eye()
	var wx := Earth.dx(e.x + Earth.ox)
	var wz := e.z + Earth.oz
	var high := e.y + Earth.oy
	_wait.clear()
	var need := {}
	var r := int(ceilf(FAR / ROOT))
	var ci := int(floorf(wx / ROOT))
	var cj := int(floorf(wz / ROOT))
	for i in range(ci - r, ci + r + 1):
		for j in range(cj - r, cj + r + 1):
			if j < -45 or j > 44: continue
			var x := i * ROOT
			var d := Vector2(maxf(absf(Earth.dx(x + ROOT * 0.5 - wx)) - ROOT * 0.5, 0), maxf(absf((j + 0.5) * ROOT - wz) - ROOT * 0.5, 0)).length()
			if d > FAR: continue
			_visit(Vector3i(DEEP, posmod(i + 90, 180) - 90, j), wx, wz, high, true, need)
	for k: Vector3i in pieces.keys():
		if not need.has(k) and pieces[k].made: _drop(k)
	_wait.sort_custom(func(a: Array, b: Array) -> bool: return a[0] < b[0])
	_start()

func _dist(k: Vector3i, wx: float, wz: float, high: float) -> float:
	var s := ROOT / (1 << (DEEP - k.x))
	var dx := maxf(absf(Earth.dx((k.y + 0.5) * s - wx)) - s * 0.5, 0)
	var dz := maxf(absf((k.z + 0.5) * s - wz) - s * 0.5, 0)
	var p: Piece = pieces.get(k)
	var dy := maxf(high - (p.top if p and p.made and p.top > -900 else 40.0), 0) * 0.8
	return Vector3(dx, dy, dz).length()

## Shows a piece, or its four quarters once all of them are there. Returns whether something is shown.
func _visit(k: Vector3i, wx: float, wz: float, high: float, show: bool, need: Dictionary) -> void:
	need[k] = true
	var d := _dist(k, wx, wz, high)
	var s := ROOT / (1 << (DEEP - k.x))
	var p: Piece = pieces.get(k)
	if p == null or not p.made:
		_wait.append([d + s * 0.5, k])
		return
	if k.x == 0 or d > s * 1.15:
		p.node.visible = show
		if k.x == 0: _touch(p, d)
		return
	var all := true
	var kids: Array = []
	for q in 4: kids.append(Vector3i(k.x - 1, k.y * 2 + q % 2, k.z * 2 + q / 2))
	for q: Vector3i in kids:
		var c: Piece = pieces.get(q)
		if c == null or not c.made: all = false
	p.node.visible = show and not all
	for q: Vector3i in kids: _visit(q, wx, wz, high, show and all, need)

func _drop(k: Vector3i) -> void:
	var p: Piece = pieces[k]
	if p.node: p.node.queue_free()
	pieces.erase(k)

func _start() -> void:
	for w: Array in _wait:
		if _busy.size() >= quick: return
		if pieces.has(w[1]): continue
		var p := Piece.new()
		p.key = w[1]
		p.size = ROOT / (1 << (DEEP - p.key.x))
		p.x0 = p.key.y * p.size
		p.z0 = p.key.z * p.size
		pieces[p.key] = p
		p.job = WorkerThreadPool.add_task(_make.bind(p), false, "land")
		_busy.append(p)

var _born := 0
func _collect() -> void:
	_born = 0
	var i := 0
	while i < _busy.size():
		var p: Piece = _busy[i]
		if _born < 2 and WorkerThreadPool.is_task_completed(p.job):
			WorkerThreadPool.wait_for_task_completion(p.job)
			_busy.remove_at(i)
			_born += 1
			p.node = p.parts["node"]
			p.parts.clear()
			p.node.visible = false
			p.node.position = Earth.local(p.x0, p.z0)
			add_child(p.node)
			p.made = true
			_seen = 0
		else: i += 1

## Whether the finest ground lies all round a place in the drawn world.
func fine_at(x: float, z: float) -> bool:
	var i := int(floorf(Earth.dx(x + Earth.ox) / SIZE0))
	var j := int(floorf((z + Earth.oz) / SIZE0))
	for a in range(-1, 2):
		for b in range(-1, 2):
			var p: Piece = pieces.get(Vector3i(0, posmod(i + a + 2880, 5760) - 2880, j + b))
			if p == null or not p.made: return false
	return true

## Whether everything close by is there; for the loading picture.
func close_by() -> bool:
	if _busy.size() or _wait.size(): return false
	return not pieces.is_empty()

# solid ground only near something that can fall through it
func _touch(p: Piece, d: float) -> void:
	if d < 330 and p.body == null and p.faces.size():
		p.body = StaticBody3D.new()
		p.body.collision_layer = 1
		p.body.collision_mask = 0
		p.body.set_meta("land", true)
		var cs := CollisionShape3D.new()
		var s := ConcavePolygonShape3D.new()
		s.backface_collision = true
		s.set_faces(p.faces)
		cs.shape = s
		p.body.add_child(cs)
		p.node.add_child(p.body)
	elif d > 520 and p.body:
		p.body.queue_free()
		p.body = null

## The ground as it is drawn, at a place in the drawn world. Falls back on the reckoned height where nothing is drawn yet.
func height(x: float, z: float) -> float:
	var wx := Earth.dx(x + Earth.ox)
	var wz := z + Earth.oz
	var i := int(floorf(wx / SIZE0))
	var j := int(floorf(wz / SIZE0))
	var p: Piece = pieces.get(Vector3i(0, i, j))
	if p and p.made:
		var h := lie(p, wx - p.x0, wz - p.z0)
		if h > -900: return h - Earth.oy
	return Earth.ground(bit_at(wx, wz), wx - i * SIZE0, wz - j * SIZE0).x - Earth.oy

func bit_at(wx: float, wz: float) -> Earth.Bit:
	var k := Vector2i(int(floorf(wx / SIZE0)), int(floorf(wz / SIZE0)))
	if not _bits.has(k):
		if _bits.size() > 60: _bits.clear()
		_bits[k] = Earth.bit(k.x * SIZE0, k.y * SIZE0, SIZE0)
	return _bits[k]

static func lie(p: Piece, x: float, z: float) -> float:
	var c := p.size / N
	var u := clampf(x / c, 0, N - 0.001)
	var v := clampf(z / c, 0, N - 0.001)
	var i := int(u)
	var j := int(v)
	u -= i
	v -= j
	var w := N + 3
	var o := (j + 1) * w + i + 1
	var h := p.heights
	if u + v < 1: return h[o] + (h[o + 1] - h[o]) * u + (h[o + w] - h[o]) * v
	return h[o + w + 1] + (h[o + w] - h[o + w + 1]) * (1 - u) + (h[o + 1] - h[o + w + 1]) * (1 - v)

## The water over a place in the drawn world, or -1000 where it is dry land.
func water(x: float, z: float) -> float:
	var wx := Earth.dx(x + Earth.ox)
	var wz := z + Earth.oz
	var b := bit_at(wx, wz)
	x = wx - b.x0
	z = wz - b.z0
	for p: Array in b.boxes:
		if x - p[0] > -700 and x - p[0] < 900 and absf(z - p[1]) < 704: return -Earth.oy
	if not b.names.has("dry"):
		var near := 999.0
		for d in b.cd: near = minf(near, d)
		b.names["dry"] = near > 90 and b.wets.is_empty()
	if b.names["dry"]: return -1000.0
	var g := Earth.ground(b, x, z)
	var best := g.z if g.y < 12 else -1000.0
	var i := 0
	while i < b.wets.size():
		var a := Vector2(b.wets[i], b.wets[i + 1])
		var c := Vector2(b.wets[i + 2], b.wets[i + 3])
		var q := Geometry2D.get_closest_point_to_segment(Vector2(x, z), a, c)
		if q.distance_to(Vector2(x, z)) < b.wets[i + 6] + 1: best = maxf(best, lerpf(b.wets[i + 4], b.wets[i + 5], a.distance_to(q) / maxf(0.1, a.distance_to(c))))
		i += 7
	return best - Earth.oy if best > -900 else -1000.0


# ---------------------------------------------------------------- one piece, on another core
func _make(p: Piece) -> void:
	var b := Earth.bit(p.x0, p.z0, p.size, p.size / N * 1.5)
	var c := p.size / N
	var w := N + 3
	var many := w * w
	var f4 := Earth.field(b, -c, -c, w, c, p.key.x < 3)
	p.heights = f4[0]
	var fd := f4[1]; var fl := f4[2]; var ft := f4[3]
	var info := PackedVector3Array()          # metres from the water, its level, town
	info.resize(many)
	p.top = -1e9
	p.low = 1e9
	for k in many:
		var h := p.heights[k]
		info[k] = Vector3(maxf(fd[k], (h - fl[k] - 4.0) * 9.0) if fd[k] < 100 else fd[k], fl[k], ft[k])      # high above the water is not a beach
		if h > -900:
			p.top = maxf(p.top, h)
			p.low = minf(p.low, h)
	var root := Node3D.new()
	var tints: Array[Color] = []
	var lives: Array[String] = []
	for k in 25:
		tints.append(Earth.tint_at(p.x0 + p.size * (k % 5) / 4.0, p.z0 + p.size * (k / 5) / 4.0).srgb_to_linear())
		var cc: Color = tints[k]
		tints[k] = Color(cc.r / (1 + cc.r * 1.9), cc.g / (1 + cc.g * 2.1), cc.b / (1 + cc.b * 2.6)) * 0.95
		var lum := maxf(tints[k].get_luminance(), 0.012)             # dark woods seen from space are not black from close by
		if lum < 0.13: tints[k] *= pow(0.13 / lum, 0.6)
		lives.append(Earth.life_at(p.x0 + p.size * (k % 5) / 4.0, p.z0 + p.size * (k / 5) / 4.0))
	var ws := PackedFloat32Array()              # woods, fields, sand, snow in the 25 points
	for l in lives: ws.append_array([{"taiga": 0.75, "woods": 0.75, "jungle": 0.85, "tropic": 0.45, "farm": 0.1, "med": 0.12}.get(l, 0.0), 1.0 if l == "farm" else 0.0, {"sand": 1.0, "rock": 0.25}.get(l, 0.0), {"ice": 1.0, "tundra": 0.32}.get(l, 0.0)])
	var up := absf(Earth.lat(p.z0 + p.size * 0.5))
	var line := lerpf(265, 142, Earth.smooth(30, 45, up)) if up < 45 else maxf(0, 142 - (up - 45) * 4.4)       # where snow lies all year
	var v := PackedVector3Array(); var n := PackedVector3Array(); var t := PackedVector2Array(); var t2 := PackedVector2Array(); var col := PackedColorArray()
	var full := N + 1
	for j in full:
		for i in full:
			var o := (j + 1) * w + i + 1
			var h := p.heights[o]
			var hl := p.heights[o - 1]; var hr := p.heights[o + 1]; var hu := p.heights[o - w]; var hd := p.heights[o + w]
			if minf(minf(hl, hr), minf(hu, hd)) < -900: n.append(Vector3.UP)
			else: n.append(Vector3(hl - hr, 2 * c, hu - hd).normalized())
			v.append(Vector3(i * c, h, j * c))
			var u := i * 4.0 / N
			var q := j * 4.0 / N
			var iu := mini(int(u), 3)
			var iq := mini(int(q), 3)
			u -= iu
			q -= iq
			var k := iq * 5 + iu
			var a0 := (1 - u) * (1 - q); var a1 := u * (1 - q); var a2 := (1 - u) * q; var a3 := u * q
			var m := Vector4.ZERO
			for e in 4: m[e] = ws[k * 4 + e] * a0 + ws[k * 4 + 4 + e] * a1 + ws[k * 4 + 20 + e] * a2 + ws[k * 4 + 24 + e] * a3
			var f := info[o]
			m.w = maxf(m.w, Earth.smooth(line - 18, line + 22, h))
			m.x *= 1 - m.w
			m.z = maxf(m.z, 0.95 * Earth.smooth(34, 14, f.x) * (1.0 if m.w < 0.6 else 0.0))
			m.x *= Earth.smooth(20, 70, f.x) * (1 - f.z)
			m.y *= 1 - f.z
			var cc := tints[k].lerp(tints[k + 1], u).lerp(tints[k + 5].lerp(tints[k + 6], u), q)
			cc.a = f.z * 0.7
			col.append(cc)
			t.append(Vector2(m.z, m.w))
			t2.append(Vector2(m.x, m.y))
	var ix := PackedInt32Array()
	for j in N:
		for i in N:
			var o := j * full + i
			if minf(minf(v[o].y, v[o + 1].y), minf(v[o + full].y, v[o + full + 1].y)) < -900: continue
			ix.append_array([o, o + 1, o + full, o + 1, o + full + 1, o + full])
			if p.key.x == 0:
				for e: int in [o, o + 1, o + full, o + 1, o + full + 1, o + full]: p.faces.append(v[e])
	# a hem all round hides the cracks beside coarser pieces
	var hem := p.size * 0.02 + 1.0
	for side in 4:
		for i in N:
			var a: int; var e: int
			match side:
				0: a = i; e = i + 1
				1: a = N * full + i + 1; e = N * full + i
				2: a = (i + 1) * full; e = i * full
				3: a = i * full + N; e = (i + 1) * full + N
			if v[a].y < -900 or v[e].y < -900: continue
			var o := v.size()
			for g: int in [a, e]:
				v.append(v[g] - Vector3(0, hem, 0)); n.append(n[g]); t.append(t[g]); t2.append(t2[g]); col.append(col[g])
			ix.append_array([a, o, e, e, o, o + 1])
	if ix.size():
		var arr := []
		arr.resize(Mesh.ARRAY_MAX)
		arr[Mesh.ARRAY_VERTEX] = v; arr[Mesh.ARRAY_NORMAL] = n; arr[Mesh.ARRAY_TEX_UV] = t; arr[Mesh.ARRAY_TEX_UV2] = t2; arr[Mesh.ARRAY_COLOR] = col; arr[Mesh.ARRAY_INDEX] = ix
		var tan := PackedFloat32Array()
		tan.resize(v.size() * 4)
		for i in v.size(): tan[i * 4] = 1.0; tan[i * 4 + 3] = 1.0
		arr[Mesh.ARRAY_TANGENT] = tan
		_mesh(root, arr, mats["land"], p.key.x > 1)
	_wet(p, b, info, root)
	var st := {}
	if p.key.x <= 4:
		_rivers(p, root)
		_roads(p, b, st)
		for k: String in st: _mesh(root, st[k].out(), mats[k], true, k == "stone")
	if p.key.x <= 2: _plant(p, b, info, lives, root)
	p.parts["node"] = root

func _mesh(root: Node3D, arr: Array, m: Material, plain := true, shadow := false) -> MeshInstance3D:
	if (arr[Mesh.ARRAY_VERTEX] as PackedVector3Array).is_empty(): return null
	var am := ArrayMesh.new()
	am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	am.surface_set_material(0, m)
	var mi := MeshInstance3D.new()
	mi.mesh = am
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if shadow else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	root.add_child(mi)
	return mi

## Sea and lakes: flat water wherever the ground lies under it.
func _wet(p: Piece, b: Earth.Bit, info: PackedVector3Array, root: Node3D) -> void:
	var c := p.size / N
	var w := N + 3
	var v := PackedVector3Array()
	var ix := PackedInt32Array()
	var all := true
	var any := false
	for j in range(1, N + 2):
		for i in range(1, N + 2):
			var wet := info[j * w + i].x < 3
			any = any or wet
			all = all and wet and p.heights[j * w + i] > -900 and absf(info[j * w + i].y) < 0.01
	if not any and p.low > 1: return
	if all:
		v = PackedVector3Array([Vector3.ZERO, Vector3(p.size, 0, 0), Vector3(0, 0, p.size), Vector3(p.size, 0, p.size)])
		ix = PackedInt32Array([0, 1, 2, 1, 3, 2])
	else:
		for j in N:
			for i in N:
				var o := (j + 1) * w + i + 1
				var level := -1e9
				for q: int in [o, o + 1, o + w, o + w + 1]:
					if info[q].x < 1.0 and p.heights[q] < info[q].y + 0.2 and p.heights[q] > -900: level = maxf(level, info[q].y)
				if level < -1e8: continue
				var s := v.size()
				for q: Vector2i in [Vector2i(i, j), Vector2i(i + 1, j), Vector2i(i, j + 1), Vector2i(i + 1, j + 1)]:
					v.append(Vector3(q.x * c, info[(q.y + 1) * w + q.x + 1].y if absf(info[(q.y + 1) * w + q.x + 1].y - level) < 2 else level, q.y * c))
				ix.append_array([s, s + 1, s + 2, s + 1, s + 3, s + 2])
	if ix.is_empty(): return
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	var n := PackedVector3Array()
	n.resize(v.size())
	n.fill(Vector3.UP)
	arr[Mesh.ARRAY_VERTEX] = v; arr[Mesh.ARRAY_NORMAL] = n; arr[Mesh.ARRAY_INDEX] = ix
	_mesh(root, arr, mats["sea"])

func _rivers(p: Piece, root: Node3D) -> void:
	var v := PackedVector3Array()
	var ix := PackedInt32Array()
	for r: int in Earth.rivers_near(p.x0 + p.size * 0.5, p.z0 + p.size * 0.5, p.size * 0.5 + 60):
		var w := Earth.way(r, true)
		if w.half < p.size / 900.0: continue
		var sx := Earth.dx(w.x[0] * 0.1 - p.x0) - w.x[0] * 0.1
		var m := w.x.size()
		var last := -5
		for i in m:
			var x := w.x[i] * 0.1 + sx
			var z := w.z[i] * 0.1 - p.z0
			var i2 := mini(i + 1, m - 1)
			var inside := x >= 0 and x < p.size and z >= 0 and z < p.size
			var i0 := maxi(i - 1, 0)
			var px := w.x[i0] * 0.1 + sx
			var pz := w.z[i0] * 0.1 - p.z0
			if not inside and not (px >= 0 and px < p.size and pz >= 0 and pz < p.size): continue
			var d := Vector2((w.x[i2] - w.x[i0]) * 0.1, (w.z[i2] - w.z[i0]) * 0.1).normalized()
			var o := Vector2(-d.y, d.x) * (w.half + 2.0)
			var s := v.size()
			v.append(Vector3(x + o.x, w.y[i], z + o.y))
			v.append(Vector3(x - o.x, w.y[i], z - o.y))
			if last == i - 1: ix.append_array([s - 2, s - 1, s, s - 1, s + 1, s])
			last = i
	if ix.is_empty(): return
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	var n := PackedVector3Array()
	n.resize(v.size())
	n.fill(Vector3.UP)
	arr[Mesh.ARRAY_VERTEX] = v; arr[Mesh.ARRAY_NORMAL] = n; arr[Mesh.ARRAY_INDEX] = ix
	_mesh(root, arr, mats["river"])

class Tris:
	var v := PackedVector3Array()
	var n := PackedVector3Array()
	var t := PackedVector2Array()
	var t2 := PackedVector2Array()
	var c := PackedColorArray()
	var ix := PackedInt32Array()
	func quad(a: Vector3, b: Vector3, d: Vector3, e: Vector3, col: Color, u0 := 9.0, u1 := 9.0) -> void:
		var o := v.size()
		var nn := (b - a).cross(d - a).normalized()
		for q: Vector3 in [a, b, d, e]:
			v.append(q); n.append(nn); c.append(col); t.append(Vector2(q.x, q.z) * 0.38)
		t2.append(Vector2(u0, 0)); t2.append(Vector2(u1, 0)); t2.append(Vector2(u1, 0)); t2.append(Vector2(u0, 0))
		ix.append_array([o, o + 2, o + 1, o, o + 3, o + 2])
	func out() -> Array:
		var arr := []
		arr.resize(Mesh.ARRAY_MAX)
		var tan := PackedFloat32Array()
		tan.resize(v.size() * 4)
		for i in v.size(): tan[i * 4] = 1.0; tan[i * 4 + 3] = 1.0
		arr[Mesh.ARRAY_VERTEX] = v; arr[Mesh.ARRAY_NORMAL] = n; arr[Mesh.ARRAY_TEX_UV] = t; arr[Mesh.ARRAY_TEX_UV2] = t2; arr[Mesh.ARRAY_COLOR] = c; arr[Mesh.ARRAY_TANGENT] = tan; arr[Mesh.ARRAY_INDEX] = ix
		return arr

const WIDTH := 4.4
func _roads(p: Piece, b: Earth.Bit, st: Dictionary) -> void:
	var near := p.key.x <= 1
	var lift := 0.0 if p.key.x < 3 else 2.5         # seen from so far, the ground does not know of the road
	for r: int in Earth.roads_near(p.x0 + p.size * 0.5, p.z0 + p.size * 0.5, p.size * 0.5 + 60):
		var w := Earth.way(r)
		var sx := Earth.dx(w.x[0] * 0.1 - p.x0) - w.x[0] * 0.1
		var m := w.x.size()
		var had := false
		var pc: Vector3
		var po: Vector3
		var along := 0.0
		for i in m:
			var at := Vector3(w.x[i] * 0.1 + sx, w.y[i] + lift, w.z[i] * 0.1 - p.z0)
			var i0 := maxi(i - 1, 0)
			var i2 := mini(i + 1, m - 1)
			var d := Vector2((w.x[i2] - w.x[i0]), (w.z[i2] - w.z[i0])).normalized()
			var o := Vector3(-d.y, 0, d.x)             # to the right of the way
			if i > 0:
				var qx := w.x[i0] * 0.1 + sx
				var qz := w.z[i0] * 0.1 - p.z0
				var mx := (qx + at.x) * 0.5
				var mz := (qz + at.z) * 0.5
				if mx >= 0 and mx < p.size and mz >= 0 and mz < p.size:
					if not had:
						pc = Vector3(qx, w.y[i0] + lift, qz)
						var ip := maxi(i0 - 1, 0)
						var e := Vector2((w.x[i] - w.x[ip]), (w.z[i] - w.z[ip])).normalized()
						po = Vector3(-e.y, 0, e.x)
					_stretch(p, st, pc, po, at, o, w.over[i0] > 0 or w.over[i] > 0, near, i, b)
					had = true
				else: had = false
			pc = at
			po = o

func _stretch(p: Piece, st: Dictionary, a: Vector3, ao: Vector3, e: Vector3, eo: Vector3, bridge: bool, near: bool, i: int, b: Earth.Bit) -> void:
	for k: String in ["road", "stone", "paint"]:
		if not st.has(k): st[k] = Tris.new()
	var road: Tris = st["road"]
	var grey := Color(0.62, 0.6, 0.57)
	road.quad(a - ao * WIDTH, a, e, e - eo * WIDTH, Color.WHITE, 0.0, WIDTH)
	road.quad(a, a + ao * WIDTH, e + eo * WIDTH, e, Color.WHITE, WIDTH, 0.0)
	var down := Vector3(0, -0.5, 0)
	var stone: Tris = st["stone"]
	if not bridge:
		if near:
			for s: float in [-1.0, 1.0]:
				var q := [a + ao * s * WIDTH, a + ao * s * (WIDTH + 1.7) + down, e + eo * s * (WIDTH + 1.7) + down, e + eo * s * WIDTH]
				if s < 0: q.reverse()
				stone.quad(q[0], q[1], q[2], q[3], Color(0.42, 0.38, 0.32))
	else:
		var deck := Vector3(0, -1.1, 0)
		for s: float in [-1.0, 1.0]:
			var a1 := a + ao * s * WIDTH; var e1 := e + eo * s * WIDTH
			var a2 := a + ao * s * (WIDTH + 0.35); var e2 := e + eo * s * (WIDTH + 0.35)
			var up := Vector3(0, 0.95, 0)
			var faces := [[a1, a1 + up, e1 + up, e1], [a1 + up, a2 + up, e2 + up, e1 + up], [a2 + up, a2 + deck, e2 + deck, e2 + up]]
			for f: Array in faces:
				if s > 0: f.reverse()
				stone.quad(f[0], f[1], f[2], f[3], grey)
		stone.quad(e - eo * (WIDTH + 0.35) + deck, e + eo * (WIDTH + 0.35) + deck, a + ao * (WIDTH + 0.35) + deck, a - ao * (WIDTH + 0.35) + deck, grey * 0.8)
		# a pair of pillars under every joint
		var foot := lie(p, a.x, a.z) - 1.0
		if a.y - foot > 2.2 and foot > -900:
			for s: float in [-1.0, 1.0]:
				var c := a + ao * s * 2.9
				for k in 6:
					var t0 := TAU * k / 6
					var t1 := TAU * (k + 1) / 6
					var u0 := Vector3(cos(t0), 0, sin(t0)) * 0.6
					var u1 := Vector3(cos(t1), 0, sin(t1)) * 0.6
					stone.quad(Vector3(c.x, foot, c.z) + u1, Vector3(c.x, foot, c.z) + u0, c + deck + u0, c + deck + u1, grey * 0.9)
	if not near: return
	var lift := Vector3(0, 0.02, 0)
	var paint: Tris = st["paint"]
	for s: float in [-1.0, 1.0]: paint.quad(a + ao * (s * 4.1 - 0.06) + lift, a + ao * (s * 4.1 + 0.06) + lift, e + eo * (s * 4.1 + 0.06) + lift, e + eo * (s * 4.1 - 0.06) + lift, Color(0.7, 0.69, 0.64))
	var long := a.distance_to(e)
	var many := maxi(1, int(round(long / 9.0)))
	for k in many:
		var f0 := (k + 0.1) / many
		var f1 := (k + 0.45) / many
		var c0 := a.lerp(e, f0) + lift
		var c1 := a.lerp(e, f1) + lift
		var o0 := ao.lerp(eo, f0) * 0.06
		var o1 := ao.lerp(eo, f1) * 0.06
		paint.quad(c0 - o0, c0 + o0, c1 + o1, c1 - o1, Color(0.7, 0.69, 0.64))
	if p.key.x == 0:
		var ar := a + ao * (WIDTH + 0.2); var al := a - ao * (WIDTH + 0.2); var er := e + eo * (WIDTH + 0.2); var el := e - eo * (WIDTH + 0.2)
		p.faces.append_array([al, ar, er, al, er, el])
		if not bridge: p.faces.append_array([al, el, el - eo * 2.4 - Vector3(0, 0.8, 0), al, el - eo * 2.4 - Vector3(0, 0.8, 0), al - ao * 2.4 - Vector3(0, 0.8, 0), ar, er, er + eo * 2.4 - Vector3(0, 0.8, 0), ar, er + eo * 2.4 - Vector3(0, 0.8, 0), ar + ao * 2.4 - Vector3(0, 0.8, 0)])
		else:
			var up := Vector3(0, 0.95, 0)
			p.faces.append_array([al, el, el + up, al, el + up, al + up, ar, er, er + up, ar, er + up, ar + up])


# ---------------------------------------------------------------- what grows
#  kind, how many on a hectare, how much they keep to woods (0 anywhere ... 1 only in thickets)
const GROWS := {
	"ice": [["stone", 0.8, 0.0]],
	"tundra": [["low", 9, 0.3], ["stone", 3, 0.0], ["fir", 2, 0.9]],
	"taiga": [["fir", 95, 0.6], ["birch", 14, 0.7]],
	"woods": [["oak", 46, 0.6], ["round", 22, 0.5], ["fir", 12, 0.9]],
	"farm": [["oak", 5, 0.4], ["round", 5, 0.4], ["scrub", 5, 0.4]],
	"med": [["scrub", 26, 0.3], ["round", 9, 0.4], ["cypress", 6, 0.6]],
	"steppe": [["scrub", 12, 0.4], ["stone", 1, 0.0], ["round", 1.4, 0.8]],
	"sand": [["scrub", 0.9, 0.7], ["palm", 0.35, 0.95], ["stone", 0.4, 0.0]],
	"rock": [["scrub", 9, 0.4], ["stone", 5, 0.2], ["cactus", 6, 0.3]],
	"savanna": [["acacia", 10, 0.4], ["scrub", 11, 0.4], ["round", 2, 0.6]],
	"jungle": [["jungle", 88, 0.35], ["palm", 12, 0.4], ["round", 14, 0.4]],
	"tropic": [["jungle", 30, 0.6], ["palm", 16, 0.4], ["round", 14, 0.4]]}
const REACH := {"scrub": 260.0, "low": 160.0, "stone": 330.0, "cactus": 420.0}

func _plant(p: Piece, b: Earth.Bit, info: PackedVector3Array, lives: Array[String], root: Node3D) -> void:
	if kit.is_empty(): return
	var w := N + 3
	var cell := p.size / N
	var part := 2 if p.key.x == 0 else 1
	var got := {}
	var lon := Earth.lon(p.x0)
	var south := p.z0 > 0
	# the same seed for every finest square, so that a tree stands in the same place seen from near and far
	var each := 1 << p.key.x
	for sj in each:
		for si in each:
			var r := RandomNumberGenerator.new()
			r.seed = hash(Vector2i(p.key.y * each + si, p.key.z * each + sj))
			var ex := (si + 0.5) / each
			var ey := (sj + 0.5) / each
			var life: String = lives[clampi(int(round(ey * 4)), 0, 4) * 5 + clampi(int(round(ex * 4)), 0, 4)]
			for g: Array in GROWS[life]:
				var kind: String = g[0]
				if kind == "cactus" and not (lon < -30): continue
				if south and lon > 110 and lon < 156: kind = {"oak": "gum", "round": "gum", "acacia": "gum", "fir": "gum", "cypress": "gum"}.get(kind, kind)
				elif south and lon < 0 and kind == "gum": kind = "round"
				var many: int = int(float(g[1]) * 3.5156 * (1.25 if p.key.x < 2 else 0.6))
				var small: bool = REACH.has(kind)
				if small and p.key.x > 0: continue
				for k in many:
					var x := (si + r.randf()) * SIZE0
					var z := (sj + r.randf()) * SIZE0
					var luck := r.randf()
					var big := r.randf()
					var yaw := r.randf() * TAU
					var clump := Earth.n3.get_noise_2d((p.x0 + x) * 3.1 + 900, (p.z0 + z) * 3.1) * 1.4 + 0.5
					if luck > lerpf(1.0, clump, g[2]): continue
					var o := (int(z / cell) + 1) * w + int(x / cell) + 1
					var f := info[o]
					if f.x < (24 if kind != "palm" else 9) or f.z > 0.02 or info[o + w + 1].z > 0.02 or info[o + 1].z > 0.02 or info[o + w].z > 0.02: continue
					var h0 := p.heights[o]
					if h0 < -900 or absf(p.heights[o + 1] - h0) + absf(p.heights[o + w] - h0) > cell * (1.0 if kind in ["fir", "jungle", "stone"] else 0.6): continue
					var h := lie(p, x, z)
					if h < f.y + 1.0: continue
					if b.wets.size() and _in_river(b, x, z): continue
					if b.segs.size() and _by_road(b, x, z): continue
					var s := lerpf(0.72, 1.4, big)
					var gk := [kind, int(x / p.size * part), int(z / p.size * part)]
					if not got.has(gk): got[gk] = []
					got[gk].append(Transform3D(Basis(Vector3.UP, yaw).scaled(Vector3(s, s * lerpf(0.9, 1.15, luck), s)), Vector3(x, h - 0.12, z)))
	if p.key.x <= 1: _hedges(p, b, info, lives, south and lon > 110 and lon < 156, got, part)
	for gk: Array in got:
		var kind: String = gk[0]
		if not kit.has(kind): continue
		var set: Array = kit[kind]
		var list: Array = got[gk]
		var reach: float = REACH.get(kind, 0.0)
		if p.key.x == 0:
			_many(root, set[0], list, 0, 85, reach == 0)
			if reach > 0: _many(root, set[1], list, 85, reach)
			else:
				_many(root, set[1], list, 85, 190)
				_many(root, set[2], list, 190, 0)
		else: _many(root, set[2], list, 0, 0)

## Bushes and trees along the edges of the fields, the same strips the ground is painted in.
func _hedges(p: Piece, b: Earth.Bit, info: PackedVector3Array, lives: Array[String], gums: bool, got: Dictionary, part: int) -> void:
	if not lives.has("farm"): return
	var w := N + 3
	var cell := p.size / N
	for down: bool in [true, false]:
		var gap := 120.0 if down else 80.0
		var first: float = p.x0 if down else p.z0
		for l in range(int(ceilf(first / gap)), int(floorf((first + p.size) / gap)) + 1):
			var r := RandomNumberGenerator.new()
			var a := 0.0
			var seg := -1
			while a < p.size:
				if int(a / SIZE0) != seg:               # the same bushes whether seen from near or far
					seg = int(a / SIZE0)
					a = seg * SIZE0
					r.seed = hash(Vector3i(l, int(roundf((p.z0 if down else p.x0) / SIZE0)) + seg, 1 if down else 0))
				a += r.randf_range(4, 10)
				var luck := r.randf()
				var kind := "scrub" if luck < 0.55 else (("gum" if gums else ("oak" if luck < 0.68 else "round")) if luck < 0.8 else "")
				var off := r.randf_range(-1.4, 1.4)
				var yaw := r.randf() * TAU
				var s := r.randf_range(0.65, 1.15)
				if kind == "" or p.key.x > 0 and kind == "scrub" or a >= p.size: continue
				var x := l * gap - p.x0 + off if down else a
				var z := a if down else l * gap - p.z0 + off
				if x < 0 or z < 0 or x >= p.size or z >= p.size: continue
				if lives[clampi(int(round(z / p.size * 4)), 0, 4) * 5 + clampi(int(round(x / p.size * 4)), 0, 4)] != "farm": continue
				var o := (int(z / cell) + 1) * w + int(x / cell) + 1
				var f := info[o]
				if f.x < 24 or f.z > 0.02 or info[o + w + 1].z > 0.02 or p.heights[o] < -900: continue
				if b.wets.size() and _in_river(b, x, z) or b.segs.size() and _by_road(b, x, z): continue
				var gk := [kind, int(x / p.size * part), int(z / p.size * part)]
				if not got.has(gk): got[gk] = []
				got[gk].append(Transform3D(Basis(Vector3.UP, yaw).scaled(Vector3(s, s, s)), Vector3(x, lie(p, x, z) - 0.12, z)))

func _in_river(b: Earth.Bit, x: float, z: float) -> bool:
	var i := 0
	while i < b.wets.size():
		if Geometry2D.get_closest_point_to_segment(Vector2(x, z), Vector2(b.wets[i], b.wets[i + 1]), Vector2(b.wets[i + 2], b.wets[i + 3])).distance_to(Vector2(x, z)) < b.wets[i + 6] + 7: return true
		i += 7
	return false

func _by_road(b: Earth.Bit, x: float, z: float) -> bool:
	var i := 0
	while i < b.segs.size():
		if Geometry2D.get_closest_point_to_segment(Vector2(x, z), Vector2(b.segs[i], b.segs[i + 1]), Vector2(b.segs[i + 2], b.segs[i + 3])).distance_to(Vector2(x, z)) < 10: return true
		i += 7
	return false

func _many(root: Node3D, mesh: Mesh, list: Array, from: float, to: float, shadow := false) -> void:
	if mesh == null: return
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = mesh
	mm.instance_count = list.size()
	# visibility goes by the middle of the group, so the group stands round its own middle
	var mid := Vector3.ZERO
	for t: Transform3D in list: mid += t.origin
	mid /= list.size()
	var buf := PackedFloat32Array()
	buf.resize(list.size() * 12)
	var i := 0
	for t: Transform3D in list:
		var q := t.basis
		var o := t.origin - mid
		buf[i] = q.x.x; buf[i + 1] = q.y.x; buf[i + 2] = q.z.x; buf[i + 3] = o.x
		buf[i + 4] = q.x.y; buf[i + 5] = q.y.y; buf[i + 6] = q.z.y; buf[i + 7] = o.y
		buf[i + 8] = q.x.z; buf[i + 9] = q.y.z; buf[i + 10] = q.z.z; buf[i + 11] = o.z
		i += 12
	mm.buffer = buf
	var mi := MultiMeshInstance3D.new()
	mi.multimesh = mm
	if mesh == Glow._pool:
		mi.add_to_group("after_dark")
		mi.visible = Glow.dark
	mi.position = mid
	mi.visibility_range_begin = from
	mi.visibility_range_end = to
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if shadow else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	root.add_child(mi)
