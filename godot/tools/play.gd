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
		say("step %d %s hp %.0f used %.0f dents %d stars %d" % [g.step, g.now().get("do", ""), g.hp, g.used, g.dents, g.police.stars])
		_last = g.step
		if pics != "": get_tree().create_timer(3.0).timeout.connect(func() -> void: shot("s%d" % g.step))
	if _n % 1500 == 0 and g.state == "play":
		say("  .. at %s in_car %s busy %s target %s hp %.0f stars %d seen %s foes %d" % [g.me().snapped(Vector3.ONE), g.in_car, g.busy, g.target(), g.hp, g.police.stars, g.police.seen, g.foes.filter(func(f: Variant) -> bool: return is_instance_valid(f) and not f.dead).size()])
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
	match s["do"]:
		"enter": walk_in(g.car)
		"pickup", "drive": 
			if g.in_car: drive(g.target(), dt, true)
			else: walk_in(g.car)
		"reach", "take":
			var d: float = g.me().distance_to(g.target())
			if g.in_car:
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
			if away < 18 and Town.clear(g.car.global_position + Vector3.UP, p.global_position + Vector3.UP): g.car.head_for(p.global_position, absf(p.speed) + 8, dt)
			else: drive(p.global_position, dt, false, 23)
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

func stop_out(_dt: float) -> void:
	g.car.throttle = -signf(g.car.speed) * 1.0 if absf(g.car.speed) > 1 else 0.0
	if absf(g.car.speed) < 2: g.use()

func walk(p: Vector3, run := false) -> void:
	var to: Vector3 = Town.step(g.player.global_position, p) - g.player.global_position
	to.y = 0
	g.player.running = run
	if g.player.velocity.length() < 0.5: _blocked += 1
	elif _side <= 0: _blocked = 0
	if _blocked > 25: _side = 40; _blocked = 0; _way = -_way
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
	var arms: String = Missions.ALL[m].get("arms", "fists")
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
	g.player.want = Vector3.ZERO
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
