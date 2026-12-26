extends Node3D
## Runs the trial: loads the street, moves the camera, reads the controls and tells the mission.

const START := Vector3(10.0, 0.16, 59)
const CAR_AT := Vector3(6.7, 0.35, 66)
const PICKUP := Vector3(70.6, 0, -66)        # where Dr. Owusu waits
const NOTES := Vector3(-70.6, 0, -58)        # the salon
const HOTEL := Vector3(-6.7, 0, 46)
const LIMIT := 80.0

var ui: GameUi
var car: Car
var player: Player
var cam: Camera3D
var driver: Person
var doctor: Person
var doctor_seat: Person
var ring: MeshInstance3D
var sun: DirectionalLight3D
var music: AudioStreamPlayer

var state := "load"          # load, title, play, paused, end
var step := -1
var in_car := false
var busy := false            # getting in or out
var left := -1.0
var used := 0.0
var dents := 0
var bot := false             # a test script is playing

var _yaw := 0.0
var _pitch := -0.16
var _swing := 0.0
var _swing_rest := 0.0
var _cam_pos := Vector3.ZERO
var _still := 0.0
var _grid := AStar2D.new()
var _shake := 0.0
var _greeted := 0.0
var _walkers: Array[Walker] = []
var _run := 0                # goes up at every restart, so that old scenes stop


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	Sound.root = self
	ui = GameUi.new()
	add_child(ui)
	_load_settings()
	ui.play.connect(begin)
	ui.restart.connect(begin)
	ui.resume.connect(_resume)
	ui.retry.connect(func() -> void: begin(maxi(step, 0)))
	ui.to_title.connect(_title)
	ui.setting.connect(func(_k: String, _v: float) -> void: _apply_settings(); _save_settings())
	ui.pad.use.connect(use)
	ui.pad.pause.connect(pause)
	ui.pad.horn.connect(func() -> void: Sound.at("horn-1", car.global_position, 0))
	ui.pad.touch = DisplayServer.is_touchscreen_available()
	for i in 9:
		_grid.add_point(i, Vector2((i % 3 - 1) * 74.0, (i / 3 - 1) * 118.0))
	for i in 9:
		if i % 3 < 2: _grid.connect_points(i, i + 1)
		if i < 6: _grid.connect_points(i, i + 3)
	await _load()
	_title()
	ui.fade(false, 0.8)


func _load() -> void:
	var world := Node3D.new()
	world.process_mode = Node.PROCESS_MODE_PAUSABLE
	add_child(world)
	await get_tree().process_frame
	await get_tree().process_frame
	world.add_child(load("res://town/town.scn").instantiate())
	world.add_child(load("res://scripts/daylight.gd").new())
	ui.loading("Parking the cars")
	await get_tree().process_frame
	car = Car.make(Color("b01020"), Color("16181b"), Color("6e1412"))
	car.position = CAR_AT
	car.crashed.connect(_crash)
	world.add_child(car)
	for p: Array in [[Vector3(-6.9, 0.35, -36), 0.0, "e8e6df", "202226", "2a2d31"], [Vector3(6.9, 0.35, -78), PI, "1d3f66", "15171a", "b9b2a4"], [Vector3(-71.0, 0.35, 34), PI, "2c2f33", "0d0e10", "5a3a26"]]:
		var c := Car.make(Color(p[2]), Color(p[3]), Color(p[4]))
		c.position = p[0]
		c.rotation.y = p[1]
		world.add_child(c)
	ui.loading("Calling everyone outside")
	await get_tree().process_frame
	player = Player.new()
	player.position = START
	world.add_child(player)
	driver = Person.make("kwame", Color("6f4329"), Color("15110f"), Color("8f2f24"), Color("2b3a4d"), Color("dcd7cc"))
	driver.play("drive", 0)
	driver.position = Vector3(0, 0.215, 0.36)
	driver.scale = Vector3.ONE * 0.95
	driver.visible = false
	car.add_child(driver)
	doctor_seat = _make_doctor()
	doctor_seat.play("sit", 0)
	doctor_seat.position = Vector3(-0.53, 0.27, -0.42)
	doctor_seat.visible = false
	car.add_child(doctor_seat)
	doctor = _make_doctor()
	world.add_child(doctor)
	await get_tree().process_frame
	Walker.danger = car
	var n := 0
	for bx: float in [-1.0, 1.0]:
		for bz: float in [-1.0, 1.0]:
			var a := 11.75
			var b := 74.0 - 4.8 - 1.7
			var c := 4.8 + 1.9
			var d := 118.0 - 4.8 - 1.9
			var loop := PackedVector3Array([Vector3(a * bx, 0.16, c * bz), Vector3(a * bx, 0.16, d * bz), Vector3(b * bx, 0.16, d * bz), Vector3(b * bx, 0.16, c * bz)])
			for k in 4:
				var w := Walker.make(n, loop, [0.15, 0.6, 0.42, 0.85][k] + n * 0.013)
				if k % 2 == 1:
					w.path.reverse()
					w.i = posmod(2 - w.i + 2, 4)
				w.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
				world.add_child(w)
				_walkers.append(w)
				n += 1
	ring = _make_ring()
	world.add_child(ring)
	cam = Camera3D.new()
	cam.fov = 62
	cam.near = 0.12
	cam.far = 700
	cam.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	add_child(cam)
	cam.make_current()
	ui.loading("Opening the shops")
	# look at everything once behind the loading screen, so that nothing stutters later
	for v: Array in [[Vector3(3, 2, 60), Vector3(8, 1, 70)], [Vector3(66, 3, -50), Vector3(72, 1, -70)], [Vector3(0, 30, 110), Vector3(0, 0, 0)], [Vector3(-60, 3, 0), Vector3(0, 2, 0)]]:
		cam.look_at_from_position(v[0], v[1])
		for i in 3:
			await get_tree().process_frame
	Sound.loop("bed-traffic", -21)
	Sound.loop("bed-people", -23)
	music = Sound.loop("theme", -9)
	_apply_settings()


func _make_doctor() -> Person:
	return Person.make("f-office", Color("5c3a24"), Color("120d0a"), Color("25405c"), Color("20242a"), Color("1a1512"), {"inner": Color("efe9dc")})


func _make_ring() -> MeshInstance3D:
	var m := CylinderMesh.new()
	m.top_radius = 3.0
	m.bottom_radius = 3.0
	m.height = 1.6
	m.cap_top = false
	m.cap_bottom = false
	var sh := Shader.new()
	sh.code = "shader_type spatial; render_mode unshaded, cull_disabled, depth_draw_never, shadows_disabled; void fragment(){ float h = clamp(UV.y * 2.0, 0.0, 1.0); ALBEDO = vec3(1.0, 0.36, 0.2); ALPHA = pow(h, 2.2) * (0.55 + 0.2 * sin(TIME * 3.0)); }"
	var mat := ShaderMaterial.new()
	mat.shader = sh
	m.material = mat
	var mi := MeshInstance3D.new()
	mi.mesh = m
	mi.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	mi.visible = false
	return mi


# ---------------------------------------------------------------- settings
func _load_settings() -> void:
	var c := ConfigFile.new()
	if c.load("user://settings.cfg") == OK:
		for k: String in ui.settings:
			ui.settings[k] = float(c.get_value("game", k, ui.settings[k]))

func _save_settings() -> void:
	var c := ConfigFile.new()
	for k: String in ui.settings:
		c.set_value("game", k, ui.settings[k])
	c.save("user://settings.cfg")

func _apply_settings() -> void:
	AudioServer.set_bus_volume_db(0, linear_to_db(maxf(0.0001, ui.settings["volume"])))
	if car: car.sensitivity = ui.settings["steering"]
	if music: music.volume_db = linear_to_db(maxf(0.0001, ui.settings["music"])) - (9 if state != "play" else 17)


# ---------------------------------------------------------------- screens
func _title() -> void:
	_run += 1
	get_tree().paused = false
	state = "title"
	step = -1
	_place(0)
	player.visible = true
	player.global_position = Vector3(6.1, 0.02, 71.0)
	player.rotation.y = -0.25
	player.reset_physics_interpolation()
	ui.quiet()
	ui.pad.mode = "none"
	ui.title()
	_apply_settings()

func begin(from := 0) -> void:
	_run += 1
	var me := _run
	get_tree().paused = false
	state = "load"
	await ui.fade(true, 0.3)
	if me != _run: return
	ui.close()
	ui.quiet()
	_place(from)
	state = "play"
	_apply_settings()
	ui.show_hud(true)
	_set_step(from)
	ui.fade(false, 0.5)

func pause() -> void:
	if state != "play": return
	state = "paused"
	ui.pad.clear()
	ui.pad.mode = "none"
	get_tree().paused = true
	ui.paused()

func _resume() -> void:
	get_tree().paused = false
	ui.close()
	ui.show_hud(true)
	state = "play"
	ui.pad.clear()
	_apply_settings()

func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_PAUSED or what == NOTIFICATION_WM_GO_BACK_REQUEST:
		pause()

## Puts everybody where a part of the mission starts.
func _place(from: int) -> void:
	busy = false
	left = -1
	if from == 0:
		used = 0
		dents = 0
	car.linear_velocity = Vector3.ZERO
	car.angular_velocity = Vector3.ZERO
	var spot: Vector3 = [CAR_AT, CAR_AT, PICKUP, PICKUP, NOTES, HOTEL][clampi(from, 0, 5)]
	var turn: float = [PI, PI, PI, PI, 0.0, 0.0][clampi(from, 0, 5)]
	car.global_transform = Transform3D(Basis(Vector3.UP, turn), Vector3(spot.x, 0.35, spot.z))
	car.reset_physics_interpolation()
	player.velocity = Vector3.ZERO
	player.want = Vector3.ZERO
	player.global_position = START
	player.rotation.y = -0.4
	player.reset_physics_interpolation()
	doctor.position = Vector3(68.5, 0.16, -65)
	doctor.rotation.y = PI / 2
	doctor.reset_physics_interpolation()
	doctor.play("idle", 0)
	doctor.visible = from < 3
	doctor_seat.visible = from >= 3
	_seat(from > 0)
	_yaw = -0.4
	_pitch = -0.1
	_swing = 0
	_cam_pos = Vector3.ZERO

func _seat(on: bool) -> void:
	in_car = on
	driver.visible = on
	player.visible = not on
	player.active = not on
	player.collision_layer = 0 if on else 4
	if on: player.global_position = Vector3(0, -40, 0)
	if on != car.driven: car.set_driven(on)
	ui.pad.clear()


# ---------------------------------------------------------------- the mission
func _set_step(n: int) -> void:
	step = n
	_still = 0
	match n:
		0:
			ui.say([
				["Kojo", "Kwame! A Dr. Owusu just rang. Her driver never came, and she has a talk to give at the Palm Court Hotel."],
				["Kwame", "How long has she got?"],
				["Kojo", "Not long. She's on the back street, two corners from you. Take the red car, and don't scratch it."]], true)
		1: ui.say([["Kwame", "All right, doctor. Hold on."]])
		3:
			left = LIMIT
			ui.say([
				["Dr. Owusu", "Thank you for coming. The Palm Court, please. In that room are the only people who can pay for my telescope."],
				["Dr. Owusu", "Wait, my notes! I left them at the salon on the other side of town. We have to stop there first."],
				["Kwame", "Seat belt on, then."]], true)
		4:
			if left < 0: left = LIMIT * 0.5
			ui.say([
				["Dr. Owusu", "Got them. Now the hotel, as fast as you can."],
				["Kwame", "What does the telescope look for?"],
				["Dr. Owusu", "Rocks. Big ones, coming this way."]], true)

func target() -> Vector3:
	match step:
		0: return car.global_position
		1, 2: return PICKUP
		3: return NOTES
		4: return HOTEL
	return Vector3.INF

func _crash(f: float) -> void:
	if not in_car or state != "play": return
	_shake = minf(0.35, f * 0.03)
	if f > 4 and step > 0 and step < 5:
		dents += 1
		if step >= 3 and not ui.talking():
			ui.say([["Dr. Owusu", ["Careful!", "I would like to arrive in one piece.", "My notes are on the floor now."][dents % 3]]])

func use() -> void:
	if state != "play" or busy: return
	if in_car:
		if absf(car.speed) < 3 and step != 3 and step != 4: _get_out()
		elif step == 3 or step == 4:
			ui.say([["Dr. Owusu", "Where are you going? We're not there yet."]], true)
	elif _near_car():
		_get_in()
	else:
		for w in _walkers:
			if w.global_position.distance_to(player.global_position) < 2.4:
				ui.say([["Passer-by", w.greet(player.global_position)]], true)
				return

func _near_car() -> bool:
	return player.global_position.distance_to(car.global_position) < 3.4

func _walk_to(p: Person, to: Vector3, secs_max := 3.0) -> void:
	var me := _run
	var t := 0.0
	while t < secs_max and me == _run:
		var dt := get_process_delta_time()
		var d := to - p.global_position
		d.y = 0
		if d.length() < 0.12: break
		p.rotation.y = lerp_angle(p.rotation.y, atan2(d.x, d.z), 0.25)
		p.global_position += d.limit_length(p.pace["walk"] * 1.15 * dt)
		p.move_at(p.pace["walk"] * 1.15)
		await get_tree().process_frame
		if not get_tree().paused: t += dt
	p.play("idle")

func _get_in() -> void:
	busy = true
	var me := _run
	var side := "L" if car.to_local(player.global_position).x > 0 else "R"
	var out := 1.0 if side == "L" else -1.0
	player.want = Vector3.ZERO
	player.active = false
	var to := car.global_transform * Vector3(out * 1.35, 0, 0.35)
	var from := player.global_position
	to.y = from.y
	var d := to - from
	player.rotation.y = atan2(d.x, d.z)
	player.body.move_at(2.0)
	var t := create_tween()
	t.tween_property(player, "global_position", to, maxf(0.15, d.length() / 2.4))
	car.door(side, true)
	await t.finished
	if me != _run: return
	var face := car.global_basis.x * -out
	player.rotation.y = atan2(face.x, face.z)
	player.body.play("idle", 0.15)
	await get_tree().create_timer(0.3).timeout
	if me != _run: return
	_seat(true)
	car.door(side, false)
	await get_tree().create_timer(0.35).timeout
	if me != _run: return
	Sound.at("car-start", car.global_position, -4)
	busy = false
	_swing = 0
	if step == 0: _set_step(1)

func _get_out() -> void:
	busy = true
	var me := _run
	car.throttle = 0
	car.handbrake = true
	car.door("L", true)
	await get_tree().create_timer(0.4).timeout
	if me != _run: return
	var side := 1.0
	var q := PhysicsRayQueryParameters3D.create(car.global_position + Vector3.UP, car.global_transform * Vector3(2.0, 1, 0.35), 1)
	if get_world_3d().direct_space_state.intersect_ray(q): side = -1.0
	var spot := car.global_transform * Vector3(side * 1.55, 0, 0.35)
	_seat(false)
	player.global_position = Vector3(spot.x, 0.25, spot.z)
	player.rotation.y = car.global_rotation.y
	player.reset_physics_interpolation()
	_yaw = player.rotation.y
	car.door("L", false)
	busy = false

func _doctor_in() -> void:
	busy = true
	var me := _run
	step = 2
	var side := "R" if car.to_local(doctor.global_position).x < 0 else "L"
	car.door(side, true)
	await _walk_to(doctor, car.global_transform * Vector3(-1.4 if side == "R" else 1.4, 0, 0.3), 5.0)
	if me != _run: return
	doctor.visible = false
	doctor_seat.visible = true
	car.door(side, false)
	await get_tree().create_timer(0.4).timeout
	if me != _run: return
	busy = false
	_set_step(3)

func _notes() -> void:
	busy = true
	var me := _run
	var side := "R" if car.to_local(Vector3(-66, 0, car.global_position.z)).x < 0 else "L"
	car.door(side, true)
	await get_tree().create_timer(1.1).timeout
	if me != _run: return
	car.door(side, false)
	busy = false
	_set_step(4)

func _arrive() -> void:
	busy = true
	step = 5
	var me := _run
	used = LIMIT - left
	left = -1
	var side := "R" if car.to_local(Vector3(-20, 0, car.global_position.z)).x < 0 else "L"
	car.door(side, true)
	ui.say([["Dr. Owusu", "You got me here, and in one piece. Keep my number, Kwame. I think I'll need a driver again."]], true)
	await get_tree().create_timer(0.5).timeout
	if me != _run: return
	doctor_seat.visible = false
	var p := car.global_transform * Vector3(-1.4 if side == "R" else 1.4, 0, 0.3)
	doctor.global_position = Vector3(p.x, 0.16 if absf(p.x) > 8.6 else 0.0, p.z)
	doctor.reset_physics_interpolation()
	doctor.visible = true
	car.door(side, false)
	await _walk_to(doctor, Vector3(-13.4, 0.16, HOTEL.z), 4.5)
	if me != _run: return
	doctor.visible = false
	busy = false
	state = "end"
	ui.quiet()
	ui.pad.clear()
	ui.pad.mode = "none"
	Sound.play("passed", -5)
	var medal := "Gold" if used < 45 and dents < 2 else ("Silver" if used < 62 else "Bronze")
	ui.passed(medal, [["Time", "%d seconds" % roundi(used)], ["Knocks", str(dents)], ["Pay", "₵%d" % maxi(120, 400 - dents * 40)]])
	ring.visible = false

func _mission(dt: float) -> void:
	if step >= 3 and step <= 4:
		if not busy: left -= dt
		if left <= 0:
			state = "end"
			_run += 1
			car.throttle = 0
			car.handbrake = true
			ui.quiet()
			ui.pad.clear()
			ui.pad.mode = "none"
			Sound.play("ui-back")
			ui.failed("The talk started without her, and the people with the money went home.")
			return
	var g := target()
	ring.visible = step in [1, 3, 4]
	if ring.visible:
		ring.global_position = Vector3(g.x, 0.8, g.z)
	if step in [1, 3, 4] and in_car and not busy:
		var d := Vector2(car.global_position.x - g.x, car.global_position.z - g.z).length()
		_still = _still + dt if d < 6.5 and absf(car.speed) < 1.6 else 0.0
		if _still > 0.25:
			match step:
				1: _doctor_in()
				3: _notes()
				4: _arrive()


# ---------------------------------------------------------------- every frame
func route(from: Vector3, to: Vector3) -> PackedVector2Array:
	var a := Vector2(from.x, from.z)
	var b := Vector2(to.x, to.z)
	var out := PackedVector2Array([a])
	# along a street already: go straight there
	var street := roundf(b.x / 74) * 74
	var same_x := absf(a.x - street) < 10 and absf(b.x - street) < 10 and a.y * b.y > 0
	if a.distance_to(b) > 16 and not same_x:
		var best := INF
		var way: PackedVector2Array
		for s in _ends(a):
			for e in _ends(b):
				var w := _grid.get_point_path(s, e)
				var l := a.distance_to(w[0]) + w[-1].distance_to(b)
				for i in w.size() - 1: l += w[i].distance_to(w[i + 1])
				if l < best:
					best = l
					way = w
		out.append_array(way)
	out.append(b)
	if out.size() > 2 and out[0].distance_to(out[1]) < 9:
		out.remove_at(1)
	return out

## The two crossings at the ends of the street you are on.
func _ends(p: Vector2) -> Array[int]:
	var gx := roundf(p.x / 74) * 74
	var gz := roundf(p.y / 118) * 118
	var r: Array[int] = []
	if absf(p.x - gx) < absf(p.y - gz):
		var ix := int(roundf(gx / 74)) + 1
		var z := clampi(int(floorf(p.y / 118)) + 1, 0, 1)
		r.append(clampi(ix, 0, 2) + z * 3)
		r.append(clampi(ix, 0, 2) + (z + 1) * 3)
	else:
		var iz := clampi(int(roundf(gz / 118)) + 1, 0, 2)
		var x := clampi(int(floorf(p.x / 74)) + 1, 0, 1)
		r.append(x + iz * 3)
		r.append(x + 1 + iz * 3)
	return r

func _unhandled_key_input(e: InputEvent) -> void:
	if not e.is_pressed() or e.is_echo(): return
	match (e as InputEventKey).physical_keycode:
		KEY_E, KEY_F, KEY_ENTER: use()
		KEY_H: if in_car: Sound.at("horn-1", car.global_position)
		KEY_ESCAPE, KEY_P:
			if state == "play": pause()
			elif state == "paused": _resume()

func _key(a: Key, b: Key) -> float:
	return 1.0 if Input.is_physical_key_pressed(a) or Input.is_physical_key_pressed(b) else 0.0

func _process(dt: float) -> void:
	if cam == null or state == "load" or get_tree().paused: return
	if state == "title":
		var t := Time.get_ticks_msec() * 0.00007
		cam.fov = 44
		cam.look_at_from_position(Vector3(4.9 + sin(t) * 0.8, 1.45, 76.6), Vector3(6.6, 1.2, 66))
		cam.look_at_from_position(cam.position, Vector3(4.6, 1.35, 66))
		return
	if state == "play":
		_controls(dt)
		_mission(dt)
		_signs()
	_camera(dt)

func _controls(dt: float) -> void:
	var pad := ui.pad
	pad.mode = "none" if busy and not in_car else ("car" if in_car else "foot")
	var ce := not in_car and _near_car()
	if ce != pad.can_enter:
		pad.can_enter = ce
	pad.queue_redraw()
	var lk := pad.look
	pad.look = Vector2.ZERO
	var x := _key(KEY_D, KEY_RIGHT) - _key(KEY_A, KEY_LEFT)
	var y := _key(KEY_W, KEY_UP) - _key(KEY_S, KEY_DOWN)
	if in_car:
		_swing = clampf(_swing - lk.x * 0.005, -PI, PI)
		_pitch = clampf(_pitch - lk.y * 0.003, -0.6, 0.12)
		_swing_rest = 1.4 if lk != Vector2.ZERO else _swing_rest - dt
		if _swing_rest < 0: _swing = lerpf(_swing, 0, 1 - exp(-3 * dt))
		if busy:
			car.throttle = 0
			car.steer = 0
			car.handbrake = true
		elif bot:
			car.handbrake = false
		else:
			car.steer = clampf(x + signf(pad.wheel) * pow(absf(pad.wheel), 1.25), -1, 1)
			car.throttle = clampf(y + float(pad.gas) - float(pad.brake), -1, 1)
			car.handbrake = pad.hand or Input.is_physical_key_pressed(KEY_SPACE)
	else:
		_yaw -= lk.x * 0.0052
		_pitch = clampf(_pitch - lk.y * 0.0036, -0.9, 0.35)
		if not bot:
			var v := Vector2(x, y) * (1.0 if Input.is_physical_key_pressed(KEY_SHIFT) else 0.5)
			if pad.stick != Vector2.ZERO: v = Vector2(pad.stick.x, -pad.stick.y)
			var f := Basis(Vector3.UP, _yaw)
			player.want = f.z * v.y - f.x * v.x
			player.running = pad.run or Input.is_physical_key_pressed(KEY_SHIFT)
	_greeted -= dt

func _signs() -> void:
	var me := car.global_position if in_car else player.global_position
	var g := target()
	var fwd := car.global_basis.z if in_car else Basis(Vector3.UP, _yaw).z
	var facing := atan2(fwd.x, fwd.z)
	if g == Vector3.INF:
		ui.guide("", 0, 0)
		ui.map(Vector2(me.x, me.z), facing, PackedVector2Array(), Vector2.INF)
	else:
		var r := route(me, g) if in_car else PackedVector2Array([Vector2(me.x, me.z), Vector2(g.x, g.z)])
		var l := 0.0
		for i in r.size() - 1: l += r[i].distance_to(r[i + 1])
		var to := r[1] - r[0]
		var words: String = ["Get in the red car", "Dr. Owusu", "Dr. Owusu", "Bright Star Salon", "Palm Court Hotel", ""][clampi(step, 0, 5)]
		if step > 0 and not in_car: words = "Get back in the car"
		if not in_car and step > 0:
			g = car.global_position
			to = Vector2(g.x - me.x, g.z - me.z)
			l = to.length()
		ui.guide(words, l, -angle_difference(facing, atan2(to.x, to.y)))
		ui.map(Vector2(me.x, me.z), facing, r, Vector2(g.x, g.z))
	ui.speed(car.speed * 3.6, in_car)
	ui.clock(left)

func _camera(dt: float) -> void:
	var look: Vector3
	var want: Vector3
	var fov := 62.0
	if in_car:
		var t := car.get_global_transform_interpolated()
		var f := t.basis.z
		var v := car.linear_velocity
		var yaw := atan2(f.x, f.z)
		if v.length() > 4 and car.speed > 0:       # look a little into a slide
			yaw += clampf(angle_difference(yaw, atan2(v.x, v.z)), -0.5, 0.5) * 0.35
		_yaw = lerp_angle(_yaw, yaw, 1 - exp(-9 * dt))
		var b := Basis(Vector3.UP, _yaw + _swing) * Basis(Vector3.RIGHT, -_pitch * 0.9 + 0.05)
		look = t.origin + Vector3.UP * 1.05
		var back := 5.3 + minf(absf(car.speed) * 0.035, 1.2)
		want = look - b.z * back + Vector3.UP * 0.45
		fov = 60 + minf(absf(car.speed) * 0.5, 16)
	else:
		var p := player.get_global_transform_interpolated().origin
		var b := Basis(Vector3.UP, _yaw) * Basis(Vector3.RIGHT, -_pitch)
		look = p + Vector3.UP * 1.55 - b.x * 0.38
		want = look - b.z * 2.9
	var q := PhysicsRayQueryParameters3D.create(look, want, 1)
	var hit := get_world_3d().direct_space_state.intersect_ray(q)
	if hit: want = look.lerp(hit["position"], 0.92)
	want.y = maxf(want.y, 0.35)
	var arm := want - look
	if _cam_pos == Vector3.ZERO: _cam_pos = arm
	_cam_pos = _cam_pos.lerp(arm, 1 - exp(-(16.0 if arm.length() > _cam_pos.length() else 40.0) * dt))
	_shake = maxf(0, _shake - dt * 0.7)
	cam.fov = lerpf(cam.fov, fov, 1 - exp(-4 * dt))
	cam.look_at_from_position(look + _cam_pos + Vector3(randf() - 0.5, randf() - 0.5, randf() - 0.5) * _shake * 0.4, look + _cam_pos.normalized() * -2.0)
