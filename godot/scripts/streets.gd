class_name Streets
extends RefCounted
## The street plan of a town, thought up from its number, size and style, and the flat things made of it: roads, pavements, kerbs, lines.
## The great cities have hand-drawn plans instead (tools/plans.gd); this follows the same rules.

const KERB := 0.16
const WALK := 4.0
const RING := 24.0
const FORE := [Vector2(470, 0), Vector2(500, -34), Vector2(522, -34), Vector2(522, 34), Vector2(500, 34)]

class Stretch:                  # one straight piece of one side of a street, with the block on its left
	var a: Vector2
	var b: Vector2
	var h := 4.8
	var link := 0
	var part := 0
	var forward := true
	var open := false
	var d: Vector2
	var from: Vector2
	var to: Vector2
	var arc: PackedVector2Array
	var turn := 0.0

var t: Earth.Town1
var look: Dictionary
var rng := RandomNumberGenerator.new()
var nodes := PackedVector2Array()
var links: Array[Dictionary] = []      # a b h bend open country
var faces: Array = []                   # [sides, area]
var hull := PackedVector2Array()
var walks: Array[PackedVector3Array] = []
var square := -1                         # the face with the square
var middle := Vector2.ZERO
var ways: Array = []                    # the highways: [PackedVector2Array, heights], from the edge of the town on
var surf := {}                           # material: [v, n, t, t2, c, i]
var left := false

static func left_of(d: Vector2) -> Vector2: return Vector2(-d.y, d.x)

func _init(town: Earth.Town1, with_look: Dictionary) -> void:
	t = town
	look = with_look
	left = Styles.drives_left(t.land)
	rng.seed = hash(t.id) & 0x7fffffff
	var ro := t.r - RING - 2
	match look["street"] if not Landmarks.OF.has(t.id) else "grid":
		"old": rings(ro)
		"river": lattice(ro, 15.0)
		_: lattice(ro, 0.0)
	gates()
	make_faces()

# ---- patterns
func lattice(ro: float, wild: float) -> void:
	var s := rng.randf_range(62, 66) if t.k < 3 else rng.randf_range(66, 72)
	var sx := s * (rng.randf_range(0.96, 1.12) if wild == 0 else 1.0)
	var odd := t.k == 1 or t.k == 3 or Landmarks.OF.has(t.id)
	if t.k == 1: s = minf(s, ro * 0.7)
	var turn := rng.randf_range(-0.5, 0.5) if wild == 0 else rng.randf() * TAU
	var n := 4
	var of := {}
	var o := 0.0 if odd else 0.5
	if wild == 0 and t.k != 1:                       # fill the ground right up to its edge
		var steps := maxf(1.0, round(ro / s - o)) + o
		s = ro / steps
		sx = s
	for j in range(-n, n + 1):
		for i in range(-n, n + 1):
			var p := Vector2((i + o) * sx, (j + o) * s)
			if p.length() > ro + 1:
				if p.length() > ro * 1.2 or t.k == 0: continue
				p = p.normalized() * ro                        # a corner of the grid that is pulled in
			if Landmarks.OF.has(t.id) and i == 0 and j == 0: continue            # room for something large in the middle
			of[Vector2i(i, j)] = p
	while true:                       # nothing that hangs on by one street
		var go: Array = []
		for k: Vector2i in of:
			var m := 0
			for d: Vector2i in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]: m += int(of.has(k + d))
			if m < 2: go.append(k)
		if go.is_empty(): break
		for k: Vector2i in go: of.erase(k)
	var no := {}
	for k: Vector2i in of:
		var p: Vector2 = of[k]
		if wild > 0:
			var q := p * 0.013 + Vector2(t.n % 97, t.n % 61)
			p += Vector2(Earth.n2.get_noise_2d(q.x * 90, q.y * 90), Earth.n2.get_noise_2d(q.y * 90 + 400, q.x * 90)) * wild * 2.0
			if p.length() > ro: p = p.normalized() * ro
		no[k] = nodes.size()
		nodes.append(p.rotated(turn))
	var mid := 0 if odd else rng.randi() % 2 - 1
	for k: Vector2i in of:
		for d: Vector2i in [Vector2i(1, 0), Vector2i(0, 1)]:
			if not of.has(k + d): continue
			var wide: bool = t.k >= 2 and (d.x == 1 and k.y == mid or t.k >= 4 and d.y == 1 and k.x == mid)
			link(no[k], no[k + d], 7.6 if wide else 4.8)
			if wild > 0 and not wide:
				var a := nodes[no[k]]; var b := nodes[no[k + d]]
				links[-1]["bend"] = PackedVector2Array([(a + b) * 0.5 + left_of((b - a).normalized()) * rng.randf_range(-4.5, 4.5)])
	if t.k >= 2 and not Landmarks.OF.has(t.id): thin(0.1 if wild == 0 else 0.16)

func rings(ro: float) -> void:
	var rs: Array = [[ro], [ro * 0.42, ro], [36.0, ro * 0.62, ro], [36.0, 78.0, ro * 0.75, ro], [36.0, 80.0, 122.0, ro * 0.8, ro]][t.k]
	var last := 0
	var before := 0
	var squash := rng.randf_range(0.86, 1.0)
	var turn := rng.randf() * TAU
	for q in rs.size():
		var r: float = rs[q]
		var n := 5 if r < 60 else int(clampf(round(TAU * r / 62.0), 6, 22))
		var a0 := rng.randf() * TAU
		var first := nodes.size()
		for i in n:
			var a := a0 + TAU * (i + rng.randf_range(-0.12, 0.12)) / n
			var p := Vector2(cos(a), sin(a) * squash) * (r + (rng.randf_range(-5, 4) if q < rs.size() - 1 else rng.randf_range(-7, 0)))
			nodes.append(p)
		for i in n:
			link(first + i, first + (i + 1) % n, 4.8)
			if r > 90:                 # rings are round
				var a := nodes[first + i]; var b := nodes[first + (i + 1) % n]
				links[-1]["bend"] = PackedVector2Array([(a + b) * 0.5 * (1.0 + 0.35 * pow(TAU / n, 2) * 0.3)])
		if q > 0:
			var used := {}
			var got := {}
			for i in range(before, last):                 # every inner corner reaches out to its nearest outer one
				var near := -1
				var far := INF
				for j in range(first, first + n):
					if used.has(j): continue
					var d := nodes[i].distance_to(nodes[j]) + absf(nodes[i].angle_to(nodes[j])) * 60
					if d < far: far = d; near = j
				if near < 0 or absf(nodes[i].angle_to(nodes[near])) > 0.9: continue
				if crosses(nodes[i], nodes[near]): continue
				used[near] = true
				got[i] = true
				link(i, near, 4.8)
		before = first
		last = nodes.size()
	if t.k >= 3:                        # one wide way right through
		pass
	if squash < 1:
		for i in nodes.size(): nodes[i] = nodes[i].rotated(turn)
		for l in links:
			for i in l["bend"].size(): l["bend"][i] = l["bend"][i].rotated(turn)

func crosses(a: Vector2, b: Vector2) -> bool:
	for l in links:
		var p := nodes[l["a"]]; var q := nodes[l["b"]]
		if p.is_equal_approx(a) or p.is_equal_approx(b) or q.is_equal_approx(a) or q.is_equal_approx(b): continue
		if Geometry2D.segment_intersects_segment(a, b, p, q) != null: return true
	return false

func link(a: int, b: int, h: float, open := false) -> void:
	links.append({"a": a, "b": b, "h": h, "bend": PackedVector2Array(), "open": open, "ys": PackedFloat32Array(), "country": open})

## Takes out a few streets, so that some blocks are longer than others.
func thin(share: float) -> void:
	var many := {}
	for l in links:
		for e: String in ["a", "b"]: many[l[e]] = many.get(l[e], 0) + 1
	for i in range(links.size() - 1, -1, -1):
		var l := links[i]
		if l["h"] > 7 or rng.randf() > share or many[l["a"]] < 4 or many[l["b"]] < 4: continue
		many[l["a"]] -= 1; many[l["b"]] -= 1
		links.remove_at(i)

# ---- the roads that lead away
func gates() -> void:
	var last := nodes.size()
	# the corners at the outside
	for g: Array in t.gates:
		var w := Earth.way(int(g[1]))
		var away := w.a == t.n
		if w.a == w.b: away = Vector2(Earth.dx(w.x[0] * 0.1 - t.x), w.z[0] * 0.1 - t.z).angle() - g[0] < 0.1
		var line := PackedVector2Array()
		var ys := PackedFloat32Array()
		var n := w.x.size()
		for i in n:
			var k := i if away else n - 1 - i
			line.append(Vector2(Earth.dx(w.x[k] * 0.1 - t.x), w.z[k] * 0.1 - t.z))
			ys.append(w.y[k] - t.y)
		ways.append([line, ys])
		road_out(line[0], last)
	if t.port: 
		road_out(Vector2(t.r + 8, 0), last, true)
		var mid := nodes.size() - 1
		var fore := nodes.size()
		for p: Vector2 in FORE: nodes.append(p)
		links[-1]["bend"].append(nodes[mid])
		nodes[mid] = Vector2(432, 0)
		link(mid, fore, 4.8, true)
		for i in 5: link(fore + i, fore + (i + 1) % 5, 4.8, true)

func road_out(to: Vector2, last: int, _port := false) -> void:
	var best := -1
	var far := INF
	for i in last:
		if nodes[i].length() < t.r * 0.5 and t.k > 0: continue
		if nodes[i].dot(to) <= 0: continue
		var d := nodes[i].distance_to(to)
		for l in links:                                  # one that already leads out is worse
			if l["open"] and l["a"] == i: d += 45
		if crosses(nodes[i], to): d += 1000
		if d < far: far = d; best = i
	var a := nodes[best]
	var out := to.normalized()
	nodes.append(to)
	link(best, nodes.size() - 1, 4.4, true)
	var c := PackedVector2Array()                     # a soft curve from the street to the highway
	var d0 := a.normalized()
	var k := a.distance_to(to) * 0.45
	for i in range(1, 5):
		var u := i / 5.0
		c.append(a.bezier_interpolate(a + d0 * k, to - out * k, to, u))
	links[-1]["bend"] = c

func line_of(l: Dictionary) -> PackedVector2Array:
	var p := PackedVector2Array([nodes[l["a"]]])
	p.append_array(l["bend"])
	p.append(nodes[l["b"]])
	return p

# ---- blocks
func make_faces() -> void:
	var out := {}
	var lines: Array[PackedVector2Array] = []
	for i in links.size():
		var p := line_of(links[i])
		lines.append(p)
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
				var p := lines[at[0]].duplicate()
				if not at[1]: p.reverse()
				for k in p.size() - 1:
					var s := Stretch.new()
					s.a = p[k]; s.b = p[k + 1]; s.h = l["h"]; s.link = at[0]; s.open = l["open"]; s.forward = at[1]; s.part = k
					s.d = (s.b - s.a).normalized()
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
	# the block nearest the middle becomes the square
	var near := INF
	for i in faces.size():
		if faces[i][1] < 0 or faces[i][0].any(func(s: Stretch) -> bool: return s.open): continue
		var c := Vector2.ZERO
		for s: Stretch in faces[i][0]: c += s.a / faces[i][0].size()
		var d: float = c.length() + (0.0 if faces[i][1] > 1500 else 200.0)
		if d < near:
			near = d
			square = i
			middle = c
	if t.k == 0 and rng.randf() < 0.0: square = -1

static func meet(p: Vector2, d: Vector2, q: Vector2, e: Vector2) -> Vector2:
	var x := d.cross(e)
	if absf(x) < 0.02: return (p + q) * 0.5
	return p + d * ((q - p).cross(e) / x)

func corners(sides: Array[Stretch]) -> void:
	for i in sides.size():
		var s := sides[i]
		var u := sides[(i + 1) % sides.size()]
		s.turn = PI - s.d.angle_to(u.d)
		if s.d.dot(u.d) < -0.999:                      # the end of a road: straight across
			s.to = s.b + left_of(s.d) * s.h
			u.from = u.a + left_of(u.d) * u.h
			s.arc = PackedVector2Array([s.to, u.from])
			continue
		var m := meet(s.b + left_of(s.d) * s.h, s.d, u.a + left_of(u.d) * u.h, u.d)
		s.to = m
		u.from = m
		s.arc = PackedVector2Array([m])
		var bend := absf(s.d.angle_to(u.d))
		if bend > 0.45:
			var r := 3.2 if not s.open else 7.0
			var k := minf(r * tan(bend * 0.5), minf(s.a.distance_to(s.b), u.a.distance_to(u.b)) * 0.3)
			s.arc = PackedVector2Array()
			for j in 5:
				var q := j / 4.0
				s.arc.append((m - s.d * k).lerp(m, q).lerp(m.lerp(m + u.d * k, q), q))

# ---- what the game asks for
func plan() -> Dictionary:
	var l2: Array = []
	var n2 := nodes.duplicate()
	for i in links.size():
		var l := links[i]
		var ys := PackedFloat32Array()
		ys.resize(l["bend"].size() + 2)
		l2.append({"a": l["a"], "b": l["b"], "h": l["h"], "bend": l["bend"], "ys": ys, "open": l["open"], "gap_a": gap(l["a"], i), "gap_b": gap(l["b"], i)})
	# the highways run on to the next town
	var first := -1
	for i in links.size():
		if links[i]["country"] and links[i]["b"] < n2.size() and first < 0: first = i
	for g in ways.size():
		var l: Dictionary = l2[first + g]
		var line: PackedVector2Array = ways[g][0]
		var ys: PackedFloat32Array = ways[g][1]
		var b: PackedVector2Array = l["bend"].duplicate()
		b.append_array(line.slice(0, line.size() - 1))
		l["bend"] = b
		var y2 := PackedFloat32Array()
		y2.resize(l["bend"].size() + 2 - ys.size())
		y2.append_array(ys)
		l["ys"] = y2
		n2[l["b"]] = line[-1]
		l["gap_b"] = 6.0
		l["way"] = int(t.gates[g][1])
	var spots := {"square": Vector3(middle.x, KERB, middle.y)}
	if t.port:
		spots["airport"] = Vector3(551, KERB, 0); spots["runway"] = 655.0; spots["gate_out"] = Vector3(538, KERB, 0)
	return {"id": t.id, "nodes": n2, "links": l2, "hull": hull, "walks": walks, "spots": spots, "left": left, "medians": false,
		"heights": PackedFloat32Array(), "grid": Vector2i.ZERO, "cell": 8.0, "corner": Vector2.ZERO, "sea": -t.y, "gate": 0, "burg": true}

func gap(node: int, at: int) -> float:
	var l := links[at]
	var p := line_of(l)
	var d := (p[1] - p[0]) if l["a"] == node else (p[-2] - p[-1])
	var most := 0.0
	for i in links.size():
		if i == at or links[i]["a"] != node and links[i]["b"] != node: continue
		var q := line_of(links[i])
		var e := (q[1] - q[0]) if links[i]["a"] == node else (q[-2] - q[-1])
		var w := absf(d.angle_to(e))
		if w > 2.6: continue
		w = maxf(w, 0.5)
		most = maxf(most, (links[i]["h"] + l["h"] * cos(w)) / sin(w))
	return clampf(most + (5.4 if l["h"] > 7 else 1.7), 5.5, 26.0)


# ---------------------------------------------------------------- the flat things
func at3(p: Vector2, y := 0.0) -> Vector3: return Vector3(p.x, y, p.y)

func _put(m: String) -> Array:
	if not surf.has(m): surf[m] = [PackedVector3Array(), PackedVector3Array(), PackedVector2Array(), PackedVector2Array(), PackedColorArray(), PackedInt32Array()]
	return surf[m]

func quad(m: String, a: Vector3, b: Vector3, c: Vector3, d: Vector3, k: Color, w: Array = [], along := false) -> void:
	var s := _put(m)
	var n := (b - a).cross(d - a)
	if n.length_squared() < 1e-6: n = (c - b).cross(d - b)
	n = n.normalized()
	var o: int = s[0].size()
	var u := a.distance_to(b)
	for i in 4:
		var p: Vector3 = [a, b, c, d][i]
		s[0].append(p); s[1].append(n); s[4].append(k)
		s[2].append(Vector2(p.x, p.z) if not along else Vector2(u if i == 1 or i == 2 else 0.0, -p.y))
		s[3].append(w[i] if w.size() else Vector2.ZERO)
	s[5].append_array([o, o + 2, o + 1, o, o + 3, o + 2])

func top(m: String, a: Vector3, b: Vector3, c: Vector3, d: Vector3, k: Color, w: Array = []) -> void:
	if (b - a).cross(d - a).y + (d - c).cross(b - c).y < 0:
		if w.size(): quad(m, d, c, b, a, k, [w[3], w[2], w[1], w[0]])
		else: quad(m, d, c, b, a, k)
	else: quad(m, a, b, c, d, k, w)

func fan(m: String, poly: PackedVector2Array, y: float, k: Color) -> void:
	var ix := Geometry2D.triangulate_polygon(poly)
	if ix.is_empty(): return
	var s := _put(m)
	var o: int = s[0].size()
	for p in poly:
		s[0].append(at3(p, y)); s[1].append(Vector3.UP); s[2].append(p); s[3].append(Vector2.ZERO); s[4].append(k)
	for i in range(0, ix.size(), 3):
		var a := poly[ix[i]]; var b := poly[ix[i + 1]]; var c := poly[ix[i + 2]]
		if (b - a).cross(c - a) > 0: s[5].append_array([o + ix[i], o + ix[i + 1], o + ix[i + 2]])
		else: s[5].append_array([o + ix[i], o + ix[i + 2], o + ix[i + 1]])

func paint_line(p: Vector3, q: Vector3, w: float, c := Color(0.68, 0.66, 0.58), dash := Vector2.ZERO) -> void:
	var d := (q - p).normalized()
	var o := d.cross(Vector3.UP) * w * 0.5
	var l := p.distance_to(q)
	var x := 0.0
	var step := l if dash == Vector2.ZERO else dash.x
	while x < l - 0.2:
		var a := p + d * x + Vector3.UP * 0.02
		var b := p + d * minf(l, x + step) + Vector3.UP * 0.02
		top("paint", a - o, b - o, b + o, a + o, c * rng.randf_range(0.72, 0.95))
		x += step + dash.y

func lay() -> void:
	var pieces := {}
	for f: Array in faces:
		for s: Stretch in f[0]: pieces[[s.link, s.part if s.forward else links[s.link]["bend"].size() - s.part, s.forward]] = s
	var stars := {}
	var verge := Color(0.27, 0.24, 0.14)
	for i in links.size():
		var l := links[i]
		var many: int = l["bend"].size() + 1
		var road := "road" if l["open"] or l["h"] > 5 or not look.has("road") else "cobbles"
		var c := Color.WHITE if road == "road" else Color(0.4, 0.385, 0.36)
		var h: float = l["h"]
		for k in many:
			var s: Stretch = pieces[[i, k, true]]
			var o: Stretch = pieces[[i, k, false]]
			var l0 := at3(s.from); var l1 := at3(s.to); var r0 := at3(o.to); var r1 := at3(o.from)
			var c0 := (l0 + r0) * 0.5; var c1 := (l1 + r1) * 0.5
			var n := maxi(1, int(c0.distance_to(c1) / 30.0))
			for j in n:
				var u := float(j) / n
				var v := float(j + 1) / n
				top(road, l0.lerp(l1, u), l0.lerp(l1, v), c0.lerp(c1, v), c0.lerp(c1, u), c, [Vector2.ZERO, Vector2.ZERO, Vector2(h, 0), Vector2(h, 0)])
				top(road, c0.lerp(c1, u), c0.lerp(c1, v), r0.lerp(r1, v), r0.lerp(r1, u), c, [Vector2(h, 0), Vector2(h, 0), Vector2.ZERO, Vector2.ZERO])
			if l["open"]:
				for e: Array in [[l0, l1, s.d], [r1, r0, o.d]]:
					var w := at3(left_of(e[2])) * 1.8 - Vector3(0, 0.35, 0)
					top("concrete", e[0], e[1], e[1] + w, e[0] + w, verge)
			for e: Array in [[k == 0, l["a"], s.d.angle(), c0, l0, r0], [k == many - 1, l["b"], (-s.d).angle(), c1, r1, l1]]:
				if e[0]:
					if not stars.has(e[1]): stars[e[1]] = []
					stars[e[1]].append([e[2], e[3], e[4], e[5], h])
	for n: int in stars:
		var a: Array = stars[n]
		var c := Vector3.ZERO
		for e: Array in a: c += e[1] / a.size()
		for e: Array in a:
			for q: Vector3 in [e[2], e[3]]: top("road", e[1], q, c, c, Color.WHITE, [Vector2(e[4], 0), Vector2.ZERO, Vector2(6, 0), Vector2(6, 0)])
	for f: Array in faces:
		for s: Stretch in f[0]:
			if s.arc.size() > 2:
				for j in s.arc.size() - 1: top("road", at3(s.to), at3(s.arc[j]), at3(s.arc[j + 1]), at3(s.arc[j + 1]), Color.WHITE, [Vector2(0.6, 0), Vector2.ZERO, Vector2.ZERO, Vector2.ZERO])
	lines()
	for i in faces.size(): fill(i)

func lines() -> void:
	var yellow := Color(0.76, 0.54, 0.07)
	var white := Color(0.68, 0.66, 0.58)
	var warm: bool = look["like"] in ["newyork", "tokyo", "rio"]
	for i in links.size():
		var l := links[i]
		var p := line_of(l)
		var h: float = l["h"]
		var g0 := gap(l["a"], i)
		var g1 := gap(l["b"], i)
		if l["open"] and l["b"] < nodes.size(): g1 = 0.0 if h < 4.5 and i < links.size() else g1
		var dash := Vector2(3, 6) if l["open"] else Vector2(2.4, 3.6)
		if not l["open"] and h < 5 and (t.k < 2 or look.has("road")): dash = Vector2(-1, 0)
		var total := 0.0
		for k in p.size() - 1: total += p[k].distance_to(p[k + 1])
		var run := 0.0
		for k in p.size() - 1:
			var ln := p[k].distance_to(p[k + 1])
			var u := clampf((g0 - run) / ln, 0, 1)
			var v := clampf((total - g1 - run) / ln, 0, 1)
			run += ln
			if v <= u or dash.x < 0: continue
			var a := at3(p[k]); var b := at3(p[k + 1])
			var o := (b - a).normalized().cross(Vector3.UP)
			var c := a.lerp(b, u); var d := a.lerp(b, v)
			if h > 7:
				for s: float in [-1.0, 1.0]:
					paint_line(c + o * s * 0.16, d + o * s * 0.16, 0.12, yellow if warm else white)
					paint_line(c + o * s * h * 0.55, d + o * s * h * 0.55, 0.12, white, Vector2(2.6, 4.4))
			else: paint_line(c, d, 0.12, white, dash)
			if l["open"]:
				for s: float in [-1.0, 1.0]: paint_line(c + o * s * (h - 0.35), d + o * s * (h - 0.35), 0.1)
		if l["open"]: continue
		for e: Array in [[p[0], p[1], g0], [p[-1], p[-2], g1]]:
			var d := at3((e[1] - e[0]).normalized())
			var o := d.cross(Vector3.UP)
			var c: Vector3 = at3(e[0]) + d * (e[2] - (4.0 if h > 7 else 2.6))
			var hand := 1.0 if left else -1.0
			if t.k < 1: continue
			paint_line(at3(e[0]) + d * (e[2] - 1.0) - o * hand * 0.2, at3(e[0]) + d * (e[2] - 1.0) - o * hand * (h - 0.5), 0.3)
			if h < 7 and rng.randf() < 0.6: continue
			var x := -h + 0.7
			while x < h - 0.6:
				paint_line(c + o * x - d * 1.2, c + o * x + d * 1.2, 0.5)
				x += 1.0

func kerbs(sides: Array) -> void:
	var c := Color(look["kerb"]).srgb_to_linear()
	for i in sides.size():
		var s: Stretch = sides[i]
		if s.open: continue
		var line := PackedVector2Array([sides[i - 1].arc[-1]])
		line.append_array(s.arc)
		for j in line.size() - 1:
			var a := at3(line[j]); var b := at3(line[j + 1])
			if a.distance_to(b) < 0.02: continue
			var d := (b - a).normalized()
			var o := Vector3(-d.z, 0, d.x) * 0.2
			var y := Vector3.UP * KERB
			quad("concrete", b, a, a + y, b + y, c * 0.85, [], true)
			top("concrete", a + y * 1.02, b + y * 1.02, b + y * 1.02 + o, a + y * 1.02 + o, c)

func inside_of(sides: Array, more: float) -> PackedVector2Array:
	var p := PackedVector2Array()
	for i in sides.size():
		var s: Stretch = sides[i]
		var u: Stretch = sides[(i + 1) % sides.size()]
		p.append(meet(s.b + left_of(s.d) * (s.h + more), s.d, u.a + left_of(u.d) * (u.h + more), u.d))
	return p

func far_corner(sides: Array, i: int) -> Vector2:
	var s: Stretch = sides[posmod(i, sides.size())]
	var u: Stretch = sides[posmod(i + 1, sides.size())]
	return meet(s.b + left_of(s.d) * (s.h + (0.0 if s.open else 9.0)), s.d, u.a + left_of(u.d) * (u.h + (0.0 if u.open else 9.0)), u.d)

func fill(i: int) -> void:
	var sides: Array = faces[i][0]
	var outer: bool = faces[i][1] < 0
	var walk: Array = look["walk"]
	var wc := Color(walk[1]).srgb_to_linear()
	if outer:
		if sides.all(func(s: Stretch) -> bool: return s.open): return
		kerbs(sides)
		for k in sides.size():
			var s: Stretch = sides[k]
			if s.open: continue
			var q := far_corner(sides, k - 1)
			var r := far_corner(sides, k)
			q = s.from + (q - s.from).limit_length(15)
			r = s.to + (r - s.to).limit_length(15)
			var line := PackedVector2Array([sides[k - 1].arc[-1]])
			line.append_array(s.arc)
			var ln := maxf(1, s.from.distance_to(s.to))
			for j in line.size() - 1:
				var u := clampf((line[j] - s.from).dot(s.d) / ln, 0, 1) if j < line.size() - 1 else 1.0
				var v := clampf((line[j + 1] - s.from).dot(s.d) / ln, 0, 1)
				if j == 0: u = 0
				if j == line.size() - 2: v = 1
				top(walk[0], at3(line[j], KERB), at3(line[j + 1], KERB), at3(q.lerp(r, v), KERB), at3(q.lerp(r, u), KERB), wc)
			if hull.is_empty() or hull[-1].distance_to(q) > 0.5: hull.append(q)
			hull.append(r)
			quad("concrete", at3(q, KERB), at3(r, KERB), at3(r, -0.5), at3(q, -0.5), Color(0.3, 0.28, 0.23), [], true)
		return
	if sides.any(func(s: Stretch) -> bool: return s.open): return
	kerbs(sides)
	var kerb := PackedVector2Array()
	for s: Stretch in sides: kerb.append_array(s.arc)
	var green: bool = look.get("loose", false) or t.k < 2
	var yard := inside_of(sides, WALK)
	if i != square and green:                          # gardens behind the pavement
		for k in sides.size():
			var s: Stretch = sides[k]
			var line := PackedVector2Array([sides[k - 1].arc[-1]])
			line.append_array(s.arc)
			var ln := maxf(1, s.from.distance_to(s.to))
			for j in line.size() - 1:
				var u := clampf((line[j] - s.from).dot(s.d) / ln, 0, 1) if j > 0 else 0.0
				var v := clampf((line[j + 1] - s.from).dot(s.d) / ln, 0, 1) if j < line.size() - 2 else 1.0
				top(walk[0], at3(line[j], KERB), at3(line[j + 1], KERB), at3(yard[k - 1].lerp(yard[k], v), KERB), at3(yard[k - 1].lerp(yard[k], u), KERB), wc)
		fan("grass", yard, KERB - 0.01, garden())
	else: fan(walk[0] if i != square else "pavers", kerb, KERB, wc if i != square else Color(0.62, 0.55, 0.46))
	if i == square and not Landmarks.OF.has(t.id):      # lawns, with paths crossing between them
		var bed := inside_of(sides, 9.0)
		var room := INF
		for s: Stretch in sides: room = minf(room, absf((middle - s.a).dot(left_of(s.d))) - s.h)
		if room > 21:
			var d: Vector2 = sides[0].d
			var n := left_of(d)
			for q in 4:
				var e := d * (1 if q % 2 == 0 else -1)
				var f := n * (1 if q < 2 else -1)
				var c := middle + e * 2.5 + f * 2.5
				for g: PackedVector2Array in Geometry2D.intersect_polygons(bed, PackedVector2Array([c, c + e * 200, c + (e + f) * 200, c + f * 200])):
					fan("grass", g, KERB + 0.05, garden())
					for j in g.size():
						var a := g[j]; var b := g[(j + 1) % g.size()]
						if Geometry2D.is_polygon_clockwise(g): var sw := a; a = b; b = sw
						quad("concrete", at3(b, KERB), at3(a, KERB), at3(a, KERB + 0.07), at3(b, KERB + 0.07), Color(0.42, 0.4, 0.36), [], true)
	var w := PackedVector3Array()
	for p in inside_of(sides, 2.7): w.append(at3(p, KERB))
	walks.append(w)

func garden() -> Color:
	var c := Earth.tint_at(t.x, t.z).srgb_to_linear()
	return Color(c.r * 2.2 + 0.05, c.g * 2.3 + 0.07, c.b * 2.0 + 0.03).lerp(Color(0.42, 0.52, 0.24), 0.4)
