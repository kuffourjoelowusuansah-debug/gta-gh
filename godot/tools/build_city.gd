extends "res://tools/build_town.gd"
## Builds a place of the wider world: streets from its plan, buildings in its own style, the country round it and its airport.
## godot --headless --path . -s tools/build_city.gd -- london paris ...   (no names: all of them)
## Writes places/<id>.city. The street plan is kept in the scene, for the traffic and the people (see scripts/town.gd).

const Plans := preload("res://tools/plans.gd")
const Front := preload("res://tools/facades.gd")
const Marks := preload("res://tools/landmarks.gd")
const Wild := preload("res://tools/country.gd")
const Port := preload("res://tools/airport.gd")

const FORE := [[470, 0], [500, -34], [522, -34], [522, 34], [500, 34]]      # the loop before the airport hall
const RING := 26.0

class Stretch:                  # one straight piece of one side of a street, with the block on its left
	var a: Vector2
	var b: Vector2
	var ya := 0.0
	var yb := 0.0
	var h := 4.8
	var link := 0
	var open := false        # country: no kerb, no houses
	var sea := false
	var view := false
	var d: Vector2
	var from: Vector2        # the kerb corner where it starts
	var to: Vector2
	var arc: PackedVector2Array
	var turn := 0.0          # inside angle at its end

var id := ""
var plan: Dictionary
var look: Dictionary
var nodes := PackedVector2Array()
var links: Array[Dictionary] = []
var faces: Array = []        # [sides, area]
var hull := PackedVector2Array()    # outline of the built-up land
var walks: Array[PackedVector3Array] = []
var spots := {}
var front: RefCounted
var marks: RefCounted
var wild: RefCounted
var port: RefCounted

func _initialize() -> void:
	var a := OS.get_cmdline_user_args()
	for p: String in (a if a.size() else PackedStringArray(Plans.PLANS.keys())): build(p)
	quit()

func build(p: String) -> void:
	var t0 := Time.get_ticks_msec()
	id = p
	plan = Plans.PLANS[p]
	look = Plans.LOOKS[p]
	surf = {}; mats = {}; tris = 0; sign_no = 0; placed = []; shade_boxes = []
	lamps = []; palms = []; palms2 = []; trees = []; nodes = PackedVector2Array(); links = []; faces = []; walks = []; spots = {}
	_start()
	rng.seed = hash(p) & 0xffff if p != "accra" else 11
	more_materials()
	front = Front.new(); front.b = self
	marks = Marks.new(); marks.b = self
	wild = Wild.new(); wild.b = self
	port = Port.new(); port.b = self
	if plan.has("old"): old_town()
	streets_from_plan()
	wild.shape()
	lay_streets()
	if not plan.has("old"):
		for f: Array in faces: fill(f)
		street_things()
	port.build()
	marks.build()
	wild.build()
	keep()
	var ps := PackedScene.new()
	ps.pack(town)
	var loose := "user://made-%s.scn" % id
	var err := ResourceSaver.save(ps, loose)
	var packed: int = load("res://scripts/places.gd").pack(loose, id)
	DirAccess.remove_absolute(loose)
	print("packed %.1f MB" % (packed / 1048576.0))
	print("%s %s: %d triangles, %d ms" % [id, error_string(err), tris, Time.get_ticks_msec() - t0])
	town.free()

func masonry(photo: String, metres: Vector2, gain: float, dirt: float, rough := 0.88) -> ShaderMaterial:
	return shader_mat("masonry", photo, {"bumps": tex(photo + "_n"), "noise": tex("noise"), "metres": metres, "gain": gain, "dirt": dirt, "rough": rough})

func more_materials() -> void:
	mats["brick"] = masonry("brick", Vector2(2.25, 2.4), 1.75, 0.35)
	mats["stone"] = masonry("stone", Vector2(4.5, 3.6), 1.75, 0.45)
	mats["tile"] = masonry("tile", Vector2(1.6, 1.6), 1.75, 0.2, 0.45)
	mats["slate"] = masonry("slate", Vector2(4.2, 6.0), 1.7, 0.1, 0.7)
	mats["plaster"] = masonry("wall", Vector2(4.2, 6.4), 1.5, 0.5)
	mats["wood"] = masonry("boards_wall", Vector2(1.6, 1.6), 1.9, 0.25)
	mats["cobbles"] = plain(0.85, 0.0, "cobbles", 1.6)
	mats["pavers"] = plain(0.88, 0.0, "pavers", 1.3)
	mats["waves"] = plain(0.75, 0.0, "waves", 7.0)
	mats["grass"] = plain(0.97, 0.0, "grass", 3.6)
	mats["runway"] = plain(0.92, 0.0, "asphalt", 6.0)
	if ResourceLoader.exists("res://textures/signs_%s.png" % id): mats["sign"] = plain(0.5, 0.0, "signs_" + id)
	var board := plain(0.4, 0.0, "boards")
	board.emission_enabled = true
	board.emission = Color.WHITE
	board.emission_texture = tex("boards")
	board.emission_energy_multiplier = 0.45
	mats["board"] = board
	var up := board.duplicate()
	up.albedo_texture = tex("upright")
	up.emission_texture = tex("upright")
	mats["upright"] = up
	var pane := plain(0.05)
	pane.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	pane.metallic_specular = 0.9
	mats["pane"] = pane
	var water := ShaderMaterial.new()
	water.shader = load("res://shaders/water.gdshader")
	water.set_shader_parameter("noise", tex("noise"))
	mats["water"] = water
	for k: String in mats: mats[k].resource_name = k


# ---------------------------------------------------------------- the plan
func vec(p: Variant) -> Vector2: return Vector2(p[0], p[1]) if p is Array else p

func streets_from_plan() -> void:
	for n: Array in plan["nodes"]: nodes.append(vec(n))
	var city := nodes.size()
	for l: Array in plan["links"]:
		var o: Dictionary = l[3] if l.size() > 3 else {}
		var bend := PackedVector2Array()
		for p: Array in o.get("bend", []): bend.append(vec(p))
		links.append({"a": l[0], "b": l[1], "h": l[2], "bend": bend, "sea": o.get("sea", false), "view": o.get("view", false), "open": false})
	for p: Array in FORE: nodes.append(vec(p))
	var gate: int = plan["gate"]
	var g := nodes[gate]
	# the airport road, with a turning for the country road
	var mid := nodes.size()
	nodes.append(Vector2(432, 0))
	links.append(country(gate, mid, [[g.x + 34, g.y], [230, -26], [330, -34], [398, 0]]))
	links.append({"a": mid, "b": city, "h": 4.8, "bend": PackedVector2Array(), "sea": false, "view": false, "open": true})
	for i in 5: links.append({"a": city + i, "b": city + (i + 1) % 5, "h": 4.8, "bend": PackedVector2Array(), "sea": false, "view": false, "open": true})
	var ends := nodes.size()
	for e: Array in Plans.EXITS.get(id, []): nodes.append(vec(e[1][-1]))
	if plan["tour"].size():
		var to: int = plan.get("tour_to", mid)
		links.append(country(plan["tour_from"], to, plan["tour"]))
	# the roads out into the world
	for e: Array in Plans.EXITS.get(id, []):
		links.append(country(mid if e[0] < 0 else e[0], ends, e[1].slice(0, -1)))
		ends += 1
	make_faces()

## A country road: a smooth line through the given points.
func country(a: int, b: int, through: Array) -> Dictionary:
	var c := Curve2D.new()
	var pts: Array[Vector2] = [nodes[a]]
	for p: Variant in through: pts.append(vec(p))
	pts.append(nodes[b])
	for i in pts.size():
		var t := (pts[mini(i + 1, pts.size() - 1)] - pts[maxi(i - 1, 0)]) / 6.0
		c.add_point(pts[i], -t, t)
	c.bake_interval = 14.0
	var out := PackedVector2Array()
	var n := int(c.get_baked_length() / 15.0)
	for i in range(1, n): out.append(c.sample_baked(c.get_baked_length() * i / n, true))
	return {"a": a, "b": b, "h": 4.4, "bend": out, "sea": false, "view": false, "open": true, "country": true}

func line_of(l: Dictionary) -> PackedVector2Array:
	var p := PackedVector2Array([nodes[l["a"]]])
	p.append_array(l["bend"])
	p.append(nodes[l["b"]])
	return p

func make_faces() -> void:
	# every street seen from both ends; walking with the block on the left closes each block
	var out := {}           # node: [[angle, link, forward]]
	for i in links.size():
		var p := line_of(links[i])
		for w: Array in [[links[i]["a"], p[1] - p[0], true], [links[i]["b"], p[-2] - p[-1], false]]:
			if not out.has(w[0]): out[w[0]] = []
			out[w[0]].append([(w[1] as Vector2).angle(), i, w[2]])
	for n: int in out: out[n].sort_custom(func(x: Array, y: Array) -> bool: return x[0] < y[0])
	var seen := {}
	for i in links.size():
		for f: bool in [true, false]:
			if seen.has([i, f]): continue
			var sides: Array[Stretch] = []
			var at: Array = [i, f]
			while not seen.has(at):
				seen[at] = true
				var l := links[at[0]]
				var p := line_of(l)
				if not at[1]: p.reverse()
				for k in p.size() - 1:
					var s := Stretch.new()
					s.a = p[k]; s.b = p[k + 1]; s.h = l["h"]; s.link = at[0]; s.open = l["open"]; s.sea = l["sea"]; s.view = l["view"]
					s.d = (s.b - s.a).normalized()
					s.set_meta("part", [at[0], at[1], k, p.size() - 1])
					sides.append(s)
				var end: int = l["b"] if at[1] else l["a"]
				var ring: Array = out[end]
				for k in ring.size():
					if ring[k][1] == at[0] and ring[k][2] != at[1]:
						var nx: Array = ring[posmod(k - 1, ring.size())]
						at = [nx[1], nx[2]]
						break
			var area := 0.0
			for s in sides: area += s.a.cross(s.b) * 0.5
			corners(sides)
			faces.append([sides, area])

static func left(d: Vector2) -> Vector2: return Vector2(-d.y, d.x)

static func meet(p: Vector2, d: Vector2, q: Vector2, e: Vector2) -> Vector2:
	var x := d.cross(e)
	if absf(x) < 0.02: return (p + q) * 0.5
	return p + d * ((q - p).cross(e) / x)

## Where the kerbs of two neighbouring sides meet, and the round corner there.
func corners(sides: Array[Stretch]) -> void:
	for i in sides.size():
		var s := sides[i]
		var t := sides[(i + 1) % sides.size()]
		if s.d.dot(t.d) < -0.999:                 # the end of a road: straight across
			s.turn = 0.0
			s.to = s.b + left(s.d) * s.h
			t.from = t.a + left(t.d) * t.h
			s.arc = PackedVector2Array([s.to, t.from])
			continue
		var m := meet(s.b + left(s.d) * s.h, s.d, t.a + left(t.d) * t.h, t.d)
		s.turn = PI - s.d.angle_to(t.d)
		s.to = m
		t.from = m
		s.arc = PackedVector2Array([m])
		var bend := absf(s.d.angle_to(t.d))
		if bend > 0.45:
			var r := 3.2 if not s.open else 7.0
			var k := minf(r * tan(bend * 0.5), minf(s.a.distance_to(s.b), t.a.distance_to(t.b)) * 0.3)
			s.arc = PackedVector2Array()
			for j in 7:
				var u := j / 6.0
				s.arc.append((m - s.d * k).lerp(m, u).lerp(m.lerp(m + t.d * k, u), u))


# ---------------------------------------------------------------- laying the streets
func at3(p: Vector2, y := 0.0) -> Vector3: return Vector3(p.x, y, p.y)

## A flat piece that looks up, whichever way round the corners are given.
func top(m: String, a: Vector3, b: Vector3, c: Vector3, d: Vector3, k: Color, w: Variant = null) -> void:
	var under := (b - a).cross(d - a).y + (d - c).cross(b - c).y < 0
	if under and c.is_equal_approx(d): quad(m, a, c, b, b, k, null, null, [w[0], w[2], w[1], w[1]] if w != null else null)
	elif under:
		quad(m, d, c, b, a, k, null, null, [w[3], w[2], w[1], w[0]] if w != null else null)
	else: quad(m, a, b, c, d, k, null, null, w)
	# ground pictures run with the land, not with the quad
	var key := "paint" if m in ["plastic", "metal"] else m
	var t: PackedVector2Array = surf[key]["t"]
	var v: PackedVector3Array = surf[key]["v"]
	for i in range(t.size() - 4, t.size()): t[i] = Vector2(v[i].x, v[i].z)
	surf[key]["t"] = t

func fan(m: String, poly: PackedVector2Array, y: float, k: Color) -> void:
	var ix := Geometry2D.triangulate_polygon(poly)
	var full := 0.0
	var got := 0.0
	for i in poly.size(): full += poly[i].cross(poly[(i + 1) % poly.size()]) * 0.5
	for i in range(0, ix.size(), 3): got += absf((poly[ix[i + 1]] - poly[ix[i]]).cross(poly[ix[i + 2]] - poly[ix[i]])) * 0.5
	if absf(absf(full) - got) > 1: print("  a block is not filled: %d of %d m2, %d corners" % [got, full, poly.size()])
	for i in range(0, ix.size(), 3): top(m, at3(poly[ix[i]], y), at3(poly[ix[i + 1]], y), at3(poly[ix[i + 2]], y), at3(poly[ix[i + 2]], y), k)

func kerb_line(sides: Array[Stretch]) -> PackedVector2Array:
	var p := PackedVector2Array()
	for s in sides: p.append_array(s.arc)
	return p

func lay_streets() -> void:
	xf = Transform3D.IDENTITY
	var old: bool = plan.has("old")
	# both sides of every street piece
	var pieces := {}
	for f: Array in faces:
		for s: Stretch in f[0]:
			var m: Array = s.get_meta("part")
			var k: int = m[2] if m[1] else m[3] - 1 - m[2]
			pieces[[m[0], k, m[1]]] = s
	var verge := col("8c8468") if id != "cairo" else col("c9a878")
	var stars := {}              # node: [[angle, middle, corner]]
	for i in links.size():
		var l := links[i]
		if old and not l["open"]: continue
		var p := line_of(l)
		var ys: PackedFloat32Array = l["ys"]
		var road := "road"
		if not l["open"] and l["h"] < 5 and look.has("road"): road = look["road"]
		var c := Color.WHITE if road == "road" else col("a9a7a2")
		for k in p.size() - 1:
			var s: Stretch = pieces[[i, k, true]]
			var o: Stretch = pieces[[i, k, false]]
			var l0 := at3(s.from, ys[k]); var l1 := at3(s.to, ys[k + 1])
			var r0 := at3(o.to, ys[k]); var r1 := at3(o.from, ys[k + 1])
			var c0 := (l0 + r0) * 0.5; var c1 := (l1 + r1) * 0.5
			var h: float = l["h"]
			var n := maxi(1, int(c0.distance_to(c1) / 30.0))
			for j in n:
				var u := float(j) / n
				var v := float(j + 1) / n
				top(road, l0.lerp(l1, u), l0.lerp(l1, v), c0.lerp(c1, v), c0.lerp(c1, u), c, [Vector2(0, 0), Vector2(0, 0), Vector2(h, 0), Vector2(h, 0)])
				top(road, c0.lerp(c1, u), c0.lerp(c1, v), r0.lerp(r1, v), r0.lerp(r1, u), c, [Vector2(h, 0), Vector2(h, 0), Vector2(0, 0), Vector2(0, 0)])
			if l["open"]:            # the soft shoulder down to the fields
				for e: Array in [[l0, l1, s.d], [r1, r0, o.d]]:
					var w := at3(left(e[2])) * 1.6 - Vector3(0, 0.3, 0)
					top("concrete", e[0], e[1], e[1] + w, e[0] + w, verge)
			for e: Array in [[k == 0, l["a"], s.d.angle(), c0, l0, r0], [k == p.size() - 2, l["b"], (-s.d).angle(), c1, r1, l1]]:
				if e[0]:
					if not stars.has(e[1]): stars[e[1]] = []
					stars[e[1]].append([e[2], e[3], e[4], e[5], h])
	for n: int in stars:
		var a: Array = stars[n]
		if old and n < 9: continue
		a.sort_custom(func(x: Array, y: Array) -> bool: return x[0] < y[0])
		var c := Vector3.ZERO
		for e: Array in a: c += e[1] / a.size()
		for e: Array in a:
			for q: Vector3 in [e[2], e[3]]: top("road", e[1], q, c, c, Color.WHITE, [Vector2(e[4], 0), Vector2.ZERO, Vector2(6, 0), Vector2(6, 0)])
	# the bit of road between a round corner and where the kerbs would have met
	for f: Array in faces:
		for s: Stretch in f[0]:
			if s.arc.size() > 1:
				var y: float = side_y(s, true)
				for j in s.arc.size() - 1: top("road", at3(s.to, y), at3(s.arc[j], y), at3(s.arc[j + 1], y), at3(s.arc[j + 1], y), Color.WHITE, [Vector2(0.6, 0), Vector2.ZERO, Vector2.ZERO, Vector2.ZERO])
	make_hard("RoadHard")
	finish("Road2" if old else "Road", null, 0, false)
	paint_lines()

func side_y(s: Stretch, end: bool) -> float:
	var m: Array = s.get_meta("part")
	var ys: PackedFloat32Array = links[m[0]]["ys"]
	var k: int = m[2] + (1 if end else 0)
	return ys[k] if m[1] else ys[ys.size() - 1 - k]

## The pieces collected so far become something to stand and drive on.
func make_hard(n: String) -> void:
	var f := PackedVector3Array()
	for m: String in surf:
		var v: PackedVector3Array = surf[m]["v"]
		for i: int in surf[m]["i"]: f.append(v[i])
	if f.is_empty(): return
	var c := CollisionShape3D.new()
	c.name = n
	var s := ConcavePolygonShape3D.new()
	s.backface_collision = true
	s.set_faces(f)
	c.shape = s
	add(solid, c)

## A painted line of a certain width from p to q; `dash` = [painted, gap].
func paint_line(p: Vector3, q: Vector3, w: float, c := "d9d6cb", dash := Vector2.ZERO) -> void:
	var d := (q - p).normalized()
	var o := d.cross(Vector3.UP) * w * 0.5
	var l := p.distance_to(q)
	var x := 0.0
	var step := l if dash == Vector2.ZERO else dash.x
	while x < l - 0.2:
		var a := p + d * x + Vector3.UP * 0.02
		var b := p + d * minf(l, x + step) + Vector3.UP * 0.02
		top("paint", a - o, b - o, b + o, a + o, shade(col(c), rng.randf_range(0.72, 0.95)))
		x += step + dash.y

func paint_lines() -> void:
	for i in links.size():
		var l := links[i]
		if plan.has("old") and not l["open"]: continue
		var p := line_of(l)
		var ys: PackedFloat32Array = l["ys"]
		var h: float = l["h"]
		var g0 := gap(l["a"], i)
		var g1 := gap(l["b"], i)
		var dash := Vector2(2.4, 3.6) if h < 7 else Vector2.ZERO
		if l.has("country"): dash = Vector2(3, 6)
		var total := 0.0
		for k in p.size() - 1: total += p[k].distance_to(p[k + 1])
		var run := 0.0
		for k in p.size() - 1:
			var len := p[k].distance_to(p[k + 1])
			var u := clampf((g0 - run) / len, 0, 1)
			var v := clampf((total - g1 - run) / len, 0, 1)
			run += len
			if v <= u: continue
			var a := at3(p[k], ys[k]); var b := at3(p[k + 1], ys[k + 1])
			var o := (b - a).normalized().cross(Vector3.UP)
			var c := a.lerp(b, u); var d := a.lerp(b, v)
			if h > 7:
				for s: float in [-1.0, 1.0]:
					paint_line(c + o * s * 0.16, d + o * s * 0.16, 0.12, "e3c24a" if id in ["newyork", "tokyo", "rio"] else "d9d6cb")
					paint_line(c + o * s * h * 0.55, d + o * s * h * 0.55, 0.12, "d9d6cb", Vector2(2.6, 4.4))
			else: paint_line(c, d, 0.12, "d9d6cb", dash)
			if l.has("country"):
				for s: float in [-1.0, 1.0]: paint_line(c + o * s * (h - 0.35), d + o * s * (h - 0.35), 0.1)
		if l["open"]: continue
		for e: Array in [[p[0], p[1], g0], [p[-1], p[-2], g1]]:          # zebras and stop lines
			var d := at3((e[1] - e[0]).normalized())
			var o := d.cross(Vector3.UP)
			var c: Vector3 = at3(e[0]) + d * (e[2] - (4.0 if h > 7 else 2.6))
			var hand := 1.0 if left_hand() else -1.0
			paint_line(at3(e[0]) + d * (e[2] - 1.0) - o * hand * 0.2, at3(e[0]) + d * (e[2] - 1.0) - o * hand * (h - 0.5), 0.3)
			if h < 7 and rng.randf() < 0.45: continue
			var x := -h + 0.7
			while x < h - 0.6:
				paint_line(c + o * x - d * 1.2, c + o * x + d * 1.2, 0.5)
				x += 1.0
	finish("Lines2" if plan.has("old") else "Lines", null, 0, false)

func left_hand() -> bool: return id in ["london", "tokyo", "sydney"]

## How far before a crossing the cars on this street stop.
func gap(node: int, link: int) -> float:
	var l := links[link]
	var p := line_of(l)
	var d := (p[1] - p[0]) if l["a"] == node else (p[-2] - p[-1])
	var most := 0.0
	for i in links.size():
		if i == link or links[i]["a"] != node and links[i]["b"] != node: continue
		var q := line_of(links[i])
		var e := (q[1] - q[0]) if links[i]["a"] == node else (q[-2] - q[-1])
		var t := absf(d.angle_to(e))
		if t > 2.6: continue
		t = maxf(t, 0.5)
		most = maxf(most, (links[i]["h"] + l["h"] * cos(t)) / sin(t))
	return clampf(most + (5.4 if l["h"] > 7 else 1.7), 5.5, 26.0)


# ---------------------------------------------------------------- blocks
func inside_of(sides: Array[Stretch], more: float) -> PackedVector2Array:
	var p := PackedVector2Array()
	for i in sides.size():
		var s := sides[i]
		var t := sides[(i + 1) % sides.size()]
		p.append(meet(s.b + left(s.d) * (s.h + more), s.d, t.a + left(t.d) * (t.h + more), t.d))
	return p

func kerbs(sides: Array[Stretch]) -> void:
	var c := col(look["kerb"])
	for i in sides.size():
		var s := sides[i]
		if s.open: continue
		var line := PackedVector2Array([sides[i - 1].arc[-1]])
		line.append_array(s.arc)
		for j in line.size() - 1:
			var a := at3(line[j]); var b := at3(line[j + 1])
			var d := (b - a).normalized()
			if a.distance_to(b) < 0.02: continue
			var o := Vector3(-d.z, 0, d.x) * 0.2
			var y := Vector3.UP * KERB
			quad("concrete", b, a, a + y, b + y, shade(c, 0.75), c)
			top("concrete", a + y * 1.02, b + y * 1.02, b + y * 1.02 + o, a + y * 1.02 + o, c)

func fill(f: Array) -> void:
	xf = Transform3D.IDENTITY
	var sides: Array[Stretch] = f[0]
	var outer: bool = f[1] < 0
	var n := sides.size()
	var walk: Array = look["walk"]
	if outer:
		if sides.all(func(s: Stretch) -> bool: return s.open): return
	elif sides.any(func(s: Stretch) -> bool: return s.open): return            # fields
	kerbs(sides)
	var kerb := kerb_line(sides)
	if outer:
		# a strip of built-up land all the way round
		for i in n:
			var s := sides[i]
			if s.open: continue
			var far := reach(s)
			var q := far_corner(sides, i - 1)
			var r := far_corner(sides, i)
			var m: String = look.get("prom", walk[0]) if s.sea else walk[0]
			var c := col("ffffff") if m == "waves" else col(walk[1])
			var line := PackedVector2Array([sides[i - 1].arc[-1]])
			line.append_array(s.arc)
			for j in line.size() - 1:
				var u := clampf((line[j] - s.from).dot(s.d) / maxf(1, s.from.distance_to(s.to)), 0, 1) if j < line.size() - 1 else 1.0
				var v := clampf((line[j + 1] - s.from).dot(s.d) / maxf(1, s.from.distance_to(s.to)), 0, 1)
				if j == 0: u = 0
				if j == line.size() - 2: v = 1
				top(m, at3(line[j], KERB), at3(line[j + 1], KERB), at3(q.lerp(r, v), KERB), at3(q.lerp(r, u), KERB), c)
			hull.append(r)
			if s.sea: quay(q, r)
			else: quad("concrete", at3(q, KERB), at3(r, KERB), at3(r, -2.5), at3(q, -2.5), col("8f8a7e"))
			if far < 1: continue
			if s.sea or s.view: continue
			houses(sides, i, minf(13.0, RING - 10))
		make_hard_from(["concrete", walk[0], look.get("prom", "")], "Edge")
		finish("Edge", null, 0, false)
		return
	# an ordinary block: pavement, then houses round a yard, or a square
	fan(walk[0], kerb, KERB, col(walk[1]))
	make_hard_from([walk[0], "concrete"], "Block")
	finish("Pavement", null, 0, false)
	var ring := inside_of(sides, 2.7)
	var w := PackedVector3Array()
	for p in ring: w.append(at3(p, KERB))
	walks.append(w)
	var middle := Vector2.ZERO
	for p in ring: middle += p / ring.size()
	for k: String in plan["faces"]:
		if Geometry2D.is_point_in_polygon(vec(plan["faces"][k]), kerb):
			marks.square(k, sides, middle)
			return
	var room := 1e9
	for s in sides: room = minf(room, absf((middle - s.a).dot(left(s.d))) - s.h)
	var deep := clampf(room - 4.4, 5.5, look.get("deep", 14.0))
	for i in n: houses(sides, i, deep)
	if room > deep + 12:                # trees in the yard
		for i in 5: trees.append(Transform3D(Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3.ONE * rng.randf_range(0.8, 1.2)), at3(middle, KERB) + Vector3(rng.randf_range(-6, 6), 0, rng.randf_range(-6, 6))))

func reach(s: Stretch) -> float: return 0.0 if s.open else (15.0 if s.sea else RING)

func far_corner(sides: Array[Stretch], i: int) -> Vector2:
	var s := sides[posmod(i, sides.size())]
	var t := sides[posmod(i + 1, sides.size())]
	return meet(s.b + left(s.d) * (s.h + reach(s)), s.d, t.a + left(t.d) * (t.h + reach(t)), t.d)

func make_hard_from(names: Array, n: String) -> void:
	var all := surf
	surf = {}
	for m: String in all: if m in names: surf[m] = all[m]
	make_hard(n)
	surf = all

func quay(q: Vector2, r: Vector2) -> void:
	var stone := col("8f897b")
	quad("concrete", at3(q, KERB), at3(r, KERB), at3(r, -7), at3(q, -7), shade(stone, 1.0), shade(stone, 0.6))
	var d := (r - q).normalized()
	var o := left(d) * -0.35
	if id == "rio": return                    # there you walk straight onto the sand
	var a := at3(q + o, KERB); var b := at3(r + o, KERB)
	var l := a.distance_to(b)
	var c := col("26352f") if id != "sydney" else col("4a5a60")
	for y: float in [0.5, 1.02]: rod("paint", a + Vector3.UP * y, b + Vector3.UP * y, 0.035, c)
	var x := 0.0
	while x < l:
		var p := a.lerp(b, x / l)
		rod("paint", p, p + Vector3.UP * 1.1, 0.05, c)
		x += 2.0
	block_solid(Vector3(l, 1.1, 0.2), Transform3D(Basis(Vector3.UP, -d.angle()), (a + b) * 0.5 + Vector3.UP * 0.55))

## Is there a road at this place, or the pavement beside it, other than the one the houses look at?
func on_street(p: Vector2, own: Stretch) -> bool:
	for k in links.size():
		var l: Dictionary = links[k]
		if l["open"]: continue
		var line := line_of(l)
		for j in line.size() - 1:
			var q := Geometry2D.get_closest_point_to_segment(p, line[j], line[j + 1])
			var d := p.distance_to(q)
			if d < float(l["h"]) + 2.2 and not (absf((line[j + 1] - line[j]).normalized().dot(own.d)) > 0.999 and absf((q - own.a).dot(left(own.d))) < 0.6 + own.h): return true
	return false

## A row of houses along one side of a block.
func houses(sides: Array[Stretch], i: int, deep: float) -> void:
	var s := sides[i]
	var t := sides[(i + 1) % sides.size()]
	var r := sides[i - 1]
	if s.open: return
	var in0 := WALK if not r.open else 6.0
	var a := meet(r.b + left(r.d) * (r.h + in0), r.d, s.a + left(s.d) * (s.h + WALK), s.d)
	var in1 := WALK if not t.open else 6.0
	var b := meet(s.b + left(s.d) * (s.h + WALK), s.d, t.a + left(t.d) * (t.h + in1), t.d)
	var l := (b - a).dot(s.d)
	var cut := 0.0
	if s.turn < PI - 0.05 and not t.open and not t.sea and not t.view: cut = deep * (1 + cos(s.turn)) / sin(s.turn)
	l -= cut
	if l < 7: return
	# not onto another street: the longest and deepest row that leaves every road and most of its pavement free
	var free := PackedFloat32Array()
	var col_n := int(l / 0.5) + 1
	for k in col_n:
		var foot := a + s.d * (l * k / (col_n - 1))
		var far := 0.0
		while far <= deep:
			if on_street(foot + left(s.d) * far, s): break
			far += 0.5
		free.append(minf(far - 0.5, deep) if far <= deep else deep)
	var best := 0.0
	var pick := [0.0, l, deep]
	for part: float in [1.0, 0.85, 0.7, 0.55, 0.4]:
		var dp := maxf(5.5, deep * part)
		var from := -1
		for k in col_n + 1:
			var ok := k < col_n and free[k] >= dp - 0.01
			if ok and from < 0: from = k
			elif not ok and from >= 0:
				var long := l * (k - 1 - from) / (col_n - 1)
				if long >= 7 and long * dp > best:
					best = long * dp
					pick = [l * from / (col_n - 1), long, dp]
				from = -1
	if best <= 0: return
	var whole: bool = absf(pick[0] + pick[1] - l) < 0.1
	b = a + s.d * (pick[0] + pick[1] + (cut if whole else 0.0))
	if not whole: cut = 0.02
	l = pick[1]
	deep = pick[2]
	# x runs against the way we walk, so that +z looks at the street
	var mine := surf
	surf = {}
	front.row(at3(b - s.d * cut), atan2(s.d.y, -s.d.x), l, deep, s.h, r.turn < PI + 0.3, cut <= 0.01 or t.open)
	surf = mine
	xf = Transform3D.IDENTITY


# ---------------------------------------------------------------- what stands on the pavements
func street_things() -> void:
	xf = Transform3D.IDENTITY
	var night := id in ["london", "paris"]
	for f: Array in faces:
		var sides: Array[Stretch] = f[0]
		if sides.any(func(s: Stretch) -> bool: return s.open) and f[1] > 0: continue
		for i in sides.size():
			var s := sides[i]
			if s.open: continue
			var l := s.from.distance_to(s.to)
			var inw := left(s.d)
			var yaw := atan2(-inw.x, -inw.y)            # +z towards the road
			var x := 11.0 + rng.randf() * 3
			var k := rng.randi() % 3
			while x < l - 9:
				var p := at3(s.from + s.d * x + inw * 0.85, KERB)
				if k % 3 == 0:
					lamps.append(Transform3D(Basis(Vector3.UP, yaw), p))
					post(p, 0.12, 5)
				elif s.h > 7 or rng.randf() < 0.45 or s.sea:
					if id == "rio" and (s.sea or rng.randf() < 0.4): palms.append(Transform3D(Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3.ONE * rng.randf_range(0.036, 0.046)), p))
					elif id == "cairo": palms.append(Transform3D(Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3.ONE * rng.randf_range(0.03, 0.04)), p))
					elif id != "tokyo" or s.h > 7: trees.append(Transform3D(Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3.ONE * rng.randf_range(0.85, 1.25)), p))
					if id != "tokyo" or s.h > 7: post(p, 0.25, 3)
				k += 1
				x += 8.8
			x = 14.0 + rng.randf() * 6
			while x < l - 12:
				front.prop(Transform3D(Basis(Vector3.UP, yaw), at3(s.from + s.d * x + inw * 1.25, KERB)), s.h)
				x += rng.randf_range(13, 26)
			# traffic lights where a wide street ends
			if s.h > 7 and s.turn < PI - 0.5 and l > 40:
				xf = Transform3D(Basis(Vector3.UP, atan2(-s.d.x, -s.d.y)), at3(s.to - s.d * 4.2 + inw * 0.6, KERB))
				front.lights()
				post(xf.origin, 0.1, 3)
				xf = Transform3D.IDENTITY
	finish("TrafficLights", null, 160)
	front.finish_props()
	many("Trees", wild.tree("oak" if id in ["london", "paris", "newyork"] else ("blossom" if id == "tokyo" else ("gum" if id == "sydney" else "round"))), trees)
	var pm := shader_mat("leaves", "palm", {"sway": 0.22, "base": 5.0, "depth": 4.0})
	if palms.size(): many("Palms", obj_mesh("res://plants/palm_straight.obj", pm), palms)
	many("Lamps", front.lamp_model(night), lamps, 200)


# ---------------------------------------------------------------- what the game needs to know
func keep() -> void:
	var l2: Array = []
	for i in links.size():
		var l := links[i]
		l2.append({"a": l["a"], "b": l["b"], "h": l["h"], "bend": l["bend"], "ys": l["ys"], "open": l["open"], "gap_a": gap(l["a"], i), "gap_b": gap(l["b"], i)})
	if plan.has("old"):
		hull = PackedVector2Array([Vector2(-138.8, -178), Vector2(138.8, -178), Vector2(138.8, 178), Vector2(-138.8, 178)])
		for sx: float in [-1.0, 1.0]:
			for sz: float in [-1.0, 1.0]:
				var a := 11.75; var b := 67.5; var c := 6.7; var d := 111.3
				walks.append(PackedVector3Array([Vector3(a * sx, KERB, c * sz), Vector3(a * sx, KERB, d * sz), Vector3(b * sx, KERB, d * sz), Vector3(b * sx, KERB, c * sz)]))
	town.set_meta("plan", {"id": id, "nodes": nodes, "links": l2, "hull": hull, "walks": walks, "spots": spots, "left": left_hand(), "medians": plan.has("old"),
		"heights": wild.heights, "grid": wild.N, "cell": wild.CELL, "corner": wild.CORNER, "sea": wild.sea_level, "gate": plan["gate"]})
