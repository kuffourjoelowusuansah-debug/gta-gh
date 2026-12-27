extends Node
## Flies with pretend fingers: walks out of the hall, gets into planes, takes off, holds, turns, lands, jumps out. And the street things.
var g: Node3D
func finger(i: int, p: Vector2, down: bool) -> void:
	var e := InputEventScreenTouch.new(); e.index = i; e.position = get_viewport().get_screen_transform() * p; e.pressed = down
	Input.parse_input_event(e)
func wait(s: float) -> void: await get_tree().create_timer(s, true).timeout
func at(n: String) -> Vector2:
	var v: Vector2 = g.ui.pad.spots().get(n, [Vector2.ZERO])[0]
	if v == Vector2.ZERO: print("no control ", n)
	return v
func tap(n: String) -> void:
	var p := at(n); finger(3, p, true); await wait(0.12); finger(3, p, false); await wait(0.1)
func ok(what: String, yes: bool) -> void: print("ok    " if yes else "WRONG ", what)
func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	g = load("res://scenes/main.tscn").instantiate(); add_child(g)
	while g.state != "title": await get_tree().process_frame
	g.ui.pad.touch = true
	g.free_play()
	while g.state != "play": await get_tree().process_frame
	var a := OS.get_cmdline_user_args()
	if Town.id != a[0]:
		await g._travel(a[0], ""); g.state = "play"; g.ui.show_hud(true)
	await wait(2)
	print("-- ", a)
	if a[1] == "land":
		g._give_car(["airplane", Vector3(700, 90, 300), 2.0, 45]); g._leave(); g._sit(); g._pilot = "land"; var c: Craft = g.car
		for i in 28: await wait(5); print("--  ", c.global_position.round(), " h %.1f v %.0f low %.0f lift %.2f fly %s" % [c.heading, c.air_speed, c._low, c.lift, c.flying])
	elif a[1] == "street": await street()
	elif a[1] == "keys": await keys()
	elif a[1] == "roads": roads()
	elif a[1].begins_with("ray"): ray(a[1].substr(3))
	else: await plane(int(a[1]))
	get_tree().quit()
func plane(n: int) -> void:
	var c: Craft = g.extras.planes[n]
	var side := c.global_transform * Vector3(-(g._door_off(c) + 0.8), 0, (c.spec["seat"] as Vector3).z)
	g._stand(Vector3(side.x, 0, side.z), 0.0); await wait(0.6)
	ok("%s: button %s" % [c.kind, g.ui.pad.use_text], g.ui.pad.use_text == "Fly")
	await tap("use"); await wait(3)
	ok("sitting in it", g.in_car and g.car == c)
	finger(1, at("gas"), true); await wait(1); finger(2, at("rise"), true)
	# steer on to the runway with the wheel arrows: head north along it
	c.crashed.connect(func(f: float, b: Node) -> void: print("--  hit ", b, b.get_parent() if b else "", " with ", f, " at ", c.global_position.round()))
	for k in 900:
		await get_tree().process_frame
		var run: float = Town.spots["runway"]
		var goal: float = atan2(run - c.global_position.x, 60.0) if c.global_position.x < run - 6 else 0.0
		g.ui.pad.wheel = clampf(-angle_difference(c.heading, goal) * 1.5, -1, 1)
		if c.flying and c.below() > 70: break
	g.ui.pad.wheel = 0
	ok("in the air: %.0f m up, %.0f km/h, health %.0f" % [c.below(), c.air_speed * 3.6, c.hp], c.flying and c.below() > 50 and c.hp > 95)
	finger(2, at("rise"), false); await wait(0.2)
	await tap("hold"); var y := c.global_position.y; await wait(8)
	ok("holds the height: %.1f m off, pilot '%s'" % [c.global_position.y - y, g._pilot], absf(c.global_position.y - y) < 5 and g._pilot == "hold")
	finger(1, at("gas"), false)
	var h: float = c.heading; g.ui.pad.wheel = 1; await wait(1.2); g.ui.pad.wheel = 0
	ok("turns while holding: %.0f degrees, %.1f m" % [rad_to_deg(-angle_difference(h, c.heading)), c.global_position.y - y], angle_difference(h, c.heading) < -0.5 and absf(c.global_position.y - y) < 14 and g._pilot == "hold")
	if OS.get_cmdline_user_args().size() > 2: c.place(Transform3D(c.global_basis, c.global_position + Vector3(-2600, 160, 1800)), 45); await wait(1)
	await tap("land")
	var t := 0.0
	while t < 170 and g.in_car and g._pilot == "land" and not c.wrecked: await wait(0.5); t += 0.5; if fmod(t, 6) == 0: print("--  ", c.global_position.round(), " h %.1f v %.0f low %.0f lift %.2f" % [c.heading, c.air_speed, c._low, c.lift])
	ok("landed by itself after %.0f s: speed %.1f, at %.0f, health %.0f" % [t, c.air_speed, c.global_position.x - Town.spots.get("runway", 0.0), c.hp], not c.flying and c.air_speed < 3 and c.hp > 60)
	c.place(Transform3D(Basis.IDENTITY, Vector3(Town.spots.get("runway", 0.0), 260, 0)), 45); await wait(1)
	ok("exit says " + g.ui.pad.use_text, g.ui.pad.use_text == "Jump")
	await tap("use"); await wait(2.6)
	ok("parachute open at %.0f m, falling %.1f" % [g.player.global_position.y - Town.height(g.player.global_position.x, g.player.global_position.z), g.player.velocity.y], g.player.chute != null and not g.in_car)
	t = 0
	while t < 90 and g.player.chute != null: await wait(0.5); t += 0.5
	await wait(1.5)
	ok("down after %.0f s, health %.0f, plane wrecked %s" % [t, g.hp, not is_instance_valid(c) or c.wrecked or c.burning > 0], t < 80 and g.hp > 90 and g.player.is_on_floor())
func street() -> void:
	var b: Bustle = g.bustle
	print("sellers %d, boxes %d, garage %s, kerb cars %d of %d" % [b.sellers.size(), b.finds.size(), b.garage != Vector3.INF, b._count(), b.slots.size()])
	g.cash = 5000; g.hp = 40; g.armour = 0
	for s: Array in b.sellers.slice(0, 3):
		g._stand(s[2] + Basis(Vector3.UP, s[3]) * Vector3(0, 0, 1.3), s[3] + PI); await wait(1.2)
		var c0: int = g.cash
		if g.ui.pad.use_text == "": print("--  ", s[1], s[2], g.player.global_position, s[0], s[0].doing if is_instance_valid(s[0]) else "", s[0].global_position if is_instance_valid(s[0]) else 0)
		ok("seller: " + g.ui.pad.use_text, g.ui.pad.use_text == Bustle.WARES[s[1]]["words"])
		await tap("use"); await wait(0.3); ok("  bought for %d, health %.0f, vest %.0f" % [c0 - g.cash, g.hp, g.armour], c0 - g.cash == Bustle.WARES[s[1]]["price"])
	g.hp = 40; g.armour = 10
	for f: Array in b.finds.slice(0, 3):
		g._stand(f[0].global_position, 0.0); await wait(0.5); ok("picked up " + f[1], not f[0].visible)
	g.police.set_stars(2); g._give_car(["sedan", b.garage, 0.0]); g._leave(); g._sit(); g.car.hp = 30; g.car.global_position = b.garage + Vector3.UP * 0.4; await wait(1.5)
	ok("garage: car %.0f, stars %d" % [g.car.hp, g.police.stars], g.car.hp > 95 and g.police.stars == 0)
	g.car.global_position = Vector3(655, 9, 0); g.car.global_rotation = Vector3.ZERO; g.car.linear_velocity = Vector3(0, 0, 14); var c1: int = g.cash; 
	for i in 22: await wait(0.1)
	ok("jump pays %d" % (g.cash - c1), g.cash > c1)
	g.take("fists"); finger(3, at("fire"), true); await wait(0.9); finger(3, at("fire"), false); await wait(0.1)
	ok("fire in a car takes the %s, %d left in it" % [g.gun, g.clip.get(g.gun, 0)], g.gun == "smg" and g.clip["smg"] < 30)
	g._leave(); g._stand(g.HOME, 0.0); await wait(0.5); g.take("pistol")
	var w := Folk.spawn(Folk.look(Folk.GANG[0]), "thug", g.HOME + Vector3(0, 0, 6)); g.world.add_child(w); await wait(0.3)
	g._yaw = 0; await wait(0.3); await tap("lock"); ok("lock on", g._locked != null)
	g._yaw = 1.0; await wait(0.8); ok("turns back to them: %.2f" % g._yaw, g._locked == null or absf(angle_difference(g._yaw, atan2(g._locked.global_position.x - g.player.global_position.x, g._locked.global_position.z - g.player.global_position.z))) < 0.15)
	var c2: int = g.cash
	if is_instance_valid(w): w.hurt(500, Vector3.BACK, w.global_position + Vector3.UP, true)
	await wait(0.3); ok("paid %d: %s" % [g.cash - c2, g.ui._note.text], g.cash - c2 == 280 and g._locked == null)
	ok("on the screen: %s | %s" % [g.ui._where_time.text, g.ui._where_name.text], g.ui._where_time.text != "" and g.ui._where_name.text != "")
## Small things on the keyboard: step aside, the clock.
func keys() -> void:
	var p: Vector3 = g.player.global_position; g.player.dodge(); await wait(0.4)
	ok("steps aside %.1f m" % p.distance_to(g.player.global_position), p.distance_to(g.player.global_position) > 1.0)
	for k: int in [KEY_Z, KEY_T]:
		var e := InputEventKey.new(); e.physical_keycode = k; e.pressed = true; g._unhandled_input(e); await wait(0.3)
	print("ok    time now ", g.now_time())
## What stands in the way along a line: x,z then x,z.
func ray(f: String) -> void:
	var v := Array(f.split_floats(","))
	for y: float in [0.1, 0.25, 0.5, 0.9, 1.4]:
		var out := []
		var a := Vector3(v[0], y, v[1]); var b := Vector3(v[2], y, v[3])
		for k in 5:
			var h := g.get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(a, b, 1))
			if h.is_empty(): break
			out.append([h["position"].snapped(Vector3.ONE * 0.01), h["normal"].snapped(Vector3.ONE * 0.01), h["collider"].name])
			a = h["position"] + (b - a).normalized() * 0.05
		print("--  y ", y, " ", out)
## Does anything solid stand on a street here?
func roads(_x := "") -> void:
	var bad := 0
	for l: Dictionary in Town.links:
		var line: PackedVector2Array = l["line"]
		for i in line.size() - 1:
			for off: float in [0.0, 2.6, -2.6]:
				if absf(off) > float(l["h"]) - 1.2: continue
				var d := (line[i + 1] - line[i]).normalized(); var q := Vector2(-d.y, d.x) * off
				var p := line[i] + q + d * (8.0 if absf(off) > 0 else 0.0); var e := line[i + 1] + q - d * (8.0 if absf(off) > 0 else 0.0)
				var n := maxi(1, int(p.distance_to(e) / 6.0))
				for k in n:
					var a := p.lerp(e, float(k) / n); var b := p.lerp(e, float(k + 1) / n)
					var h := g.get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(Vector3(a.x, Town.floor_at(Vector3(a.x, 2, a.y)) + 0.8, a.y), Vector3(b.x, Town.floor_at(Vector3(b.x, 2, b.y)) + 0.8, b.y), 1))
					if h.is_empty(): continue
					bad += 1
					if bad < 14: print("--  on the road ", h["position"].snapped(Vector3.ONE * 0.1), " side %.1f" % off, " h ", l["h"], " link ", l["a"], "-", l["b"], " ", line.size())
	print("ok    " if bad == 0 else "WRONG ", Town.id, " streets checked ", Town.links.size(), " blocked ", bad)
