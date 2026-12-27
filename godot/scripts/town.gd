class_name Town
## Where the streets of the present place are. The place file carries the plan: crossings, streets, pavements and the lie of the land.

const KERB := 0.16

static var space: PhysicsDirectSpaceState3D
static var id := "accra"
static var nodes := PackedVector2Array()
static var links: Array = []            # a, b, h, line, ys, open, gap_a, gap_b, long
static var walks: Array = []
static var spots := {}
static var left := false                # they drive on the left here
static var sea := -100.0
static var wild := false             # no streets at all: the Moon and the space station
static var gravity := 20.0
static var _medians := false
static var _boxed := false          # a great city, which brings its own ground
static var _hull := PackedVector2Array()
static var _heights := PackedFloat32Array()
static var _n := Vector2i.ONE
static var _cell := 8.0
static var _corner := Vector2.ZERO
static var _grid: AStar2D
static var _of := {}                    # Vector2i(from, to): street
static var _near := {}                  # tile: [[street, part]]
static var _lanes := {}

const TILE := 40.0

static func open(root: Node) -> void:
	use(root.get_meta("plan"))
	_root = root

## Takes a plan for the present one: of a great city, or of any town with the highways round it.
static func use(p: Dictionary) -> void:
	_root = null
	_houses = []
	_boxed = Places.ALL.has(p["id"])
	id = p["id"]
	nodes = p["nodes"]
	walks = p["walks"]
	spots = p["spots"]
	left = p["left"]
	sea = p["sea"]
	wild = p.get("wild", false)
	gravity = 2.6 if id == "moon" else 20.0
	_medians = p["medians"]
	_hull = p["hull"]
	_heights = p["heights"]
	_n = p["grid"]
	_cell = p["cell"]
	_corner = p["corner"]
	links = []
	_of = {}
	_near = {}
	_lanes = {}
	_grid = AStar2D.new()
	for i in nodes.size(): _grid.add_point(i, nodes[i])
	for l: Dictionary in p["links"]:
		var line := PackedVector2Array([nodes[l["a"]]])
		line.append_array(l["bend"])
		line.append(nodes[l["b"]])
		var n := links.size()
		var long := 0.0
		for k in line.size() - 1:
			long += line[k].distance_to(line[k + 1])
			var r := Rect2(line[k], Vector2.ZERO).expand(line[k + 1]).grow(16)
			for x in range(int(floorf(r.position.x / TILE)), int(floorf(r.end.x / TILE)) + 1):
				for y in range(int(floorf(r.position.y / TILE)), int(floorf(r.end.y / TILE)) + 1):
					var t := Vector2i(x, y)
					if not _near.has(t): _near[t] = []
					_near[t].append([n, k])
		var d := l.duplicate()
		d["line"] = line
		d["long"] = long
		links.append(d)
		_of[Vector2i(l["a"], l["b"])] = n
		_of[Vector2i(l["b"], l["a"])] = n
		_grid.connect_points(l["a"], l["b"])

static func grid() -> AStar2D: return _grid
## A crossing inside the town, with more than one street of the town at it: not where the highway begins or ends.
static func inner(i: int) -> bool:
	if _boxed and absf(nodes[i].y) > 640: return false
	var n := 0
	for k in _grid.get_point_connections(i):
		if not links[_of[Vector2i(i, k)]].has("way"): n += 1
	return n > 1
static func crossing(i: int) -> Vector2: return nodes[i]
static func street(a: int, b: int) -> Dictionary: return links[_of[Vector2i(a, b)]]

## The street under a point: [street, part, how far along that part 0…1, distance from the middle], or empty.
static func _part(p: Vector2, wide := false) -> Array:
	var best := []
	var near := INF
	var list: Array = _near.get(Vector2i(int(floorf(p.x / TILE)), int(floorf(p.y / TILE))), [])
	if wide and list.is_empty():                       # look in wider and wider rings first
		var c := Vector2i(int(floorf(p.x / TILE)), int(floorf(p.y / TILE)))
		for r in range(1, 14):
			for k in range(-r, r + 1):
				for q: Vector2i in [Vector2i(k, -r), Vector2i(k, r), Vector2i(-r, k), Vector2i(r, k)]:
					if _near.has(c + q): list = list + _near[c + q]
			if list.size(): break
	if wide and list.is_empty():
		for i in links.size():
			for k in (links[i]["line"] as PackedVector2Array).size() - 1: list.append([i, k])
	for e: Array in list:
		var l: PackedVector2Array = links[e[0]]["line"]
		var a := l[e[1]]
		var ab := l[e[1] + 1] - a
		var t := clampf((p - a).dot(ab) / ab.length_squared(), 0, 1)
		var d := p.distance_to(a + ab * t)
		var s: float = d if wide else d - links[e[0]]["h"]
		if s < near:
			near = s
			best = [e[0], e[1], t, d]
	return best

static func height(x: float, z: float) -> float:
	if wild: return land(x, z)
	var p := Vector2(x, z)
	var s := _part(p)
	if s.size() and s[3] < links[s[0]]["h"]:
		if _medians and absf(x) < 1.2 and links[s[0]]["h"] > 8:
			for n in [-118.0, 0.0, 118.0]:
				if absf(z - n) < 12: return 0.0
			return KERB
		var ys: PackedFloat32Array = links[s[0]]["ys"]
		return lerpf(ys[s[1]], ys[s[1] + 1], s[2])
	if _hull.size() and Geometry2D.is_point_in_polygon(p, _hull): return KERB
	if spots.has("airport"):
		if x > 526.9 and x < 566 and absf(z) < 62: return KERB
		if x > 566 and x < 690 and absf(z) < 480: return 0.02
	return land(x, z)

## How high the water stands over a place, or -1000 where there is none.
static func water(x: float, z: float) -> float:
	if wild: return -1000.0
	if Land.me == null or _boxed and Earth.BOX.has_point(Vector2(x, z)): return sea if sea > -50 else -1000.0
	return Land.me.water(x, z)

static func land(x: float, z: float) -> float:
	if Land.me and not wild and not (_boxed and Earth.BOX.has_point(Vector2(x, z))): return Land.me.height(x, z)
	var g := (Vector2(x, z) - _corner) / _cell
	var i := clampi(int(g.x), 0, _n.x - 2)
	var j := clampi(int(g.y), 0, _n.y - 2)
	var u := clampf(g.x - i, 0, 1)
	var v := clampf(g.y - j, 0, 1)
	var a := _heights[j * _n.x + i]
	var c := _heights[j * _n.x + i + 1]
	var d := _heights[(j + 1) * _n.x + i]
	var e := _heights[(j + 1) * _n.x + i + 1]
	if u + v < 1: return a + (c - a) * u + (d - a) * v
	return e + (d - e) * (1 - u) + (c - e) * (1 - v)

## A little less exact above bridges and steps, so that one is measured.
static func floor_at(p: Vector3) -> float:
	if space:
		var h := space.intersect_ray(PhysicsRayQueryParameters3D.create(p + Vector3.UP * 1.2, p + Vector3.DOWN * 3, 1))
		if h: return h["position"].y
	return height(p.x, p.z)

static func on_road(p: Vector3) -> bool:
	var s := _part(Vector2(p.x, p.z))
	if s.is_empty() or s[3] >= links[s[0]]["h"]: return false
	return not _medians or height(p.x, p.z) == 0.0

static func in_city(p: Vector3) -> bool: return not _hull.is_empty() and Geometry2D.is_point_in_polygon(Vector2(p.x, p.z), _hull)

## The nearest place on a road, for whoever fell into the water: [place, turned]
static func road_near(p: Vector3) -> Array:
	var s := _part(Vector2(p.x, p.z), true)
	if s.is_empty(): return [Vector3(p.x, height(p.x, p.z), p.z), 0.0]
	var l: PackedVector2Array = links[s[0]]["line"]
	var d := (l[s[1] + 1] - l[s[1]]).normalized()
	var q := l[s[1]].lerp(l[s[1] + 1], s[2]) + Vector2(-d.y, d.x) * lane_off(links[s[0]]["h"], true)
	return [Vector3(q.x, height(q.x, q.y) + 0.05, q.y), atan2(d.x, d.y)]

## Nothing solid between two points (people and cars do not count).
static func clear(a: Vector3, b: Vector3) -> bool:
	if space == null: return true
	return space.intersect_ray(PhysicsRayQueryParameters3D.create(a, b, 1)).is_empty()

# points of a street between where you are and one of its ends, that end included
static func _to_end(s: Array, end: int) -> PackedVector2Array:
	var l: Dictionary = links[s[0]]
	var line: PackedVector2Array = l["line"]
	var out := PackedVector2Array()
	if l["b"] == end:
		for k in range(s[1] + 1, line.size()): out.append(line[k])
	else:
		for k in range(s[1], -1, -1): out.append(line[k])
	return out

static func _span(l: PackedVector2Array) -> float:
	var d := 0.0
	for i in l.size() - 1: d += l[i].distance_to(l[i + 1])
	return d

## The way along the streets.
static func route(from: Vector3, to: Vector3) -> PackedVector2Array:
	var a := Vector2(from.x, from.z)
	var b := Vector2(to.x, to.z)
	var out := PackedVector2Array([a])
	var s := _part(a, true)
	var e := _part(b, true)
	if s.is_empty() or e.is_empty() or a.distance_to(b) < 16:
		out.append(b)
		return out
	var on_a: bool = s[3] < 12
	if s[0] == e[0] and on_a:
		var l: PackedVector2Array = links[s[0]]["line"]
		if s[1] < e[1]:
			for k in range(s[1] + 1, e[1] + 1): out.append(l[k])
		elif s[1] > e[1]:
			for k in range(s[1], e[1], -1): out.append(l[k])
		out.append(b)
		return out
	var best := INF
	var way: PackedVector2Array
	for x: int in [links[s[0]]["a"], links[s[0]]["b"]]:
		for y: int in [links[e[0]]["a"], links[e[0]]["b"]]:
			var ids := _grid.get_id_path(x, y)
			if ids.is_empty(): continue
			var w := _to_end(s, x)
			for i in ids.size() - 1:
				var l: Dictionary = street(ids[i], ids[i + 1])
				var n: PackedVector2Array = l["line"].duplicate()
				if l["a"] != ids[i]: n.reverse()
				w.append_array(n.slice(1))
			var tail := _to_end(e, y)
			tail.reverse()
			w.append_array(tail.slice(1))
			var d := a.distance_to(w[0]) + _span(w) + w[-1].distance_to(b)
			if d < best:
				best = d
				way = w
	out.append_array(way)
	out.append(b)
	if out.size() > 2 and out[0].distance_to(out[1]) < 9: out.remove_at(1)
	return out

## Where somebody on foot should head next to get from a to b.
static func step(a: Vector3, b: Vector3) -> Vector3:
	if a.distance_to(b) < 6 or clear(a + Vector3.UP * 0.7, b + Vector3.UP * 0.7): return b
	var r := route(a, b)
	for i in range(mini(r.size() - 1, 6), 0, -1):
		var p := Vector3(r[i].x, height(r[i].x, r[i].y), r[i].y)
		if i == 1 or clear(a + Vector3.UP * 0.7, p + Vector3.UP * 0.7): return p
	return b

## How far from the middle of the road cars drive.
static func lane_off(h: float, inner: bool) -> float:
	var o := (3.2 if inner else 6.6) if h > 8 else ((2.1 if inner else 5.4) if h > 7 else 1.9)
	return -o if left else o

## A line moved sideways, to the right of where it goes.
static func beside(l: PackedVector2Array, off: float) -> PackedVector2Array:
	var out := PackedVector2Array()
	for i in l.size():
		var d1 := (l[i] - l[i - 1]).normalized() if i > 0 else (l[1] - l[0]).normalized()
		var d2 := (l[i + 1] - l[i]).normalized() if i < l.size() - 1 else d1
		var d := (d1 + d2).normalized()
		if d == Vector2.ZERO: d = d1
		out.append(l[i] + Vector2(-d.y, d.x) * off / maxf(0.6, d.dot(d1)))
	return out

## The lane from one crossing to the next, from where cars leave the first to where they stop at the second.
static func lane_line(from: int, to: int, inner := true) -> PackedVector2Array:
	var key := Vector3i(from, to, int(inner))
	if _lanes.has(key): return _lanes[key]
	var l: Dictionary = street(from, to)
	var p: PackedVector2Array = l["line"].duplicate()
	var g0: float = l["gap_a"]
	var g1: float = l["gap_b"]
	if l["a"] != from:
		p.reverse()
		var g := g0
		g0 = g1
		g1 = g
	var k := minf(1.0, l["long"] * 0.8 / (g0 + g1))
	for e: float in [g0 * k, g1 * k]:
		while p.size() > 2 and p[0].distance_to(p[1]) <= e + 0.5:
			e -= p[0].distance_to(p[1])
			p.remove_at(0)
			if e < 0:
				e = 0
				break
		p[0] = p[0].move_toward(p[1], e)
		p.reverse()
	var out := beside(p, lane_off(l["h"], inner))
	_lanes[key] = out
	return out

## The end of a lane: where cars wait before crossing `to`, coming from `from`.
static func lane(from: int, to: int, inner: bool, start: bool) -> Vector2:
	return lane_line(from, to, inner)[0 if start else -1]

## A good stretch of pavement, seen from the road: x across from the kerb, z along. Cars stand at x < 0, people at x > 0.
static func home() -> Transform3D:
	if wild:
		var h: Vector3 = spots.get("home", Vector3(0, 1.35, 5))
		return Transform3D(Basis(), h)
	if _medians: return Transform3D(Basis(), Vector3(8.6, 0, 66))
	var best := 0.0
	var at := Transform3D.IDENTITY
	for easy in [false, true]:                 # a town without such a street takes any straight piece
		for l: Dictionary in links:
			if l["open"] or l["h"] > 9 or not easy and l["h"] < 7: continue
			var line: PackedVector2Array = l["line"]
			for k in line.size() - 1:
				var a := line[k]
				var b := line[k + 1]
				var score := minf(a.distance_to(b), 90) - ((a + b) * 0.5).length() * 0.12 + (12.0 if l["h"] > 6 else 0.0)
				if score < best or a.distance_to(b) < 40: continue
				best = score
				var d := (b - a).normalized()
				# looking along -z, the kerb is on the right
				var c := a.lerp(b, 0.62)
				var z := Vector3(-d.x, 0, -d.y)
				var x := Vector3.UP.cross(z)
				at = Transform3D(Basis(x, Vector3.UP, z), Vector3(c.x, 0, c.y) + x * float(l["h"]))
		if best > 0: break
	if best == 0:                              # a village has only short lanes
		for l: Dictionary in links:
			if l["open"]: continue
			var line: PackedVector2Array = l["line"]
			for k in line.size() - 1:
				var a := line[k]
				var b := line[k + 1]
				if a.distance_to(b) <= best: continue
				best = a.distance_to(b)
				var d := (b - a).normalized()
				var c := a.lerp(b, 0.5)
				var z := Vector3(-d.x, 0, -d.y)
				var x := Vector3.UP.cross(z)
				at = Transform3D(Basis(x, Vector3.UP, z), Vector3(c.x, 0, c.y) + x * float(l["h"]))
	return at


static var _houses: Array = []
static var _root: Node3D

## The outlines of the buildings, for the map.
static func houses() -> Array:
	if wild: return []
	if _root is Burg: return (_root as Burg).outlines
	if _houses.is_empty() and is_instance_valid(_root):
		for c: CollisionShape3D in _root.find_children("*", "CollisionShape3D", true, false):
			var b := c.shape as BoxShape3D
			if b == null or b.size.y < 3 or minf(b.size.x, b.size.z) < 4.5 or maxf(b.size.x, b.size.z) > 90 or b.size.y > 300: continue
			var t := c.global_transform
			if t.basis.y.y < 0.9: continue
			var l := PackedVector2Array()
			for k: Array in [[-1, -1], [1, -1], [1, 1], [-1, 1]]:
				var p := t * Vector3(b.size.x * 0.5 * k[0], 0, b.size.z * 0.5 * k[1])
				l.append(Vector2(p.x, p.z))
			_houses.append(l)
	return _houses
