extends Node
## Plays with pretend fingers on a phone-sized screen: menus, walking, punching, shooting, driving, pausing, failing, trying again, the shop, stars, dying and saving.
var g: Node3D
func finger(i: int, p: Vector2, down: bool) -> void:
	var e := InputEventScreenTouch.new(); e.index = i; e.position = get_viewport().get_screen_transform() * p; e.pressed = down
	Input.parse_input_event(e)
func drag(i: int, p: Vector2, rel: Vector2) -> void:
	var e := InputEventScreenDrag.new(); e.index = i; e.position = get_viewport().get_screen_transform() * p; e.relative = rel
	Input.parse_input_event(e)
func wait(s: float) -> void: await get_tree().create_timer(s, true).timeout
func press(t: String) -> void:
	for b: Button in g.ui.find_children("*", "Button", true, false):
		if (b.text == t or b.get_meta("say", "") == t) and b.is_visible_in_tree() and not b.is_queued_for_deletion():
			var p := b.get_global_rect().get_center()
			finger(0, p, true); await wait(0.1); finger(0, p, false); await wait(0.1); return
	print("no button ", t)
func ok(what: String, yes: bool) -> void: print("ok    " if yes else "WRONG ", what)
func tap(n: String, hold := 0.12) -> void:
	var at: Vector2 = g.ui.pad.spots().get(n, [Vector2.ZERO])[0]
	if at == Vector2.ZERO: print("no control ", n)
	finger(3, at, true); await wait(hold); finger(3, at, false); await wait(0.1)
func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://progress.cfg"))
	g = load("res://scenes/main.tscn").instantiate(); add_child(g)
	while g.state != "title": await get_tree().process_frame
	await wait(1.0)
	await press("Settings"); ok("settings open", g.ui.find_children("*", "HSlider", true, false).size() >= 1)
	await press("Back"); await wait(0.2)
	await press("Missions"); await wait(0.2); await press("Back"); await wait(0.2)
	await press("Play"); await wait(6.0); await press("Skip the story"); await wait(0.6); await press("Start"); await wait(2.5); ok("playing", g.state == "play")
	var pad: Pad = g.ui.pad; var sz := pad.size
	var a: Vector3 = g.player.global_position
	finger(1, (pad.home() as Vector2), true); await wait(0.1); drag(1, (pad.home() - Vector2(0, 80)), Vector2(0, -80)); await wait(1.2)
	ok("the stick walks: %.1f m" % a.distance_to(g.player.global_position), a.distance_to(g.player.global_position) > 1.2)
	finger(1, (pad.home() - Vector2(0, 80)), false); await wait(0.3)
	var y: float = g._yaw
	finger(2, Vector2(sz.x * 0.5, 300), true); drag(2, Vector2(sz.x * 0.5 - 90, 300), Vector2(-90, 0)); await wait(0.1); finger(2, Vector2(sz.x * 0.5, 300), false)
	ok("dragging looks round", absf(g._yaw - y) > 0.2)
	g.take("fists"); await wait(0.3)
	await tap("fire"); ok("punch", g.player.body.acting()); await wait(1.0)
	await tap("kick"); ok("kick", g.player.body.acting()); await wait(1.4)
	g.guns["pistol"] = 45; g.take("pistol"); await wait(0.8); var n: int = g._shots_left()
	await tap("fire", 0.25); await wait(0.6); ok("one shot: %d to %d" % [n, g._shots_left()], g._shots_left() < n)
	var seen := []
	for i in 6: await tap("swap"); await wait(0.3); seen.append(g.gun)
	ok("the weapon button goes through %s" % [seen], seen == ["smg", "shotgun", "rifle", "bomb", "fists", "pistol"]); g.take("fists")
	g.police.reset()
	g.player.global_position = g.car.global_position + Vector3(2.4, 0.2, 0); await wait(0.3)
	ok("get in shows", pad.use_text != "")
	await tap("use"); await wait(2.6); ok("in the car", g.in_car and not g.busy and g.step == 1)
	finger(4, pad.spots()["gas"][0], true); await wait(1.5)
	ok("gas: %.0f km/h" % (g.car.speed * 3.6), g.car.speed > 8)
	var h: float = g.car.global_rotation.y
	finger(5, (pad.home() as Vector2), true); await wait(0.05); drag(5, (pad.home() + Vector2(80, 0)), Vector2(80, 0)); await wait(0.5)
	print("      ", [g.car.global_position, g.car.speed, pad.wheel, pad._fingers, Look.u, pad.home()]); ok("two fingers steer right: %.0f degrees in half a second" % rad_to_deg(-angle_difference(h, g.car.global_rotation.y)), angle_difference(h, g.car.global_rotation.y) < -0.3)
	finger(5, (pad.home() + Vector2(80, 0)), false); finger(4, pad.spots()["gas"][0], false)
	await tap("brake", 1.3); ok("brake: %.0f km/h" % (g.car.speed * 3.6), g.car.speed < 3)
	await tap("pause"); await wait(0.3); ok("paused", get_tree().paused and g.state == "paused")
	await press("Resume"); await wait(0.3); ok("goes on", g.state == "play" and not get_tree().paused)
	g.begin(0, 3); await wait(3.0); g.left = 0.3; await wait(4.0); ok("time runs out", g.state == "end")
	await press("Try again"); await wait(1.6); ok("same part again: step %d, %.0f s" % [g.step, g.left], g.state == "play" and g.step == 3 and g.left > 40)
	if is_instance_valid(g.hunters): g.hunters.queue_free()
	print("    at ", g.target())
	for k in 6:
		if g.step == 3 and not g.busy and not g._ended and g.target() != Vector3.INF: g.car.global_position = g.target() + Vector3(0, 0.3, 0); g.car.linear_velocity = Vector3.ZERO
		await wait(2.5)
		if g.state == "scene": await press("Skip the story"); break
	await wait(2.0); ok("passed screen", g._ended and g.next_mission() == 1)
	var money: int = g.cash
	await press("Look around"); await wait(1.0); ok("free play", g.state == "play" and g.mission == -1)
	if g.in_car: g.use(); await wait(1.6)
	await wait(2.0); g._stand(g.SHOP_AT, 0.0); await wait(0.6); ok("shop button: " + pad.use_text, pad.use_text != "")
	await tap("use"); await wait(0.4); ok("shop open", g.state == "paused")
	g._buy("pistol", 300); ok("bought: %d to %d" % [money, g.cash], g.guns.has("pistol") and g.cash == money - 300)
	await wait(0.4); await press("Leave"); await wait(0.4)
	g.police.set_stars(2); await wait(0.2); ok("stars %d" % g.police.stars, g.police.stars == 2)
	g.hurt(500, g.player.global_position + Vector3(3, 1, 0)); await wait(0.5); ok("down", g.hp <= 0)
	await wait(6.0); ok("up again: hp %.0f stars %d" % [g.hp, g.police.stars], g.hp > 50 and g.police.stars == 0 and g.state == "play" and not g.busy)
	g._save(); g.cash = 7; g.done = {}; g.guns = {}; g._load_saved()
	ok("saved: cash %d next %d" % [g.cash, g.next_mission()], g.cash > 7 and g.next_mission() == 1 and g.guns.has("pistol"))
	# the map, the airport and a flight
	await tap("pause"); await wait(0.3); await press("Map"); await wait(0.4)
	var m: EarthMap = g.ui.find_children("*", "Control", true, false).filter(func(n: Node) -> bool: return n is EarthMap)[0]
	var z := m.zoom; var c := Vector2(sz.x * 0.62, sz.y * 0.5)
	finger(6, c - Vector2(80, 0), true); finger(7, c + Vector2(80, 0), true); await wait(0.05)
	for k in 5: drag(6, c - Vector2(100 + k * 20, 0), Vector2(-20, 0)); drag(7, c + Vector2(100 + k * 20, 0), Vector2(20, 0)); await wait(0.03)
	finger(6, c - Vector2(180, 0), false); finger(7, c + Vector2(180, 0), false); await wait(0.1)
	ok("pinch: %.2f to %.2f" % [z, m.zoom], m.zoom > z * 1.5)
	var was := m.mx
	finger(6, c, true); await wait(0.05); drag(6, c + Vector2(90, 0), Vector2(90, 0)); finger(6, c + Vector2(90, 0), false); await wait(0.1)
	ok("the map moves", m.mx < was - 10 and g.state == "paused")
	m.zoom = 1.0; m.mx = Earth.ox + 500; m.mz = Earth.oz; m._changed(); await wait(0.3)
	for b: Array in m._boxes:
		if b[1][0] == "Airport":
			var at: Vector2 = (b[0] as Rect2).get_center()
			finger(6, at, true); await wait(0.05); finger(6, at, false); await wait(0.3); break
	ok("tapped the airport sign: guided to " + str(g.gps.get("name", "")), g.gps.get("name", "") == "Airport" and g.state == "play")
	g.cash = 500; g._stand(Town.spots["airport"], 0.0); await wait(0.5); ok("desk button: " + pad.use_text, pad.use_text == "Book a flight")
	await tap("use"); await wait(0.4)
	var find: LineEdit = g.ui.find_children("*", "LineEdit", true, false)[0]
	find.text = "tokyo"; find.text_changed.emit("tokyo"); await wait(0.4)
	for l: Label in g.ui.find_children("*", "Label", true, false):
		if l.text == "Tokyo" and l.get_parent().get_parent() is Control:
			var at := l.get_global_rect().get_center(); finger(0, at, true); await wait(0.1); finger(0, at, false); await wait(0.2); break
	await press("Fly to Tokyo"); await wait(2.5); ok("on board, cash %d" % g.cash, g.state == "fly" and g.cash == 330)
	await press("Look outside"); ok("outside", not g.flight.inside)
	await press("Faster"); ok("faster", g.flight.quick > 1)
	await press("Skip")
	while g.state != "play": await get_tree().process_frame
	await wait(0.5); ok("landed in " + Town.id, Town.id == "tokyo" and g.player.visible)
	await tap("use"); await wait(3.0)
	g._load_saved(); ok("next time you start in " + g._start, g._start == "tokyo")
	get_tree().quit()
