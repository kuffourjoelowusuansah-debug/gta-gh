extends Node
## Plays missions by itself, to check that they can be finished.
##   godot --path godot res://tools/play.tscn -- <mission number or "roam"> [picture prefix] [most seconds]
var g: Node3D
var pics := ""
var m := 0
var most := 420.0
var _n := 0
var _t := 0.0
var _last := -9
var _stuck := 0.0
var _rev := 0.0
var _held := 0.0
var _fails := 0
var _end := false
var _goal := Vector3.ZERO
var _lap := 0
var _idle := 0.0
var _blocked := 0
var _side := 0
var _way := 1.0

func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	RenderingServer.render_loop_enabled = false
	var a := OS.get_cmdline_user_args()
	m = int(a[0]) if a.size() > 0 and a[0] != "roam" else (-1 if a.size() > 0 else 0)
	if a.size() > 1 and a[1] != "-": pics = a[1]
	if a.size() > 2: most = float(a[2])
	seed(7 + m + (int(OS.get_environment("SEED")) if OS.has_environment("SEED") else 0))
	g = load("res://scenes/main.tscn").instantiate()
	g.bot = true
	add_child(g)
	while g.state != "title": await get_tree().process_frame
	if m <= 0: await shot("title")
	if m < 0: g.free_play()
	else: g.begin(m, 0)

func shot(n: String) -> void:
	if pics == "": return
	RenderingServer.render_loop_enabled = true
	for i in 2: await get_tree().process_frame
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png("%s_%s.png" % [pics, n])
	RenderingServer.render_loop_enabled = false

func say(t: String) -> void:
	print("m%d %.0fs %s" % [m, _t, t])

func _physics_process(dt: float) -> void:
	if g == null or not g.bot or _end or g.state == "load" or g.player == null: return
	_t += dt
	_n += 1
	if g.step != _last and g.state == "play":
		_idle = 0
		say("step %d %s hp %.0f used %.0f dents %d stars %d" % [g.step, g.now().get("do", ""), g.hp, g.used, g.dents, g.police.stars])
		_last = g.step
		if pics != "": get_tree().create_timer(3.0).timeout.connect(func() -> void: shot("s%d" % g.step))
	if _n % 3000 == 0 and g.state != "play": say("  .. %s, place %s, busy %s, flight %s, wide %s, talking %s, paused %s" % [g.state, Town.id, g.busy, [g.flight.get("phase"), g.flight.ready_below, g.wide.has(g.wide.here) if is_instance_valid(g.wide) and g.wide.here else "nohere", g.wide.heroes if is_instance_valid(g.wide) else ""] if is_instance_valid(g.flight) else "none", is_instance_valid(g.wide), g.ui.talking(), get_tree().paused])
	if _n % 900 == 0 and g.state == "play":
		say("  .. at %s in_car %s busy %s target %s hp %.0f stars %d seen %s foes %d aims %s gun %s %s fire %s car %s hand %s foe %s" % [g.me().snapped(Vector3.ONE), g.in_car, g.busy, g.target(), g.hp, g.police.stars, g.police.seen, g.foes.filter(func(f: Variant) -> bool: return is_instance_valid(f) and not f.dead).size(), g.aims.map(func(c: Variant) -> int: return int(c.hp) if is_instance_valid(c) else -1), g.gun, g.clip.get(g.gun, 0), g.bot_fire, [g.car.kind, int(g.car.hp), g.car.global_position.snapped(Vector3.ONE), g.car.global_basis.y.y] if is_instance_valid(g.car) else "none", g._at_hand(), g.foes.filter(func(f: Variant) -> bool: return is_instance_valid(f) and not f.dead).map(func(f: Folk) -> Array: return [f.weapon, f.doing, f.global_position.snapped(Vector3.ONE)])])
		if OS.has_environment("HITS") and g.car and absf(g.car.speed) < 3: print("   near ", Town.id, " ", Car.all.filter(func(o: Car) -> bool: return o != g.car and o.global_position.distance_to(g.car.global_position) < 14).map(func(o: Car) -> String: return "%s %s v%.0f %s" % [o.kind, o.global_position.round(), o.speed, "trip" if g.traffic.trip_of(o) else ("kerb" if g.bustle and g.bustle.mine(o) else ("set" if g._scenery.has(o) else "?"))]), " room ", g.traffic.room(g.car, 24.0)[0], " ", g.traffic.room(g.car, 24.0)[1]); print("   car y ", g.car.global_position, " land ", Town.land(g.car.global_position.x, g.car.global_position.z), " floor ", Town.floor_at(g.car.global_position + Vector3.UP * 3), " kept ", g.car.can_sleep, " alive ", g.car.driven, g.car.driver != null, " v ", g.car.linear_velocity, " thr ", g.car.throttle, " hb ", g.car.handbrake, " frozen ", g.car.freeze, " wheels ", g.car._down, " up ", g.car.global_basis.y, " touch ", g.car.get_colliding_bodies().map(func(b: Node) -> String: return str(b.get_path()).right(60) + (" " + (b as Car).kind if b is Car else "")))
	if g.state == "end" and not g._ended or _t > most:
		_fails += 1
		say("FAILED step %d %s dents %d hp %.0f at %s" % [g.step, g.now().get("do", ""), g.dents, g.hp, g.me().snapped(Vector3.ONE)])
		if _fails > 4 or _t > most:
			_end = true
			get_tree().quit()
		else:
			_last = -9
			g.begin(m, g.step)
		return
	if g._ended:
		_end = true
		say("PASSED used %.0f dents %d fails %d cash %d" % [g.used, g.dents, _fails, g.cash])
		await shot("end")
		get_tree().quit()
		return
	if g.state != "play" or g.busy: return
	g.bot_fire = false
	if m < 0:
		drive_about(dt)
		return
	var s: Dictionary = g.now()
	if s.is_empty(): return
	if s["do"] == "lose" and _n % 120 == 0:
		var cops := Folk.all.filter(func(w: Folk) -> bool: return w.role == "cop" and not w.dead)
		say("   hp %.0f car %.0f %.0f km/h stars %d seen %s heat %.1f units %s cops %s" % [g.hp, g.car.hp, g.car.speed * 3.6, g.police.stars, g.police.seen, g.police._heat, g.police.units.map(func(c: Car) -> int: return int(c.global_position.distance_to(g.me()))), cops.map(func(w: Folk) -> int: return int(w.global_position.distance_to(g.me())))])
	if is_instance_valid(g.hunters) and s["do"] not in ["clear", "last", "blow"] and not g.car is Craft:
		var near: Car = null
		for c: Car in g.hunters.marks():
			if near == null or c.global_position.distance_to(g.me()) < near.global_position.distance_to(g.me()): near = c
		if near and near.global_position.distance_to(g.me()) < 45:
			if g.gun not in ["smg", "pistol"]: g.take("smg" if g.guns.has("smg") else "pistol")
			if g.in_car: aim_at(near.global_position + Vector3.UP * 0.9, 55)
	if g.in_car and g.car is Craft and s["do"] in ["blow", "clear", "last"]:
		sky_sea(s, dt)
		return
	if g.in_car and s["do"] in ["gates", "swarm", "land", "race", "chase"] and g.car is Craft:
		sail(s, dt)
		return
	match s["do"]:
		"enter": walk_in(g.car)
		"swarm", "land": walk_in(g.car)
		"gates":
			if g.in_car: off_road(g.target(), dt)
			else: walk_in(g.car)
		"meet", "rocket", "fix":
			if g.target() == Vector3.INF: g.player.want = Vector3.ZERO
			elif g.player.floating: drift(g.target() if s["do"] != "meet" else s["at"])
			elif g.in_car:
				_idle = _idle + dt if absf(g.car.speed) < 2 else maxf(0, _idle - dt * 0.3)
				if s.has("peak") and _idle < 9 and g.me().distance_to(g.target()) > 9: off_road(g.target(), dt)
				elif g.me().distance_to(g.target()) < 22 or _idle > 7 and g.me().distance_to(g.target()) < 150: stop_out(dt)
				else: drive(g.target(), dt, true)
			elif g.me().distance_to(g.target()) > (70 if _idle < 7 else 160) and is_instance_valid(g.car) and not g.car.wrecked and s["do"] == "fix": walk_in(g.car)
			elif g.me().distance_to(g.target()) > 0.9: walk(g.target(), g.me().distance_to(g.target()) > 5)
			else: g.player.want = Vector3.ZERO
		"tail":
			var away: float = g.prey.global_position.distance_to(g.me())
			if not g.in_car: walk_in(g.car)
			else: drive(g.prey.global_position, dt, false, clampf((away - 32) * 0.7 + absf(g.prey.speed), 0, 19))
		"escort":
			var foe: Folk = null
			for f: Variant in g.foes:
				if is_instance_valid(f) and not f.dead: foe = f
			if foe and g.me().distance_to(g.prey.global_position) < 60:
				if g.in_car: stop_out(dt)
				else: battle(s)
			elif not g.in_car: walk_in(g.car)
			else:
				var away: float = g.prey.global_position.distance_to(g.me())
				drive(g.prey.global_position, dt, false, clampf((away - 13) * 0.7 + absf(g.prey.speed), 0, 19))
		"pickup", "drive": 
			if g.in_car:
				if Town.wild: off_road(g.target() if g.me().distance_to(g.target()) < 25 or g.me().z > 25 or g.target().z < -20 else Vector3(-60 if g.me().x < -60 or g.me().z < 0 and g.me().x < -45 else -10, 0, 20 if g.me().z < 0 else 44), dt, true)
				else: drive(g.target(), dt, true)
			else: walk_in(g.car)
		"reach", "take":
			var d: float = g.me().distance_to(g.target())
			if g.player.floating: drift(g.target())
			elif g.in_car:
				if d < 24 or s["do"] == "take": stop_out(dt)
				else: drive(g.target(), dt, true)
			elif d > 45: walk_in(g.car)
			else: walk(g.target(), true)
		"lose":
			if not g.in_car: walk_in(g.car)
			else: drive_about(dt)
		"race": drive(g.target(), dt, false, 21)
		"chase":
			var p: Car = g.prey
			var away: float = p.global_position.distance_to(g.car.global_position)
			if Town.wild: off_road(p.global_position + p.linear_velocity * 0.4, dt)
			elif not g.in_car: walk_in(g.car)
			elif away < 18 and Town.clear(g.car.global_position + Vector3.UP, p.global_position + Vector3.UP): g.car.head_for(p.global_position, absf(p.speed) + 8, dt)
			else: drive(p.global_position, dt, false, 23)
		"blow":
			if not g.in_car: walk_in(g.car)
			else: hunt(dt)
		"clear", "last":
			if not g.in_car and is_instance_valid(g.car) and not g.car.wrecked and not Town.wild: walk_in(g.car)
			else: hunt(dt)
		"waves":
			if g._wave == 0:
				if g.in_car and g._flat(g.target()) > 30: drive(g.target(), dt, true)
				elif g.in_car: stop_out(dt)
				else: walk(g.target(), true)
			elif g.in_car: stop_out(dt)
			else: battle(s)
		"fight", "wreck":
			if g.in_car:
				if g.me().distance_to(g.target()) < 40: stop_out(dt)
				else: drive(g.target(), dt, true)
			else: battle(s)

func drive_about(dt: float) -> void:
	if not g.in_car:
		var c: Car = g._nearest_car()
		if c: g.use()
		else: walk_in(g.car)
		return
	if _goal == Vector3.ZERO or g.me().distance_to(_goal) < 16:
		var p := Town.crossing([0, 2, 8, 6, 1, 7][_lap % 6])
		_lap += 1
		_goal = Vector3(p.x, 0, p.y)
	drive(_goal, dt, false, 19 if g.police.stars > 0 else 12)

func drift(p: Vector3) -> void:
	var at: Vector3 = g.me()
	var mid := 4.4 if p.z > 0 else -10.5
	if not g.space.out and absf(p.x) > 1.6 and absf(at.z - mid) > 0.5 and absf(at.x) < 2.2: p = Vector3(0, 1.35, mid)
	elif not g.space.out and absf(at.x) > 1.0 and absf(at.z - p.z) > 1.6: p = Vector3(0, 1.35, 4.4 if at.z > 0 else -10.5)
	elif g.space.out and Vector2(at.x - p.x, at.z - p.z).length() > 3: p.y = maxf(p.y, 9.0)
	var to := p - at
	g.player.want = to.limit_length(1.0)
	g.player.running = to.length() > 4
	var s: Dictionary = g.now()
	if s["do"] in ["reach", "fix"] and g._float_words() in ["Go out", "Go in"] and (s.get("out", false) != g.space.out): g.use()

## Straight there, over open ground.
func off_road(p: Vector3, dt: float, stop := false) -> void:
	var c: Car = g.car
	if absf(c.speed) < 0.8: _held += dt
	else: _held = maxf(0, _held - dt)
	if _held > 2: _rev = 1.4; _held = 0
	if _rev > -3: _rev -= dt
	if _rev > 0:
		c.throttle = -1
		c.steer = 0.6
		return
	var d: float = g.me().distance_to(p)
	if _rev > -3: p = c.global_position + (p - c.global_position).rotated(Vector3.UP, 1.3)
	c.head_for(p, clampf(d * 0.4, 0, 9) if stop else 10.0, dt)

## Boats, planes and saucers.
func sail(s: Dictionary, dt: float) -> void:
	var c: Craft = g.car
	if c.way == "water":
		c.head_for(g.prey.global_position if s["do"] == "chase" else g.target(), 24 if s["do"] != "chase" else absf(g.prey.speed) + 7, dt)
		if s["do"] == "chase":
			var d: Vector3 = g.prey.global_position + Vector3.UP * 0.6 - g.cam.global_position
			g._swing = angle_difference(g._yaw, atan2(d.x, d.z))
			g._pitch = atan2(d.y, Vector2(d.x, d.z).length())
			g.bot_fire = d.length() < 60
		return
	var p := c.global_position
	if c.way == "air" and not c.flying and s["do"] != "land":       # to the runway and off
		if p.x < 640: c.head_for(Vector3(600 if absf(p.z - 100) > 14 and p.x < 606 else 655, 0, 100), 9, dt)
		elif absf(angle_difference(c.heading, PI)) > 0.3 and c.air_speed < 14: c.head_for(Vector3(655, 0, p.z - 60), 7, dt)
		else: c.head_for(Vector3(655, 60 if c.air_speed > 30 else 0, p.z - 200), 60, dt)
		return
	match s["do"]:
		"gates", "race", "chase":
			var t: Vector3 = g.target() if s["do"] != "chase" else g.prey.global_position
			c.head_for(t, 40 if s["do"] == "gates" else 52, dt)
			if s["do"] == "chase": g.bot_fire = c.global_basis.z.angle_to(t - p) < 0.28 and p.distance_to(t) < 260
		"swarm":
			var t: Vector3 = g.target()
			if t == Vector3.INF:
				c.head_for(p + c.global_basis.z * 200 + Vector3.UP * 5, 38, dt)
				return
			t.y = maxf(t.y, 45)
			c.head_for(t, 46, dt)
			g.bot_fire = c.global_basis.z.angle_to(t - p) < 0.28 and p.distance_to(t) < 260
		"land":
			var at: Vector3 = s["at"]
			var d := Vector2(at.x - p.x, at.z - p.z).length()
			if c.way == "hover":
				c.head_for(at + Vector3.UP * (40 if d > 60 else 0), clampf(d * 0.35, 0, 40), dt)
				if d < 7:
					c.lift = -1
					c.throttle = -signf(c.speed) if absf(c.speed) > 1.5 else 0.0
			elif c.flying and (absf(p.x - 655) > 30 or p.z > 250 or absf(c.heading) > 0.5) and p.y > 14:
				var on := Vector3(655, 85, -620)
				if absf(p.x - 655) < 160 and p.z < -520: on = Vector3(655, 80, p.z + 160)
				c.head_for(on, 34 if on.distance_to(p) < 500 else 50, dt)
			elif c.flying: c.head_for(Vector3(655, 0.0 if p.y < 8 else maxf(2, p.y - 14), p.z + 110), (15 if p.y < 9 else 24) if p.y < 30 else 30, dt)
			if c.flying: c.lift = clampf((-0.16 - c.pitch) * 3, -0.9, 0) if c._low > 9 else 0.0
			elif absf(p.x - 655) > 16 or absf(p.z) > 400: c.head_for(Vector3(655, 0, clampf(p.z, -390, 390) + 30), 9, dt)
			else: c.throttle = -1.0 if c.air_speed > 1 else 0.0

func stop_out(_dt: float) -> void:
	g.car.throttle = -signf(g.car.speed) * 1.0 if absf(g.car.speed) > 1 else 0.0
	if absf(g.car.speed) < 2 and _n % 20 == 0: g.use()

var _tried := 0
func walk(p: Vector3, run := false) -> void:
	var to: Vector3 = Town.step(g.player.global_position, p) - g.player.global_position
	to.y = 0
	g.player.running = run
	if Vector2(g.player.velocity.x, g.player.velocity.z).length() < 0.5: _blocked += 1
	elif _side <= 0: _blocked = 0
	if _blocked > 25: _side = 40 + 25 * _tried; _blocked = 0; _way = -_way; _tried = (_tried + 1) % 5
	if _side > 0:
		_side -= 1
		to = to.rotated(Vector3.UP, _way * 1.3)
	g.player.want = to.normalized()
	g._yaw = atan2(to.x, to.z)

func walk_in(c: Car) -> void:
	if g._nearest_car() == c: g.use()
	else: walk(c.global_position, true)

func battle(s: Dictionary) -> void:
	var best: Folk = null
	for f: Variant in g.foes:
		if is_instance_valid(f) and not f.dead and (best == null or f.global_position.distance_to(g.me()) < best.global_position.distance_to(g.me())): best = f
	var arms: String = g.job.get("arms", "fists")
	if s["do"] == "waves": arms = "rifle" if g.guns.has("rifle") else ("smg" if g.guns.has("smg") else "pistol")
	var at: Vector3
	if best: at = best.global_position + Vector3.UP * 1.2
	elif s["do"] == "wreck": at = g.prey.global_position + Vector3.UP * 0.9
	else:
		g.player.want = Vector3.ZERO
		return
	if g.gun != arms: g.take(arms)
	var d: Vector3 = at - g.player.global_position
	if arms == "fists":
		if d.length() > 1.6: walk(best.global_position)
		else:
			g.player.want = Vector3.ZERO
			g._yaw = atan2(d.x, d.z)
			g.bot_fire = best.doing != "down"
		return
	var clear: bool = Town.clear(g.player.global_position + Vector3.UP * 1.5, at)
	if d.length() > 32 or not clear:
		if s.has("guard"):
			if d.length() > 32: g.player.want = Vector3.ZERO
			else: walk(at)
			return
		walk(at)
		return
	g.player.want = Vector3.ZERO if (_n / 150) % 3 < 2 else d.cross(Vector3.UP).normalized() * _way     # round whatever is in the way
	var c: Vector3 = at - g.cam.global_position
	g._yaw = atan2(c.x, c.z)
	g._pitch = atan2(c.y, Vector2(c.x, c.z).length())
	g.bot_fire = _n % 20 < 14 or Combat.GUNS[arms]["auto"]

func drive(to: Vector3, dt: float, stop: bool, top := 17.0) -> void:
	var car: Car = g.car
	# blocked: back away and turn, like anybody would
	if _rev > 0:
		_rev -= dt
		car.throttle = -1.0
		car.steer = _way
		return
	if absf(car.speed) < 1.5 and car.global_position.distance_to(to) > 12: _held += dt
	else: _held = 0
	if _held > 1.1:
		_held = 0
		_rev = 1.5
		_way = -_way
	var d := Vector2(to.x - car.global_position.x, to.z - car.global_position.z).length()
	var want := top
	if stop: want = clampf(d * 0.45, 0.0, top) if d > 4 else 0.0
	var r: Array = g.traffic.room(car, 24.0)
	if g.police.stars == 0 or float(r[0]) < 5: want = minf(want, maxf(0, float(r[0]) - 1.5) * 0.95)
	if r[1] is Car and absf(r[1].speed) < 1 and float(r[0]) < 9 and not (stop and d < 9):
		_stuck += dt
	else: _stuck = maxf(0, _stuck - dt)
	if _stuck > 1.5:                     # round a car that stands still
		var p := car.global_transform * Vector3(3.2, 0, 8)
		car.head_for(p, 5, dt)
		if _stuck > 4: _stuck = 0
		return
	Police.follow(car, to, want, dt)

func aim_at(p: Vector3, far: float) -> void:
	var d: Vector3 = p - g.cam.global_position
	if g.in_car:
		g._swing = angle_difference(g._yaw, atan2(d.x, d.z))
		g._swing_rest = 2
	else: g._yaw = atan2(d.x, d.z)
	g._pitch = atan2(d.y, Vector2(d.x, d.z).length())
	g.bot_fire = d.length() < far

## After the marked cars, shooting out of the window; bombs for trucks that stand still.
func hunt(dt: float) -> void:
	var t: Vector3 = g.target()
	if t == Vector3.INF:
		if g.in_car: drive_about(dt)
		return
	var d: float = g.me().distance_to(t)
	if not g.in_car and g.now()["do"] == "blow": walk(t, true)
	var arm := "smg" if g.guns.has("smg") else "pistol"
	if g.gun != arm: g.take(arm)
	if g.in_car:
		if d > 30: drive(t, dt, false, 25)
		elif d < 14 and absf(g.car.speed) < 3: drive_about(dt)
		else: g.car.throttle = -0.6 if g.car.speed > 4 else 0.0
	elif d < 45: g.player.want = Vector3.ZERO
	if d < 60: aim_at(t + Vector3.UP * 0.9, 58)

func sky_sea(_s: Dictionary, dt: float) -> void:
	var c: Craft = g.car
	var t: Vector3 = g.target()
	var p := c.global_position
	if c.way == "water":
		if g.gun == "fists": g.take("smg" if g.guns.has("smg") else "pistol")
		if t == Vector3.INF: c.throttle = 0; return
		var d := p.distance_to(t)
		c.head_for(t, 16 if d > 30 else 3, dt)
		if d < 65: aim_at(t + Vector3.UP * 0.9, 65)
		return
	if t == Vector3.INF:
		c.head_for(p + c.global_basis.z * 200 + Vector3.UP * (5 if p.y - Town.land(p.x, p.z) < 90 else 0), 38, dt)
		return
	t.y = maxf(t.y, Town.land(p.x, p.z) + 45)
	c.head_for(t, 46, dt)
	g.bot_fire = c.global_basis.z.angle_to(t - p) < 0.28 and p.distance_to(t) < 260
