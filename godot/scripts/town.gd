class_name Town
## Where the streets are. North to south runs along z, the avenue is x = 0. Everybody drives on the right.

const XS := 74.0
const ZS := 118.0
const MAIN := 8.6
const SIDE := 4.8
const KERB := 0.16

static var space: PhysicsDirectSpaceState3D
static var _grid: AStar2D

static func grid() -> AStar2D:
	if _grid == null:
		_grid = AStar2D.new()
		for i in 9: _grid.add_point(i, crossing(i))
		for i in 9:
			if i % 3 < 2: _grid.connect_points(i, i + 1)
			if i < 6: _grid.connect_points(i, i + 3)
	return _grid

static func crossing(i: int) -> Vector2:
	return Vector2((i % 3 - 1) * XS, (i / 3 - 1) * ZS)

static func height(x: float, z: float) -> float:
	var gx := x - clampf(roundf(x / XS), -1, 1) * XS
	var gz := z - clampf(roundf(z / ZS), -1, 1) * ZS
	if absf(gz) < SIDE and absf(x) < XS + SIDE: return 0.0
	if absf(z) > ZS + SIDE: return KERB
	if absf(x) < MAIN: return 0.0 if absf(x) > 1.2 or absf(gz) < 12 else KERB
	return 0.0 if absf(gx) < SIDE and absf(x) > MAIN else KERB

static func on_road(p: Vector3) -> bool:
	return height(p.x, p.z) == 0.0

## Nothing solid between two points (people and cars do not count).
static func clear(a: Vector3, b: Vector3) -> bool:
	if space == null: return true
	return space.intersect_ray(PhysicsRayQueryParameters3D.create(a, b, 1)).is_empty()

## The way along the streets.
static func route(from: Vector3, to: Vector3) -> PackedVector2Array:
	var g := grid()
	var a := Vector2(from.x, from.z)
	var b := Vector2(to.x, to.z)
	var out := PackedVector2Array([a])
	# along a street already: go straight there
	var street := roundf(b.x / XS) * XS
	var same_x := absf(a.x - street) < 10 and absf(b.x - street) < 10 and a.y * b.y > 0
	var row := roundf(b.y / ZS) * ZS
	var same_z := absf(a.y - row) < 6 and absf(b.y - row) < 6 and a.x * b.x > 0
	if a.distance_to(b) > 16 and not same_x and not same_z:
		var best := INF
		var way: PackedVector2Array
		for s in ends(a):
			for e in ends(b):
				var w := g.get_point_path(s, e)
				var l := a.distance_to(w[0]) + w[-1].distance_to(b)
				for i in w.size() - 1: l += w[i].distance_to(w[i + 1])
				if l < best:
					best = l
					way = w
		out.append_array(way)
	out.append(b)
	if out.size() > 2 and out[0].distance_to(out[1]) < 9:
		out.remove_at(1)
	return out

## The two crossings at the ends of the street you are on.
static func ends(p: Vector2) -> Array[int]:
	var gx := clampf(roundf(p.x / XS), -1, 1) * XS
	var gz := clampf(roundf(p.y / ZS), -1, 1) * ZS
	var r: Array[int] = []
	if absf(p.x - gx) < absf(p.y - gz):
		var ix := int(roundf(gx / XS)) + 1
		var z := clampi(int(floorf(p.y / ZS)) + 1, 0, 1)
		r.append(ix + z * 3)
		r.append(ix + (z + 1) * 3)
	else:
		var iz := int(roundf(gz / ZS)) + 1
		var x := clampi(int(floorf(p.x / XS)) + 1, 0, 1)
		r.append(x + iz * 3)
		r.append(x + 1 + iz * 3)
	return r

## Where somebody on foot should head next to get from a to b.
static func step(a: Vector3, b: Vector3) -> Vector3:
	if a.distance_to(b) < 6 or clear(a + Vector3.UP * 0.7, b + Vector3.UP * 0.7): return b
	var r := route(a, b)
	for i in range(r.size() - 1, 0, -1):
		var p := Vector3(r[i].x, 0, r[i].y)
		if i == 1 or clear(a + Vector3.UP * 0.7, p + Vector3.UP * 0.7): return p
	return b

## The end of a lane: where cars wait before crossing `to`, coming from `from`.
static func lane(from: int, to: int, inner: bool, start: bool) -> Vector2:
	var a := crossing(from)
	var b := crossing(to)
	var d := (b - a).normalized()
	var right := Vector2(-d.y, d.x)
	var avenue := absf(d.y) > 0.5 and absf(a.x) < 1
	var off := (3.2 if inner else 6.6) if avenue else 1.9
	var c := a if start else b
	var gap: float
	if absf(d.y) > 0.5: gap = 10.2 if avenue else 6.4
	else: gap = 10.4 if absf(c.x) < 1 else 6.4
	return c + right * off + d * (gap if start else -gap)
