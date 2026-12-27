extends Node
var g: Node3D
## Every plane near you and what the button says beside it: … jets.tscn -- city [story]
func finger(i: int, p: Vector2, down: bool) -> void:
	var e := InputEventScreenTouch.new(); e.index = i; e.position = get_viewport().get_screen_transform() * p; e.pressed = down
	Input.parse_input_event(e)
func at(n: String) -> Vector2:
	var v: Vector2 = g.ui.pad.spots().get(n, [Vector2.ZERO])[0]
	if v == Vector2.ZERO: print("no control ", n)
	return v
func _ready() -> void:
	RenderingServer.render_loop_enabled = false
	g = load("res://scenes/main.tscn").instantiate(); add_child(g)
	while g.state != "title": await get_tree().process_frame
	var a := OS.get_cmdline_user_args()
	g.free_play()
	for i in 200: await get_tree().process_frame
	if Town.id != a[0]:
		await g._travel(a[0], ""); g.state = "play"
	await get_tree().create_timer(2).timeout
	var ok := func(what: String, yes: bool) -> void: print("jets ", "ok    " if yes else "WRONG ", what)
	var side := func(c: Craft) -> Vector3: return c.global_transform * Vector3(-4.0 if c.kind == "airplane" else -9.5, 0, 1)
	var wait := func(t: float) -> Signal: return get_tree().create_timer(t).timeout
	g.bot = true          # straight past the opening scene
	g.begin(int(a[1]) if a.size() > 1 else 0, 1)
	await wait.call(1)
	while g.state != "play" or g.busy: await get_tree().process_frame
	print("jets  state ", g.state, " mission ", g.mission, " step ", g.step)
	g._leave()
	var l: Craft = g.extras.planes[0]
	var to: Vector3 = side.call(l); g._stand(Vector3(to.x, 0.1, to.z), 0); await wait.call(1.5)
	ok.call("in a mission, 4 m from the light plane: button %s" % g.ui.pad.use_text, g.ui.pad.use_text == "Fly")
	g.use("ride"); await wait.call(0.5)
	ok.call("the first press only asks, mission %d" % g.mission, g.mission >= 0 and not g.in_car)
	g.use("ride"); await wait.call(3)
	ok.call("the second leaves the mission and flies: mission %d, in %s" % [g.mission, g.car.kind if g.in_car else "nothing"], g.mission < 0 and g.in_car and g.car == l)
	g.use(); await wait.call(2)
	ok.call("out again", not g.in_car)
	var j: Craft = g.extras.planes[3]
	to = side.call(j); g._stand(Vector3(to.x, 0.1, to.z), 0); await wait.call(0.5)
	ok.call("9 m from the middle of the airliner: button %s" % g.ui.pad.use_text, g.ui.pad.use_text == "Fly")
	for z in [72.0, -72.0]:
		g._stand(Vector3(580, 0.1, z - signf(z) * 16), 0); await wait.call(0.5)
		ok.call("under the wing of a gate airliner: button %s" % g.ui.pad.use_text, g.ui.pad.use_text == "Board")
	g.use(); await wait.call(0.3)
	ok.call("departures open", g.state == "paused")
	var b: Array = g.ui.find_children("*", "Button", true, false).filter(func(q: Button) -> bool: return q.is_visible_in_tree() and (q.text.contains("yourself") or q.find_children("*", "Label", true, false).any(func(w: Label) -> bool: return w.text.contains("yourself"))))
	ok.call("there is a button to fly it yourself", b.size() == 1)
	if b.size(): b[0].pressed.emit()
	await wait.call(2)
	ok.call("sitting in %s at %s, %s" % [g.car.kind if g.in_car else "nothing", g.me().round(), g.state], g.in_car and g.car.kind == "jetliner" and g.state == "play")
	g.bot = false; g.ui.pad.touch = true; await wait.call(0.5)
	finger(1, at("gas"), true); await wait.call(9); finger(2, at("rise"), true); await wait.call(14)
	ok.call("flying: %.0f m up, health %.0f" % [g.car.below(), g.car.hp], g.car.flying and g.car.hp > 95)
	get_tree().quit()
