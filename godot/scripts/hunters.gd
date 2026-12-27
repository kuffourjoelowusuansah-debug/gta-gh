class_name Hunters
extends Node
## Those who come after you: gunmen in cars and on bikes, in boats, planes or saucers. So many at a time, so many in all.

var game: Node
var kind := "cruiser"
var at_once := 1
var all := 1
var sent := 0
var down := 0
var out: Array = []                  # [car, seconds stuck, next shot]
var _wait := 2.0

static func call_out(g: Node, h: Dictionary) -> Hunters:
	var n := Hunters.new()
	n.game = g
	n.kind = h["kind"]
	n.at_once = int(h["n"])
	n.all = int(h["of"])
	g.world.add_child(n)
	return n

func left() -> int: return all - down
func over() -> bool: return down >= all
func air() -> bool: return kind in ["airplane", "ufo", "jetliner"]

func marks() -> Array:
	return out.filter(func(e: Array) -> bool: return is_instance_valid(e[0]) and not e[0].wrecked).map(func(e: Array) -> Car: return e[0])

func _exit_tree() -> void:
	for e: Array in out:
		if is_instance_valid(e[0]) and e[0] != game.car: e[0].queue_free()

func _physics_process(dt: float) -> void:
	if game.state != "play" or game._over: return
	_wait -= dt
	if air():
		var n := 0
		for x: Flyer in game.fleet.duplicate():
			if not is_instance_valid(x): game.fleet.erase(x)
			elif is_instance_valid(x.craft) and not x.craft.wrecked: n += 1
			elif not x.has_meta("told"):
				x.set_meta("told", true)
				down += 1
		if _wait < 0 and n < at_once and sent < all:
			_wait = 3.0
			sent += 1
			var a: float = game._yaw + randf_range(-1.2, 1.2) + (PI if randf() < 0.4 else 0.0)
			var me: Vector3 = game.me()
			var y := maxf(maxf(me.y, Town.land(me.x, me.z) + 55), 60) + 18
			game.fleet.append(Flyer.send(game, "ufo" if kind == "ufo" else "airplane", Vector3(me.x + sin(a) * 250, y, me.z + cos(a) * 250), Color("6e1412") if kind == "ufo" else Color("1b1d20")))
		return
	var alive := 0
	for e: Array in out.duplicate():
		if not is_instance_valid(e[0]) or e[0].wrecked or e[0].hp <= 24 or e[0].driver == null:
			down += 1
			out.erase(e)
			if is_instance_valid(e[0]) and not e[0].wrecked and e[0].driver:
				e[0].explode()
			continue
		alive += 1
		_drive(e, dt)
	if _wait < 0 and alive < at_once and sent < all:
		_wait = 4.5 + game.mercy()
		_send()

func _send() -> void:
	var me: Vector3 = game.me()
	var water := kind == "boat"
	var f: Vector3 = game.car.global_basis.z if game.in_car and is_instance_valid(game.car) else Vector3(sin(game._yaw), 0, cos(game._yaw))
	var spot := Vector3.INF
	var yaw := 0.0
	for i in 26:
		var a := atan2(-f.x, -f.z) + randf_range(-1.0, 1.0) * (0.5 + i * 0.12)
		var d := randf_range(70, 120)
		var p := me + Vector3(sin(a), 0, cos(a)) * d
		if water:
			if Town.water(p.x, p.z) - Town.land(p.x, p.z) < 1.0 or Town.water(p.x, p.z) < -900: continue
			p.y = Town.water(p.x, p.z)
			yaw = atan2(me.x - p.x, me.z - p.z)
		else:
			var r := Town.road_near(p)
			p = r[0]
			if p.distance_to(me) < 45 or p.distance_to(me) > 190: continue
			yaw = r[1] if Basis(Vector3.UP, r[1]).z.dot(me - p) > 0 else r[1] + PI
		if game.cam.is_position_in_frustum(p) and p.distance_to(me) < 90 and i < 18: continue
		if Car.all.any(func(c: Car) -> bool: return c.global_position.distance_to(p) < 8): continue
		spot = p
		break
	if spot == Vector3.INF:
		_wait = 1.0
		return
	var c: Car
	if water: c = Craft.made("boat")
	elif kind == "sports": c = Car.make(Color("15171a"), Color("16181b"), Color("2b2d30"))
	else: c = Car.make_kind(kind, Color("17191c") if kind != "interceptor" else Color.TRANSPARENT)
	c.set_meta("locked", true)
	game.world.add_child(c)
	if water: (c as Craft).place(Transform3D(Basis(Vector3.UP, yaw), spot), 8.0)
	else:
		c.global_transform = Transform3D(Basis(Vector3.UP, yaw), Vector3(spot.x, Town.height(spot.x, spot.z) + 0.3, spot.z))
		c.reset_physics_interpolation()
		c.linear_velocity = c.global_basis.z * 9
	c.seat(Folk.officer() if kind == "interceptor" else (Folk.look(Places.gang(sent)) if not Town.wild else Space.dress("m-bald", Color.WHITE, Color("8c1f22"), true)))
	if kind == "interceptor": c.siren(true)
	c.hp = (62.0 if not c.bike else 46.0) - 5 * game.mercy()
	sent += 1
	out.append([c, 0.0, 2.0])

func _drive(e: Array, dt: float) -> void:
	var c: Car = e[0]
	var me: Vector3 = game.me()
	var d := c.global_position.distance_to(me)
	var slow: bool = not game.in_car or absf(game.car.speed) < 4.0
	var want := clampf(absf(game.car.speed) + clampf((d - 11) * 0.35, -4, 9), 9, 27) if not slow else clampf((d - 15) * 0.6, 0, 18)
	e[2] -= dt
	if d < 46 and e[2] < 0:
		e[2] = randf_range(0.9, 1.8) + game.mercy() * 0.35 + (0.7 if not game.in_car else 0.0)
		_shoot(c, d)
	if want < 0.5:
		c.throttle = 0
		c.steer = 0
		c.handbrake = true
	elif c is Craft:
		var to: Vector3 = me + (game.car.global_basis.x * (8.0 if out.find(e) % 2 else -8.0) if game.in_car else Vector3.ZERO)
		# round the land, not over it
		var p := c.global_position
		var a := atan2(to.x - p.x, to.z - p.z)
		for k: float in [0.0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6]:
			var q := p + Vector3(sin(a + k), 0, cos(a + k)) * 22
			if Town.water(q.x, q.z) - Town.land(q.x, q.z) > 0.7:
				to = p + Vector3(sin(a + k), 0, cos(a + k)) * 40 if k != 0 else to
				break
		(c as Craft).head_for(to, want, dt)
	elif d < 26 and Town.clear(c.global_position + Vector3.UP, me + Vector3.UP):
		c.handbrake = false
		var v: Vector3 = (game.car as Car).linear_velocity if game.in_car else Vector3.ZERO
		c.head_for(me + v * 0.4 + c.global_basis.x * 0.1, want, dt)
	else: Police.follow(c, me, want, dt)
	e[1] = e[1] + dt if absf(c.speed) < 1.0 and want > 2 else maxf(0, e[1] - dt)
	if e[1] > 1.6 and not c is Craft:
		c.handbrake = false
		c.throttle = -1
		c.steer = 0.7
	if (e[1] > 5 or d > 230) and not game.cam.is_position_in_frustum(c.global_position):       # lost: another one comes instead
		out.erase(e)
		c.queue_free()
		sent -= 1

func _shoot(c: Car, d: float) -> void:
	var from := c.global_transform * Vector3(0.9, 1.15, 0.4)
	for i in 3:
		if not is_instance_valid(c) or c.wrecked or game.state != "play" or not is_inside_tree(): return
		var to: Vector3 = game.me() + Vector3.UP * 0.9
		var hit: bool = randf() < clampf(0.5 - d * 0.007, 0.1, 0.42) - game.mercy() * 0.05 and Town.clear(from, to)
		Fx.tracer(from, to + Vector3(randfn(0, 1), randfn(0, 0.6), randfn(0, 1)) * (0.15 if hit else 1.6))
		Fx.muzzle(from, (to - from).normalized())
		Sound.at("smg-far" if d > 45 else "smg-1", from, -2, 1.0, true)
		if hit:
			if game.in_car: (game.car as Car).damage(1.5)
			game.hurt(1.5 if game.in_car else 6.0, from)
		await get_tree().create_timer(0.12, false).timeout
