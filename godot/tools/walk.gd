extends Node
## Walks where a player would: out of the airport hall to a plane and up its stairs, into a hangar, over kerbs; then plays with a pretend controller.
##   ... res://tools/walk.tscn -- kumasi
var g: Node3D
func ok(what: String, yes: bool) -> void: print("ok    " if yes else "WRONG ", what)
func wait(s: float) -> void: await get_tree().create_timer(s, true).timeout
func go(l: Array) -> bool:
	for q: Vector2 in l:
		var stuck := 0.0
		var last: Vector3 = g.player.global_position
		while Vector2(g.player.global_position.x, g.player.global_position.z).distance_to(q) > 0.5:
			var d := q - Vector2(g.player.global_position.x, g.player.global_position.z)
			g.player.want = Vector3(d.x, 0, d.y).normalized()
			g.player.running = true
			await get_tree().physics_frame
			stuck = stuck + 1 if g.player.global_position.distance_to(last) < 0.01 else 0.0
			last = g.player.global_position
			if stuck > 90:
				print("      stuck at ", last, " on the way to ", q)
				g.player.want = Vector3.ZERO
				return false
	g.player.want = Vector3.ZERO
	return true
func axis(a: JoyAxis, v: float) -> void:
	var e := InputEventJoypadMotion.new(); e.axis = a; e.axis_value = v; Input.parse_input_event(e)
func button(b: JoyButton, t := 0.1) -> void:
	for d: bool in [true, false]:
		var e := InputEventJoypadButton.new(); e.button_index = b; e.pressed = d; Input.parse_input_event(e)
		await wait(t)
func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	RenderingServer.render_loop_enabled = false
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://progress.cfg"))
	g = load("res://scenes/main.tscn").instantiate(); g.bot = true; add_child(g)
	while g.state != "title": await get_tree().process_frame
	ok("every weapon from the start: %s" % [g.guns], g.guns.size() == 6 and g.guns["rifle"] == 180)
	g.cash = 90000; g.free_play()
	while g.state != "play": await get_tree().process_frame
	var a := OS.get_cmdline_user_args()
	if a.size() and Town.id != a[0]:
		g._taxi(a[0]); await wait(0.5)
		while g.state != "play" or g.busy: await get_tree().process_frame
	g.hp = 1e6
	g._stand(Vector3(530, 0.2, 0), 0); await wait(1.0)
	ok("in by the front door to the desk", await go([Vector2(538, 0), Vector2(553, 0)]))
	ok("the desk offers flights: " + g.ui.pad.use_text, g.ui.pad.use_text == "Book a flight")
	for s: float in [1.0, -1.0]:
		ok("out by the gate and to the plane, z %d" % (72 * s), await go([Vector2(553, 8 * s), Vector2(566, 8 * s), Vector2(572, 10 * s), Vector2(579, 60 * s)]))
		ok("up the stairs", await go([Vector2(579, 68.9 * s)]) and g.player.global_position.y > 2.6)
		await wait(0.2); ok("height %.1f, button: %s" % [g.player.global_position.y, g.ui.pad.use_text], g.ui.pad.use_text == "Board")
		ok("down and back inside over the kerb", await go([Vector2(579, 60 * s), Vector2(572, 10 * s), Vector2(566, 8 * s), Vector2(553, 8 * s), Vector2(553, 0)]))
	ok("under the wing and round the plane", await go([Vector2(553, 8), Vector2(568, 8), Vector2(584, 56), Vector2(613, 72), Vector2(584, 88), Vector2(566, 88)]))
	ok("into the hangar", await go([Vector2(588, 100), Vector2(632, 125), Vector2(632, 170), Vector2(585, 170)]))
	ok("to the light plane", await go([Vector2(620, 170), Vector2(620, 143), Vector2(590, 143.2)]))
	await wait(0.2); print("      button: ", g.ui.pad.use_text)
	g.player.jump(); var y: float = g.player.global_position.y; var top := 0.0
	for i in 40:
		await get_tree().physics_frame
		top = maxf(top, g.player.global_position.y - y)
	ok("jumps %.2f m" % top, top > 0.6)
	# the controller
	g.bot = false
	g._stand(Vector3(566, 0.2, 30), 0); await wait(0.6)
	var p: Vector3 = g.player.global_position
	axis(JOY_AXIS_LEFT_Y, -1.0); await wait(1.0); ok("left stick runs %.1f m" % p.distance_to(g.player.global_position), p.distance_to(g.player.global_position) > 2.5 and g.player.running)
	ok("touch buttons go away", not g.ui.pad.touch and g.joy.on)
	axis(JOY_AXIS_LEFT_Y, 0.0); await wait(1.0)
	var at: Vector3 = g.player.global_position; await button(JOY_BUTTON_B); await wait(0.4); ok("B dodges %.1f m" % at.distance_to(g.player.global_position), at.distance_to(g.player.global_position) > 0.7)
	await button(JOY_BUTTON_RIGHT_STICK); ok("R3 kicks", g.player.body.acting()); await wait(1.0)
	await button(JOY_BUTTON_A, 0.15); ok("A jumps", not g.player.is_on_floor()); await wait(1.0)
	var yaw: float = g._yaw
	axis(JOY_AXIS_RIGHT_X, 0.8); await wait(0.5); axis(JOY_AXIS_RIGHT_X, 0.0); ok("right stick looks %.0f degrees" % rad_to_deg(g._yaw - yaw), absf(g._yaw - yaw) > 0.4)
	var got := []
	for i in 6: await button(JOY_BUTTON_RIGHT_SHOULDER); got.append(g.gun)
	ok("RB goes through %s" % [got], got.size() == 6 and "rifle" in got and "shotgun" in got)
	g.take("smg"); await wait(0.6); var n: int = g._shots_left(); axis(JOY_AXIS_TRIGGER_RIGHT, 1.0); await wait(1.2); axis(JOY_AXIS_TRIGGER_RIGHT, 0.0); ok("RT fires %d" % (n - g._shots_left()), n - g._shots_left() > 3)
	await button(JOY_BUTTON_START); await wait(0.5); ok("Start pauses", g.state == "paused")
	var f := get_viewport().gui_get_focus_owner(); await button(JOY_BUTTON_DPAD_DOWN); await wait(0.1)
	var f2 := get_viewport().gui_get_focus_owner(); ok("moves in the menu: %s to %s" % [f.text if f is Button else f, f2.text if f2 is Button else f2], f != f2 and f2 is Button)
	await button(JOY_BUTTON_A); await wait(0.6); ok("A opens the map", g.ui.find_children("*", "Control", true, false).any(func(c: Control) -> bool: return c is EarthMap or c is CityMap))
	await button(JOY_BUTTON_B); await wait(0.4); print("      after B: ", g.state); if g.state == "paused": await button(JOY_BUTTON_START); await wait(0.4)
	ok("and back in the game", g.state == "play")
	g.police.reset(); g._give_car(["sports", Vector3(530, 0.3, -60), 0.0]); g._stand(Vector3(532.2, 0.2, -60), 0); await wait(0.6)
	await button(JOY_BUTTON_Y); await wait(3.0); ok("Y gets in", g.in_car)
	axis(JOY_AXIS_TRIGGER_RIGHT, 1.0); await wait(1.5); ok("RT drives %.0f km/h" % (g.car.speed * 3.6), g.car.speed > 6)
	var h: float = g.car.global_rotation.y; axis(JOY_AXIS_LEFT_X, 0.9); await wait(0.6); ok("left stick steers %.0f degrees" % rad_to_deg(angle_difference(h, g.car.global_rotation.y)), angle_difference(h, g.car.global_rotation.y) < -0.2)
	axis(JOY_AXIS_LEFT_X, 0.0); g.take("smg"); n = g._shots_left(); await button(JOY_BUTTON_LEFT_SHOULDER, 0.8); ok("LB shoots from the car %d %s" % [n - g._shots_left(), [g.gun, g.in_car, g.joy.on, g.state, g.busy, g._next_shot, g._reload, g.clip, g.guns.get("smg"), g.car.kind, g.car.wrecked]], n > g._shots_left())
	var lamps: bool = g._lights; await button(JOY_BUTTON_LEFT_STICK); ok("L3 lights", g._lights != lamps)
	var st: Array = [g.ui.settings["station"], g.ui.settings["radio"]]; await button(JOY_BUTTON_RIGHT_SHOULDER); ok("RB next station", st != [g.ui.settings["station"], g.ui.settings["radio"]])
	st = [g.ui.settings["radio"]]; await button(JOY_BUTTON_DPAD_DOWN); ok("D-pad down radio", st != [g.ui.settings["radio"]])
	var cm: float = g.ui.settings["camera"]; await button(JOY_BUTTON_RIGHT_STICK); ok("R3 camera", cm != g.ui.settings["camera"])
	await button(JOY_BUTTON_START); g.ui.pages.hub("missions"); await wait(0.3); await button(JOY_BUTTON_RIGHT_SHOULDER); ok("RB turns the page: " + g.ui.pages.tab, g.ui.pages.tab == "character"); await button(JOY_BUTTON_START); await wait(0.3)
	axis(JOY_AXIS_TRIGGER_RIGHT, 0.0); axis(JOY_AXIS_TRIGGER_LEFT, 1.0); await wait(2.6); ok("LT brakes %.0f" % (g.car.speed * 3.6), g.car.speed < 4)
	get_tree().quit()
