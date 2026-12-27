extends Node3D
## Runs the game: loads the town, moves the camera, reads the controls and tells the story.

const CARS := 14
const JOB_AT := Vector3(11.7, 0, 52)         # where Kojo waits with the next job
const SIGHT_PAY := 150

var HOME := Vector3(10.0, 0, 59)
var SHOP_AT := Vector3(11.7, 0, 30)
var frame := Transform3D.IDENTITY            # the kerb where you start in this place
var ground: Node3D                           # the present place: streets, houses, land and sky
var flight: Flight
var gps := {}                                # where the player wants to be guided: name, at
var sights := {}                             # the famous places seen so far
var _start := "accra"

var ui: GameUi
var world: Node3D
var car: Car                 # the car you are in, or were in last
var player: Player
var cam: Camera3D
var ring: MeshInstance3D
var traffic: Traffic
var police: Police
var music: AudioStreamPlayer

var state := "load"          # load, title, play, paused, end
var mission := -1            # -1: free play
var step := -1
var in_car := false
var busy := false            # getting in or out, or a short scene
var left := -1.0
var used := 0.0
var dents := 0
var bot := false             # a test script is playing

var hp := 100.0
var armour := 0.0
var cash := 100
var guns := {}               # gun: bullets left in all
var clip := {}               # gun: bullets in it now
var gun := "fists"
var done := {}               # mission: medal
var who := "kwame"

var doctor: Folk
var passenger: Person
var kojo: Folk
var foes: Array[Folk] = []
var prey: Car                # chased, raced or to be destroyed
var item: Node3D
var item_at := Vector3.ZERO
var legs: Array = []         # corners of a race
var leg := 0
var prey_leg := 0

var _yaw := 0.0
var _pitch := -0.16
var _swing := 0.0
var _swing_rest := 0.0
var _cam_pos := Vector3.ZERO
var _still := 0.0
var _shake := 0.0
var _run := 0                # goes up at every restart, so that old scenes stop
var _next_shot := 0.0
var _reload := 0.0
var _raised := 0.0
var _combo := 0
var _was_fire := false
var _hurt := 0.0
var _far := 0.0
var _track := ""
var _scenery: Array[Car] = []
var _aimed := Vector3.INF
var _ended := false
var _over := false


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	Sound.root = self
	Folk.game = self
	Folk.all.clear()
	Car.all.clear()
	ui = GameUi.new()
	add_child(ui)
	_load_saved()
	ui.play.connect(begin)
	ui.roam.connect(free_play)
	ui.resume.connect(_resume)
	ui.retry.connect(func() -> void: begin(mission, maxi(step, 0)))
	ui.to_title.connect(_title)
	ui.setting.connect(func(_k: String, _v: float) -> void: _apply_settings(); _save())
	ui.choose.connect(func(w: String) -> void:
		who = w
		player.become(w)
		_save())
	ui.buy.connect(_buy)
	ui.book.connect(_book)
	ui.guide_to.connect(_guide_to)
	ui.open_map.connect(_open_map)
	ui.flight_view.connect(func() -> void: if flight: flight.inside = not flight.inside; flight._look = Vector2.ZERO)
	ui.flight_quick.connect(func() -> void: if flight: flight.quick = 3.0 if flight.quick == 1.0 else 1.0)
	ui.flight_skip.connect(func() -> void: if flight: flight.skip())
	ui.pad.use.connect(use)
	ui.pad.pause.connect(pause)
	ui.pad.swap.connect(swap)
	ui.pad.kick.connect(func() -> void: punch("kick"))
	ui.pad.horn.connect(_horn)
	ui.pad.touch = DisplayServer.is_touchscreen_available()
	await _load()
	_title()
	ui.fade(false, 0.8)


func _load() -> void:
	world = Node3D.new()
	world.process_mode = Node.PROCESS_MODE_PAUSABLE
	add_child(world)
	Fx.world = world
	await get_tree().process_frame
	await get_tree().process_frame
	ui.loading("Building %s" % Places.label(_start))
	await _open_place(_start)
	Town.space = get_world_3d().direct_space_state
	cam = Camera3D.new()
	cam.fov = 62
	cam.near = 0.12
	cam.far = 4200
	cam.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	add_child(cam)
	cam.make_current()
	cam.position = Vector3(3, 2, 60)
	ui.loading("Parking the cars")
	await get_tree().process_frame
	_park()
	ui.loading("Calling everyone outside")
	await get_tree().process_frame
	player = Player.new()
	player.who = who
	player.position = HOME
	world.add_child(player)
	police = Police.new()
	police.game = self
	police.changed.connect(func() -> void: ui.stars(police.stars))
	police.caught.connect(_busted)
	world.add_child(police)
	traffic = Traffic.new()
	traffic.game = self
	world.add_child(traffic)
	traffic.fill(CARS)
	await get_tree().process_frame
	_people()
	ring = _make_ring()
	world.add_child(ring)
	ui.loading("Opening the shops")
	# look at everything once behind the loading screen, so that nothing stutters later
	await _look_round()
	_beds = {"bed-traffic": Sound.loop("bed-traffic", -60), "bed-people": Sound.loop("bed-people", -60), "bed-birds": Sound.loop("bed-birds", -60), "bed-surf": Sound.loop("bed-surf", -60)}
	_music("theme")
	_apply_settings()

## Brings the streets round you up to their usual number of people, out of sight of the camera.
func _people(hidden := false) -> void:
	var at0 := me()
	var civ := 0
	var cops := 0
	for w: Folk in Folk.all.duplicate():
		if w.dead: continue
		var d := w.global_position.distance_to(at0)
		if d > 210 and not w.role in ["friend", "thug"] and w.ride == null and not cam.is_position_in_frustum(w.global_position) and Town.id != "accra":
			w.queue_free()
			continue
		if w.has_meta("port"): continue
		if w.role == "civ": civ += 1
		if w.role == "cop" and w.ride == null: cops += 1
	var loops: Array = []
	for l: PackedVector3Array in Town.walks:
		var near := INF
		for p in l: near = minf(near, p.distance_to(at0))
		if near < 110 or Town.id == "accra": loops.append(l)
	if loops.size():
		for n in range(civ + cops, 22):
			var cop := cops < 2
			var loop: PackedVector3Array = loops[n % loops.size()].duplicate()
			var k := randf() * loop.size()
			if Town.id == "accra" and n < 8 and not hidden: k = [0.15, 0.6, 0.42, 0.85][n / 2]
			var i := (int(k) + 1) % loop.size()
			var at := loop[int(k)].lerp(loop[i], fmod(k, 1.0))
			if hidden and (at.distance_to(at0) < 45 or cam.is_position_in_frustum(at) and at.distance_to(at0) < 100): continue
			var w := Folk.spawn(Folk.officer() if cop else Folk.look(Places.look("", n * 5 + randi() % 3)), "cop" if cop else "civ", at)
			if cop: cops += 1
			if n % 3 == 1:
				var to := loop[int(k)]
				loop.reverse()
				i = loop.find(to)
			w.path = loop
			w.i = i
			world.add_child(w)
	_port_people(at0)

## Travellers and staff in the airport, while you are near it.
func _port_people(at0: Vector3) -> void:
	var there: bool = Town.spots.has("airport") and at0.distance_to(Town.spots["airport"]) < 130
	var have := Folk.all.filter(func(w: Folk) -> bool: return w.has_meta("port"))
	if not there:
		if have.size() and at0.distance_to(Town.spots["airport"]) > 170:
			for w: Folk in have: w.queue_free()
		return
	if have.size(): return
	var ids: Array = Places.ORDER
	for n in 13:
		var walker := n < 6
		var loop := PackedVector3Array([Vector3(546, 0.16, -34), Vector3(546, 0.16, 34), Vector3(552.5, 0.16, 34), Vector3(552.5, 0.16, -34)])
		var at: Vector3 = loop[n % 4].lerp(loop[(n + 1) % 4], randf()) if walker else [Vector3(554.6, 0, 17.6), Vector3(553.5, 0, 17.7), Vector3(554.6, 0, -13), Vector3(553.4, 0, -13.2), Vector3(552.2, 0, -13), Vector3(556.6, 0, 1.0), Vector3(558.2, 0, -17.6)][n - 6]
		var w := Folk.spawn(Folk.look(Places.look(ids[randi() % ids.size()] if n % 2 else "")), "civ", at)
		w.set_meta("port", true)
		if walker:
			w.path = loop
			w.i = (n + 1) % 4
		else:
			w.doing = "stay"
			w.rotation.y = PI / 2 if n < 11 else -PI / 2
		world.add_child(w)

func _make_ring() -> MeshInstance3D:
	var m := CylinderMesh.new()
	m.top_radius = 1.0
	m.bottom_radius = 1.0
	m.height = 1.6
	m.cap_top = false
	m.cap_bottom = false
	var sh := Shader.new()
	sh.code = "shader_type spatial; render_mode unshaded, cull_disabled, depth_draw_never, shadows_disabled; uniform vec3 tone : source_color = vec3(1.0, 0.36, 0.2); void fragment(){ float h = clamp(UV.y * 2.0, 0.0, 1.0); ALBEDO = tone; ALPHA = pow(h, 2.2) * (0.55 + 0.2 * sin(TIME * 3.0)); }"
	var mat := ShaderMaterial.new()
	mat.shader = sh
	m.material = mat
	var mi := MeshInstance3D.new()
	mi.mesh = m
	mi.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	mi.visible = false
	return mi

func _show_ring(at: Vector3, r: float) -> void:
	ring.visible = true
	ring.scale = Vector3(r, 1, r)
	ring.global_position = Vector3(at.x, 0.8, at.z)


# ---------------------------------------------------------------- settings and progress
func _load_saved() -> void:
	var c := ConfigFile.new()
	if c.load("user://settings.cfg") == OK:
		for k: String in ui.settings: ui.settings[k] = float(c.get_value("game", k, ui.settings[k]))
	var s := ConfigFile.new()
	if s.load("user://progress.cfg") == OK:
		cash = int(s.get_value("you", "cash", cash))
		who = str(s.get_value("you", "who", who))
		if not Player.WHO.has(who): who = "kwame"
		armour = float(s.get_value("you", "armour", 0.0))
		_start = str(s.get_value("you", "place", "accra"))
		if not Places.ALL.has(_start) or bot: _start = "accra"
		if s.has_section("sights"):
			for k in s.get_section_keys("sights"): sights[k] = true
		for g: String in Combat.ORDER:
			if s.has_section_key("guns", g): guns[g] = int(s.get_value("guns", g))
		for m: Dictionary in Missions.ALL:
			if s.has_section_key("missions", m["id"]): done[m["id"]] = str(s.get_value("missions", m["id"]))
	guns["fists"] = 1

func _save() -> void:
	var c := ConfigFile.new()
	for k: String in ui.settings: c.set_value("game", k, ui.settings[k])
	c.save("user://settings.cfg")
	if bot: return
	var s := ConfigFile.new()
	s.set_value("you", "cash", cash)
	s.set_value("you", "who", who)
	s.set_value("you", "armour", armour)
	s.set_value("you", "place", Town.id)
	for k: String in sights: s.set_value("sights", k, true)
	for g: String in guns: s.set_value("guns", g, guns[g])
	for m: String in done: s.set_value("missions", m, done[m])
	s.save("user://progress.cfg")

func next_mission() -> int:
	for i in Missions.ALL.size():
		if not done.has(Missions.ALL[i]["id"]): return i
	return -1

func _apply_settings() -> void:
	AudioServer.set_bus_volume_db(0, linear_to_db(maxf(0.0001, ui.settings["volume"])))
	Fx.blood_on = ui.settings["blood"] > 0
	if not Fx.blood_on: Fx.clean()
	if car: car.sensitivity = ui.settings["steering"]
	_level()

func _level() -> void:
	if music: music.volume_db = linear_to_db(maxf(0.0001, ui.settings["music"])) - (9 if state != "play" else (17 if _track == "theme" else 13))

func _music(t: String) -> void:
	if _track == t: return
	_track = t
	if music: music.queue_free()
	music = Sound.loop(t, -60)
	_level()


# ---------------------------------------------------------------- screens
func _mouse(play: bool) -> void:
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED if play and not ui.pad.touch and not bot else Input.MOUSE_MODE_VISIBLE

func _clear_job() -> void:
	busy = false
	left = -1
	_still = 0
	_far = 0
	_ended = false
	_over = false
	for f in foes:
		if is_instance_valid(f): f.queue_free()
	foes.clear()
	for f: Variant in [doctor, kojo, item]:
		if is_instance_valid(f): f.queue_free()
	doctor = null
	kojo = null
	item = null
	if is_instance_valid(prey) and prey != car: prey.queue_free()
	prey = null
	_set_passenger(false)
	police.off = false
	police.cap = 5
	police.reset()
	ring.visible = false

func _set_passenger(on: bool) -> void:
	if passenger:
		passenger.queue_free()
		passenger = null
	if on and car:
		passenger = _doctor_body()
		car.add_child(passenger)
		var s: Vector3 = car.spec["seat"]
		passenger.position = Vector3(-0.53, 0.27, -0.42) if car.kind == "sports" else Vector3(-s.x, s.y, s.z)
		if car.bike: passenger.position = s + Vector3(0, 0.05, -0.36)
		passenger.scale = Vector3.ONE * float(car.spec["scale"])
		passenger.play("sit", 0)

func _title() -> void:
	_run += 1
	get_tree().paused = false
	_leave()
	_clear_job()
	mission = -1
	step = -1
	state = "title"
	_stand(HOME, 0)
	_give_car(_red())
	player.global_position = frame * Vector3(-2.5, 0.02, 5.0)
	player.rotation.y = -0.25 + frame.basis.get_euler().y
	player.reset_physics_interpolation()
	player.want = Vector3.ZERO
	take("fists")
	ui.quiet()
	ui.pad.mode = "none"
	_mouse(false)
	ui.title(done, next_mission(), cash, who, Places.label(Town.id), sights.size())
	_music("theme")
	_level()

func _give_car(d: Array) -> void:
	if car and not _scenery.has(car) and is_instance_valid(car): car.queue_free()
	var spot: Vector3 = d[1]
	for t: Traffic.Trip in traffic.trips.duplicate():           # nobody else is parked there
		if t.car.global_position.distance_to(spot) < 12:
			var c := t.car
			traffic.drop(c)
			c.queue_free()
	if d[0] == "sports": car = Car.make(Color("b01020"), Color("16181b"), Color("6e1412"))
	else: car = Car.make_kind(d[0], Color("d06a12") if d[0] == "superbike" else Color.TRANSPARENT)
	car.crashed.connect(_crash.bind(car))
	world.add_child(car)
	car.global_transform = Transform3D(Basis(Vector3.UP, float(d[2])), Vector3(spot.x, Town.height(spot.x, spot.z) + 0.3, spot.z))
	car.reset_physics_interpolation()
	car.sensitivity = ui.settings["steering"]

## Out of whatever you are in, at once.
func _leave() -> void:
	if in_car and is_instance_valid(car):
		var p := car.unseat()
		if p: p.queue_free()
		car.set_driven(false)
	in_car = false
	player.visible = true
	player.active = true
	player.collision_layer = 4
	ui.pad.clear()

func _stand(at: Vector3, yaw: float) -> void:
	player.velocity = Vector3.ZERO
	player.want = Vector3.ZERO
	player.global_position = Vector3(at.x, Town.height(at.x, at.z) + 0.02, at.z)
	player.rotation.y = yaw
	player.reset_physics_interpolation()
	_yaw = yaw
	_pitch = -0.1
	_swing = 0
	_cam_pos = Vector3.ZERO

func _sit() -> void:
	in_car = true
	player.visible = false
	player.active = false
	player.collision_layer = 0
	player.global_position = Vector3(0, -40, 0)
	if car.driver == null: car.seat(Player.person(who))
	if car.rails: traffic.drop(car)
	car.set_driven(true)
	car.sensitivity = ui.settings["steering"]
	if not car.crashed.is_connected(_crash.bind(car)): car.crashed.connect(_crash.bind(car))
	ui.pad.clear()

func _fresh() -> void:
	hp = 100
	_hurt = 0
	Fx.clean()
	if player.down or player.body.limp: player.become(who)

func begin(m := 0, from := 0) -> void:
	_run += 1
	var it := _run
	get_tree().paused = false
	state = "load"
	await ui.fade(true, 0.3)
	if it != _run: return
	ui.close()
	ui.quiet()
	if Town.id != "accra":                     # the story is told there
		_leave()
		_clear_job()
		await _travel("accra", "Back to Accra")
		if it != _run: return
	mission = clampi(m, 0, Missions.ALL.size() - 1)
	var job: Dictionary = Missions.ALL[mission]
	from = clampi(from, 0, job["steps"].size() - 1)
	_leave()
	_clear_job()
	_fresh()
	if from == 0:
		used = 0
		dents = 0
	if job.has("arms"):
		for g: String in ["pistol", job["arms"]]: guns[g] = maxi(int(guns.get(g, 0)), 60)
	var st: Dictionary = job["steps"][from]["at_start"]
	_give_car(st["car"])
	if st.get("in", false): _sit()
	else: _stand(st["me"], atan2(st["car"][1].x - st["me"].x, st["car"][1].z - st["me"].z))
	if st.get("with", false): _set_passenger(true)
	if in_car: _yaw = car.rotation.y
	_people()
	take("fists")
	state = "play"
	_mouse(true)
	_apply_settings()
	ui.show_hud(true)
	if from == 0: ui.card(job["title"])
	_set_step(from)
	ui.fade(false, 0.5)

func free_play() -> void:
	_run += 1
	var it := _run
	get_tree().paused = false
	state = "load"
	await ui.fade(true, 0.3)
	if it != _run: return
	ui.close()
	ui.quiet()
	_leave()
	_clear_job()
	_fresh()
	mission = -1
	step = -1
	_give_car(_red())
	_stand(HOME, 0.6 + frame.basis.get_euler().y)
	_people()
	state = "play"
	_mouse(true)
	_apply_settings()
	_roam()
	ui.show_hud(true)
	ui.fade(false, 0.5)

func _roam() -> void:
	mission = -1
	step = -1
	_music("theme")
	_level()
	if Town.id == "accra" and next_mission() >= 0 and not is_instance_valid(kojo):
		kojo = Folk.spawn(Folk.look(["m-stocky", "4a2c1d", "0f0d0c", "2f5d7c", "3a3f45", "2a211c", {}]), "friend", JOB_AT + Vector3(1.0, 0, 0))
		kojo.rotation.y = -PI / 2
		kojo.begin_to("stay")
		world.add_child(kojo)

func pause() -> void:
	if state != "play": return
	state = "paused"
	ui.pad.clear()
	ui.pad.mode = "none"
	get_tree().paused = true
	_mouse(false)
	ui.paused(mission >= 0)

func _resume() -> void:
	get_tree().paused = false
	ui.close()
	ui.show_hud(true)
	if _ended:
		_ended = false
		_roam()
	state = "play"
	_mouse(true)
	ui.pad.clear()
	_apply_settings()

func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_PAUSED or what == NOTIFICATION_WM_GO_BACK_REQUEST or what == NOTIFICATION_APPLICATION_FOCUS_OUT and not bot:
		pause()

func me() -> Vector3:
	if state == "fly" and flight: return Vector3(flight.jet.global_position.x, 0, flight.jet.global_position.z)
	return car.global_position if in_car and is_instance_valid(car) else player.global_position

func moving() -> bool:
	return absf(car.speed) > 3 if in_car else player.velocity.length() > 1.2


# ---------------------------------------------------------------- the missions
func now() -> Dictionary:
	return Missions.ALL[mission]["steps"][step] if mission >= 0 and step >= 0 and step < Missions.ALL[mission]["steps"].size() else {}

func _doctor_body() -> Person:
	return Person.make("f-office", Color("5c3a24"), Color("120d0a"), Color("25405c"), Color("20242a"), Color("1a1512"), {"inner": Color("efe9dc")})

func _set_step(n: int) -> void:
	step = n
	_still = 0
	_far = 0
	var s := now()
	if s.has("say"): ui.say(_named(s["say"]), true)
	if s.has("time"): left = s["time"]
	elif s.has("keep_time"):
		if left < 0: left = s["keep_time"]
	else: left = -1
	for g: String in guns:
		if g != "fists" and s.has("ammo") and g in ["pistol", Missions.ALL[mission].get("arms", "")]: guns[g] = maxi(guns[g], s["ammo"])
	police.cap = 3 if s["do"] == "lose" else 5
	police.off = s["do"] in ["fight", "wreck", "chase", "race"]
	if police.off: police.reset()
	_music("battle" if s["do"] in ["fight", "wreck"] else ("chase" if s["do"] in ["chase", "race", "lose"] else "theme"))
	match s["do"]:
		"pickup":
			doctor = Folk.spawn(_doctor_body(), "friend", s["stand"])
			doctor.rotation.y = atan2(s["at"].x - s["stand"].x, 0)
			doctor.begin_to("stay")
			world.add_child(doctor)
		"fight": _bring(s)
		"take":
			item_at = _by_car(s["at"], 0 if not is_instance_valid(prey) or prey.to_local(me()).x > 0 else 1) if s.has("near_car") else s["at"]
			item = _make_item(s["item"])
			world.add_child(item)
			item.global_position = item_at + Vector3.UP * (Town.height(item_at.x, item_at.z) + 0.02)
		"lose":
			police.set_stars(s["stars"])
		"chase", "race":
			if is_instance_valid(prey) and prey != car: prey.queue_free()
			var race: bool = s["do"] == "race"
			prey = Car.make_kind("superbike", Color("1b1d20")) if race else Car.make_kind(s["car"], Color("2f6b45"))
			world.add_child(prey)
			var p: Vector3 = s["rival"] if race else s["from"]
			prey.global_transform = Transform3D(Basis(Vector3.UP, car.rotation.y), Vector3(p.x, 0.3, p.z))
			prey.reset_physics_interpolation()
			prey.seat(Folk.look(Folk.GANG[1] if not race else ["m-fade", "5c3a24", "0b0b0b", "d9c23a", "22252a", "e8e4da", {}]))
			if not race: prey.linear_velocity = prey.global_basis.z * 9
			legs = s["way"] if race else [7, 6, 3, 4, 1, 2, 5, 4]
			leg = 0
			prey_leg = 0
		"wreck":
			var v: Array = s["van"]
			prey = Car.make_kind(s["kind"], Color("20242a"))
			prey.hp = 130
			world.add_child(prey)
			prey.global_transform = Transform3D(Basis(Vector3.UP, float(v[1])), Vector3(v[0].x, 0.3, v[0].z))
			prey.reset_physics_interpolation()
			_bring(s)

func _named(l: Array) -> Array:
	return l.map(func(x: Array) -> Array: return [("Abena" if who == "abena" and x[0] == "Kwame" else x[0]), String(x[1]).replace("Kwame", "Abena") if who == "abena" else x[1]])

func _bring(s: Dictionary) -> void:
	foes.clear()
	var n := 0
	for f: Array in s["foes"]:
		var at: Vector3 = _by_car(f[0], n) if s.has("near_car") else f[0]
		var w := Folk.spawn(Folk.look(Folk.GANG[(n + step) % Folk.GANG.size()]), "thug", at)
		w.hp = f[2]
		w.pay = 20 + randi() % 5 * 10
		world.add_child(w)
		w.arm(f[1])
		w.angry = true
		if s["do"] == "wreck": w.begin_to("stay")
		else: w.begin_to("fight")
		var d := me() - w.global_position
		w.rotation.y = atan2(d.x, d.z)
		foes.append(w)
		n += 1

func _by_car(p: Vector3, n := 0) -> Vector3:
	if not is_instance_valid(prey): return p
	var a: Vector3 = prey.global_transform * [Vector3(1.8, 0, 0.3), Vector3(-1.8, 0, 0.3)][n % 2]
	return Vector3(a.x, 0, a.z)

func _make_item(k: String) -> Node3D:
	var n := Node3D.new()
	var m := MeshInstance3D.new()
	var b := BoxMesh.new()
	b.size = Vector3(0.34, 0.05, 0.25) if k == "folder" else Vector3(0.62, 0.34, 0.42)
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color("c89a4e") if k == "folder" else Color("3d4348")
	mat.metallic = 0.0 if k == "folder" else 0.7
	mat.roughness = 0.6 if k == "folder" else 0.35
	b.material = mat
	m.mesh = b
	m.position.y = b.size.y * 0.5 + 0.01
	n.add_child(m)
	if k != "folder":
		for x: float in [-0.2, 0.2]:
			var c := MeshInstance3D.new()
			var cb := BoxMesh.new()
			cb.size = Vector3(0.05, 0.36, 0.44)
			var cm := StandardMaterial3D.new()
			cm.albedo_color = Color("b9bcbc")
			cm.metallic = 0.9
			cm.roughness = 0.3
			cb.material = cm
			c.mesh = cb
			c.position = Vector3(x, 0.18, 0)
			n.add_child(c)
	return n

func target() -> Vector3:
	if mission < 0:
		if gps.size(): return gps["at"]
		if Town.id == "accra" and next_mission() >= 0: return JOB_AT
		var s := _next_sight()
		return s[1] if s.size() else Vector3.INF
	var s := now()
	if s.is_empty(): return Vector3.INF
	match s["do"]:
		"enter": return car.global_position
		"take": return item_at
		"race":
			var c := Town.crossing(legs[mini(leg, legs.size() - 1)])
			return Vector3(c.x, 0, c.y)
		"chase", "wreck":
			if s["do"] == "chase" or is_instance_valid(prey) and not prey.wrecked: return prey.global_position
		"fight":
			var best := Vector3.INF
			for f in foes:
				if is_instance_valid(f) and not f.dead and f.global_position.distance_to(me()) < best.distance_to(me()): best = f.global_position
			return best
		"lose": return Vector3.INF
	return s.get("at", Vector3.INF)

func _crash(f: float, _other: Node, which: Car) -> void:
	if not in_car or car != which or state != "play": return
	_shake = minf(0.35, f * 0.03)
	if f > 8: hurt((f - 7) * 1.4, Vector3.INF)
	if f > 4 and mission >= 0:
		dents += 1
		if passenger and not ui.talking():
			ui.say([["Dr. Owusu", ["Careful!", "I would like to arrive in one piece.", "My notes are on the floor now."][dents % 3]]])

## How often this very part went wrong: each time it gets a little gentler.
func mercy() -> int: return mini(_tries, 4) if mission >= 0 and _hard == Vector2i(mission, step) else 0

func fail(why: String, word := "Mission failed") -> void:
	if state != "play" or _over: return
	if mission >= 0:
		_tries = _tries + 1 if _hard == Vector2i(mission, step) else 1
		_hard = Vector2i(mission, step)
	_over = true
	_run += 1
	var it := _run
	busy = true
	if in_car:
		car.throttle = 0
		car.handbrake = true
	await get_tree().create_timer(1.7 if hp <= 0 else 0.7).timeout
	if it != _run: return
	state = "end"
	busy = false
	ui.quiet()
	ui.pad.clear()
	ui.pad.mode = "none"
	_mouse(false)
	Sound.play("ui-back")
	if mission < 0:
		await ui.fade(true, 0.5)
		if it != _run: return
		_leave()
		_clear_job()
		_fresh()
		cash = maxi(0, cash - 100)
		_save()
		_give_car(_red())
		_stand(HOME, 0.6 + frame.basis.get_euler().y)
		state = "play"
		_mouse(true)
		_roam()
		ui.fade(false, 0.6)
		ui.note(why)
	else: ui.failed(word, why)

func _pass() -> void:
	busy = true
	var it := _run
	var job: Dictionary = Missions.ALL[mission]
	left = -1
	ring.visible = false
	police.off = true
	ui.say(_named(job["end"]), true)
	if passenger:
		var out := car.global_transform * Vector3(-1.6, 0, 0.3)
		car.door("R", true)
		await get_tree().create_timer(0.5).timeout
		if it != _run: return
		_set_passenger(false)
		doctor = Folk.spawn(_doctor_body(), "friend", out)
		world.add_child(doctor)
		doctor.goal = Vector3(-13.4, 0, Missions.HOTEL.z)
		doctor.begin_to("go")
		car.door("R", false)
	var t := 0.0
	while ui.talking() and t < 14:
		await get_tree().process_frame
		if it != _run: return
		if not get_tree().paused: t += get_process_delta_time()
	if doctor: doctor.queue_free()
	doctor = null
	busy = false
	state = "end"
	_ended = true
	police.off = false
	ui.quiet()
	ui.pad.clear()
	ui.pad.mode = "none"
	_mouse(false)
	_music("theme")
	Sound.play("passed", -5)
	var par: Array = job["par"]
	var medal := "Gold" if used < par[0] and dents < 3 else ("Silver" if used < par[1] else "Bronze")
	var pay: int = job["pay"] + {"Gold": 200, "Silver": 100, "Bronze": 0}[medal]
	cash += pay
	var rank := ["Bronze", "Silver", "Gold"]
	if rank.find(medal) > rank.find(done.get(job["id"], "")): done[job["id"]] = medal
	var rows := [["Time", "%d:%02d" % [int(used) / 60, int(used) % 60]], ["Knocks", str(dents)], ["Pay", "₵%d" % pay]]
	if job.has("gun"):
		guns[job["gun"]] = maxi(int(guns.get(job["gun"], 0)), 90)
		rows.append(["New", Combat.GUNS[job["gun"]]["name"]])
	_save()
	var nx := next_mission()
	ui.passed(medal, rows, mission, nx)

func _next_step() -> void:
	if step + 1 >= Missions.ALL[mission]["steps"].size(): _pass()
	else: _set_step(step + 1)

func _parked(at: Vector3, r: float) -> bool:
	return in_car and Vector2(car.global_position.x - at.x, car.global_position.z - at.z).length() < r and absf(car.speed) < 1.6

func _mission(dt: float) -> void:
	ring.visible = false
	if mission < 0:
		_free(dt)
		return
	if busy or state != "play": return
	used += dt
	var s := now()
	if left >= 0:
		left -= dt
		if left <= 0:
			fail("The talk started without her, and the people with the money went home.", "Too late")
			return
	if is_instance_valid(car) and car.wrecked and (in_car or passenger or s["do"] in ["enter", "race"]):
		fail("The car is gone.")
		return
	match s["do"]:
		"enter":
			if in_car and car.kind == s.get("kind", "sports"): _next_step()
		"pickup":
			_show_ring(s["at"], 3)
			_still = _still + dt if _parked(s["at"], 6.5) else 0.0
			if _still > 0.25: _doctor_in()
		"drive":
			_show_ring(s["at"], 3)
			_still = _still + dt if _parked(s["at"], 6.5) else 0.0
			if _still > 0.25:
				if s.get("errand", false): _errand()
				elif s.has("drop"): _drop()
				else: _next_step()
		"reach":
			_show_ring(s["at"], minf(s["r"], 3))
			if me().distance_to(s["at"]) < s["r"]: _next_step()
		"fight":
			if s.has("guard") and me().distance_to(s["guard"]) > 60: _far += dt
			else: _far = 0
			if _far > 6: fail("You left the door, and they walked straight in.")
			elif foes.all(func(f: Variant) -> bool: return not is_instance_valid(f) or f.dead): 
				_still += dt
				if _still > 1.0: _next_step()
		"take":
			_show_ring(item_at, 0.9)
			if not in_car and player.global_position.distance_to(item_at) < 1.3:
				item.queue_free()
				item = null
				Sound.play("ui-go", -6)
				_next_step()
		"lose":
			if police.stars == 0: _next_step()
		"race": _race()
		"chase": _chase(dt)
		"wreck":
			if not is_instance_valid(prey) or prey.wrecked:
				_still += dt
				if _still > 1.5: _next_step()
			for f in foes:
				if is_instance_valid(f) and f.doing == "stay" and (f.global_position.distance_to(me()) < 34 and Town.clear(f.eyes(), me() + Vector3.UP) or prey.hp < 129):
					for g in foes:
						if is_instance_valid(g) and g.doing == "stay": g.begin_to("fight")
					break

func _race() -> void:
	var g := target()
	_show_ring(g, 7)
	if Vector2(g.x - me().x, g.z - me().z).length() < 9.5:
		leg += 1
		Sound.play("ui-tap", -4)
		if leg >= legs.size():
			if prey_leg >= legs.size(): fail("Ray got there first. He's laughing.", "Second place")
			else: _next_step()
			return
	if prey_leg >= legs.size() and leg < legs.size():
		fail("Ray got there first. He's laughing.", "Second place")

func _left_of(n: int, p: Vector3) -> float:
	var l := 0.0
	var at := Vector2(p.x, p.z)
	for i in range(n, legs.size()):
		l += at.distance_to(Town.crossing(legs[i]))
		at = Town.crossing(legs[i])
	return l

func _physics_process(dt: float) -> void:
	if state != "play" or not is_instance_valid(prey) or prey.driver == null or mission < 0: return
	var s := now()
	var race: bool = s.get("do", "") == "race"
	if not race and s.get("do", "") != "chase": return
	if prey_leg >= legs.size():
		if race:
			prey.throttle = 0
			prey.handbrake = true
			return
		prey_leg = 0
	var c := Town.crossing(legs[prey_leg])
	var here := Vector2(prey.global_position.x, prey.global_position.z)
	var d := here.distance_to(c)
	if d < 11:
		prey_leg += 1
		return
	# keep right, slow down for the corner
	var way := (c - here).normalized()
	var axis := Vector2(signf(way.x), 0) if absf(way.x) > absf(way.y) else Vector2(0, signf(way.y))
	var off := (3.4 if race else 3.8) if absf(c.x) < 1 and axis.x == 0 else 1.6
	var lane := c + Vector2(-axis.y, axis.x) * off
	var aim := lane - axis * maxf(0, (lane - here).dot(axis) - 13)
	var want := 18.8 - mercy() * 0.7 if race else 17.0
	if race: want = clampf(want + (_left_of(prey_leg, prey.global_position) - _left_of(leg, me())) * (0.07 + 0.04 * mercy()), 12.0 - 1.5 * mercy(), 23.0 - mercy())
	elif prey.global_position.distance_to(me()) > 55: want = 11.5
	want = minf(want, 8.0 + maxf(0, d - 14) * 0.45)
	var r := traffic.room(prey, 24.0)
	if r[1] != null and r[1] != car and float(r[0]) < 14:             # round whatever is in the way
		aim += Vector2(axis.y, -axis.x) * 3.4 * clampf((14 - float(r[0])) / 8, 0, 1)
		want = minf(want, 10.0)
	prey.handbrake = false
	prey.head_for(Vector3(aim.x, 0, aim.y), want, dt)

func _chase(dt: float) -> void:
	var far := prey.global_position.distance_to(me())
	if in_car and far < 7.5 and car.throttle > 0.2 and prey.driver: prey.hp -= 3.5 * dt      # leaning on it wears it down as well
	_far = _far + dt if far > 120 else 0.0
	if _far > 6: fail("They got away with the lens.")
	ui.boss("Their car", clampf((prey.hp - 40) / 60.0, 0, 1))
	if prey.hp <= 40:
		ui.boss("", 0)
		prey.hp = maxf(prey.hp, 30)
		prey.throttle = 0
		prey.handbrake = true
		if absf(prey.speed) < 1.0:
			var p := prey.unseat()
			if p: p.queue_free()
			_next_step()

func _doctor_in() -> void:
	busy = true
	var it := _run
	var side := "R" if car.to_local(doctor.global_position).x < 0 else "L"
	car.handbrake = true
	car.door(side, true)
	doctor.goal = car.global_transform * Vector3(-1.4 if side == "R" else 1.4, 0, 0.3)
	doctor.begin_to("go")
	var t := 0.0
	while doctor.doing == "go" and t < 5:
		await get_tree().process_frame
		if it != _run: return
		if not get_tree().paused: t += get_process_delta_time()
	doctor.queue_free()
	doctor = null
	_set_passenger(true)
	car.door(side, false)
	await get_tree().create_timer(0.4, false).timeout
	if it != _run: return
	busy = false
	_next_step()

## She gets out and walks to the wall of the house.
func _drop() -> void:
	busy = true
	var it := _run
	car.handbrake = true
	car.door("R", true)
	await get_tree().create_timer(0.8, false).timeout
	if it != _run: return
	_set_passenger(false)
	var at := car.global_transform * Vector3(-1.5, 0, 0.2)
	doctor = Folk.spawn(_doctor_body(), "friend", Vector3(at.x, Town.height(at.x, at.z), at.z))
	world.add_child(doctor)
	doctor.goal = at - car.global_basis.x * 2.2
	doctor.begin_to("go")
	await get_tree().create_timer(0.7, false).timeout
	if it != _run: return
	car.door("R", false)
	busy = false
	_next_step()

func _errand() -> void:
	busy = true
	var it := _run
	car.door("R", true)
	await get_tree().create_timer(1.1, false).timeout
	if it != _run: return
	car.door("R", false)
	busy = false
	_next_step()


# ---------------------------------------------------------------- getting in and out
func _nearest_car() -> Car:
	var best: Car = null
	var near := 3.6
	for c in Car.all:
		if c.wrecked or c == prey and c.driver: continue
		var l := c.global_transform.affine_inverse() * player.global_position
		var sz: Vector3 = c.spec["size"]
		var d := Vector2(maxf(0, absf(l.x) - sz.x * 0.5), maxf(0, absf(l.z) - sz.z * 0.5)).length()
		if d < near and d < 2.2 and absf(c.speed) < 7:
			near = d
			best = c
	return best

func use() -> void:
	if state != "play" or busy or player.down: return
	if in_car:
		if absf(car.speed) > 4 and car.burning <= 0: ui.note("Slow down first")
		elif passenger: ui.say([["Dr. Owusu", "Where are you going? We're not there yet."]], true)
		else: _get_out()
		return
	if mission < 0 and player.global_position.distance_to(SHOP_AT) < 2.6 and police.stars == 0:
		_shop()
		return
	if _at_desk():
		if police.stars > 0: ui.note("Lose the police first")
		else: _departures()
		return
	var c := _nearest_car()
	if c:
		_get_in(c)
		return
	for w in Folk.all:
		if not w.dead and w.doing != "down" and w.role != "thug" and w.global_position.distance_to(player.global_position) < 2.4:
			w.greet()
			return

func _get_in(c: Car) -> void:
	busy = true
	var it := _run
	var taken := c.driver != null
	traffic.drop(c)
	c.throttle = 0
	c.handbrake = true
	var out := 1.0 if c.to_local(player.global_position).x > 0 or taken else -1.0
	var side := "L" if out > 0 else "R"
	player.want = Vector3.ZERO
	player.active = false
	player.aim = false
	player.body.hands.aiming = false
	var to := c.global_transform * Vector3(out * ((c.spec["size"] as Vector3).x * 0.5 + 0.42), 0, (c.spec["seat"] as Vector3).z)
	var from := player.global_position
	to.y = from.y
	var d := to - from
	player.rotation.y = atan2(d.x, d.z)
	player.body.move_at(2.4)
	var t := create_tween()
	t.tween_property(player, "global_position", to, clampf(d.length() / 2.6, 0.12, 1.2))
	c.door(side, true)
	await t.finished
	if it != _run or not is_instance_valid(c): return
	var face := c.global_basis.x * -out
	player.rotation.y = atan2(face.x, face.z)
	if taken and c.driver:
		player.body.act("cross", 1.0, 0.1, 0.8)
		await get_tree().create_timer(0.28, false).timeout
		if it != _run: return
		_pull_out(c)
	else: player.body.play("idle", 0.15)
	await get_tree().create_timer(0.3, false).timeout
	if it != _run or not is_instance_valid(c): return
	if c.wrecked:
		busy = false
		player.active = true
		return
	car = c
	_sit()
	car.door(side, false)
	await get_tree().create_timer(0.35, false).timeout
	if it != _run: return
	if not taken: Sound.at("car-start", car.global_position, -4)
	busy = false
	_swing = 0

## The driver lands on the road, and is not happy about it.
func _pull_out(c: Car) -> void:
	var p := c.unseat()
	var cop: bool = c.beacon or c.kind == "interceptor"
	var w := Folk.spawn(p, "cop" if cop else "civ", c.global_transform * Vector3(1.5, 0, (c.spec["seat"] as Vector3).z))
	p.transform = Transform3D.IDENTITY
	p.play("idle", 0)
	w.rotation.y = c.global_rotation.y
	world.add_child(w)
	c.siren(false)
	var near := INF
	for l: PackedVector3Array in Town.walks:
		if l[0].distance_to(w.global_position) < near:
			near = l[0].distance_to(w.global_position)
			w.path = l
	w.hurt(4, Vector3.ZERO, w.global_position + Vector3.UP, false, true)
	w.angry = w.nerve > 0.5 or cop
	w.knock(c.global_basis.x * 3.2 + Vector3.UP * 0.6, w.global_position + Vector3.UP * 1.2)
	w._away = player.global_position
	police.crime(w.global_position, 1, true)
	ui.say([["Officer" if cop else "Driver", ["Hey! That's my car!", "Thief! Somebody stop them!", "What are you doing? Get off me!"][randi() % 3]]], true)

func _get_out() -> void:
	busy = true
	var it := _run
	car.throttle = 0
	car.handbrake = true
	car.door("L", true)
	await get_tree().create_timer(0.35, false).timeout
	if it != _run: return
	_step_out()
	busy = false

func _step_out() -> void:
	var c := car
	var half: float = (c.spec["size"] as Vector3).x * 0.5 + 0.55
	var z: float = (c.spec["seat"] as Vector3).z
	var way := 1.0
	var q := PhysicsRayQueryParameters3D.create(c.global_position + Vector3.UP, c.global_transform * Vector3(half + 0.5, 1, z), 1)
	if get_world_3d().direct_space_state.intersect_ray(q): way = -1.0
	var spot := c.global_transform * Vector3(way * half, 0, z)
	var yaw := c.global_rotation.y
	_leave()
	c.handbrake = true
	_stand(spot, yaw)
	c.door("L", false)


# ---------------------------------------------------------------- fighting
func take(g: String) -> void:
	gun = g
	_reload = 0
	player.body.hold("" if g == "fists" else g)
	player.body.weapon = g
	if g != "fists":
		if not clip.has(g): clip[g] = mini(Combat.GUNS[g]["clip"], guns.get(g, 0))
		if state == "play": Sound.play(Combat.GUNS[g]["ready"], -8)
	_raised = 0

func swap(way := 1) -> void:
	if state != "play" or busy: return
	var i := Combat.ORDER.find(gun)
	for k in Combat.ORDER.size():
		i = posmod(i + way, Combat.ORDER.size())
		if guns.has(Combat.ORDER[i]): break
	take(Combat.ORDER[i])

func _shots_left() -> int: return int(guns.get(gun, 0))

func reload() -> void:
	if gun == "fists" or _reload > 0 or clip[gun] >= Combat.GUNS[gun]["clip"] or _shots_left() <= clip[gun]: return
	_reload = Combat.GUNS[gun]["reload"]
	Sound.play(Combat.GUNS[gun]["ready"], -4)

## The person you most likely mean, a little off from where you look.
func _mark(from: Vector3, look: Vector3, wide: float, far: float) -> Folk:
	var best: Folk = null
	var score := 1.0
	for w in Folk.all:
		if w.dead or w.doing == "down" or w.role == "friend": continue
		var to := w.global_position + Vector3.UP * 1.2 - from
		var d := to.length()
		if d > far or d < 0.3: continue
		var foe := w.role == "thug" or w.angry or w.role == "cop" and police.stars > 0
		var a := look.angle_to(to)
		var lim := wide if foe else minf(wide, 0.09)
		if a > lim: continue
		var s := a / lim * 0.6 + d / far * 0.4 + (0.0 if foe else 0.5)
		if s < score and Town.clear(from, w.global_position + Vector3.UP * 1.3):
			score = s
			best = w
	return best

func _fight(dt: float) -> void:
	_next_shot -= dt
	_raised -= dt
	var pad := ui.pad
	var held: bool = pad.fire or not pad.touch and Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT) and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED
	if bot: held = bot_fire
	var tap := held and not _was_fire
	_was_fire = held
	if _reload > 0:
		_reload -= dt
		if _reload <= 0: clip[gun] = mini(Combat.GUNS[gun]["clip"], _shots_left())
	if gun == "fists":
		player.aim = false
		_aimed = Vector3.INF
		if held and not in_car and not busy and not player.down: punch("")
		return
	var g: Dictionary = Combat.GUNS[gun]
	var aiming: bool = pad.aim or not pad.touch and Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT)
	if held or aiming: _raised = 1.3
	# a short tap still counts when the gun has to come up first
	_wish = 0.8 if tap else _wish - dt
	if in_car:
		if car.bike or gun in ["pistol", "smg"]: 
			if held and (tap or g["auto"]) and _next_shot <= 0 and _reload <= 0: _car_shot(g)
		return
	player.aim = _raised > 0 and not busy and not player.down
	_aimed = Vector3.INF
	if not player.aim: return
	var f := -cam.global_basis.z
	var foe := _mark(cam.global_position, f, 0.24 if pad.touch or bot else 0.07, 48)
	var at: Vector3
	if foe: at = foe.global_position + Vector3.UP * (1.28 if foe.doing != "cower" else 0.7)
	else:
		var a := cam.global_position + f * 3.0
		var q := PhysicsRayQueryParameters3D.create(a, a + f * 90, 1 | 2)
		var hit := get_world_3d().direct_space_state.intersect_ray(q)
		at = hit["position"] if hit else a + f * 90
	_aimed = at
	var chest := player.global_position + Vector3.UP * 1.47
	var d := at - chest
	player.aim_yaw = atan2(d.x, d.z)
	player.aim_pitch = atan2(d.y, Vector2(d.x, d.z).length())
	if (_wish > 0 or held and g["auto"]) and _next_shot <= 0 and _reload <= 0 and absf(angle_difference(player.rotation.y, player.aim_yaw)) < 0.35 and player.body.hands._aim > 0.8:
		if clip.get(gun, 0) <= 0:
			_empty()
			return
		_wish = 0
		_spend(g)
		var m := player.body.muzzle()
		if not Town.clear(chest, m): m = chest
		player.body.hands.kick = g["kick"]
		_pitch += 0.006 * g["kick"]
		_yaw += randf_range(-0.004, 0.004) * g["kick"]
		Combat.fire(m, (at - m).normalized(), gun, null, null)

var bot_fire := false
var _wish := 0.0

func _empty() -> void:
	if _shots_left() > 0: reload()
	else:
		ui.note("No bullets left")
		take("fists")

func _spend(g: Dictionary) -> void:
	_next_shot = g["gap"]
	clip[gun] -= 1
	guns[gun] -= 1
	_shake = maxf(_shake, 0.03 * float(g["kick"]))

func _car_shot(g: Dictionary) -> void:
	if clip.get(gun, 0) <= 0:
		_empty()
		return
	var from := car.global_transform * ((car.spec["seat"] as Vector3) + Vector3(0.75 if not car.bike else 0.3, 0.75, 0.5))
	var f := -cam.global_basis.z
	var foe := _mark(from, f, 0.7, 45)
	var at := from + f * 60
	if foe: at = foe.global_position + Vector3.UP * 1.2
	elif is_instance_valid(prey) and prey != car and prey.global_position.distance_to(from) < 50 and f.angle_to(prey.global_position - from) < 0.7: at = prey.global_position + Vector3.UP * 0.8
	_spend(g)
	Combat.fire(from, (at - from).normalized(), gun, null, car, 0.012)

func punch(what := "") -> void:
	if state != "play" or in_car or busy or player.down or player.body.acting() and _next_shot > 0: return
	if gun != "fists" and what == "": return
	var foe: Folk = null
	var near := 2.3
	for w in Folk.all:
		if w.dead or w.doing == "down" or w.role == "friend": continue
		var d := w.global_position - player.global_position
		if d.length() < near and d.normalized().dot(Basis(Vector3.UP, _yaw).z) > -0.2:
			near = d.length()
			foe = w
	if foe:
		var d := foe.global_position - player.global_position
		player.rotation.y = atan2(d.x, d.z)
	else: player.rotation.y = _yaw
	if what == "":
		what = ["jab", "cross", "jab", "hook"][_combo % 4]
		_combo += 1
	player.body.hands.fist = 1.0
	_raised = 4.0
	_next_shot = player.body.act(what, 1.15 if what != "kick" else 1.3, 0.07, 0.85)
	var it := _run
	await get_tree().create_timer(0.24 if what != "kick" else 0.4, false).timeout
	if it != _run or player.down or not is_instance_valid(foe) or foe.dead: return
	var d := foe.global_position - player.global_position
	if d.length() > 1.75: return
	var hard := what in ["hook", "kick"]
	foe.hurt({"jab": 13.0, "cross": 17.0, "hook": 24.0, "kick": 26.0}[what], d.normalized() * (4.2 if hard and randf() < 0.6 else 1.0), foe.global_position + Vector3.UP * (1.4 if what != "kick" else 1.0), true, true)
	Folk.alarm(foe.global_position, 14, 1)
	_shake = 0.05

## You are hit. `from` is where it came from.
func hurt(n: float, from: Vector3, fist := false) -> void:
	if state != "play" or hp <= 0 or _over: return
	if armour > 0 and from != Vector3.INF:
		var a := minf(armour, n * 0.7)
		armour -= a
		n -= a
	hp -= n
	_hurt = 5.0
	ui.pain(clampf(n / 25.0, 0.25, 1.0))
	if not in_car:
		var at := player.global_position + Vector3.UP * 1.25
		if fist: Sound.at("body-fall-%d" % (1 + randi() % 3), at, -5, 1.5)
		elif from != Vector3.INF:
			Sound.at("shot-body-%d" % (1 + randi() % 6), at, 0)
			Fx.blood(at, (at - from).normalized())
	if randf() < 0.5: Sound.at("pain-woman-%d" % (1 + randi() % 4) if who == "abena" else "pain-man-%d" % (1 + randi() % 6), me() + Vector3.UP, -3)
	if hp <= 0: _die(from)

func _die(from: Vector3) -> void:
	hp = 0
	var push := (me() - from).normalized() * 2.0 if from != Vector3.INF else Vector3.UP
	if not in_car:
		player.down = true
		player.collision_layer = 0
		player.body.fall(push + Vector3.UP * 0.4)
		Sound.at("death-woman-1" if who == "abena" else "death-man-1", me() + Vector3.UP, 0)
	ui.big("Wasted")
	fail("The hospital sent a bill for ₵100." if mission < 0 else "You didn't make it.", "Wasted")

func blast(at: Vector3) -> void:
	var d := me().distance_to(at)
	_shake = maxf(_shake, clampf(0.5 - d * 0.012, 0, 0.45))
	if in_car and car.wrecked:
		hurt(400, Vector3.INF)
	elif d < 7: hurt(110 * (1 - d / 8), at)

func ran_over(w: Folk) -> void:
	_shake = maxf(_shake, 0.12)
	if mission >= 0: dents += 1
	police.crime(w.global_position, 1, true)

func fell(w: Folk, by_you: bool) -> void:
	if w.weapon != "fists" and by_you:
		var g := w.weapon
		var extra: int = {"pistol": 15, "smg": 30, "shotgun": 8, "rifle": 30}[g]
		guns[g] = int(guns.get(g, 0)) + extra
		clip.get_or_add(g, mini(Combat.GUNS[g]["clip"], guns[g]))
		ui.note("+%d %s bullets" % [extra, Combat.GUNS[g]["name"]])
	if w.pay > 0 and by_you: cash += w.pay

func _busted() -> void:
	if state != "play" or _over: return
	ui.big("Busted")
	player.want = Vector3.ZERO
	fail("The police kept ₵100 and let you go." if mission < 0 else "The police took you away.", "Busted")


# ---------------------------------------------------------------- the shop
func _shop() -> void:
	state = "paused"
	ui.pad.clear()
	ui.pad.mode = "none"
	get_tree().paused = true
	_mouse(false)
	ui.shop(_goods(), cash)

func _goods() -> Array:
	var l := [["food", "Rice and chicken", "Full health", 20], ["armour", "Armoured vest", "Takes most of a shot", 250]]
	for g: String in ["pistol", "smg", "shotgun", "rifle"]:
		var d: Dictionary = Combat.GUNS[g]
		if guns.has(g): l.append([g, "%s bullets" % d["name"], "%d for the %s" % [d["clip"] * 3, d["name"].to_lower() if g != "smg" else "SMG"], d["ammo"]])
		else: l.append([g, d["name"], "With %d bullets" % (int(d["clip"]) * 3), maxi(d["price"], 300)])
	return l

func _buy(k: String, price: int) -> void:
	if cash < price: return
	cash -= price
	match k:
		"food": hp = 100
		"armour": armour = 100
		_: 
			guns[k] = int(guns.get(k, 0)) + int(Combat.GUNS[k]["clip"]) * 3
			clip.get_or_add(k, Combat.GUNS[k]["clip"])
	_save()
	ui.shop(_goods(), cash)


# ---------------------------------------------------------------- every frame
func _horn() -> void:
	if not in_car: return
	if car.kind == "interceptor": car.siren(not car.beacon)
	else: Sound.at("horn-1", car.global_position)

func _unhandled_input(e: InputEvent) -> void:
	if state == "fly" and is_instance_valid(flight):
		if e is InputEventScreenDrag or e is InputEventMouseMotion and e.button_mask & MOUSE_BUTTON_MASK_LEFT and e.device != InputEvent.DEVICE_ID_EMULATION:
			flight.look(Vector2(-e.relative.x, e.relative.y) * 0.004)
		return
	if e is InputEventMouseButton and e.pressed and state == "play" and not ui.pad.touch:
		if e.button_index == MOUSE_BUTTON_WHEEL_UP: swap(-1)
		elif e.button_index == MOUSE_BUTTON_WHEEL_DOWN: swap(1)
		return
	if not e is InputEventKey or not e.is_pressed() or e.is_echo(): return
	match (e as InputEventKey).physical_keycode:
		KEY_E, KEY_F, KEY_ENTER: use()
		KEY_H: _horn()
		KEY_Q: swap()
		KEY_R: reload()
		KEY_K: punch("kick")
		KEY_ESCAPE, KEY_P:
			if state == "play": pause()
			elif state == "paused": _resume()

func _key(a: Key, b: Key) -> float:
	return 1.0 if Input.is_physical_key_pressed(a) or Input.is_physical_key_pressed(b) else 0.0

var _tidy := 0.0
var _more_cars := 0.0
var _day: Node3D
var _tries := 0
var _hard := Vector2i(-1, -1)
var _warned := false

func _process(dt: float) -> void:
	if cam == null or player == null or state == "load" or get_tree().paused: return
	if state == "title":
		var t := Time.get_ticks_msec() * 0.00007
		cam.fov = 44
		cam.look_at_from_position(frame * Vector3(-3.7 + sin(t) * 0.8, 1.45, 10.6), frame * Vector3(-4.0, 1.35, 0))
		return
	if state == "fly":
		_fly_frame(dt)
		return
	if state == "play":
		if in_car and not is_instance_valid(car): _leave()
		_controls(dt)
		_fight(dt)
		_mission(dt)
		_signs()
		_hurt -= dt
		if hp > 0 and _hurt < 0 and hp < 60: hp = minf(60, hp + 5 * dt)
		if mission < 0: _music("chase" if police.stars >= 2 else "theme")
		_more_cars -= dt
		if _more_cars < 0:                     # one at a time, so nothing stutters
			_more_cars = 0.6 if mission < 0 else 6.0
			traffic.keep(CARS if mission < 0 else CARS - 2, cam)
		_tidy -= dt
		if _tidy < 0:
			_tidy = 6
			_people(true)
			_clean_up()
		if in_car and car.burning > 0 and _tidy > 0 and not _warned:
			_warned = true
			ui.note("The car is on fire! Get out!")
		elif not in_car: _warned = false
		if in_car and car.wrecked and hp > 0: hurt(400, Vector3.INF)
		if not in_car and not player.down: _run_down()
		_water()
		_ambience(dt)
	_camera(dt)

## Cars left far behind disappear, and new ones join the traffic.
func _clean_up() -> void:
	for c: Car in Car.all.duplicate():
		if c == car or c == prey or _scenery.has(c) or c.driver or police.units.has(c) or traffic.trip_of(c): continue
		if c.global_position.distance_to(me()) > 70 and not cam.is_position_in_frustum(c.global_position): c.queue_free()

## A car that hits you on foot.
func _run_down() -> void:
	for c in Car.all:
		var v := c.global_basis.z * c.speed
		if absf(c.speed) < 5: continue
		var l := c.global_transform.affine_inverse() * player.global_position
		var sz: Vector3 = c.spec["size"]
		if absf(l.x) < sz.x * 0.5 + 0.3 and absf(l.z) < sz.z * 0.5 + 0.4 and _hurt < 4.4:
			hurt(c.speed * c.speed * 0.35, c.global_position, true)
			player.velocity = v * 0.7 + Vector3.UP * 3
			return

func _controls(dt: float) -> void:
	var pad := ui.pad
	pad.mode = "none" if busy and not in_car or player.down or _over else ("car" if in_car else "foot")
	var words := ""
	if in_car: words = "Out"
	elif not busy:
		if mission < 0 and player.global_position.distance_to(SHOP_AT) < 2.6: words = "Shop"
		elif _at_desk(): words = "Book"
		else:
			var c := _nearest_car()
			if c: words = ("Get on" if c.bike else "Get in") if c.driver == null else "Take"
			else:
				for w in Folk.all:
					if not w.dead and w.role != "thug" and w.doing in ["walk", "talk", "stay"] and w.global_position.distance_to(player.global_position) < 2.0: words = "Talk"
	pad.use_text = words
	pad.gun = gun
	pad.armed_car = in_car and gun in ["pistol", "smg"]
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
		if busy or _over:
			car.throttle = 0
			car.steer = 0
			car.handbrake = true
		elif bot: car.handbrake = false
		else:
			car.steer = clampf(x + signf(pad.wheel) * pow(absf(pad.wheel), 1.25), -1, 1)
			car.throttle = clampf(y + float(pad.gas) - float(pad.brake), -1, 1)
			car.handbrake = pad.hand or Input.is_physical_key_pressed(KEY_SPACE)
	else:
		var slow := 0.6 if player.aim else 1.0
		_yaw -= lk.x * 0.0046 * slow
		_pitch = clampf(_pitch - lk.y * 0.0034 * slow, -0.9, 0.45)
		if player.down or _over: player.want = Vector3.ZERO
		elif not bot:
			var v := Vector2(x, y) * (1.0 if Input.is_physical_key_pressed(KEY_SHIFT) or not Input.is_physical_key_pressed(KEY_CTRL) else 0.5)
			if pad.stick != Vector2.ZERO: v = Vector2(pad.stick.x, -pad.stick.y)
			var f := Basis(Vector3.UP, _yaw)
			player.want = (f.z * v.y - f.x * v.x).limit_length(1.0)
			player.running = pad.run or Input.is_physical_key_pressed(KEY_SHIFT)
		if gun == "fists" and _raised < 0: player.body.hands.fist = 0.0

func _signs() -> void:
	var at := me()
	var g := target()
	var fwd := car.global_basis.z if in_car else Basis(Vector3.UP, _yaw).z
	var facing := atan2(fwd.x, fwd.z)
	var words: String = now().get("sign", "")
	if mission < 0:
		words = gps.get("name", "")
		if words == "" and Town.id == "accra" and next_mission() >= 0: words = "Kojo has a job"
		elif words == "" and _next_sight().size(): words = _next_sight()[0]
	ui.sign_look(mission < 0 and words == "Airport")
	var needs: bool = mission >= 0 and not in_car and now()["do"] in ["pickup", "drive"]
	if needs:
		words = "Get in a car" if passenger == null else "Get back in the car"
		g = car.global_position if is_instance_valid(car) and not car.wrecked else Vector3.INF
	ui.vitals(hp, armour, cash, Combat.GUNS[gun]["name"], clip.get(gun, 0), _shots_left() - int(clip.get(gun, 0)) if gun != "fists" else -1, _reload > 0)
	if g == Vector3.INF:
		ui.guide(words, -1, 0)
		ui.map(Vector2(at.x, at.z), facing, PackedVector2Array(), Vector2.INF)
	else:
		var r := Town.route(at, g) if in_car else PackedVector2Array([Vector2(at.x, at.z), Vector2(g.x, g.z)])
		var l := 0.0
		for i in r.size() - 1: l += r[i].distance_to(r[i + 1])
		var to := r[1] - r[0]
		ui.guide(words, l, -angle_difference(facing, atan2(to.x, to.y)))
		ui.map(Vector2(at.x, at.z), facing, r, Vector2(g.x, g.z))
	var dots: Array = []
	for w in Folk.all:
		if w.dead: continue
		if w.role == "thug" or w.angry: dots.append([Vector2(w.global_position.x, w.global_position.z), Color("ff4030")])
		elif w.role == "cop" and police.stars > 0: dots.append([Vector2(w.global_position.x, w.global_position.z), Color("3f8cff")])
	for c in police.units:
		if is_instance_valid(c): dots.append([Vector2(c.global_position.x, c.global_position.z), Color("3f8cff")])
	if mission < 0: dots.append([Vector2(SHOP_AT.x, SHOP_AT.z), Color("5fb2e6")])
	ui.dots(dots)
	ui.speed(car.speed * 3.6 if in_car else 0.0, in_car)
	ui.clock(left)
	ui.sight(player.aim, _aimed, cam)
	if now().get("do", "") != "chase": ui.boss("", 0)
	if now().get("do", "") == "race": ui.boss("First" if _left_of(leg, at) <= _left_of(prey_leg, prey.global_position) else "Second", -1)

func _camera(dt: float) -> void:
	var look: Vector3
	var want: Vector3
	var fov := 62.0
	if in_car and is_instance_valid(car):
		var t := car.get_global_transform_interpolated()
		var f := t.basis.z
		var v := car.linear_velocity
		var yaw := atan2(f.x, f.z)
		if v.length() > 4 and car.speed > 0:       # look a little into a slide
			yaw += clampf(angle_difference(yaw, atan2(v.x, v.z)), -0.5, 0.5) * 0.35
		_yaw = lerp_angle(_yaw, yaw, 1 - exp(-9 * dt))
		var b := Basis(Vector3.UP, _yaw + _swing) * Basis(Vector3.RIGHT, -_pitch * 0.9 + 0.05)
		var sz: Vector3 = car.spec["size"]
		look = t.origin + Vector3.UP * (1.05 if sz.y < 1.5 and not car.bike else sz.y * 0.5 + (0.75 if not car.bike else 0.9))
		var back := (3.1 if not car.bike else 2.6) + sz.z * 0.52 + minf(absf(car.speed) * 0.035, 1.2)
		want = look - b.z * back + Vector3.UP * 0.45
		fov = 60 + minf(absf(car.speed) * 0.5, 16)
	else:
		var p := player.get_global_transform_interpolated().origin
		if player.down: p = player.body.lies_at() - Vector3.UP * 0.6
		var b := Basis(Vector3.UP, _yaw) * Basis(Vector3.RIGHT, -_pitch)
		var head := p + Vector3.UP * 1.55
		look = head - b.x * (0.38 if not player.aim else 0.52)
		var side := get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(head, head + (look - head) * 1.6, 1))
		if side: look = head + (look - head) * clampf(head.distance_to(side["position"]) / 0.55 - 0.45, 0, 1)
		want = look - b.z * (2.9 if not player.aim else 1.75)
		if player.aim: fov = 52
	var q := PhysicsRayQueryParameters3D.create(look, want, 1)
	var hit := get_world_3d().direct_space_state.intersect_ray(q)
	if hit: want = look + (want - look).normalized() * maxf(0.25, look.distance_to(hit["position"]) - 0.22)
	want.y = maxf(want.y, Town.height(want.x, want.z) + 0.3)
	var arm := want - look
	if _cam_pos == Vector3.ZERO: _cam_pos = arm
	_cam_pos = _cam_pos.lerp(arm, 1 - exp(-(16.0 if arm.length() > _cam_pos.length() else 40.0) * dt))
	_shake = maxf(0, _shake - dt * 0.7)
	cam.fov = lerpf(cam.fov, fov, 1 - exp(-(4 if in_car else 12) * dt))
	cam.look_at_from_position(look + _cam_pos + Vector3(randf() - 0.5, randf() - 0.5, randf() - 0.5) * _shake * 0.4, look + _cam_pos.normalized() * -2.0)


# ---------------------------------------------------------------- places and flights
var _beds := {}

func _red() -> Array:
	var at := frame * Vector3(-1.9, 0, 0)
	return ["sports", at, frame.basis.get_euler().y + (PI if not Town.left else 0.0)]

## Loads a place without stopping the picture, and puts it under your feet.
func _open_place(id: String) -> void:
	var job := WorkerThreadPool.add_task(Places.unpack.bind(id))
	while not WorkerThreadPool.is_task_completed(job): await get_tree().process_frame
	WorkerThreadPool.wait_for_task_completion(job)
	var file := "user://place-%d.scn" % OS.get_process_id()
	ResourceLoader.load_threaded_request(file, "", false, ResourceLoader.CACHE_MODE_REPLACE)
	while ResourceLoader.load_threaded_get_status(file) == ResourceLoader.THREAD_LOAD_IN_PROGRESS: await get_tree().process_frame
	ground = Node3D.new()
	ground.name = "Ground"
	var town: Node = (ResourceLoader.load_threaded_get(file) as PackedScene).instantiate()
	DirAccess.remove_absolute(file)
	Town.open(town)
	ground.add_child(town)
	var day: Node3D = load("res://scripts/daylight.gd").new()
	day.place = id
	ground.add_child(day)
	if is_instance_valid(_day):
		world.remove_child(_day)
		_day.queue_free()
	_day = day
	world.add_child(ground)
	frame = Town.home()
	HOME = frame * Vector3(1.4, 0, -7)
	if id != "accra":
		await get_tree().physics_frame
		await get_tree().physics_frame
		HOME = _roomy(HOME)
	SHOP_AT = frame * Vector3(3.1 if id == "accra" else 2.6, 0, -36 if id == "accra" else -19)
	gps = {}

## The nearest spot along the pavement with nothing between the camera and your back.
func _roomy(p: Vector3) -> Vector3:
	var ball := SphereShape3D.new()
	ball.radius = 0.55
	var q := PhysicsShapeQueryParameters3D.new()
	q.shape = ball
	q.collision_mask = 0xffffffff
	var b := Basis(Vector3.UP, 0.6 + frame.basis.get_euler().y)          # as the camera stands at the start
	for easy: float in [1.0, 0.6]:
		for k in 40:
			var at := p + frame.basis.z * 0.6 * (k / 2 + k % 2) * (1 if k % 2 else -1)
			var free := true
			for r: Array in [[0.0, 0.0, 0.45], [0.38, 0.9, 0.6], [0.38, 1.7, 0.75], [0.38, 2.5, 1.1], [0.38, 3.1, 0.9]]:
				var c: Vector3 = at - b.x * r[0] - b.z * r[1]
				ball.radius = r[2] * easy if r[1] > 0 else 0.4
				q.transform.origin = Vector3(c.x, Town.height(c.x, c.z) + (0.95 if r[1] < 2 else 1.4), c.z)
				if not world.get_world_3d().direct_space_state.intersect_shape(q, 1).is_empty():
					free = false
					break
			if free: return at
	return p

func _close_place() -> void:
	traffic.clear()
	police.reset()
	for w: Folk in Folk.all.duplicate(): w.queue_free()
	for c: Car in Car.all.duplicate(): c.queue_free()
	_scenery.clear()
	car = null
	prey = null
	Fx.clean()
	if is_instance_valid(ground):
		if is_instance_valid(_day):              # the sky stays until the next place brings its own
			ground.remove_child(_day)
			world.add_child(_day)
		world.remove_child(ground)
		ground.queue_free()
	ground = null
	for i in 3: await get_tree().process_frame

## Cars left at the kerb here and there.
func _park() -> void:
	if Town.id == "accra":
		for p: Array in [[Vector3(-6.9, 0.35, -36), 0.0, "e8e6df", "202226", "2a2d31"], [Vector3(6.9, 0.35, -78), PI, "1d3f66", "15171a", "b9b2a4"]]:
			var c := Car.make(Color(p[2]), Color(p[3]), Color(p[4]))
			_stand_car(c, p[0], p[1])
		for p: Array in [["okada", Vector3(7.2, 0.3, 18), PI], ["sedan", Vector3(-6.8, 0.35, 82), 0.0], ["superbike", Vector3(-7.2, 0.3, -62), 0.0]]: _stand_car(Car.make_kind(p[0]), p[1], p[2])
	else:
		var n := 0
		for l: Dictionary in Town.links:
			if l["open"] or l["h"] < 7 or l["h"] > 8 or (l["line"] as PackedVector2Array).size() > 2 or n >= 5: continue
			var a: Vector2 = l["line"][0]
			var b: Vector2 = l["line"][1]
			var d := (b - a).normalized()
			var side := Vector2(-d.y, d.x) * (-1.0 if Town.left else 1.0) * (float(l["h"]) - 1.15)
			var p := a.lerp(b, 0.42) + side
			if p.distance_to(Vector2(frame.origin.x, frame.origin.z)) < 30: continue
			var k: String = ["sedan", "superbike", "sports", "cruiser", "sedan"][n]
			var c := Car.make_kind(k) if k != "sports" else Car.make(Color("e8e6df"), Color("202226"), Color("2a2d31"))
			_stand_car(c, Vector3(p.x, 0.32, p.y), atan2(d.x, d.y))
			n += 1
	if Town.spots.has("airport"): _stand_car(Car.make_kind("sedan"), Vector3(518.4, 0.32, -14), PI)

func _stand_car(c: Car, at: Vector3, yaw: float) -> void:
	c.position = at
	c.rotation.y = yaw
	world.add_child(c)
	_scenery.append(c)

## Everything is drawn once behind the loading picture, so that nothing stutters later.
func _look_round() -> void:
	var at := frame.origin + Vector3.UP
	Fx.sparks(at, Vector3.UP)
	Fx.muzzle(at, Vector3.UP)
	Fx.blood(at, Vector3.UP)
	for k in 8:
		cam.look_at_from_position(at + Vector3.UP * (1.5 if k < 4 else 60.0), at + Basis(Vector3.UP, k * PI / 2) * Vector3(0, 0 if k < 4 else 20, 40))
		for i in 2: await get_tree().process_frame
	Fx.clean()

## Another place, behind the loading picture.
func _travel(id: String, words: String) -> void:
	state = "load"
	ui.wait(words)
	await get_tree().process_frame
	await _close_place()
	await _open_place(id)
	_park()
	_stand(HOME, 0)
	traffic.fill(CARS)
	await _look_round()
	ui.wait("")
	_save()

func _next_sight() -> Array:
	var best: Array = []
	var near := INF
	for s: Array in Town.spots.get("sights", []):
		if sights.has(Town.id + "/" + s[0]): continue
		var d := (s[1] as Vector3).distance_to(me())
		if d < near:
			near = d
			best = s
	return best

func _at_desk() -> bool:
	return mission < 0 and not in_car and Town.spots.has("airport") and player.global_position.distance_to(Town.spots["airport"]) < 4.2

## Between missions: rings, famous places and the way somebody asked for.
func _free(_dt: float) -> void:
	if police.stars == 0:
		if Town.id == "accra" and next_mission() >= 0 and gps.is_empty():
			_show_ring(JOB_AT, 1.4)
		elif Town.spots.has("airport") and me().distance_to(Town.spots["airport"]) < 90: _show_ring(Town.spots["airport"], 1.4)
		elif gps.size() and me().distance_to(gps["at"]) < 120: _show_ring(gps["at"], 1.6)
		if Town.id == "accra" and next_mission() >= 0 and not in_car and player.global_position.distance_to(JOB_AT) < 1.5:
			begin(next_mission())
			return
	if gps.size() and me().distance_to(gps["at"]) < (5.0 if in_car else 3.0): gps = {}
	for s: Array in Town.spots.get("sights", []):
		var k: String = Town.id + "/" + s[0]
		if not sights.has(k) and Vector2(me().x - s[1].x, me().z - s[1].z).length() < float(s[2]):
			sights[k] = true
			cash += SIGHT_PAY
			ui.card(s[0])
			ui.note("You saw %s: ₵%d" % [s[0], SIGHT_PAY])
			Sound.play("passed", -12)
			if gps.get("name", "") == s[0]: gps = {}
			_save()

func _guide_to(n: String, at: Vector3) -> void:
	gps = {"name": n, "at": at}
	_resume()

func _open_map() -> void:
	var pins: Array = [["Airport", Town.spots["airport"], Color("f5c518")], ["Shop", SHOP_AT, Color("2c6fa8")]]
	if Town.id == "accra" and next_mission() >= 0: pins.append(["Kojo", JOB_AT, Look.CORAL])
	for s: Array in Town.spots.get("sights", []): pins.append([s[0], s[1], Look.GREEN if not sights.has(Town.id + "/" + s[0]) else Color("5d7780")])
	var f := car.global_basis.z if in_car else Basis(Vector3.UP, _yaw).z
	var t := target()
	ui.city_map(Places.label(Town.id), Places.here()["country"], pins, me(), atan2(f.x, f.z), t, Town.route(me(), t) if t != Vector3.INF else PackedVector2Array(), mission < 0)

func _departures() -> void:
	state = "paused"
	ui.pad.clear()
	ui.pad.mode = "none"
	get_tree().paused = true
	_mouse(false)
	ui.departures(Town.id, cash)

func _book(to: String) -> void:
	var pay := Places.price(Town.id, to)
	if cash < pay or to == Town.id: return
	cash -= pay
	get_tree().paused = false
	_fly(to)

func _fly(to: String) -> void:
	_run += 1
	var it := _run
	var from := Town.id
	state = "load"
	Sound.play("ui-go", -4)
	await ui.fade(true, 0.5)
	if it != _run: return
	ui.close()
	ui.quiet()
	ui.show_hud(false)
	_leave()
	_clear_job()
	_fresh()
	take("fists")
	player.visible = false
	player.active = false
	player.collision_layer = 0
	player.global_position = Vector3(0, -60, 0)
	for w: Folk in Folk.all.duplicate(): w.queue_free()
	for k: String in _beds: _beds[k].volume_db = -60
	flight = Flight.new()
	flight.from = from
	flight.to = to
	flight.cam = cam
	world.add_child(flight)
	state = "fly"
	_mouse(false)
	_music("sky")
	ui.flying(from, to)
	ui.fade(false, 0.8)
	await flight.above
	if it != _run: return
	await get_tree().create_timer(0.3, false).timeout
	await _close_place()
	await _open_place(to)
	if it != _run: return
	traffic.fill(CARS)
	flight.ready_below = true
	_save()
	await flight.landed
	if it != _run: return
	state = "load"
	await ui.fade(true, 0.6)
	if it != _run: return
	_end_flight()
	_park()
	# at the kerb in front of the terminal, with a car waiting
	_give_car(["sports", Vector3(525.2, 0, 10), 0.0])
	_stand(Vector3(529.2, 0, 1.0), -PI / 2)
	player.visible = true
	player.active = true
	player.collision_layer = 4
	_people()
	_yaw = -PI / 2
	state = "play"
	_mouse(true)
	_apply_settings()
	_roam()
	ui.show_hud(true)
	ui.fade(false, 0.7)
	ui.card("Welcome to %s" % Places.label(to))
	_save()

func _end_flight() -> void:
	ui.flying("", "")
	if is_instance_valid(flight): flight.queue_free()
	flight = null
	cam.near = 0.12
	cam.fov = 62

func _fly_frame(dt: float) -> void:
	if not is_instance_valid(flight): return
	ui.flight_share(flight.share(), flight.quick > 1.0, flight.inside)
	_tidy -= dt
	if _tidy < 0 and flight.phase != "over":
		_tidy = 1.0
		traffic.keep(CARS + 8, cam)

func _water() -> void:
	if Town.sea < -50 or _over or busy: return
	var p := me()
	if p.y > Town.sea - 0.55 or Town.land(p.x, p.z) > Town.sea: return
	Sound.at("splash-1", p, 0)
	busy = true
	var it := _run
	await ui.fade(true, 0.35)
	if it != _run: return
	var r := Town.road_near(p)
	if in_car:
		car.linear_velocity = Vector3.ZERO
		car.angular_velocity = Vector3.ZERO
		car.global_transform = Transform3D(Basis(Vector3.UP, r[1]), (r[0] as Vector3) + Vector3.UP * 0.35)
		car.reset_physics_interpolation()
		_yaw = r[1]
	else: _stand(r[0], r[1])
	busy = false
	ui.note("A fisherman pulled you out")
	ui.fade(false, 0.5)

var _bed_t := 0.0
func _ambience(dt: float) -> void:
	_bed_t -= dt
	if _bed_t > 0: return
	_bed_t = 0.25
	var p := me()
	var town := 1.0 if Town.in_city(p) else 0.0
	var sea := 0.0
	if Town.sea > -50:
		for k in 8:
			for d: float in [12.0, 35.0, 70.0]:
				var q := p + Vector3(sin(k * PI / 4), 0, cos(k * PI / 4)) * d
				if Town.land(q.x, q.z) < Town.sea and not Town.in_city(q): sea = maxf(sea, 1.0 - d / 90.0)
	for e: Array in [["bed-traffic", -21.0 if town > 0 else -36.0], ["bed-people", -23.0 if town > 0 or p.distance_to(Town.spots.get("airport", Vector3.INF)) < 45 else -60.0], ["bed-birds", -40.0 if town > 0 else -21.0], ["bed-surf", linear_to_db(maxf(sea, 0.001) * 0.11)]]:
		var a: AudioStreamPlayer = _beds[e[0]]
		a.volume_db = move_toward(a.volume_db, e[1], 5.0)
