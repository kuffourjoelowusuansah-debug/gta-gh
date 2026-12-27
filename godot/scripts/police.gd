class_name Police
extends Node3D
## Stars, and who comes because of them. They follow only what they can see.

signal changed
signal caught

var game: Node
var stars := 0
var seen := false
var last := Vector3.ZERO
var calm := 0.0
var _heat := 0.0
var _unseen := 0.0
var _cuff := 0.0
var _send := 0.0
var _clock := 0.0
var units: Array[Car] = []
var cap := 5                  # a mission can keep the chase from growing
var off := false              # some missions leave the police out of it

func reset() -> void:
	stars = 0
	_heat = 0
	seen = false
	_cuff = 0
	for c in units: _remove(c)
	units.clear()
	for w: Folk in Folk.all.duplicate():
		if w.role == "cop" and w.ride: w.queue_free()
		elif w.role == "cop": w._calm(); w.arm("fists")
		elif w.role == "civ" and w.doing in ["phone", "flee"]: w._calm()      # nobody reports an old crime later
	changed.emit()

func _remove(c: Car) -> void:
	if is_instance_valid(c) and c != game.car: c.queue_free()

func sees_from(p: Vector3) -> bool:
	var me: Vector3 = game.me() + Vector3.UP * 1.1
	return p.distance_to(me) < 46 and Town.clear(p, me)

func spot(at: Vector3) -> void:
	seen = true
	last = at
	_unseen = 0

## level 1: a fight or shots, 2: somebody was killed
func crime(at: Vector3, level: int, you: bool, gang := false, cop := false) -> void:
	if not you or off: return
	last = at
	for w in Folk.all:
		if w.role == "cop" and not w.dead and w.eyes().distance_to(at) < 50 and Town.clear(w.eyes(), at + Vector3.UP):
			spot(at)
			# shots alone bring two stars, a killing three, a dead officer more
			var most := 5.0 if cop else (2.0 if level == 1 or gang else 3.0)
			if _heat < most: add(minf(0.35 if level == 1 else 1.0, most - _heat))
			return
	if stars > 0 and _heat < 3: _heat += 0.05 * level

## A witness finished the call.
func reported(at: Vector3) -> void:
	if off or Folk.all.is_empty(): return
	last = at
	if stars < 1: game.ui.note("Somebody called the police")
	add(1.0)

func add(n: float) -> void:
	_heat = clampf(maxf(_heat, float(stars) - 0.4) + n, 0, 5)
	_heat = minf(_heat, cap)
	var s := clampi(ceili(_heat - 0.01), 1, 5)
	if s > stars:
		stars = s
		_unseen = 0
		_send = minf(_send, 1.5)
		changed.emit()
	for w in Folk.all:
		if w.role == "cop" and not w.dead and w.doing in ["walk", "stay", "talk"] and w.global_position.distance_to(last) < 80: w.begin_to("hunt")

func set_stars(n: int) -> void:
	_heat = n
	stars = n
	last = game.me()
	spot(last)
	_send = 0.2
	changed.emit()

func cuff(dt: float) -> void:
	if game.in_car and absf(game.car.speed) > 1.5 or game.moving(): _cuff = maxf(0, _cuff - dt)
	else:
		_cuff += dt
		if _cuff > 1.4:
			_cuff = 0
			caught.emit()

func _physics_process(dt: float) -> void:
	if game.state != "play": return
	_clock += dt
	if stars == 0:
		for c: Car in units.duplicate():
			if not is_instance_valid(c): units.erase(c)
			elif c.driver and c != game.car:
				c.siren(false)
				_cruise(c, dt)
		return
	_unseen += dt
	if _unseen > 1.2 and seen: seen = false
	if _unseen > 5.0 + stars * 0.8:
		_unseen = 2.6 + stars * 0.4
		stars -= 1
		_heat = stars
		changed.emit()
		if stars == 0: game.ui.note("You lost them")
	_send -= dt
	var alive := 0
	for c: Car in units.duplicate():
		if not is_instance_valid(c) or c.wrecked or c == game.car:
			units.erase(c)
			continue
		alive += 1
		_chase(c, dt)
	if _send < 0 and alive < [0, 1, 1, 2, 3, 3][stars]:
		_send = 13.0 - stars
		_patrol()

func _patrol() -> void:
	# from a crossing out of sight, not too far
	var me: Vector3 = game.me()
	var best := -1
	var score := INF
	var fwd: Vector3 = game.car.global_basis.z * signf(game.car.speed + 0.01) if game.in_car and is_instance_valid(game.car) else Vector3.ZERO
	for i in Town.nodes.size():
		var p := Town.crossing(i)
		var d := p.distance_to(Vector2(me.x, me.z))
		if d < 48 or d > 260: continue
		var free := true
		for c in Car.all:
			if Vector2(c.global_position.x, c.global_position.z).distance_to(p) < 9: free = false
		# after you, not head-on into you
		var s := d + randf() * 40 + maxf(0, (p - Vector2(me.x, me.z)).normalized().dot(Vector2(fwd.x, fwd.z))) * 110
		if free and s < score:
			score = s
			best = i
	var at := Vector2.ZERO
	if best >= 0: at = Town.crossing(best)
	else:                                      # out in the country: along the road behind you
		if fwd == Vector3.ZERO: fwd = Vector3(sin(randf() * TAU), 0, cos(randf() * TAU))
		var o := Town.road_near(me - fwd * 130)
		if o.is_empty() or (o[0] as Vector3).distance_to(me) < 60 or (o[0] as Vector3).distance_to(me) > 260: return
		at = Vector2(o[0].x, o[0].z)
	var c := Car.make_kind("interceptor")
	c.position = Vector3(at.x, Town.height(at.x, at.y) + 0.3, at.y)
	add_child(c)
	var r := Town.route(Vector3(at.x, 0, at.y), last)
	var to := (r[1] - at).normalized() if r[1].distance_to(at) > 1 or r.size() < 3 else (r[2] - at).normalized()
	c.global_transform = Transform3D(Basis(Vector3.UP, atan2(to.x, to.y)), Vector3(at.x, Town.height(at.x, at.y) + 0.3, at.y))
	c.reset_physics_interpolation()
	c.seat(Folk.officer())
	c.siren(true)
	units.append(c)

func _sight(c: Car) -> void:
	if sees_from(c.global_position + Vector3.UP * 1.3): spot(game.me())

## Along the streets towards a place, on the right side of the road for this country.
static func follow(c: Car, to: Vector3, want: float, dt: float) -> void:
	var me := Vector2(c.global_position.x, c.global_position.z)
	var r := Town.route(c.global_position, to)
	var aim := r[1]
	if r.size() > 2:
		var d := (r[1] - r[0]).normalized()
		var s := Town._part(me)
		var axis := d
		var h := 4.8
		if s.size():
			var l: PackedVector2Array = Town.links[s[0]]["line"]
			var x := (l[s[1] + 1] - l[s[1]]).normalized()
			if absf(x.dot(d)) > 0.6: axis = x * signf(x.dot(d))
			h = Town.links[s[0]]["h"]
		var next := (r[2] - r[1]).normalized()
		var off := 3.6 if h > 8 else (3.0 if h > 7 else 1.9)
		var lane := r[1] + Vector2(-axis.y, axis.x) * (off if not Town.left else -off)
		var al := (lane - me).dot(axis)
		aim = lane - axis * maxf(0, al - 10)
		if al < 8: aim = lane + next * (9 - al)
		var bend := absf(axis.angle_to(next))
		if bend > 0.25: want = minf(want, lerpf(20.0, 8.0, clampf((bend - 0.25) / 0.6, 0, 1)) + maxf(0, me.distance_to(r[1]) - 10) * 0.42)
	elif r.size() == 2 and me.distance_to(aim) > 16:            # the last stretch: along the street, not across the pavement
		var s := Town._part(me)
		if s.size():
			var l: PackedVector2Array = Town.links[s[0]]["line"]
			var x := (l[s[1] + 1] - l[s[1]]).normalized()
			x *= signf(x.dot(aim - me))
			var on := Geometry2D.get_closest_point_to_segment(me, l[s[1]], l[s[1] + 1])
			if absf((aim - on).cross(x)) < 9 and me.distance_to(on) > 5: aim = on + x * 11 + Vector2(-x.y, x.x) * (3.0 if not Town.left else -3.0)
	c.handbrake = false
	c.head_for(Vector3(aim.x, 0, aim.y), want, dt)

func _chase(c: Car, dt: float) -> void:
	if c.driver == null: return
	_sight(c)
	var me: Vector3 = game.me()
	var to := me if seen else last
	var d := c.global_position.distance_to(to)
	var slow: bool = not game.in_car or absf(game.car.speed) < 3.0
	c.siren(true)
	if (seen and slow and d < 17 and absf(c.speed) < 7) or (not seen and d < 9):
		c.throttle = 0
		c.handbrake = true
		if absf(c.speed) < 1.2: _out(c)
		return
	var want := 18.0 + stars * 0.8
	if slow: want = clampf((d - 10) * 0.9, 3.5, 20.0)
	elif d < 9 and fmod(_clock + c.get_instance_id() % 7, 7.0) > 2.0: want = minf(24.0, absf(game.car.speed) - 1.0)   # a shove now and then, not all the time
	elif d < 16: want = minf(24.0, absf(game.car.speed) + 2.0)
	follow(c, to, want, dt)

func _out(c: Car) -> void:
	for s: float in [1.0, -1.0]:
		var p := c.unseat() if s > 0 else Folk.officer()
		var w := Folk.spawn(p, "cop", c.global_transform * Vector3(s * 1.6, 0, 0.4))
		p.transform = Transform3D.IDENTITY
		p.play("idle", 0)
		w.rotation.y = c.global_rotation.y
		w.ride = c
		w.hp = 110
		get_parent().add_child(w)
		w.begin_to("hunt")
	c.door("L", true)

## Back into the patrol car when it is over.
func board(w: Folk) -> void:
	var c := w.ride
	if c.driver == null:
		var p := w.body
		c.seat(p)
	w.queue_free()

func _cruise(c: Car, dt: float) -> void:
	var g: Vector3 = c.get_meta("goal", Vector3.INF)
	if g == Vector3.INF or c.global_position.distance_to(g) < 14:
		if Town.nodes.is_empty(): return
		var p := Town.crossing(randi() % Town.nodes.size())
		c.set_meta("goal", Vector3(p.x, 0, p.y))
		g = Vector3(p.x, 0, p.y)
	var r: Array = game.traffic.room(c, 20.0)
	follow(c, g, minf(9.0, maxf(0, (float(r[0]) - 2) * 0.7)), dt)
	if c.global_position.distance_to(game.me()) > 85 and not Town.clear(c.global_position + Vector3.UP, game.me() + Vector3.UP):
		units.erase(c)
		c.queue_free()
