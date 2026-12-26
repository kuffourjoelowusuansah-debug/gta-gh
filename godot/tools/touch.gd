extends Node
## Plays with pretend fingers on a phone-sized screen: menu, walking, getting in, steering, pausing, failing and trying again.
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
		if b.text == t and not b.is_queued_for_deletion():
			var p := b.get_global_rect().get_center()
			finger(0, p, true); await wait(0.1); finger(0, p, false); await wait(0.1); return
	print("no button ", t)
func ok(what: String, yes: bool) -> void: print("ok    " if yes else "WRONG ", what)
func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	g = load("res://scenes/main.tscn").instantiate(); add_child(g)
	while g.state != "title": await get_tree().process_frame
	await wait(1.0)
	await press("Settings"); ok("settings open", g.ui.find_children("*", "HSlider", true, false).size() >= 3)
	await press("Back"); await wait(0.2)
	await press("Play"); await wait(1.5); ok("playing", g.state == "play")
	var pad: Pad = g.ui.pad; var sz := pad.size
	var a: Vector3 = g.player.global_position
	finger(1, Vector2(200, sz.y - 180), true); await wait(0.1); drag(1, Vector2(200, sz.y - 260), Vector2(0, -80)); await wait(1.2)
	ok("the stick walks: %.1f m" % a.distance_to(g.player.global_position), a.distance_to(g.player.global_position) > 1.5)
	finger(1, Vector2(200, sz.y - 260), false); await wait(0.3)
	var y: float = g._yaw
	finger(2, Vector2(sz.x * 0.6, 300), true); drag(2, Vector2(sz.x * 0.6 - 90, 300), Vector2(-90, 0)); await wait(0.1); finger(2, Vector2(sz.x * 0.6, 300), false)
	ok("dragging looks round", absf(g._yaw - y) > 0.2)
	g.player.global_position = g.car.global_position + Vector3(2.4, 0.2, 0); await wait(0.3)
	ok("get in shows", pad.can_enter)
	finger(3, pad.spots()["use"][0], true); await wait(0.1); finger(3, pad.spots().get("use", [Vector2.ZERO])[0], false); await wait(2.6)
	ok("in the car", g.in_car and not g.busy and g.step == 1)
	finger(4, pad.spots()["gas"][0], true); await wait(1.5)
	ok("gas: %.0f km/h" % (g.car.speed * 3.6), g.car.speed > 8)
	var h: float = g.car.global_rotation.y
	finger(5, Vector2(190, sz.y - 180), true); await wait(0.05); drag(5, Vector2(270, sz.y - 180), Vector2(80, 0)); await wait(0.5)
	ok("two fingers steer right: %.0f degrees in half a second" % rad_to_deg(-angle_difference(h, g.car.global_rotation.y)), angle_difference(h, g.car.global_rotation.y) < -0.3)
	finger(5, Vector2(270, sz.y - 180), false); finger(4, pad.spots()["gas"][0], false)
	finger(6, pad.spots()["brake"][0], true); await wait(1.2); ok("brake: %.0f km/h" % (g.car.speed * 3.6), g.car.speed < 3); finger(6, pad.spots()["brake"][0], false)
	finger(7, pad.spots()["pause"][0], true); await wait(0.1); finger(7, pad.spots()["pause"][0], false); await wait(0.3)
	ok("paused", get_tree().paused and g.state == "paused")
	await press("Keep playing"); await wait(0.3); ok("goes on", g.state == "play" and not get_tree().paused)
	g._run += 1; g._place(3); g._set_step(3); g.left = 0.4; await wait(0.8); ok("time runs out", g.state == "end")
	await press("Try this part again"); await wait(1.4); ok("same part again: step %d, %.0f s" % [g.step, g.left], g.state == "play" and g.step == 3 and g.left > 70)
	g._still = 0; g.car.global_position = g.HOTEL + Vector3(0, 0.3, 0); g.step = 4; await wait(7.5); ok("passed screen", g.state == "end" and g.step == 5)
	await press("Drive around"); await wait(0.5); ok("free drive", g.state == "play")
	g.use(); await wait(1.5); ok("got out", not g.in_car and g.player.visible); 
	await press("x"); get_tree().quit()
