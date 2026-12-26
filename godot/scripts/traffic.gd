class_name Traffic
extends Node3D
## Cars that keep to their lane, wait for each other and brake for people.

class Trip:
	var car: Car
	var a: int
	var b: int
	var c: int
	var way: Curve2D
	var stop := 0.0          # where the lane ends and the crossing begins
	var s := 0.0
	var v := 0.0
	var wait := 0.0
	var shift := 0.0
	var pass_left := 0.0
	var scared := 0.0
	var hoot := 0.0
	var alone := false       # chases and races steer themselves

var trips: Array[Trip] = []
var game: Node
var _busy := {}              # crossing: [trip, seconds]
var _n := 0

func fill(count: int) -> void:
	var kinds := ["taxi", "sedan", "trotro", "okada", "sedan", "taxi", "cruiser", "sedan", "taxi", "okada", "trotro", "cruiser"]
	var legs: Array = []
	for i in 9:
		for j in Town.grid().get_point_connections(i): legs.append([i, int(j)])
	legs.shuffle()
	for k in count:
		var l: Array = legs[k % legs.size()]
		var c := Car.make_kind(kinds[k % kinds.size()])
		add_child(c)
		c.seat(Folk.look(Folk.LOOKS[(k * 5 + 3) % Folk.LOOKS.size()]))
		var t := Trip.new()
		t.car = c
		_leg(t, l[0], l[1])
		t.s = t.stop * randf_range(0.15, 0.7)
		trips.append(t)
		_rail(t, true)
		_put(t)

## One more car, starting from a crossing you cannot see.
func fill_one(from: int) -> void:
	var c := Car.make_kind(["taxi", "sedan", "trotro", "okada", "cruiser"][randi() % 5])
	add_child(c)
	c.seat(Folk.look(Folk.LOOKS[randi() % Folk.LOOKS.size()]))
	var t := Trip.new()
	t.car = c
	var to := Town.grid().get_point_connections(from)
	_leg(t, from, int(to[randi() % to.size()]))
	trips.append(t)
	_rail(t, true)
	_put(t)

func _leg(t: Trip, a: int, b: int) -> void:
	var to: Array = []
	for n in Town.grid().get_point_connections(b):
		if int(n) != a: to.append(int(n))
	t.a = a
	t.b = b
	t.c = to[randi() % to.size()]
	t.way = leg_curve(t.a, t.b, t.c)
	t.stop = Town.lane(a, b, true, true).distance_to(Town.lane(a, b, true, false))
	t.s = 0

static func leg_curve(a: int, b: int, c: int) -> Curve2D:
	var p0 := Town.lane(a, b, true, true)
	var p1 := Town.lane(a, b, true, false)
	var p2 := Town.lane(b, c, true, true)
	var d1 := (p1 - p0).normalized()
	var d2 := (Town.crossing(c) - Town.crossing(b)).normalized()
	var k := p1.distance_to(p2) * 0.42
	var w := Curve2D.new()
	w.bake_interval = 0.5
	w.add_point(p0)
	w.add_point(p1, Vector2.ZERO, d1 * k)
	w.add_point(p2, -d2 * k, Vector2.ZERO)
	return w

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
	t.car.global_transform = Transform3D(Basis(Vector3.UP, atan2(d.x, d.y)), Vector3(p.x + side.x, 0.02, p.y + side.y))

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
	for o in Car.all:
		if o == c or absf(o.global_position.x - c.global_position.x) > 40 or absf(o.global_position.z - c.global_position.z) > 40: continue
		var l := inv * o.global_position
		var f := absf((inv.basis * o.global_basis.z).z)
		var oz: float = o.spec["size"].z * 0.5 * f + o.spec["size"].x * 0.5 * (1 - f)
		var ox: float = o.spec["size"].x * 0.5 * f + o.spec["size"].z * 0.5 * (1 - f)
		if l.z > 0 and absf(l.x - shift) < ox + wide - 0.35 and l.z - oz - half < best:
			best = l.z - oz - half
			what = o
	for w in Folk.all:
		if w.dead: continue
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
	for t: Trip in trips.duplicate():
		var c := t.car
		if not is_instance_valid(c) or c.wrecked:
			trips.erase(t)
			continue
		if t.alone: continue
		var near := mine != null and mine.global_position.distance_squared_to(c.global_position) < 169 or t.scared > 0 and not c.rails
		if near and c.rails: _rail(t, false)
		if c.driver: c.driver.visible = game.cam == null or game.cam.global_position.distance_squared_to(c.global_position) < 2500
		_drive(t, dt, near)

func _drive(t: Trip, dt: float, near: bool) -> void:
	var c := t.car
	t.scared -= dt
	t.hoot -= dt
	var here := Vector2(c.global_position.x, c.global_position.z)
	if not c.rails: t.s = t.way.get_closest_offset(here)
	var side := t.b % 3 != 1 or t.a / 3 == t.b / 3
	var want := 7.5 if side else 10.5
	if t.scared > 0: want = 16
	var left := t.stop - t.s
	# the crossing
	if left > 0:
		want = minf(want, 4.6 + left * 0.45)
		if left < 11:
			var held: Array = _busy.get(t.b, [])
			if held.is_empty() or t.scared > 0: _busy[t.b] = [t, 0.0]
			elif held[0] != t: want = minf(want, maxf(0, (left - 1.5) * 0.7))
	else: want = minf(want, 5.2)
	# whatever is ahead
	if (_n + c.get_instance_id()) % 3 == 0 or t.v < 0.5:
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
		if t.wait > (4.0 if still else 14.0) and float(room(c, 20.0, 3.1)[0]) > 12: t.pass_left = 3.2
	else: t.wait = maxf(0, t.wait - dt * 0.5)
	if t.pass_left > 0:
		t.pass_left -= dt
		want = minf(5.0, maxf(0, (float(room(c, 20.0, 3.1 - t.shift)[0]) - 1.5)))
	t.shift = move_toward(t.shift, 3.1 if t.pass_left > 0 else 0.0, dt * 1.8 * clampf(t.v, 0, 1))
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
