class_name Traffic
extends Node3D
## Cars that keep to their lane, wait for each other and brake for people.

class Trip:
	var car: Car
	var stood := 0.0
	var owed := 0.0
	var slope := 0.0
	var sloped := -99.0
	var a: int
	var b: int
	var c: int
	var way: Curve2D
	var stop := 0.0          # where the lane ends and the crossing begins
	var s := 0.0
	var v := 0.0
	var wait := 0.0
	var knot := 0.0          # how long it has stood wedged beside you
	var away := 0.0          # backing off to let you out
	var shift := 0.0
	var pass_left := 0.0
	var scared := 0.0
	var hoot := 0.0
	var alone := false       # chases and races steer themselves

static var curves := {}                 # [from, to, then]: the way along them
var trips: Array[Trip] = []
var game: Node
var _busy := {}              # crossing: [trip, seconds]
var _n := 0

func fill(count: int) -> void:
	var kinds: Array = Places.here()["kinds"]
	var legs := _legs(0, 230)
	for k in count:
		if legs.is_empty(): return
		var l: Array = legs[k % legs.size()]
		_one(kinds[k % kinds.size()], l[0], l[1], randf_range(0.15, 0.7))

## Streets some way from you, in any order.
func _legs(near: float, far: float) -> Array:
	var me: Vector3 = game.me()
	var out: Array = []
	for l: Dictionary in Town.links:
		var line: PackedVector2Array = l["line"]
		var m := (line[0] + line[-1]) * 0.5
		var d := m.distance_to(Vector2(me.x, me.z))
		if d < near or d > far: continue
		for e: Array in [[l["a"], l["b"]], [l["b"], l["a"]]]:
			if Town.grid().get_point_connections(e[1]).size() > 1: out.append(e)
	out.shuffle()
	return out

func _one(kind: String, a: int, b: int, along: float, at := -1.0) -> void:
	var c := Places.car(kind)
	var t := Trip.new()
	t.car = c
	_leg(t, a, b)
	t.s = t.stop * along if at < 0 else at
	trips.append(t)
	_put(t)                       # in its place before it joins the world, or it would sweep through whatever is in between
	add_child(c)
	c.seat(Folk.look(Places.look()))
	_rail(t, true)
	_put(t)

func clear() -> void:
	for t in trips:
		if is_instance_valid(t.car): t.car.queue_free()
	trips.clear()
	_busy.clear()
	curves.clear()

## The town that counts is another one now: every car finds the same road in the new plan.
func remap(by: Vector3) -> void:
	for c in get_children():
		if c is Node3D: c.position += by
	_busy.clear()
	curves.clear()
	for t: Trip in trips.duplicate():
		var p := Vector2(t.car.global_position.x, t.car.global_position.z)
		var s := Town._part(p)
		if s.is_empty() or s[3] > float(Town.links[s[0]]["h"]) + 2:
			drop(t.car)
			t.car.queue_free()
			continue
		var l: Dictionary = Town.links[s[0]]
		var line: PackedVector2Array = l["line"]
		var f := t.car.global_basis.z
		var on := (line[s[1] + 1] - line[s[1]]).dot(Vector2(f.x, f.z)) > 0
		_leg(t, l["a"] if on else l["b"], l["b"] if on else l["a"])
		t.s = t.way.get_closest_offset(p)

## Cars far behind you give way to new ones that are nearer, all out of sight.
func keep(count: int, cam: Camera3D) -> void:
	var me: Vector3 = game.me()
	for t: Trip in trips.duplicate():
		var d := Vector2(t.car.global_position.x - me.x, t.car.global_position.z - me.z).length()
		if t.alone or t.car == game.car: continue
		var unseen := d > 25 and (d > 75 or not cam.is_position_in_frustum(t.car.global_position) or not Town.clear(cam.global_position, t.car.global_position + Vector3.UP * 1.5))
		if d > 330 or d > 230 and not cam.is_position_in_frustum(t.car.global_position) or t.stood > 18 and unseen:      # a jam that will not clear by itself
			drop(t.car)
			t.car.queue_free()
	if trips.size() >= count: return
	if _join_highway(me, cam, count): return
	for l: Array in _legs(50, 215):
		var p := Town.lane(l[0], l[1], true, true)
		var at := Vector3(p.x, 1, p.y)
		if at.distance_to(me) < 48 or at.distance_to(me) < 150 and cam.is_position_in_frustum(at) and Town.clear(cam.global_position, at): continue
		var free := true
		for c in Car.all:
			if Vector2(c.global_position.x, c.global_position.z).distance_to(p) < 14: free = false
		if free:
			_one(Places.kind(), l[0], l[1], 0.0)
			return

## On a highway, cars come from ahead and behind, out of sight.
func _join_highway(me: Vector3, cam: Camera3D, count: int) -> bool:
	var s := Town._part(Vector2(me.x, me.z), true)
	if s.is_empty() or s[3] > 160 or not Town.links[s[0]].has("way"): return false
	var l: Dictionary = Town.links[s[0]]
	if trips.size() >= mini(count, 9): return true
	var a: int = l["a"]
	var b: int = l["b"]
	if randf() < 0.5:
		a = l["b"]
		b = l["a"]
	var way: Curve2D = leg_curve(a, b, a)[0]
	var at := way.get_closest_offset(Vector2(me.x, me.z)) + randf_range(190, 290) * (1 if randf() < 0.65 else -1)
	if at < 5 or at > way.get_baked_length() - 60: return true
	var p := way.sample_baked(at)
	var q := Vector3(p.x, Town.height(p.x, p.y) + 1, p.y)
	if cam.is_position_in_frustum(q) and q.distance_to(me) < 240 and Town.clear(cam.global_position, q): return true
	for c in Car.all:
		if Vector2(c.global_position.x, c.global_position.z).distance_to(p) < 24: return true
	_one(Places.kind(), a, b, 0.0, at)
	return true

func _leg(t: Trip, a: int, b: int) -> void:
	var to: Array = []
	for n in Town.grid().get_point_connections(b):
		if int(n) != a: to.append(int(n))
	t.a = a
	t.b = b
	t.c = to[randi() % to.size()] if to.size() else a
	var w := leg_curve(t.a, t.b, t.c)
	t.way = w[0]
	t.stop = w[1]
	t.s = 0

static func leg_curve(a: int, b: int, c: int) -> Array:
	var key := Vector3i(a, b, c)
	if curves.has(key): return curves[key]
	var l := Town.lane_line(a, b)
	var n := Town.lane_line(b, c)
	var w := Curve2D.new()
	w.bake_interval = 0.5 if l[0].distance_to(l[-1]) < 400 else 2.0
	for i in l.size():
		if i == 0: w.add_point(l[0], Vector2.ZERO, (l[1] - l[0]) / 3.0)
		elif i == l.size() - 1: w.add_point(l[i], (l[i - 1] - l[i]) / 3.0)
		else:
			var t := (l[i + 1] - l[i - 1]).normalized()
			w.add_point(l[i], -t * l[i].distance_to(l[i - 1]) / 3.0, t * l[i].distance_to(l[i + 1]) / 3.0)
	var stop := w.get_baked_length()
	var k := l[-1].distance_to(n[0]) * 0.42
	w.set_point_out(l.size() - 1, (l[-1] - l[-2]).normalized() * k)
	w.add_point(n[0], -(n[1] - n[0]).normalized() * k)
	curves[key] = [w, stop]
	return curves[key]

func _rail(t: Trip, on: bool) -> void:
	var c := t.car
	if on == c.rails: return
	c.rails = on
	if on:
		c.freeze = true
	else:
		c.freeze = false
		c.linear_velocity = c.global_basis.z * t.v
		c.angular_velocity = Vector3.ZERO
		c.sleeping = false

func _put(t: Trip) -> void:
	var p := t.way.sample_baked(t.s, true)
	var q := t.way.sample_baked(minf(t.s + 1.2, t.way.get_baked_length()), true)
	var o := t.way.sample_baked(maxf(t.s - 1.2, 0), true)
	var d := (q - o).normalized()
	var side := Vector2(d.y, -d.x) * t.shift
	var here := Vector2(p.x + side.x, p.y + side.y)
	if absf(t.s - t.sloped) > 0.5:             # the slope of the road under it, felt every half metre
		t.sloped = t.s
		var up := Town.height(q.x, q.y) - Town.height(o.x, o.y)
		t.slope = 0.0 if absf(up) > 1.0 else up / maxf(o.distance_to(q), 0.5)
	var f := Vector3(d.x, t.slope, d.y).normalized()
	var x := Vector3.UP.cross(f).normalized()
	t.car.transform = Transform3D(Basis(x, f.cross(x), f), Vector3(here.x, Town.height(p.x, p.y) + 0.02, here.y))

func trip_of(c: Car) -> Trip:
	for t in trips:
		if t.car == c: return t
	return null

## The driver lets go: the car was taken, wrecked or left behind.
func drop(c: Car) -> void:
	var t := trip_of(c)
	if t == null: return
	_rail(t, false)
	for k: int in _busy.keys():
		if _busy[k][0] == t: _busy.erase(k)
	trips.erase(t)

func scare(c: Car) -> void:
	var t := trip_of(c)
	if t: t.scared = 9

## How far a car could go before something is in the way.
func room(c: Car, reach: float, shift := 0.0) -> Array:
	var inv := c.global_transform.affine_inverse()
	var half: float = c.spec["size"].z * 0.5
	var wide: float = c.spec["size"].x * 0.5 + 0.45
	var best := reach
	var what: Node = null
	var here := c.global_position
	for v: Variant in Folk.cars_around(here):
		if v == c or not is_instance_valid(v): continue
		var o: Car = v
		var l := inv * o.global_position
		var f := absf((inv.basis * o.global_basis.z).z)
		var oz: float = o.spec["size"].z * 0.5 * f + o.spec["size"].x * 0.5 * (1 - f)
		var ox: float = o.spec["size"].x * 0.5 * f + o.spec["size"].z * 0.5 * (1 - f)
		if l.z > 0 and absf(l.x - shift) < ox + wide - 0.35 and l.z - oz - half < best:
			best = l.z - oz - half
			what = o
	for v: Variant in Folk.around(here):
		if not is_instance_valid(v) or v.dead: continue
		var w: Folk = v
		var l := inv * w.global_position
		if l.z > 0 and absf(l.x - shift) < wide + 0.35 and l.z - half - 0.6 < best and l.z < 30:
			best = l.z - half - 0.6
			what = w
	if not game.in_car:
		var l := inv * (game.player.global_position as Vector3)
		if l.z > 0 and absf(l.x - shift) < wide + 0.4 and l.z - half - 0.8 < best and l.z < 30:
			best = l.z - half - 0.8
			what = game.player
	return [maxf(best, 0), what]

func _physics_process(dt: float) -> void:
	_n += 1
	for k: int in _busy.keys():
		_busy[k][1] += dt
		if _busy[k][1] > 9: _busy.erase(k)
	var mine: Car = game.car if game.in_car else null
	Folk._planes = game.cam.get_frustum()
	for t: Trip in trips.duplicate():
		var c := t.car
		if not is_instance_valid(c) or c.wrecked:
			trips.erase(t)
			continue
		if t.alone: continue
		var near := mine != null and mine.global_position.distance_squared_to(c.global_position) < 169 or t.scared > 0 and not c.rails
		if near and c.rails: _rail(t, false)
		var away := Car.eye.distance_squared_to(c.global_position)
		if c.driver:
			c.driver.visible = away < 3600
			c.driver.anim.active = away < 1200
		# far away a car on its rail takes fewer, longer steps
		if c.rails and (away > 4900 or away > 900 and not Folk.in_view(c.global_position, 6.0)) and t.scared <= 0:
			t.owed += dt
			if (_n + c.get_instance_id() / 64) % (2 if away < 14400 else 4): continue
			var due := t.owed
			t.owed = 0
			_drive(t, due, near)
			t.stood = t.stood + due if t.v < 0.6 else maxf(0, t.stood - due * 4)
			continue
		t.owed = 0
		_drive(t, dt, near)
		t.stood = t.stood + dt if t.v < 0.6 else maxf(0, t.stood - dt * 4)

## A driver who stands nose to nose with you backs off; when nothing helps, the two slip past each other.
func _give(t: Trip, dt: float, near: bool) -> bool:
	var c := t.car
	var mine: Car = game.car if game.in_car else null
	if t.away > 0:
		t.away -= dt
		c.handbrake = false
		c.throttle = -0.7
		c.steer = 0.0
		return true
	var held := near and mine != null and absf(c.speed) < 0.6 and absf(mine.speed) < 1.5 and mine.global_position.distance_to(c.global_position) < 7.0
	if held: t.knot += dt
	elif t.knot > 0:
		t.knot = maxf(0, t.knot - dt * 0.4)
		if t.knot == 0 and mine and c.get_collision_exceptions().has(mine) and mine.global_position.distance_to(c.global_position) > 7.0: c.remove_collision_exception_with(mine)
	if t.knot > 14:
		if not c.get_collision_exceptions().has(mine): c.add_collision_exception_with(mine)
	elif held and int(t.knot / 4.0) != int((t.knot - dt) / 4.0): t.away = 1.4
	return t.away > 0

func _drive(t: Trip, dt: float, near: bool) -> void:
	var c := t.car
	t.scared -= dt
	t.hoot -= dt
	var here := Vector2(c.global_position.x, c.global_position.z)
	if not c.rails: t.s = t.way.get_closest_offset(here)
	var road := Town.street(t.a, t.b)
	var want: float = 13.5 if road["h"] < 4.5 else (7.5 if road["h"] < 7 else 10.5)
	if road.has("way"): want = 19.0
	if t.scared > 0: want = maxf(16, want)
	var left := t.stop - t.s
	# the crossing
	if left > 0:
		want = minf(want, 4.6 + left * 0.45)
		if left < 11:
			var held: Array = _busy.get(t.b, [])
			var ahead: Array = c.get_meta("room", [26.0, null])
			var second: bool = is_instance_valid(ahead[1]) and ahead[1] is Car and float(ahead[0]) < left        # only the first in the queue may take the crossing
			if second and not held.is_empty() and held[0] == t: _busy.erase(t.b)
			if held.is_empty() and not second or t.scared > 0: _busy[t.b] = [t, 0.0]
			elif held.is_empty() or held[0] != t: want = minf(want, maxf(0, (left - 1.5) * 0.7))
	else: want = minf(want, 5.2)
	# whatever is ahead
	if (_n + c.get_instance_id()) % (3 if t.v > 0.5 and Car.eye.distance_squared_to(c.global_position) < 6400 else 7) == 0:
		c.set_meta("room", room(c, 26.0))
	var r: Array = c.get_meta("room", [26.0, null])
	want = minf(want, maxf(0, (float(r[0]) - 1.6) * 0.75))
	t.v = c.speed if not c.rails else t.v
	if t.v < 0.6 and r[1] != null and is_instance_valid(r[1]) and float(r[0]) < 4:
		t.wait += dt
		if t.wait > 3 and t.hoot < 0:
			t.hoot = randf_range(3, 7)
			Sound.at("horn-1", c.global_position, -8, randf_range(0.9, 1.15))
		var still: bool = r[1] is Car and trip_of(r[1]) == null
		if t.wait > (4.0 if still else 14.0) and (still or left > 40) and float(room(c, 20.0, 3.1 if not Town.left else -3.1)[0]) > 12: t.pass_left = 3.2
	else: t.wait = maxf(0, t.wait - dt * 0.5)
	if t.pass_left > 0:
		t.pass_left -= dt
		want = minf(5.0, maxf(0, (float(room(c, 20.0, (3.1 if not Town.left else -3.1) - t.shift)[0]) - 1.5)))
	t.shift = move_toward(t.shift, (3.1 if not Town.left else -3.1) if t.pass_left > 0 else 0.0, dt * 1.8 * clampf(t.v, 0, 1))
	if c.rails:
		t.v = move_toward(t.v, want, (2.6 if want > t.v else 7.0) * dt)
		t.s += t.v * dt
		c.speed = t.v
		c.throttle = -1.0 if want < t.v - 0.3 or t.v < 0.2 else 0.3
		c._angle = 0.0
		if t.v > 0.01:
			var was := c.global_basis.z
			_put(t)
			c._angle = clampf(was.signed_angle_to(c.global_basis.z, Vector3.UP) / maxf(t.v * dt, 0.001) * -c.base, -0.5, 0.5)
	elif _give(t, dt, near): pass
	else:
		var look := t.way.sample_baked(minf(t.s + 4.5 + t.v * 0.35, t.way.get_baked_length()), true)
		var d := (look - here).normalized()
		c.handbrake = want < 0.2 and t.v < 1.0
		c.head_for(Vector3(look.x + d.y * t.shift, 0, look.y - d.x * t.shift), want, dt)
		# back on its rail once it drives as before
		if not near and here.distance_to(t.way.sample_baked(t.s, true)) < 0.45 + absf(t.shift) and t.s > 1 and t.s < t.way.get_baked_length() - 3:
			var p := t.way.sample_baked(t.s + 1.0, true) - t.way.sample_baked(t.s - 1.0, true)
			if Vector2(c.global_basis.z.x, c.global_basis.z.z).dot(p.normalized()) > 0.995: _rail(t, true)
	if t.s > t.way.get_baked_length() - 0.6:
		if _busy.has(t.b) and _busy[t.b][0] == t: _busy.erase(t.b)
		var over := t.s - t.way.get_baked_length()
		_leg(t, t.b, t.c)
		t.s = maxf(0, over)
		t.sloped = -99.0
