extends Node3D
## Runs the game: loads the town, moves the camera, reads the controls and tells the story.

const CARS := 24
const JOB_AT := Vector3(11.7, 0, 52)         # where Kojo waits with the next job
const SIGHT_PAY := 150
const SIDE := 500                            # small jobs are numbered from here

var HOME := Vector3(10.0, 0, 59)
var SHOP_AT := Vector3(11.7, 0, 30)
var frame := Transform3D.IDENTITY            # the kerb where you start in this place
var ground: Node3D                           # the present place: streets, houses, land and sky
var flight: Node3D                           # the aeroplane or rocket you travel in
var wild: Wildlife
var extras: Extras
var space: Space
var wide: Wide                               # the Earth, while you are on it
var pet := ""                                # the animal that lives with you
var WORK_AT := Vector3.INF                    # where small jobs are handed out
var gps := {}                                # where the player wants to be guided: name, at
var sights := {}                             # the famous places seen so far
var _start := "accra"
var times := {}                              # mission: best time in seconds
var rep := 0
var takedowns := 0
var cards := {}                              # postcards found
var paint := ""                              # the colour you chose for your car
var breath := 100.0
var hunters: Hunters
var aims: Array[Car] = []                    # what has to be destroyed
var _wave := 0
var _still_since := 0.0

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
var job := {}                # the mission itself, with its places worked out
var jobs := 0                # small jobs done so far
var runners: Array = []      # rivals and prey on their way: [car, corner, name, how long stuck]
var _rider := "Dr. Owusu"
var _won := {}               # ambushes you already beat, kept when you try again
var _done_at := {}           # which things of a step are done
var _marks: Array[Node3D] = []
var _rock := 0.0
var in_car := false
var busy := false            # getting in or out, or a short scene
var left := -1.0
var used := 0.0
var dents := 0
var bot := false             # a test script is playing

var hp := 100.0
var armour := 50.0
var cash := 4500
var joy: Joy
var guns := {}               # gun: bullets left in all
var clip := {}               # gun: bullets in it now
var gun := "fists"
var done := {}               # mission: medal
var who := "kwame"

var doctor: Folk
var passenger: Person
var kojo: Folk
var foes: Array[Folk] = []
var fleet: Array[Flyer] = []  # those who come after you in the air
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
var _shake := 0.0:
	set(v):                                       # whatever shakes the picture is felt in the controller
		if v > _shake + 0.004 and joy: joy.rumble(v - _shake)
		_shake = v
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
	joy = Joy.new()
	joy.g = self
	add_child(joy)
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
	ui.pad.jump.connect(func() -> void: player.jump())
	ui.launch.connect(_voyage)
	ui.guide_town.connect(_guide_town)
	ui.taxi.connect(_taxi)
	ui.pad.map.connect(_open_map_now)
	ui.pad.camera.connect(_view)
	ui.pad.radio.connect(_tune)
	ui.pad.lights.connect(_lamps_on)
	ui.pad.pilot.connect(_fly_self)
	ui.pad.lock.connect(_lock_on)
	ui.pad.mute.connect(func() -> void:
		ui.settings["sound"] = 0.0 if ui.settings["sound"] > 0 else 1.0
		ui.note("Sound on" if ui.settings["sound"] > 0 else "Sound off")
		_apply_settings()
		_save())
	ui.pad.lesson.connect(func() -> void:
		if _class.size():
			_class = {}
			ui.note("Lesson over")
		elif mission < 0:
			pause()
			ui.pages.hub("missions", "lessons")
		else: ui.note("Finish the mission first"))
	ui.lesson.connect(_lesson)
	ui.travel.connect(_go_to)
	ui.plan_flight.connect(_plan_flight)
	ui.nearest.connect(_nearest_city)
	ui.erase.connect(_erase)
	ui.job.connect(_side_job)
	ui.pad.touch = DisplayServer.is_touchscreen_available()
	await _load()
	Web.up()
	_title()
	ui.fade(false, 0.8)


func _load() -> void:
	world = Node3D.new()
	world.process_mode = Node.PROCESS_MODE_PAUSABLE
	add_child(world)
	Fx.world = world
	await get_tree().process_frame
	await get_tree().process_frame
	cam = Camera3D.new()
	cam.fov = 62
	cam.near = 0.12
	cam.far = 12000
	cam.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	add_child(cam)
	cam.make_current()
	ui.loading("Building %s" % Places.label(_start))
	await _open_place(_start)
	Town.space = get_world_3d().direct_space_state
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
	_traffic_in()
	await get_tree().process_frame
	_people()
	ring = _make_ring()
	world.add_child(ring)
	ui.loading("Opening the shops")
	# look at everything once behind the loading screen, so that nothing stutters later
	await _look_round()
	Sound._world()
	_beds = {"bed-traffic": Sound.loop("bed-traffic", -60)}
	_music("theme")
	_apply_settings()

## How many people are about round you, by the size of the place.
## Full streets, but not when you are in a hurry through them.
func _cars() -> int:
	if mission < 0: return CARS
	return 14 if left >= 0 or police.stars > 0 or now().get("do", "") in ["race", "chase", "wreck", "escort", "lose", "tail"] else CARS - 4

func _off(l: PackedVector3Array, p: Vector3) -> float:
	var d := INF
	for i in l.size(): d = minf(d, Geometry3D.get_closest_point_to_segment(p, l[i], l[(i + 1) % l.size()]).distance_squared_to(p))
	return d

func _crowd() -> int:
	if Town.wild: return 0
	if wide == null or wide.here == null or wide.here.great: return 64
	return [14, 26, 40, 54, 64][wide.here.k]

var bustle: Bustle
var _loops: Array = []
var _loops_at := Vector3.INF
var _turn_of := 0

## Brings the streets round you up to their usual number of people: all at once behind the loading picture,
## one by one and out of sight while you play.
func _people(hidden := false) -> void:
	var at0 := me()
	var reach := 135.0 if _crowd() > 20 else 170.0
	var civ := 0
	var cops := 0
	for w: Folk in Folk.all.duplicate():
		if w.dead: continue
		var d := w.global_position.distance_to(at0)
		if (d > 210 or d > reach + 12 and w.doing == "walk") and not w.has_meta("port") and not w.has_meta("seller") and not w.role in ["friend", "thug"] and w.ride == null and not cam.is_position_in_frustum(w.global_position):
			w.queue_free()
			continue
		if w.has_meta("port") or w.has_meta("seller"): continue
		if w.role == "civ": civ += 1
		if w.role == "cop" and w.ride == null: cops += 1
	if _loops_at.distance_to(at0) > 15 or not hidden:
		_loops_at = at0
		_loops = []
		for l: PackedVector3Array in Town.walks:
			for i in l.size():
				if Geometry3D.get_closest_point_to_segment(at0, l[i], l[(i + 1) % l.size()]).distance_squared_to(at0) < reach * reach:
					_loops.append(l)
					break
		_loops.sort_custom(func(a: PackedVector3Array, b: PackedVector3Array) -> bool: return _off(a, at0) < _off(b, at0))
	var loops := _loops
	if loops.size():
		var from := civ + cops
		var most := _crowd()
		if hidden and from < most:
			_turn_of = int(pow(randf(), 1.7) * loops.size()) + loops.size() * (_turn_of / maxi(loops.size(), 1) % 7 + 1)      # the nearest streets first
			from = _turn_of
			most = from + 1
		for n in range(from, most):
			var cop := cops < (2 if wide == null or wide.here == null or wide.here.k > 0 else 1)
			var loop: PackedVector3Array = loops[n % loops.size()].duplicate()
			var k := randf() * loop.size()
			var gap := INF
			for t in 6:                          # rather nearer to you than further: that is where the streets should be full
				var k2 := k if t == 0 else randf() * loop.size()
				var e := loop[int(k2)].lerp(loop[(int(k2) + 1) % loop.size()], fmod(k2, 1.0)).distance_to(at0)
				if e < gap and (e > 28 or not hidden or gap == INF):
					gap = e
					k = k2
			if Town.id == "accra" and n < 8 and not hidden: k = [0.15, 0.6, 0.42, 0.85][n / 2]
			var i := (int(k) + 1) % loop.size()
			var at := loop[int(k)].lerp(loop[i], fmod(k, 1.0))
			if at.distance_to(at0) > reach + 8: continue
			if hidden and (at.distance_to(at0) < 28 or at.distance_to(at0) < 95 and cam.is_position_in_frustum(at + Vector3.UP) and Town.clear(cam.global_position, at + Vector3.UP * 1.5)): continue
			var w := Folk.spawn(Folk.officer() if cop else Folk.look(Places.look("", n * 5 + randi() % 3)), "cop" if cop else "civ", at)
			if cop: cops += 1
			if n % 3 == 1:
				var to := loop[int(k)]
				loop.reverse()
				i = loop.find(to)
			w.path = loop
			w.i = i
			world.add_child(w)
	_port_people(at0, hidden)

## Travellers and staff in the airport, while you are near it.
func _port_people(at0: Vector3, hidden := false) -> void:
	var there: bool = Town.spots.has("airport") and at0.distance_to(Town.spots["airport"]) < 130
	var have := Folk.all.filter(func(w: Folk) -> bool: return w.has_meta("port"))
	if not there:
		if have.size() and at0.distance_to(Town.spots.get("airport", Vector3.INF)) > 170:
			for w: Folk in have: w.queue_free()
		return
	if have.size() >= 13: return
	var ids: Array = Places.ORDER
	for n in 13:
		if have.any(func(w: Folk) -> bool: return w.get_meta("port") == n): continue
		var walker := n < 6
		var loop := PackedVector3Array([Vector3(546, 0.16, -34), Vector3(546, 0.16, 34), Vector3(552.5, 0.16, 34), Vector3(552.5, 0.16, -34)])
		var at: Vector3 = loop[n % 4].lerp(loop[(n + 1) % 4], randf()) if walker else [Vector3(554.6, 0, 17.6), Vector3(553.5, 0, 17.7), Vector3(554.6, 0, -13), Vector3(553.4, 0, -13.2), Vector3(552.2, 0, -13), Vector3(556.6, 0, 1.0), Vector3(558.2, 0, -17.6)][n - 6]
		var w := Folk.spawn(Folk.look(Places.look(ids[randi() % ids.size()] if n % 2 else "")), "civ", at)
		w.set_meta("port", n)
		if walker:
			w.path = loop
			w.i = (n + 1) % 4
		else:
			w.doing = "stay"
			w.rotation.y = PI / 2 if n < 11 else -PI / 2
		world.add_child(w)
		if hidden: return           # one at a time while you play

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
	ring.global_position = Vector3(at.x, (Town.height(at.x, at.z) if at.y < 1.5 or Town.wild else at.y) + 0.8, at.z)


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
		pet = str(s.get_value("you", "pet", ""))
		jobs = int(s.get_value("you", "jobs", 0))
		Earth.load_all()
		if not (Earth.by_id.has(_start) or Places.SPACE.has(_start)) or bot: _start = "accra"
		elif s.has_section_key("you", "x"): _last = [_start, float(s.get_value("you", "x")), float(s.get_value("you", "z")), float(s.get_value("you", "yaw", 0.0))]
		if s.has_section("sights"):
			for k in s.get_section_keys("sights"): sights[k] = true
		for g: String in Combat.ORDER:
			if s.has_section_key("guns", g): guns[g] = int(s.get_value("guns", g))
		if not s.has_section_key("you", "armed"):       # saved before everybody began with every weapon
			for g: String in Combat.START: guns[g] = maxi(int(guns.get(g, 0)), Combat.START[g])
		for m: Dictionary in Missions.ALL:
			if s.has_section_key("missions", m["id"]): done[m["id"]] = str(s.get_value("missions", m["id"]))
			if s.has_section_key("times", m["id"]): times[m["id"]] = float(s.get_value("times", m["id"]))
		rep = int(s.get_value("you", "rep", 0))
		takedowns = int(s.get_value("you", "takedowns", 0))
		paint = str(s.get_value("you", "paint", ""))
		if s.has_section("cards"):
			for k in s.get_section_keys("cards"): cards[k] = true
	else: guns = Combat.START.duplicate()
	guns["fists"] = 1

func _save() -> void:
	var c := ConfigFile.new()
	for k: String in ui.settings: c.set_value("game", k, ui.settings[k])
	c.save("user://settings.cfg")
	if bot: return
	var s := ConfigFile.new()
	s.set_value("you", "cash", cash)
	s.set_value("you", "armed", true)
	s.set_value("you", "who", who)
	s.set_value("you", "armour", armour)
	s.set_value("you", "place", Town.id if Town.id != "open" else Earth.nearest(Earth.ox, Earth.oz).id)
	if not Town.wild and mission < 0 and state == "play" and player and _up() < 3 and Town.land(me().x, me().z) > Town.water(me().x, me().z) and not (in_car and (car is Craft)):
		_last = [Town.id, Earth.dx(me().x + Earth.ox), me().z + Earth.oz, _yaw]
	if _last.size() and _last[0] == Town.id:
		s.set_value("you", "x", _last[1])
		s.set_value("you", "z", _last[2])
		s.set_value("you", "yaw", _last[3])
	s.set_value("you", "pet", pet)
	s.set_value("you", "jobs", jobs)
	for k: String in sights: s.set_value("sights", k, true)
	for g: String in guns: s.set_value("guns", g, guns[g])
	for m: String in done: s.set_value("missions", m, done[m])
	for m: String in times: s.set_value("times", m, times[m])
	for k: String in cards: s.set_value("cards", k, true)
	s.set_value("you", "rep", rep)
	s.set_value("you", "takedowns", takedowns)
	s.set_value("you", "paint", paint)
	s.save("user://progress.cfg")

var _last: Array = []                        # [town, x, z, facing]: where you were when you last played

func next_mission() -> int:
	for i in Missions.ALL.size():
		if not done.has(Missions.ALL[i]["id"]): return i
	return -1

func _apply_settings() -> void:
	AudioServer.set_bus_volume_db(0, linear_to_db(maxf(0.0001, ui.settings["volume"])))
	AudioServer.set_bus_mute(0, ui.settings["sound"] <= 0)
	_level()
	Sound.buttons = ui.settings["clicks"] > 0
	if is_instance_valid(_day): _day.quality(int(ui.settings["quality"]), ui.settings["shadows"] > 0)
	get_viewport().scaling_3d_scale = [0.85, 1.0, 1.0][clampi(int(ui.settings["quality"]), 0, 2)]
	_sharp = null
	if Web.phone and int(ui.settings["quality"]) == 1:
		var tall := float(DisplayServer.window_get_size().y)
		_sharp = Sharp.new(tall, get_viewport().get_visible_rect().size.y / Look.u)
	if OS.has_feature("mobile"): Engine.max_fps = 60      # even steps, a cooler phone
	cam.far = [6000.0, 9500.0, 12000.0][clampi(int(ui.settings["quality"]), 0, 2)]
	Fx.blood_on = ui.settings["blood"] > 0
	if not Fx.blood_on: Fx.clean()
	if car: car.sensitivity = ui.settings["steering"]
	_level()

func _level() -> void:
	var db := linear_to_db(maxf(0.0001, ui.settings["music"])) - (9 if state != "play" else (17 if _track == "theme" else 13))
	if Web.on: Web.song_level(db_to_linear(db) * ui.settings["volume"] if ui.settings["sound"] > 0 else 0.0)
	elif music: music.volume_db = db

var _hour := 16.0
var _sharp: Sharp
var _on_radio := false
## Music for the moment. In a car the radio takes its place unless there is trouble.
func _music(t: String) -> void:
	_on_radio = _tuned() and t in ["theme", "wild", "sky"]
	if _on_radio:
		var st: String = Radio.STATIONS[int(ui.settings["station"])][2]
		if _track.begins_with(st + "-") and _song_on(): return
		var was := _track
		for k in 4:
			t = Radio.song(int(ui.settings["station"]))
			if t != was: break
		if state == "play": ui.note("%s: %s" % [Radio.STATIONS[int(ui.settings["station"])][0], Radio.STATIONS[int(ui.settings["station"])][1].to_lower()])
	if _track == t: return
	_track = t
	if Web.on: Web.song(t)
	else:
		if music: music.queue_free()
		music = Sound.loop(t, -60)
	_level()

func _song_on() -> bool:
	if Web.on: return Web.song_on()
	return is_instance_valid(music) and music.playing and music.get_playback_position() < music.stream.get_length() - 0.4


func _tuned() -> bool:
	return state == "play" and in_car and ui.settings["radio"] > 0 and not Town.wild and not car.bike and not (car is Craft and (car as Craft).way in ["hover", "beast"])

# ---------------------------------------------------------------- screens
func _mouse(play: bool) -> void:
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED if play and not ui.pad.touch and not bot else Input.MOUSE_MODE_VISIBLE

func _clear_job() -> void:
	_shut()
	_class = {}
	_pilot = ""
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
	_clear_step()
	_set_passenger(false)
	police.off = false
	police.cap = 5
	police.reset()
	ring.visible = false

## Rivals, markers and flyers of the present part.
func _clear_step() -> void:
	for r: Array in runners:
		if is_instance_valid(r[0]) and r[0] != car and r[0] != prey: r[0].queue_free()
	runners.clear()
	if is_instance_valid(hunters): hunters.queue_free()
	hunters = null
	for c in aims:
		if is_instance_valid(c) and c != car: c.queue_free()
	aims.clear()
	_wave = 0
	for m in _marks:
		if is_instance_valid(m): m.queue_free()
	_marks.clear()
	_seen_for = 0
	_prey_hp = 0
	for x in fleet:
		if is_instance_valid(x): x.queue_free()
	fleet.clear()
	_done_at = _won.duplicate() if _hard == Vector2i(mission, step) and now().get("do", "") == "escort" else {}
	_open_at = -1
	if ui: ui.boss("", 0)

func _set_passenger(on: bool) -> void:
	if passenger:
		passenger.queue_free()
		passenger = null
	if on and car:
		passenger = _body_of(_rider)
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
	job = {}
	step = -1
	state = "title"
	_stand(HOME, 0)
	_own_car()
	player.floating = false
	player.global_position = frame * (Vector3(-2.5, 0.02, 5.0) if not Town.wild else Vector3(-0.4, -0.85 if Town.id == "station" else 0.0, 0))
	if Town.id == "moon": player.global_position.y = Town.height(player.global_position.x, player.global_position.z)
	player.rotation.y = -0.25 + frame.basis.get_euler().y
	player.reset_physics_interpolation()
	player.want = Vector3.ZERO
	take("fists")
	ui.quiet()
	ui.pad.mode = "none"
	_mouse(false)
	_people()
	ui.title(done, next_mission(), cash, who, Places.label(Town.id), sights.size())
	_music("theme")
	_level()
	Web.fresh()

func _give_car(d: Array) -> void:
	if car and not _scenery.has(car) and is_instance_valid(car): car.queue_free()
	var spot: Vector3 = d[1]
	for t: Traffic.Trip in traffic.trips.duplicate():           # nobody else is parked there
		if t.car.global_position.distance_to(spot) < 12:
			var c := t.car
			traffic.drop(c)
			c.queue_free()
	if Craft.MORE.has(d[0]):
		var c := Craft.made(d[0])
		car = c
		car.crashed.connect(_crash.bind(car))
		world.add_child(car)
		c.place(Transform3D(Basis(Vector3.UP, float(d[2])), spot), d[3] if d.size() > 3 else 0.0)
		car.sensitivity = ui.settings["steering"]
		return
	if d[0] == "sports": car = Car.make(Color(paint) if paint != "" else Color("b01020"), Color("16181b"), Color("6e1412"))
	else: car = Car.make_kind(d[0], Color("d06a12") if d[0] == "superbike" else Color.TRANSPARENT)
	car.crashed.connect(_crash.bind(car))
	world.add_child(car)
	car.global_transform = Transform3D(Basis(Vector3.UP, float(d[2])), Vector3(spot.x, Town.height(spot.x, spot.z) + 0.3, spot.z))
	car.reset_physics_interpolation()
	car.sensitivity = ui.settings["steering"]

## Your own car at the kerb, or none where there are no streets.
func _own_car() -> void:
	if not Town.wild:
		_give_car(_red())
		return
	if is_instance_valid(car) and not _scenery.has(car): car.queue_free()
	car = null

func _traffic_in() -> void:
	if not Town.wild: traffic.fill(CARS if mission < 0 else 14)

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
	player.floating = Town.id == "station"
	if player.floating: player.global_position = Vector3(at.x, at.y - 0.95, at.z)
	else: player.global_position = Vector3(at.x, (Town.floor_at(at) if at.y > Town.height(at.x, at.z) + 0.6 else Town.height(at.x, at.z)) + 0.02, at.z)
	player.rotation.y = yaw
	player.reset_physics_interpolation()
	_yaw = yaw
	_pitch = -0.1 if not player.floating else 0.0
	_swing = 0
	_cam_pos = Vector3.ZERO

func _sit() -> void:
	in_car = true
	player.visible = false
	player.active = false
	player.collision_layer = 0
	player.global_position = Vector3(0, -40, 0)
	if car.driver == null: car.seat(player.figure())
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
	mission = m if m >= SIDE else clampi(m, 0, Missions.ALL.size() - 1)
	if mission < SIDE:
		job = Missions.ALL[mission].duplicate(true)
		var to := _place_of(from)
		if Town.id != to:
			_leave()
			_clear_job()
			await _travel(to, "On the way to %s" % Places.label(to))
			if it != _run: return
	elif from == 0 or not job.has("side"): job = Missions.side(mission - SIDE, self)
	from = clampi(from, 0, job["steps"].size() - 1)
	_leave()
	_clear_job()
	_fresh()
	if is_instance_valid(space): space.out = job["steps"][from].get("out", false)
	_dress()
	if from == 0:
		used = 0
		dents = 0
	armour = maxf(armour, 50)
	if job.has("arms"):
		for g: String in ["pistol", job["arms"]]: guns[g] = maxi(int(guns.get(g, 0)), 60)
	var st: Dictionary = job["steps"][from].get("at_start", {})
	if job["steps"].any(func(s: Dictionary) -> bool: return s.get("at_start", {}).get("kind", "") == "boat"):
		var t0 := Time.get_ticks_msec()             # the shore has to be found first
		while is_instance_valid(extras) and not extras.looked and Time.get_ticks_msec() - t0 < 15000: await get_tree().process_frame
		if it != _run: return
	if job["steps"][from].has("peak"):
		_find_peak(job["steps"][from]["peak"])
		await _ground_at(_spot("foot of peak") if st.get("at", "") == "foot of peak" else _peak)
		if it != _run: return
	_rider = str(job.get("rider", "Dr. Owusu"))
	_start_at(st)
	if st.get("with", false): _set_passenger(true)
	if in_car: _yaw = car.rotation.y
	_people()
	take("pistol" if not bot and int(guns.get("pistol", 0)) > 0 and not Town.wild else "fists")
	for k in range(from, -1, -1):
		if job["steps"][k].has("hour") or job["steps"][k].has("weather"):
			_day_to(job["steps"][k])
			break
	_cam_pos = Vector3.ZERO
	if from == 0 and mission < SIDE and not bot:
		await _tell(it)
		if it != _run: return
	state = "play"
	_mouse(true)
	_apply_settings()
	ui.show_hud(true)
	if from == 0: ui.card(job["title"])
	_set_step(from)
	ui.fade(false, 0.5)

## How the mission begins: people talk to you, then you see what has to be done. Nothing starts before you say so.
func _tell(it: int) -> void:
	state = "scene"
	_scene_from = Time.get_ticks_msec()
	if in_car: car.throttle = 0; car.handbrake = true
	if car is Craft and (car as Craft).way in ["air", "hover"]: car.freeze = true
	_music("theme" if not Town.wild else "space")
	_level()
	_mouse(false)
	ui.fade(false, 0.6)
	ui.pages.scene(job["where"], job["opening"], _named(job["talk"]), func() -> void: ui.pages.plan(mission, func() -> void: told.emit()))
	await told
	if it != _run: return
	ui.close()
	if is_instance_valid(car): car.freeze = false

signal told
var _scene_from := 0

var _peak := Vector3.INF
## The highest place near a mountain's position on the map.
func _find_peak(at: Array) -> void:
	var c := Earth.local(at[0] * 3000.0, -at[1] * 3000.0, 0)
	_peak = Vector3(c.x, -1e9, c.z)
	for i in range(-7, 8):
		for k in range(-7, 8):
			var x := c.x + i * 60
			var z := c.z + k * 60
			var y := Town.land(x, z)
			if y > _peak.y and y > Town.water(x, z): _peak = Vector3(x, y, z)
	_foot = Vector3.INF

var _foot := Vector3.INF
## Gentle ground some way below the top, on the side of the town.
func _foot_of() -> Vector3:
	if _foot != Vector3.INF: return _foot
	var best := INF
	for k in 24:
		for d: float in [420.0, 560.0, 700.0, 850.0]:
			var p := _peak + Vector3(sin(k * TAU / 24), 0, cos(k * TAU / 24)) * d
			var s := _slope(p, 9) + _slope(p, 30) + d * 0.0004
			if Town.land(p.x, p.z) < Town.water(p.x, p.z) + 0.6: continue
			if s < best:
				best = s
				_foot = Vector3(p.x, Town.land(p.x, p.z), p.z)
	if _foot == Vector3.INF: _foot = HOME
	return _foot

func _slope(p: Vector3, d: float) -> float:
	return Vector2(Town.land(p.x + d, p.z) - Town.land(p.x - d, p.z), Town.land(p.x, p.z + d) - Town.land(p.x, p.z - d)).length() / (2 * d)

## Somewhere on the way up that a car can reach.
func _on_slope(n: int) -> Vector3:
	var key := [_peak, n]
	if _slopes.has(key): return _slopes[key]
	var f := _foot_of()
	var up := atan2(_peak.x - f.x, _peak.z - f.z)
	var best := f
	var score := INF
	var last := _on_slope(n - 1) if n > 0 else f             # and an easy way from the one before
	for k in 55:
		var a := up + (n - 2.5) * 0.42 + (k % 11 - 5) * 0.15
		var d := 75.0 + (n * 23) % 50 + (k / 11) * 40
		var p := f + Vector3(sin(a), 0, cos(a)) * d
		if Town.land(p.x, p.z) < Town.water(p.x, p.z) + 0.6: continue
		if n > 0 and p.distance_to(Vector3(last.x, p.y, last.z)) < 55: continue
		var worst := 0.0
		for q in 25: worst = maxf(worst, maxf(_slope(f.lerp(p, q / 24.0), 5), _slope(last.lerp(p, q / 24.0), 5)))
		worst -= d * 0.0004
		if worst < score:
			score = worst
			best = p
	_slopes[key] = Vector3(best.x, Town.land(best.x, best.z), best.z)
	return _slopes[key]

var _slopes := {}

func _day_to(s: Dictionary) -> void:
	if is_instance_valid(_day) and not Town.wild:
		if s.has("hour"): _day.at_hour(float(s["hour"]) + 0.2)
		_day.weather_to(s.get("weather", "clear"), true)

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
	job = {}
	step = -1
	if is_instance_valid(space): space.out = false
	_dress()
	_own_car()
	_stand(HOME, _home_yaw())
	if not Town.wild and _last.size() and _last[0] == Town.id and not bot:       # where you left off
		var at := Earth.local(_last[1], _last[2], 0)
		await _ground_at(at)
		if it != _run: return
		if Town.land(at.x, at.z) > Town.water(at.x, at.z):
			_stand(Vector3(at.x, 0, at.z), _last[3])
			if not Town.in_city(at) and at.distance_to(HOME) > 200:
				var r := Town.road_near(at)
				if (r[0] as Vector3).distance_to(at) < 600: _give_car(["sports", r[0], r[1]])
	_people()
	state = "play"
	_mouse(true)
	_apply_settings()
	_roam()
	ui.show_hud(true)
	ui.fade(false, 0.5)
	if not bot and gun == "fists": _tell_guns()

## Waits until the finest ground lies round a place far from where you were.
func _ground_at(at: Vector3) -> void:
	if not is_instance_valid(wide): return
	wide.mark.position = at + Vector3.UP * 3
	wide.land.focus = wide.mark
	var t0 := Time.get_ticks_msec()
	while Time.get_ticks_msec() - t0 < 12000 and not wide.land.fine_at(at.x, at.z): await get_tree().process_frame
	wide.land.focus = cam

func _home_yaw() -> float: return 0.6 + frame.basis.get_euler().y if not Town.wild else PI

## Your pet is where you are, except where there is no air.
func _own_pet() -> void:
	if pet != "" and is_instance_valid(wild) and wild.pet == null and player: wild.bring(pet, player.global_position + Vector3(1.2, 0, -0.8))

## What you wear: a space suit on the Moon and outside the station.
func _dress() -> void:
	player.suit = Town.id == "moon" or is_instance_valid(space) and space.out
	player.become(who)

func _roam() -> void:
	mission = -1
	job = {}
	step = -1
	police.off = Town.wild
	_mood_t = 0
	_level()
	_own_pet()
	if _giver() != Vector3.INF and not Town.wild and not is_instance_valid(kojo):
		kojo = Folk.spawn(_body_of(Missions.ALL[next_mission()].get("by", "Kojo")), "friend", _giver() + frame.basis.x * 1.0)
		kojo.rotation.y = frame.basis.get_euler().y - PI / 2
		kojo.begin_to("stay")
		world.add_child(kojo)

func pause() -> void:
	if state != "play": return
	_save()                                  # the phone may close the game while it is away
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
	if state == "fly" and is_instance_valid(flight): return Vector3(flight.jet.global_position.x, 0, flight.jet.global_position.z)
	return car.global_position if in_car and is_instance_valid(car) else (player.global_position + Vector3.UP * (0.95 if player.floating else 0.0) if player else Vector3.ZERO)

func moving() -> bool:
	if player == null: return false
	return absf(car.speed) > 3 if in_car else player.velocity.length() > 1.2


# ---------------------------------------------------------------- the missions
func now() -> Dictionary:
	return job["steps"][step] if mission >= 0 and step >= 0 and job.has("steps") and step < job["steps"].size() else {}

## Somebody of the story, or an ordinary passenger.
func _body_of(n: String) -> Person:
	return Cast.body(n) if Cast.WHO.has(n) else Folk.look(job["look"] if job.has("look") else Places.look())

## Where a part of a mission is played.
func _place_of(n: int) -> String:
	var p: String = job.get("place", "accra")
	for i in mini(n + 1, job["steps"].size()): p = job["steps"][i].get("place", p)
	return p

## A place in words: "home", "airport", "jetty", "plane", "launch", the name of a famous place, or [one of these, so far from it].
func _spot(v: Variant) -> Vector3:
	if v is Vector3: return v if Town.id != "moon" or v.y != 0 else Vector3(v.x, Town.height(v.x, v.z), v.z)
	if v is Array:
		var p: Vector3 = _spot(v[0]) + v[1]
		if v.size() < 3: return p
		var r := Town.road_near(p)               # on the pavement of the nearest street
		var side := Basis(Vector3.UP, r[1]).x
		for d in range(2, 16):
			for k: float in [1.0, -1.0]:
				p = r[0] + side * k * d
				if not Town.on_road(p) and not Town.on_road(p + side * k): return Vector3(p.x, Town.height(p.x, p.z), p.z) + side * k * 0.9
		return r[0]
	match v:
		"home": return HOME
		"plane": return Extras.PLANE
		"camp": return _spot("The Pyramids")
		"runway": return Vector3(655, 0.1, 0)
		"boat": return extras.mooring().origin
		"here": return me()
		"foot of peak": return _foot_of()
	if String(v).begins_with("corner "):
		var w := String(v).split(" ")
		return Missions.corner(int(w[1]), float(w[2]), float(w[3]))
	if String(v).begins_with("slope "): return _on_slope(int(String(v).substr(6)))
	if String(v).begins_with("road "): return Town.road_near(_spot(String(v).substr(5)))[0]
	for s: Array in Town.spots.get("sights", []):
		if s[0] == v: return s[1]
	return Town.spots.get(v, HOME)

## A way over deep water from the jetty, one place every sixty metres or so. When the water ends it comes back.
func _river(n: int) -> Array:
	const C := 14.0
	var deep := func(c: Vector2i) -> bool:
		if Town._boxed and (absf(c.x * C - 90) > 660 or absf(c.y * C) > 590): return false
		for o: Vector2 in [Vector2.ZERO, Vector2(10, 0), Vector2(-10, 0), Vector2(0, 10), Vector2(0, -10)]:
			if Town.land(c.x * C + o.x, c.y * C + o.y) > Town.sea - 1.2: return false
		return true
	var m := extras.mooring().origin
	var first := Vector2i(roundi(m.x / C), roundi(m.z / C))
	var near := INF
	for x in range(-7, 8):
		for y in range(-7, 8):
			var c := Vector2i(roundi(m.x / C) + x, roundi(m.z / C) + y)
			if deep.call(c) and Vector2(c.x * C - m.x, c.y * C - m.z).length() < near:
				near = Vector2(c.x * C - m.x, c.y * C - m.z).length()
				first = c
	var came := {first: first}
	var far := {first: 0.0}
	var open: Array[Vector2i] = [first]
	var last := first
	var i := 0
	while i < open.size():
		var c := open[i]
		i += 1
		if far[c] > far[last]: last = c
		if far[c] * C > n * 62.0: break
		for o: Vector2i in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1), Vector2i(1, 1), Vector2i(-1, 1), Vector2i(1, -1), Vector2i(-1, -1)]:
			var d := c + o
			if far.has(d) or not deep.call(d): continue
			var a := Vector3(c.x * C, Town.sea + 1.0, c.y * C)
			var side := Vector3(o.y, 0, -o.x).normalized() * 4.0
			var on := Vector3(o.x * C, 0, o.y * C)
			if not Town.clear(a + side, a + side + on) or not Town.clear(a - side, a - side + on): continue
			far[d] = far[c] + Vector2(o).length()
			came[d] = c
			open.append(d)
	var line: Array = []
	while last != first:
		line.push_front(Vector3(last.x * C, Town.sea, last.y * C))
		last = came[last]
	var some: Array = []
	var free := func(a: Vector3, e: Vector3) -> bool:
		var steps := int(a.distance_to(e) / 7.0) + 1
		for k in steps + 1:
			var p := a.lerp(e, float(k) / steps)
			for o: Vector2 in [Vector2(5, 0), Vector2(-5, 0), Vector2(0, 5), Vector2(0, -5)]:
				if Town.land(p.x + o.x, p.z + o.y) > Town.sea - 0.7: return false
		var up := Vector3.UP * 1.0
		var side := (e - a).cross(Vector3.UP).normalized() * 4.0
		return Town.clear(a + up + side, e + up + side) and Town.clear(a + up - side, e + up - side)
	var at := 0
	while at < line.size() - 1:                  # as far ahead as you can go straight
		var to := mini(at + 5, line.size() - 1)
		while to > at + 1 and not free.call(line[at], line[to]): to -= 1
		some.append(line[to])
		at = to
	if some.is_empty(): some.append(Vector3(first.x * C, Town.sea, first.y * C))
	var out: Array = some.slice(0, n)
	while out.size() < n:
		some.reverse()
		out.append_array(some.slice(1, 1 + n - out.size()) if some.size() > 1 else some)
	return out

func _work_out(s: Dictionary) -> void:
	if s.has("known"): return
	s["known"] = true
	if s.has("peak") and _peak == Vector3.INF: _find_peak(s["peak"])
	if s.get("way") is String and s["way"] in ["air", "moon"]:
		var c := _spot(s.get("at", "home"))
		if s.has("peak"): c = _peak
		if s["way"] == "moon": s["way"] = ["air", Vector3(90, 0, -20), 250.0, 46.0, 12, 1.2]
		else: s["way"] = ["air", c, 430.0 if s.has("peak") else 360.0, minf(c.y + 40, 1500) if s.has("peak") else 150.0, int(s.get("n", 12)), 0.4]
	if s.get("sea", false) and s.has("at"): s["at"] = _river(8)[-1]
	for k: String in ["at", "stand", "rival", "from", "guard"]:
		if s.has(k): s[k] = _spot(s[k])
	if s["do"] == "take": s["at"] = _stand_free(s["at"])
	for f: Array in s.get("foes", []): f[0] = _stand_free(_spot(f[0]))
	if s.has("van"): s["van"][0] = _spot(s["van"][0])
	if s.get("way") is String and s["way"].begins_with("water "): s["way"] = _river(int(s["way"].substr(6)))
	elif s.get("way") is Array and s["way"][0] is String and s["way"][0] == "air":
		var w: Array = s["way"]              # rings in the air round a place: [how far, how high, how many, where from]
		var c := _spot(w[1])
		s["way"] = []
		for i in int(w[4]):
			var a: float = float(w[5]) + TAU * 0.8 * i / float(w[4])
			var y: float = w[3] + 22 * sin(i * 1.7)
			s["way"].append(Vector3(c.x + sin(a) * w[2], maxf(y, Town.land(c.x + sin(a) * w[2], c.z + cos(a) * w[2]) + 45), c.z + cos(a) * w[2]))
	elif s.get("way") is Array:
		for i in s["way"].size():
			if not s["way"][i] is int: s["way"][i] = _spot(s["way"][i])
			if s["do"] == "fix" and Town.id != "station" and not s.has("peak"): s["way"][i] = _stand_free(s["way"][i])

## The nearest place to this one where somebody can stand: not in a wall, a bench or a car.
func _stand_free(p: Vector3) -> Vector3:
	var b := SphereShape3D.new()
	b.radius = 0.6
	var q := PhysicsShapeQueryParameters3D.new()
	q.shape = b
	q.collision_mask = 3
	for k in 80:
		var a := k * 2.4
		var o := p + Vector3(sin(a), 0, cos(a)) * sqrt(k) * 0.9
		var y := Town.floor_at(Vector3(o.x, p.y, o.z))
		if absf(y - p.y) > 2.0: continue
		q.transform.origin = Vector3(o.x, y + 1.0, o.z)
		if get_world_3d().direct_space_state.intersect_shape(q, 1).is_empty() and _open_round(Vector3(o.x, y + 0.7, o.z)) >= 7: return Vector3(o.x, y, o.z)
	return p

## In how many of twelve directions one could walk away from a place.
func _open_round(p: Vector3) -> int:
	var n := 0
	for i in 12:
		if get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(p, p + Vector3(sin(i * TAU / 12), 0, cos(i * TAU / 12)) * 3.2, 3)).is_empty(): n += 1
	return n

## The car, boat or whatever this part needs, if you have not got it: you stay where you are.
func _bring_car(s: Dictionary) -> void:
	if in_car or is_instance_valid(car) and not car.wrecked and car.kind == s.get("kind", "sports") and car.global_position.distance_to(me()) < 60: return
	var at := player.global_transform
	_start_at(s.get("at_start", {}))
	if in_car: _leave()
	player.global_transform = at
	player.reset_physics_interpolation()

## Puts you where a part begins.
func _start_at(st: Dictionary) -> void:
	if st.has("car"):
		_give_car(st["car"])
		if st.get("in", false): _sit()
		else: _stand(st["me"], atan2(st["car"][1].x - st["me"].x, st["car"][1].z - st["me"].z))
		return
	var k: String = st.get("kind", "sports")
	if st.get("sky") is String:                 # in front of the mountain
		var from := _peak + Vector3(-430, 0, 760)
		_give_car([k, Vector3(from.x, maxf(minf(_peak.y + 60, 1500), Town.land(from.x, from.z) + 90), from.z), PI - 0.35, 46.0])
		_sit()
		return
	if st.get("at", "") is String and st.get("at", "") == "foot of peak":
		var f := _foot_of()
		_give_car([k, Vector3(f.x, f.y + 0.4, f.z), atan2(_peak.x - f.x, _peak.z - f.z)])
		if st.get("in", false): _sit()
		else: _stand(f + Vector3(4, 0, 0), 0)
		return
	var at := _spot(st.get("at", "home"))
	if st.get("foot", false):
		_own_car()
		_stand(at, float(st.get("turn", 0.0)))
	elif st.has("sky"):
		_give_car([k, _spot(st["sky"]), float(st.get("turn", 0.0)), 44.0])
		_sit()
	elif k == "boat":
		_own_car()
		if is_instance_valid(extras.boat): extras.boat.queue_free()
		extras.boat = extras._craft("boat", extras.mooring())
		car = extras.boat
		car.crashed.connect(_crash.bind(car))
		if st.get("in", false): _sit()
		else: _stand(extras.landing(), extras.jetty.basis.get_euler().y)
	elif k == "airplane":
		_give_car([k, Extras.PLANE + Vector3(4, 0, 0), PI / 2])
		if st.get("in", false): _sit()
		else: _stand(Extras.PLANE + Vector3(0, 0, -9), 0)
	elif Town.wild:
		if k == "rover":
			var p := Vector3(at.x, 0, at.z)
			_give_car([k, p, float(st.get("turn", 0.0))])
		else: _give_car([k, Vector3(at.x, Town.height(at.x, at.z) + 0.3, at.z), float(st.get("turn", 0.0))])
		if st.get("in", false): _sit()
		else: _stand(car.global_position + Vector3(5.5, 0, 2), -PI / 2)
	elif not st.has("at"):
		_give_car(_red() if k == "sports" else [k, _red()[1], _red()[2]])
		if st.get("in", false): _sit()
		else: _stand(HOME, _home_yaw())
	else:
		var r := Town.road_near(at)
		_give_car([k, r[0], r[1]])
		if st.get("in", false): _sit()
		else:
			var side := Basis(Vector3.UP, r[1]).x * 3.4
			_stand(r[0] - side if Town.on_road(r[0] + side) and not Town.on_road(r[0] - side) else r[0] + side, r[1])

func _set_step(n: int) -> void:
	step = n
	if is_instance_valid(bustle) and bustle.kept_clear(): bustle.clear_kerbs()      # nothing stands in the way of a race
	_still = 0
	_far = 0
	_clear_step()
	var s := now()
	_work_out(s)
	if s.has("rider"): _rider = s["rider"]
	if s.has("say"): ui.say(_named(s["say"]), true)
	if s.has("time"): left = s["time"]
	elif s.has("keep_time"):
		if left < 0: left = s["keep_time"]
	else: left = -1
	for g: String in guns:
		if g != "fists" and s.has("ammo") and g in ["pistol", job.get("arms", "")]: guns[g] = maxi(guns[g], s["ammo"])
	police.cap = 3 if s["do"] == "lose" else 5
	if s.has("hour") or s.has("weather"): _day_to(s)
	var hot := false                         # after a theft the police stay with you
	for k in step: hot = hot or job["steps"][k].has("then_stars")
	police.off = s["do"] not in ["enter", "pickup", "drive", "lose", "take", "reach"] and not (hot and s["do"] in ["last", "race"]) or Town.wild or s.get("calm", false) or s.has("hunt") and not hot
	if police.off: police.reset()
	var tune := "theme"
	if s["do"] in ["fight", "wreck", "escort", "waves", "blow", "last", "clear"]: tune = "battle" if mission % 2 else "battle-2"
	elif s["do"] in ["chase", "race", "lose", "swarm"] or s.has("rocks") or s.has("hunt"): tune = ["chase", "chase-2", "chase-3"][mission % 3]
	elif Town.wild: tune = "space"
	elif s["do"] in ["gates", "land"]: tune = "sky"
	_music(s.get("music", tune))
	if s["do"] == "enter": _bring_car(s)
	if s.has("hunt"): hunters = Hunters.call_out(self, s["hunt"])
	if s["do"] == "enter" and s.has("paint") and is_instance_valid(car): _colour(car, Color(s["paint"]))
	if s.has("hunt") or s["do"] == "blow":           # something to shoot with from a seat
		guns["smg"] = maxi(int(guns.get("smg", 0)), 240)
		if s["do"] == "blow": guns["bomb"] = maxi(int(guns.get("bomb", 0)), 5)
		if in_car and not (car is Craft and (car as Craft).guns) and gun not in ["smg", "pistol"]: take("smg")
	match s["do"]:
		"blow": _set_out(s)
		"waves":
			for g: String in ["pistol", job.get("arms", "pistol")]: guns[g] = maxi(int(guns.get(g, 0)), 120)
			if not in_car and job.has("arms") and not bot: take(job["arms"])
		"last": _still = float(s["secs"]) * (1.0 - 0.13 * mercy())
		"pickup":
			if not s.has("stand"):
				var r := Town.road_near(s["at"])
				var side := Basis(Vector3.UP, r[1]).x * 3.0
				s["at"] = r[0]
				s["stand"] = r[0] - side if Town.on_road(r[0] + side) and not Town.on_road(r[0] - side) else r[0] + side
			doctor = Folk.spawn(_body_of(_rider), "friend", s["stand"])
			doctor.rotation.y = atan2(s["at"].x - s["stand"].x, s["at"].z - s["stand"].z)
			doctor.begin_to("stay")
			world.add_child(doctor)
		"fight": _bring(s)
		"take":
			item_at = _by_car(s["at"], 0 if not is_instance_valid(prey) or prey.to_local(me()).x > 0 else 1) if s.has("near_car") else s["at"]
			if s.has("near_car") and not player.floating: item_at = _stand_free(Vector3(item_at.x, Town.height(item_at.x, item_at.z), item_at.z))
			item = _make_item(s["item"])
			world.add_child(item)
			item.global_position = Vector3(item_at.x, Town.height(item_at.x, item_at.z) + 0.02, item_at.z)
		"lose":
			police.set_stars(s["stars"])
		"chase", "race", "tail", "escort" when not s.has("rival") and not s.has("from"): _send_off(s)
		"swarm":
			var up := maxf(me().y, 70)
			for i in int(s["n"]):
				var a := _yaw + (i - (int(s["n"]) - 1) * 0.5) * 0.5 + (PI if i % 2 and int(s["n"]) > 2 else 0.0)
				fleet.append(Flyer.send(self, s["kind"], Vector3(me().x + sin(a) * 260, up + 20 + i * 12, me().z + cos(a) * 260), Color(s.get("paint", "1b1d20"))))
		"meet":
			if not is_instance_valid(space) or space.crew.is_empty():
				doctor = Folk.spawn(_body_of(s["who"]) if not Town.id == "moon" else Space.dress(Cast.WHO[s["who"]][0], Color.WHITE, Color("b9bcbc")), "friend", s["at"])
				world.add_child(doctor)
				doctor.begin_to("stay")
				var d := me() - doctor.global_position
				doctor.rotation.y = atan2(d.x, d.z)
		"fix":
			for p: Vector3 in s["way"]:
				if s.has("thing"): _marks.append(_put_thing(s["thing"], p, _marks.size()))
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
			runners = [[prey, 0, "Ray" if race else "", 0.0]]
		"wreck":
			var v: Array = s["van"]
			prey = Car.make_kind(s["kind"], Color("20242a")) if not Craft.MORE.has(s["kind"]) else Craft.made(s["kind"])
			prey.set_meta("locked", true)
			prey.hp = 130
			world.add_child(prey)
			prey.global_transform = Transform3D(Basis(Vector3.UP, float(v[1])), Vector3(v[0].x, Town.height(v[0].x, v[0].z) + 0.3, v[0].z))
			prey.reset_physics_interpolation()
			_bring(s)

func _named(l: Array) -> Array:
	return l.map(func(x: Array) -> Array: return [("Abena" if who == "abena" and x[0] == "Kwame" else x[0]), String(x[1]).replace("Kwame", "Abena") if who == "abena" else x[1]])

func _bring(s: Dictionary) -> void:
	foes.clear()
	var n := 0
	for f: Array in s["foes"]:
		var at: Vector3 = _by_car(f[0], n) if s.has("near_car") else f[0]
		var w := Folk.spawn(Folk.look(Places.gang(n + step)) if not Town.wild else Space.dress(["m-stocky", "m-bald", "m-office", "m-swept"][n % 4], Color.WHITE, Color("8c1f22"), true), "thug", at)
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
	b.size = Vector3(0.34, 0.05, 0.25) if k == "folder" else (Vector3(0.62, 0.34, 0.42) if k != "bomb" else Vector3(0.5, 0.26, 0.34))
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color("c89a4e") if k == "folder" else Color("3d4348")
	mat.metallic = 0.0 if k == "folder" else 0.7
	mat.roughness = 0.6 if k == "folder" else 0.35
	b.material = mat
	m.mesh = b
	m.position.y = b.size.y * 0.5 + 0.01
	n.add_child(m)
	if k == "bomb":
		var l := OmniLight3D.new()
		l.light_color = Color("ff2a1a")
		l.omni_range = 3.5
		l.position.y = 0.45
		n.add_child(l)
		var t := n.create_tween().set_loops() if n.is_inside_tree() else null
		if t: t.tween_property(l, "light_energy", 0.2, 0.5)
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
		if gps.has("town"): gps["at"] = _next_stop()
		if gps.size(): return gps["at"]
		if _giver() != Vector3.INF: return _giver()
		if next_mission() >= 0 and not Town.wild and Town.spots.has("airport"): return Town.spots["airport"] if _next_place() in Places.ORDER or Town.id != "newyork" else Town.spots["launch"]
		var s := _next_sight()
		return s[1] if s.size() else Vector3.INF
	var s := now()
	if s.is_empty(): return Vector3.INF
	if player.floating and s["do"] in ["fix", "reach"] and s.get("out", false) != space.out: return Space.HATCH if not space.out else Space.OUTSIDE
	match s["do"]:
		"enter": return car.global_position if is_instance_valid(car) else Vector3.INF
		"gates": return s["way"][mini(leg, s["way"].size() - 1)]
		"tail", "escort":
			for f in foes:
				if s["do"] == "escort" and is_instance_valid(f) and not f.dead: return f.global_position
			return prey.global_position if is_instance_valid(prey) else Vector3.INF
		"rocket": return Town.spots.get("launch", Space.GATE)
		"swarm":
			var near := Vector3.INF
			for c in _air_marks():
				if c.global_position.distance_to(me()) < near.distance_to(me()): near = c.global_position
			return near
		"fix":
			var near := Vector3.INF
			for i in s["way"].size():
				var p: Vector3 = s["way"][i]
				if not _done_at.has(i) and p.distance_to(me()) < near.distance_to(me()): near = p
			return near
		"take": return item_at
		"blow":
			var near := Vector3.INF
			for c in aims:
				if is_instance_valid(c) and not c.wrecked and c.global_position.distance_to(me()) < near.distance_to(me()): near = c.global_position
			return near
		"clear", "last":
			var near := Vector3.INF
			if is_instance_valid(hunters):
				for c: Car in hunters.marks() if not hunters.air() else _air_marks():
					if c.global_position.distance_to(me()) < near.distance_to(me()): near = c.global_position
			return near
		"waves":
			if _wave == 0: return s["at"]
			var best := Vector3.INF
			for f in foes:
				if is_instance_valid(f) and not f.dead and f.global_position.distance_to(me()) < best.distance_to(me()): best = f.global_position
			return best if best != Vector3.INF else s["at"]
		"race":
			return _corner(legs[mini(leg, legs.size() - 1)])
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
	car.care = (0.45 if mission >= 0 and _steps_do() == "race" else 1.0) * (1.0 - 0.15 * mercy())      # racing is knocking
	if f > 8: hurt((f - 7) * 1.4 * car.care, Vector3.INF)
	if f > 4 and mission >= 0:
		dents += 1
		if passenger and not ui.talking():
			ui.say([[_rider, ["Careful!", "I would like to arrive in one piece.", "My notes are on the floor now." if _rider == "Dr. Owusu" else "Easy! Easy!"][dents % 3]]])

## How often this very part went wrong: each time it gets a little gentler.
func _steps_do() -> String: return str(job["steps"][step].get("do", "")) if job.has("steps") and step < job["steps"].size() else ""
func mercy() -> int: return mini(_tries, 4) if mission >= 0 and _hard == Vector2i(mission, step) else 0

func fail(why: String, word := "Mission failed") -> void:
	if state != "play" or _over: return
	if bot: print("  failed: ", why)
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
		if not Town.wild and (Town.id == "open" or me().distance_to(HOME) > 1500): await _travel(Earth.nearest(me().x + Earth.ox, me().z + Earth.oz).id, "Somebody found you")
		if it != _run: return
		cash = maxi(0, cash - 100)
		_save()
		_dress()
		_own_car()
		_stand(HOME, _home_yaw())
		state = "play"
		_mouse(true)
		_roam()
		ui.fade(false, 0.6)
		ui.note(why)
	else: ui.failed(word, why)

func _pass() -> void:
	busy = true
	var it := _run
	left = -1
	_clear_step()
	ring.visible = false
	police.off = true
	if job.has("side"):
		_paid()
		return
	ui.quiet()
	if passenger:
		var out := car.global_transform * Vector3(-1.6, 0, 0.3)
		car.door("R", true)
		await get_tree().create_timer(0.5).timeout
		if it != _run: return
		_set_passenger(false)
		doctor = Folk.spawn(_body_of(_rider), "friend", out)
		world.add_child(doctor)
		doctor.goal = out - car.global_basis.x * 3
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
	police.off = Town.wild
	if not bot and mission < SIDE:
		_scene_from = Time.get_ticks_msec()
		state = "scene"
		if in_car: car.handbrake = true
		if car is Craft and in_car and (car as Craft).way in ["air", "hover"]: car.freeze = true
		_mouse(false)
		ui.pad.clear()
		ui.pad.mode = "none"
		ui.pages.scene("", "", _named(job["end"]), func() -> void: told.emit())
		await told
		if it != _run: return
		if is_instance_valid(car): car.freeze = false
		state = "end"
	ui.quiet()
	ui.pad.clear()
	ui.pad.mode = "none"
	_mouse(false)
	_music("theme" if not Town.wild else "space")
	Sound.play("passed", -5)
	var par: Array = job["par"]
	var medal := "Gold" if used < par[0] and dents < 3 else ("Silver" if used < par[1] else "Bronze")
	var pay: int = job["pay"] + {"Gold": 200, "Silver": 100, "Bronze": 0}[medal]
	cash += pay
	var rank := ["Bronze", "Silver", "Gold"]
	if rank.find(medal) > rank.find(done.get(job["id"], "")): done[job["id"]] = medal
	if not times.has(job["id"]) or used < times[job["id"]]: times[job["id"]] = used
	rep += int(job.get("rep", 0))
	if used < 0: rep += 0
	var rows := [["Time", "%d:%02d" % [int(used) / 60, int(used) % 60]], ["Best time", "%d:%02d" % [int(times[job["id"]]) / 60, int(times[job["id"]]) % 60]], ["Pay", "₵" + Pages.money(pay).trim_prefix("₵")], ["Reputation", "+%d" % int(job.get("rep", 0))]]
	if job.has("gun"):
		guns[job["gun"]] = maxi(int(guns.get(job["gun"], 0)), 90)
		rows.append(["New", Combat.GUNS[job["gun"]]["name"]])
	_save()
	var nx := next_mission()
	ui.passed(medal, rows, mission, nx)

## The next part needs something else to ride than what you sit in.
func _other_ride(s: Dictionary) -> bool:
	var st: Dictionary = s.get("at_start", {})
	if st.get("foot", false) or not st.has("kind") or s["do"] == "enter": return false
	var k: String = st["kind"]
	var have: String = car.kind if in_car and is_instance_valid(car) else ""
	return k != have and (Craft.MORE.has(k) or k == "rover" or Craft.MORE.has(have))

func _next_step() -> void:
	if now().has("then_stars"): police.off = false; police.set_stars(int(now()["then_stars"]))
	Town.spots["here"] = me()
	if now().get("do", "") == "drive": Town.spots["there"] = me()
	if step + 1 >= job["steps"].size(): _pass()
	elif job["steps"][step + 1].get("travel", false): begin(mission, step + 1)      # the next part is in another city
	elif _other_ride(job["steps"][step + 1]): begin(mission, step + 1)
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
			fail(s.get("late", "The talk started without her, and the people with the money went home."), "Too late")
			return
	if s.has("rocks"): _rocks(dt, float(s["rocks"]))
	if s.has("health") and in_car and car.hp < 70 and car.burning <= 0 and _hurt < 2: car.hp += 3.0 * dt
	if is_instance_valid(car) and car.wrecked and (in_car or passenger or s["do"] in ["enter", "race", "gates", "swarm"]):
		fail("The car is gone.")
		return
	match s["do"]:
		"blow": _blow(s, dt)
		"clear":
			ui.boss("%d left" % hunters.left() if hunters.left() else "", -1)
			_still = _still + dt if hunters.over() else 0.0
			if _still > 1.2: _next_step()
		"waves": _waves(s, dt)
		"last":
			_still -= dt
			ui.clock(_still)
			if _still <= 0:
				ui.clock(-1)
				_next_step()
		"enter":
			if in_car and car.kind == s.get("kind", "sports"): _next_step()
		"meet": _meet(s, dt)
		"gates": _gates(s)
		"fix": _fix(s, dt)
		"tail": _tail(dt)
		"escort": _escort(s, dt)
		"swarm":
			var n := 0
			for x in fleet:
				if is_instance_valid(x.craft) and not x.craft.wrecked: n += 1
			ui.boss("%d in the air" % n if n else "", -1)
			_still = _still + dt if n == 0 else 0.0
			if _still > 1.2: _next_step()
		"land":
			_show_ring(s["at"], 8)
			if in_car and car is Craft and (not (car as Craft).flying or (car as Craft).way == "hover" and (car as Craft)._low < 10) and absf(car.speed) < 3 and _flat(s["at"]) < s.get("r", 420.0): _next_step()
		"rocket":
			if Town.id == "station":
				if me().distance_to(Space.GATE) < 1.6 and not space.out: _voyage(s["to"], true)
			else:
				_show_ring(target(), 1.4)
				if not in_car and player.global_position.distance_to(target()) < 2.0: _voyage(s["to"], true)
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
			_show_ring(s["at"], minf(s.get("r", 8.0), 3) if not s.get("sea", false) else 10.0)
			if s.get("sea", false): ring.global_position.y = Town.sea + 0.8
			if (me().distance_to(s["at"]) if player.floating else _flat(s["at"])) < s.get("r", 8.0) * (2.0 if s.get("sea", false) else 1.0) and (not s.get("foot", false) or not in_car): _next_step()
		"fight":
			if s.has("guard") and me().distance_to(s["guard"]) > 60: _far += dt
			else: _far = 0
			if _far > 6: fail("You left the door, and they walked straight in.")
			elif foes.all(func(f: Variant) -> bool: return not is_instance_valid(f) or f.dead): 
				_still += dt
				if _still > 1.0: _next_step()
		"take":
			_show_ring(item_at, 0.9)
			if not in_car and player.global_position.distance_to(item_at) < 1.9:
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
	var boat: bool = car is Craft and (car as Craft).way == "water"
	var up: bool = car is Craft and not boat
	_show_ring(g, 7 if not boat else 12)
	if boat: ring.global_position.y = Town.sea + 0.8
	if up: _ring_up(g, 26.0, legs[mini(leg + 1, legs.size() - 1)])
	if (me().distance_to(g) if up else _flat(g)) < (32.0 if up else (9.5 if not boat else 15.0)):
		leg += 1
		Sound.play("ui-tap", -4)
		if leg >= legs.size():
			_next_step()
			return
	for r: Array in runners:
		if r[1] >= legs.size():
			fail("%s got there first." % r[2], "Second place")
			return

func _left_of(n: int, p: Vector3) -> float:
	var l := 0.0
	var at := Vector2(p.x, p.z)
	for i in range(n, legs.size()):
		var c := _corner(legs[i])
		l += at.distance_to(Vector2(c.x, c.z))
		at = Vector2(c.x, c.z)
	return l

func _corner(v: Variant) -> Vector3:
	if v is Vector3: return v
	var c := Town.crossing(v)
	return Vector3(c.x, Town.height(c.x, c.y), c.y)

func _flat(p: Vector3) -> float: return Vector2(me().x - p.x, me().z - p.z).length()

func _physics_process(dt: float) -> void:
	_t_shot -= dt
	if state != "play" or mission < 0 or _over: return
	var what: String = now().get("do", "")
	if not what in ["race", "chase", "tail", "escort", "blow"]: return
	for r: Array in runners:
		if is_instance_valid(r[0]) and r[0].driver and not r[0].wrecked and not (what == "chase" and r[0].hp <= 40): _run_on(r, what, dt)

## One of the others drives, sails or flies to the next corner.
func _run_on(r: Array, what: String, dt: float) -> void:
	var c: Car = r[0]
	var race := what == "race"
	if r[1] >= legs.size():
		if race or what == "tail" or what == "escort":
			c.throttle = 0
			c.handbrake = true
			return
		if now().has("way") and now()["way"] is String: legs.append_array(_auto(4, c, legs[-1], legs[-2] if legs.size() > 1 else -1))
		else:                                        # and the same way back
			legs.reverse()
			r[1] = 1
	var to := _corner(legs[r[1]])
	var here := Vector2(c.global_position.x, c.global_position.z)
	var d := here.distance_to(Vector2(to.x, to.z))
	var easy := mercy()
	if d < (11.0 if not c is Craft else (16.0 if (c as Craft).way == "water" else 40.0)):
		r[1] += 1
		return
	var want := 17.0
	match what:
		"race":
			want = (16.2 if mission < 6 else 18.0) - easy * 1.2
			if c is Craft: want = 19.5 - easy * 0.7
			var more := (_left_of(r[1], c.global_position) - _left_of(leg, me())) * (0.07 + 0.04 * easy)
			if c is Craft and (c as Craft).way != "water": want = clampf(41.0 - easy * 1.5 + more, 27.0 - 2 * easy, 52.0 - easy) - runners.find(r) * 1.4
			else: want = clampf(want + more, (10.5 if mission < 6 else 12.0) - 1.5 * easy, (20.0 if mission < 6 else 22.0) - 1.4 * easy) - runners.find(r) * 0.8
		"chase":
			if c is Craft: want = 17.0 if (c as Craft).way == "water" else 38.0
			if c.global_position.distance_to(me()) > 55: want *= 0.66
		"blow": want = 11.0 if not c is Craft else 6.0
		"tail": want = 10.5 if c.global_position.distance_to(me()) < 70 else 6.0
		"escort": want = _escort_pace(c)
	if c is Craft:
		var y := to
		if (c as Craft).way != "water": y.y = maxf(to.y, Town.land(here.x, here.y) + 40)
		c.head_for(y, want, dt)
		return
	if want <= 0.1:
		c.handbrake = absf(c.speed) < 1.5
		c.throttle = 0.0 if c.handbrake else -signf(c.speed)
		c.steer = 0
		return
	# held up: back a little, and in the end past whatever stands there
	r[3] = r[3] + dt if absf(c.speed) < 1.0 else maxf(0, r[3] - dt * 2)
	if r[3] > 2.5:
		c.handbrake = false
		c.throttle = -1
		c.steer = 0.7 if int(r[3]) % 2 else -0.7
		if r[3] > 4.2:
			r[3] = 0.0
			if not cam.is_position_in_frustum(c.global_position):
				var on := Town.road_near(c.global_position.move_toward(to, 12))
				var yaw := atan2(to.x - on[0].x, to.z - on[0].z)
				c.global_transform = Transform3D(Basis(Vector3.UP, yaw), on[0] + Vector3.UP * 0.3)
				c.reset_physics_interpolation()
		return
	var room := traffic.room(c, 24.0)
	if Town.id != "accra":
		if room[1] != null and room[1] != car and float(room[0]) < 13:
			var ahead := c.global_transform * Vector3((2.9 if not Town.left else -2.9), 0, 13)
			c.handbrake = false
			c.head_for(ahead, minf(want, 9.0), dt)
		else: Police.follow(c, to, want, dt)
		return
	# keep right, slow down for the corner
	var way := (Vector2(to.x, to.z) - here).normalized()
	var axis := Vector2(signf(way.x), 0) if absf(way.x) > absf(way.y) else Vector2(0, signf(way.y))
	var off := (3.4 if race else 3.8) if absf(to.x) < 1 and axis.x == 0 else 1.6
	var lane := Vector2(to.x, to.z) + Vector2(-axis.y, axis.x) * off
	var aim := lane - axis * maxf(0, (lane - here).dot(axis) - 13)
	want = minf(want, 8.0 + maxf(0, d - 14) * 0.45)
	if room[1] != null and room[1] != car and float(room[0]) < 14:             # round whatever is in the way
		aim += Vector2(axis.y, -axis.x) * 3.4 * clampf((14 - float(room[0])) / 8, 0, 1)
		want = minf(want, 10.0)
	c.handbrake = false
	c.head_for(Vector3(aim.x, 0, aim.y), want, dt)

## A way through the streets, made up on the spot: numbers of crossings, never straight back.
func _auto(n: int, c: Car, from := -1, last := -1) -> Array:
	var out: Array = []
	var g := Town.grid()
	var p := Vector2(c.global_position.x, c.global_position.z)
	if from < 0:
		var f := Vector2(c.global_basis.z.x, c.global_basis.z.z)
		var s := Town._part(p, true)
		var l: Dictionary = Town.links[s[0]]
		var to_b := (Town.crossing(l["b"]) - p).normalized().dot(f) > (Town.crossing(l["a"]) - p).normalized().dot(f)
		from = l["b"] if to_b else l["a"]
		last = l["a"] if to_b else l["b"]
		out.append(from)
	for i in n:
		var l: Array = Array(g.get_point_connections(from)).filter(func(x: int) -> bool: return x != last and Town.inner(x) and Town.crossing(x).x < 330)       # not out to the airport
		if l.is_empty(): l = [last] if last >= 0 else Array(g.get_point_connections(from))
		var fresh := l.filter(func(x: int) -> bool: return not out.has(x) and not legs.has(x))
		if fresh.size(): l = fresh
		last = from
		from = l[randi() % l.size()]
		out.append(from)
	return out

## Sets the others going: rivals of a race, somebody who flees, is followed or is guarded.
func _send_off(s: Dictionary) -> void:
	if is_instance_valid(prey) and prey != car: prey.queue_free()
	leg = 0
	prey_leg = 0
	legs = []
	var who: Array = s.get("rivals", [[s.get("car", "sedan"), s.get("name", "")]])
	var t := car.global_transform if is_instance_valid(car) else player.global_transform
	var gap: float = s.get("gap", {"race": -7.0, "chase": 26.0, "tail": 34.0, "escort": 16.0}[s["do"]])
	legs = _auto(int(s["way"]), car) if s["way"] is String else s["way"].duplicate()
	var n := 0
	for w: Array in who:
		var k: String = w[0]
		var c: Car
		if Craft.MORE.has(k): c = Craft.made(k)
		elif k == "sports": c = Car.make(Color(s["paint"]) if s.has("paint") else Color(["1d4f7a", "d9c23a", "e8e6df"][n % 3]), Color("16181b"), Color("2b2d30"))
		else: c = Car.make_kind(k, Color(s["paint"]) if s.has("paint") else Color(["1b1d20", "d9c23a", "e8e6df", "2f6b45"][n % 4]))
		c.set_meta("locked", true)
		world.add_child(c)
		var side := 0.0 if k in ["sedan"] and s["do"] == "tail" else (3.0 if s["do"] == "race" else 0.0) * (1 if n % 2 == 0 else -1) * (1.6 if c is Craft else 1.0)
		var at := t * Vector3(side, 0, gap * (1 if s["do"] != "race" else 1 + n))
		if s["do"] == "race" and not c is Craft: at = t * Vector3(3.1 * (1 if Town.left else -1) * (n % 2), 0, 6.5 * (n + 1))
		var yaw := t.basis.get_euler().y
		if c is Craft:
			at.y = Town.sea if (c as Craft).way == "water" else maxf(at.y, 60)
			if (c as Craft).way != "water": (c as Craft)._skin.set_shader_parameter("paint", Color("16181b"))
			(c as Craft).place(Transform3D(Basis(Vector3.UP, yaw), at), 0.0 if (c as Craft).way == "water" else 30.0)
		else:
			if s["do"] != "race":
				var r := Town.road_near(at)
				at = r[0]
				yaw = r[1] if absf(angle_difference(r[1], yaw)) < PI / 2 else r[1] + PI
			c.global_transform = Transform3D(Basis(Vector3.UP, yaw), Vector3(at.x, Town.height(at.x, at.z) + 0.3, at.z))
			c.reset_physics_interpolation()
			if s["do"] != "race": c.linear_velocity = c.global_basis.z * 7
		for x: Traffic.Trip in traffic.trips.duplicate():
			if x.car.global_position.distance_to(at) < 9:
				var o := x.car
				traffic.drop(o)
				o.queue_free()
		c.seat(_body_of(w[1]) if Cast.WHO.has(w[1]) else (Space.dress("m-bald", Color.WHITE, Color("8c1f22"), true) if Town.wild else Folk.look(Places.gang(n))))
		if s["do"] == "escort": c.set_meta("tough", 0.5 - 0.07 * mercy())
		if s["do"] == "escort": c.hp = 100
		runners.append([c, 0, w[1], 0.0])
		n += 1
	prey = runners[0][0] if s["do"] != "race" else null

func _chase(dt: float) -> void:
	if not is_instance_valid(prey): return
	var far := prey.global_position.distance_to(me())
	var fly := prey is Craft and (prey as Craft).way != "water"
	if in_car and far < (7.5 if not prey is Craft else 10.0) and car.throttle > 0.2 and prey.driver and not fly: prey.hp -= 3.5 * dt      # leaning on it wears it down as well
	_far = _far + dt if far > (120 if not fly else 700) else 0.0
	if _far > 6: fail(now().get("away", "They got away with the lens."))
	ui.boss(now().get("bar", "Their car"), clampf((prey.hp - 40) / 60.0, 0, 1))
	if prey.hp <= 40 or prey.wrecked:
		ui.boss("", 0)
		if fly:
			if not prey.wrecked: prey.explode()
			_still += dt
			if _still > 1.6: _next_step()
			return
		prey.hp = maxf(prey.hp, 30)
		prey.throttle = 0
		prey.handbrake = true
		if absf(prey.speed) < 1.0:
			s_at_prey()
			var p := prey.unseat()
			if p: p.queue_free()
			_next_step()

## Behind somebody without being noticed.
func _tail(dt: float) -> void:
	if not is_instance_valid(prey) or prey.wrecked:
		fail("Now nobody will ever know where they were going.")
		return
	var d := prey.global_position.distance_to(me())
	_seen_for += dt
	if _seen_for > 4: _still = clampf(_still + (dt * 0.7 if d < 8 else (dt * 0.33 if d < 13 else -dt * 0.15)), 0, 1)
	if prey.hp < _prey_hp - 4 and d < 12: _still = 1        # you ran into it, or shot at it
	_prey_hp = prey.hp
	_far = _far + dt if d > 115 else 0.0
	ui.boss("Too close!" if d < 13 else ("Losing them!" if d > 85 else "Keep your distance"), 1 - _still)
	if _still >= 1: fail("They saw you, and drove home by another way.", "Seen")
	elif _far > 5: fail("You lost them in the traffic.")
	elif runners.size() and runners[0][1] >= legs.size() and absf(prey.speed) < 1: 
		ui.boss("", 0)
		s_at_prey()
		_next_step()

## What comes next happens where they stopped.
func s_at_prey() -> void:
	Town.spots["there"] = prey.global_position
	Town.spots["beside"] = prey.global_transform * Vector3(3.4 if not Town.on_road(prey.global_transform * Vector3(3.4, 0, 0)) else -3.4, 0, 0)

func _escort_pace(c: Car) -> float:
	if c.global_position.distance_to(me()) > 75: return 0.0
	for f in foes:
		if is_instance_valid(f) and not f.dead and f.global_position.distance_to(c.global_position) < 58: return 0.0
	return 10.5

var _ambush := 0.0
func _escort(s: Dictionary, dt: float) -> void:
	if not is_instance_valid(prey) or prey.wrecked or prey.hp <= 8:
		fail(s.get("lost", "The lorry is gone, and everything in it."))
		return
	ui.boss(s.get("bar", "The lorry"), clampf(prey.hp / 100.0, 0, 1))
	var at: int = runners[0][1]
	for k: int in s["ambush"]:
		if at >= k and not _done_at.has(k) and prey.speed > 4:
			if _done_at.is_empty(): _won = {}
			_done_at[k] = true
			_open_at = k
			var n := 0
			for e: Array in s["gang"]:
				var to := _corner(legs[mini(at, legs.size() - 1)])
				var p := prey.global_position + (to - prey.global_position).limit_length(36 + n * 4)
				var r := Town.road_near(p)
				p = r[0] + Basis(Vector3.UP, r[1]).x * (5.5 if n % 2 else -5.5)
				var w := Folk.spawn(Folk.look(Places.gang(n + k)), "thug", p)
				w.hp = e[1]
				w.pay = 30
				world.add_child(w)
				w.arm(e[0])
				w.angry = true
				w.begin_to("fight")
				foes.append(w)
				n += 1
			ui.note("An ambush! Clear the road!")
			_ambush = 0
	_ambush += dt
	if _ambush > 70 and foes.size():                 # whoever still hides behind something gives up
		for f: Variant in foes:
			if is_instance_valid(f) and not f.dead:
				f.angry = false
				f.begin_to("flee")
		foes.clear()
		ui.note("The rest of them ran for it")
	for f in foes:
		if is_instance_valid(f) and not f.dead and f.doing == "fight" and f.global_position.distance_to(prey.global_position) < 55 and randf() < dt * (0.42 - 0.07 * mercy()):
			var from := f.eyes()
			Fx.tracer(from, prey.global_position + Vector3.UP)
			Sound.at("pistol-1", from, -2)
			prey.hp -= 1.2
	if _open_at >= 0 and foes.all(func(f: Variant) -> bool: return not is_instance_valid(f) or f.dead):
		_won[_open_at] = true
		_open_at = -1
		prey.hp = minf(100, prey.hp + 25)
		hp = minf(100, hp + 30)
		ui.note("The road is clear. The van can go on.")
	if at >= legs.size() and absf(prey.speed) < 1.5:
		ui.boss("", 0)
		s_at_prey()
		_next_step()

## A row of rings, on land, on water or in the air.
func _gates(s: Dictionary) -> void:
	var l: Array = s["way"]
	if step != _gates_of:
		_gates_of = step
		leg = 0
	var p: Vector3 = l[leg]
	var r: float = s.get("r", 9.0)
	var air := p.y > 15
	_show_ring(p, r)
	if air: _ring_up(p, r, (l[leg + 1] if leg + 1 < l.size() else p * 2 - me()) as Vector3)
	elif car is Craft and (car as Craft).way == "water": ring.global_position.y = Town.sea + 0.8
	if (me().distance_to(p) if air else _flat(p)) < r * 1.25 and (in_car or s.get("walk", false)):
		leg += 1
		Sound.play("ui-tap", -3)
		if leg >= l.size():
			_gates_of = -1
			_next_step()
			return
	ui.boss("%d of %d" % [leg + 1, l.size()], -1)

func _ring_up(p: Vector3, r: float, to: Vector3) -> void:
	ring.visible = false
	if _marks.is_empty(): _marks.append(_hoop())
	_marks[0].global_position = p
	_marks[0].scale = Vector3.ONE * r
	_marks[0].rotation.y = atan2(to.x - me().x, to.z - me().z)

## A colour for any car.
func _colour(c: Car, col: Color) -> void:
	if c is Craft and (c as Craft)._skin or c.get("_skin"): c._skin.set_shader_parameter("paint", col)
	else:
		for m: MeshInstance3D in c.find_children("*", "MeshInstance3D", true, false):
			if m.mesh == null: continue
			for i in m.mesh.get_surface_count():
				var o := m.get_surface_override_material(i)
				if o == null: o = m.mesh.surface_get_material(i)
				if o is StandardMaterial3D and String(o.resource_name).begins_with("Paint"):
					o = o.duplicate()
					o.albedo_color = col
					m.set_surface_override_material(i, o)

## You choose the colour of your own car.
func repaint(p: String) -> void:
	paint = p
	if is_instance_valid(car) and car.kind == "sports": _colour(car, Color(p))
	_save()

## What has to be destroyed: a convoy on the move, ships, or things that stand about with guards.
func _set_out(s: Dictionary) -> void:
	aims.clear()
	leg = 0
	var n := int(s["n"])
	var kind: String = s["kind"]
	var move := s.has("way")
	legs = []
	if move:
		if s["way"] is String:
			var from: Car = car if is_instance_valid(car) else null
			legs = _auto(int(s["way"]), from) if from else []
		else: legs = s["way"].duplicate()
	for i in n:
		var c: Car = Craft.made(kind) if Craft.MORE.has(kind) else Car.make_kind(kind, Color(["3f4a3c", "4a4f47", "39433f"][i % 3]) if kind != "interceptor" else Color("23262a"))
		c.set_meta("locked", true)
		world.add_child(c)
		aims.append(c)
		if move and legs.size() > 1:
			var a := _along(26.0 + i * (13.0 if kind != "ship" else 46.0))
			var y: float = a[0].y if not c is Craft else Town.sea
			if c is Craft: (c as Craft).place(Transform3D(Basis(Vector3.UP, a[1]), Vector3(a[0].x, y, a[0].z)), 4)
			else:
				var r := Town.road_near(a[0])
				var yaw: float = r[1] if absf(angle_difference(r[1], a[1])) < PI / 2 else r[1] + PI
				c.global_transform = Transform3D(Basis(Vector3.UP, yaw), r[0] + Vector3.UP * 0.35)
				c.reset_physics_interpolation()
			c.seat(Folk.look(Places.gang(i)))
			runners.append([c, a[2], "", 0.0])
		else:
			var p := Missions.corner(i * 3 + mission, 80, 380)
			var r := Town.road_near(p)
			var side := Basis(Vector3.UP, r[1]).x * 2.6
			c.global_transform = Transform3D(Basis(Vector3.UP, r[1]), Vector3(r[0].x + side.x, Town.height(r[0].x, r[0].z) + 0.35, r[0].z + side.z))
			c.reset_physics_interpolation()
			c.freeze = true                         # the ground there is only solid once you are near
			_guard(p + side * 1.8, i, ["pistol", "smg", "fists"][i % 3])
		c.hp = (80.0 if kind != "ship" else 160.0) - 10 * mercy()

func _guard(p: Vector3, n: int, arm: String, hp_ := 80.0) -> Folk:
	p = _stand_free(Vector3(p.x, Town.height(p.x, p.z), p.z))
	var w := Folk.spawn(Folk.look(Places.gang(n + step)) if not Town.wild else Space.dress(["m-stocky", "m-bald", "m-office", "m-swept"][n % 4], Color.WHITE, Color("8c1f22"), true), "thug", p)
	w.hp = hp_ - 8 * mercy()
	w.pay = 20 + randi() % 5 * 10
	world.add_child(w)
	w.arm(arm)
	w.angry = true
	w.begin_to("fight")
	var d := me() - w.global_position
	w.rotation.y = atan2(d.x, d.z)
	foes.append(w)
	return w

## A gunman who cannot find the way to you steps out somewhere you are not looking.
func come_round(w: Folk) -> void:
	if state != "play" or Town.wild or Folk.in_view(w.global_position, 1.0) and Town.clear(cam.global_position, w.global_position + Vector3.UP): return
	for k in 14:
		var a := randf() * TAU
		var p := me() + Vector3(sin(a), 0, cos(a)) * randf_range(17, 30)
		p = _stand_free(Vector3(p.x, Town.height(p.x, p.z), p.z))
		var eye := p + Vector3.UP * 1.5
		if p.distance_to(me()) < 13 or not Town.clear(eye, me() + Vector3.UP * 1.2): continue
		if Folk.in_view(p, 1.0) and Town.clear(cam.global_position, eye): continue
		w.global_position = p
		w.reset_physics_interpolation()
		return

## A place so far along the way: [where, facing, number of the next corner]
func _along(d: float) -> Array:
	var a := car.global_position if is_instance_valid(car) else me()
	for i in legs.size():
		var b := _corner(legs[i])
		var l := Vector2(b.x - a.x, b.z - a.z).length()
		if d <= l and l > 0.5: return [a.lerp(b, d / l), atan2(b.x - a.x, b.z - a.z), i]
		d -= l
		a = b
	return [a, 0.0, legs.size() - 1]

func _blow(s: Dictionary, dt: float) -> void:
	guns["smg"] = maxi(int(guns.get("smg", 0)), 90)      # you never stand there with an empty gun
	var n := 0
	for c in aims:
		if is_instance_valid(c) and not c.wrecked:
			n += 1
			if c.freeze and _flat(c.global_position) < 150: c.freeze = false
	ui.boss("%d %s left" % [n, s.get("what", "") if n != 1 else String(s.get("what", "")).trim_suffix("s")] if n else "", -1)
	_still = _still + dt if n == 0 else 0.0
	if _still > 1.4: _next_step()

## They come in waves; the last one brings their boss.
func _waves(s: Dictionary, dt: float) -> void:
	var at: Vector3 = s["at"]
	if _wave == 0:
		_show_ring(at, 3)
		if _flat(at) > (45.0 if s.get("wait", false) else 30.0): return
		_wave = 1
		_wave_in(s)
		return
	var n := 0
	var big: Folk = null
	for f in foes:
		if not is_instance_valid(f) or f.dead: continue
		n += 1
		if f.has_meta("boss"): big = f
	if big: ui.boss(s["boss"], clampf(big.hp / float(big.get_meta("boss")), 0, 1))
	elif int(s["waves"]) > 1: ui.boss("Wave %d of %d, %d left" % [_wave, s["waves"], n], -1)
	else: ui.boss("%d left" % n if n else "", -1)
	_far = _far + dt if _flat(at) > 110 else 0.0
	if _far > 8:
		fail("You left, and they took the place.")
		return
	if n > 0:
		_still = 0
		return
	_still += dt
	if _still < 2.2: return
	_still = 0
	if _wave >= int(s["waves"]):
		ui.boss("", 0)
		_next_step()
		return
	_wave += 1
	hp = minf(100, hp + 60)
	_wave_in(s)

func _wave_in(s: Dictionary) -> void:
	foes = foes.filter(func(f: Variant) -> bool: return is_instance_valid(f) and not f.dead)
	var at: Vector3 = s["at"]
	var n := maxi(2, int(s["n"]) - ceili(mercy() * 0.5))
	var last := _wave >= int(s["waves"]) and s.has("boss")
	if int(s["waves"]) > 1: ui.card("Wave %d of %d" % [_wave, s["waves"]])
	for i in n:
		var a := i * TAU / n + _wave * 1.3
		var d := 20.0 + (i * 7) % 13
		var p := at + Vector3(sin(a), 0, cos(a)) * d
		if s.get("wait", false): p = at + Vector3(sin(a), 0, cos(a)) * (6.0 + i % 3 * 3)
		var arm: String = ["pistol", "fists", "smg", "pistol", "shotgun", "rifle"][(i + _wave) % (4 if mission < 10 else 6)]
		_guard(p, i + _wave * 3, arm)
	if last:
		var a := _wave * 2.1
		var b := _guard(at + Vector3(sin(a), 0, cos(a)) * (9.0 if s.get("wait", false) else 24.0), 9, "rifle" if mission > 12 else "smg", 330.0)
		if Cast.WHO.has(s["boss"]) and not Town.wild:
			b.wear(Cast.body(s["boss"]))
		b.set_meta("boss", b.hp)
		b.pay = 200
		ui.card(s["boss"], Look.LOST)

var _gates_of := -1
var _open_at := -1
var _seen_for := 0.0
var _t_shot := 0.0                          # when the next enemy plane may shoot
var _prey_hp := 100.0

func _hoop() -> Node3D:
	var m := TorusMesh.new()
	m.inner_radius = 0.94
	m.outer_radius = 1.0
	m.rings = 48
	m.ring_segments = 8
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = Color("ffb02e")
	m.material = mat
	var mi := MeshInstance3D.new()
	mi.mesh = m
	mi.rotation.x = PI / 2
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	var n := Node3D.new()
	n.add_child(mi)
	world.add_child(n)
	return n

## Talks to somebody, then goes on.
func _meet(s: Dictionary, dt: float) -> void:
	if not is_instance_valid(space): _show_ring(s["at"], 1.6)
	if _still > 0:
		_still += dt
		if _still > 0.6 and not ui.talking(): _next_step()
	elif (me().distance_to(s["at"]) if player.floating else _flat(s["at"])) < (2.6 if not in_car else 7.0) and (not in_car or absf(car.speed) < 2):
		_still = 0.01
		if is_instance_valid(doctor):
			doctor.talk_to = null
			doctor.begin_to("talk", 60)
		ui.say(_named(s["talk"]), true)

## Things to mend, switch off or fetch: stay close to each for a moment.
func _fix(s: Dictionary, dt: float) -> void:
	var g := target()
	if g == Vector3.INF:
		ui.boss("", 0)
		_next_step()
		return
	if s.get("touch", false):
		_show_ring(g, 3.0)
		ui.boss("%s: %d of %d" % [s["word"], _done_at.size(), s["way"].size()], -1)
		if _flat(g) < (7.5 if in_car else 2.6):
			for i in s["way"].size():
				if (s["way"][i] as Vector3).is_equal_approx(g): _got_thing(s, i)
		return
	if not player.floating: _show_ring(g, 1.6)
	elif _marks.is_empty() or not is_instance_valid(_marks[-1]): _marks.append(_hoop())
	if player.floating:
		_marks[-1].global_position = g
		_marks[-1].scale = Vector3.ONE * (0.42 + 0.04 * sin(Time.get_ticks_msec() * 0.004))
	var near := (me() if player.floating else player.global_position).distance_to(g) < (1.5 if player.floating else 3.0) and not in_car
	_still = _still + dt if near else maxf(0, _still - dt * 2)
	var secs: float = s.get("secs", 3.0)
	var n: int = s["way"].size()
	ui.boss(s.get("word", "Working") if near else "%d of %d" % [_done_at.size() + 1, n], _still / secs if near else -1.0)
	if _still >= secs:
		_still = 0
		for i in n:
			if (s["way"][i] as Vector3).is_equal_approx(g): _done_at[i] = true
			if (s["way"][i] as Vector3).is_equal_approx(g) and s.has("thing") and i < _marks.size() and is_instance_valid(_marks[i]):
				if s["thing"] == "intruder":                 # knocked out, he drifts away
					Sound.play("body-fall-1", -4)
					var m := _marks[i]
					var away := (m.global_position - me()).normalized() * 0.8
					create_tween().tween_property(m, "position", m.position + away, 5.0)
					create_tween().tween_property(m, "rotation", Vector3(1.4, 0.6, 0.9), 5.0)
				else: _marks[i].visible = false
		Sound.play("ui-go", -5)

func _got_thing(s: Dictionary, i: int) -> void:
	_done_at[i] = true
	Sound.play("ui-go", -4)
	var m: Node3D = _marks[i] if i < _marks.size() else null
	match s["thing"]:
		"person":
			ui.say([["", ["You're safe now. Hold on.", "Thank you! There are more of us!", "Get us out of here!"][i % 3]]])
			if is_instance_valid(m): m.queue_free()
		"beacon":
			if is_instance_valid(m): (m.get_node("Light") as OmniLight3D).visible = true
			Sound.play("ui-switch", 0)
		_: if is_instance_valid(m): m.visible = false
	ui.note("%d of %d" % [_done_at.size(), s["way"].size()])

## A tall mast with a lamp that you switch on.
func _beacon() -> Node3D:
	var n := Node3D.new()
	var grey := StandardMaterial3D.new()
	grey.albedo_color = Color("8d979c")
	grey.metallic = 0.6
	grey.roughness = 0.45
	for e: Array in [[Vector3(1.1, 0.3, 1.1), 0.15], [Vector3(0.5, 1.2, 0.5), 0.9], [Vector3(0.16, 5.0, 0.16), 4.0]]:
		var mi := MeshInstance3D.new()
		var b: PrimitiveMesh = BoxMesh.new() if e[0].y < 3 else CylinderMesh.new()
		if b is BoxMesh: (b as BoxMesh).size = e[0]
		else:
			(b as CylinderMesh).height = 5.0
			(b as CylinderMesh).top_radius = 0.06
			(b as CylinderMesh).bottom_radius = 0.1
		mi.mesh = b
		mi.material_override = grey
		mi.position.y = e[1]
		n.add_child(mi)
	var head := MeshInstance3D.new()
	var s := SphereMesh.new()
	s.radius = 0.28
	s.height = 0.56
	head.mesh = s
	var glow := StandardMaterial3D.new()
	glow.albedo_color = Color("3fd8a0")
	glow.emission_enabled = true
	glow.emission = Color("3fd8a0")
	head.material_override = glow
	head.position.y = 6.6
	n.add_child(head)
	var l := OmniLight3D.new()
	l.name = "Light"
	l.light_color = Color("6affc0")
	l.omni_range = 18
	l.light_energy = 3
	l.position.y = 6.4
	l.visible = false
	n.add_child(l)
	return n

func _put_thing(k: String, p: Vector3, i := 0) -> Node3D:
	if k == "intruder":
		var w := Space.dress(["m-stocky", "m-bald", "m-swept"][i % 3], Color.WHITE, Color("8c1f22"), false)
		var h := Node3D.new()
		h.add_child(w)
		world.add_child(h)
		w.position.y = -1.1
		w.play("idle", 0)
		h.global_position = p
		h.rotation.y = randf() * TAU
		return h
	if k == "person":
		var w := Folk.spawn(Folk.look(Places.look()), "friend", Vector3(p.x, Town.floor_at(p), p.z))
		world.add_child(w)
		w.begin_to("stay")
		return w
	var n := _make_item(k) if k != "beacon" else _beacon()
	world.add_child(n)
	n.global_position = Vector3(p.x, Town.floor_at(p) + 0.02, p.z)
	return n

## Pieces of rock come down round you.
func _rocks(dt: float, often: float) -> void:
	_rock -= dt
	if _rock > 0: return
	_rock = randf_range(0.6, 1.4) * often * (1.0 + 0.25 * mercy())
	var v := car.linear_velocity if in_car else player.velocity
	var a := randf() * TAU
	var p := me() + Vector3(v.x, 0, v.z) * 1.5 + Vector3(sin(a), 0, cos(a)) * randf_range(9.5, 32)
	p.y = Town.height(p.x, p.z)
	var from := p + Vector3(randf_range(-60, 60), 130, randf_range(-60, 60))
	if now().get("rock", "") == "lava" and _peak != Vector3.INF: from = p + (_peak - p).limit_length(150) * Vector3(1, 0, 1) + Vector3.UP * 120
	var n := Node3D.new()
	n.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	world.add_child(n)
	var mi := MeshInstance3D.new()
	var m := SphereMesh.new()
	m.radius = 0.7
	m.height = 1.2
	m.radial_segments = 10
	m.rings = 6
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color("2a211c")
	mat.emission_enabled = true
	mat.emission = Color("ff6a1c")
	mat.emission_energy_multiplier = 1.4
	m.material = mat
	mi.mesh = m
	n.add_child(mi)
	Fx.flames(n, Vector3.ZERO)
	n.global_position = from
	var run := _run
	var t := n.create_tween()
	t.tween_property(n, "global_position", p, 1.35).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	t.tween_callback(func() -> void:
		n.queue_free()
		if run == _run: Fx.blast(p, false))

## A small job is done: money, and on you go.
func _paid() -> void:
	var pay := int(job["pay"])
	if passenger:
		_set_passenger(false)
		var out := car.global_transform * Vector3(-1.7, 0, 0.3)
		var w := Folk.spawn(_body_of(_rider), "friend", out)
		world.add_child(w)
		w.goal = out - car.global_basis.x * 4
		w.begin_to("go")
		get_tree().create_timer(12, false).timeout.connect(func() -> void: if is_instance_valid(w): w.queue_free())
	jobs += 1
	cash += pay
	busy = false
	Sound.play("passed", -8)
	ui.card("₵%d" % pay)
	ui.note(["Thank you! Keep the change.", "Good work. Come back for more.", "Nicely done."][jobs % 3])
	for f in foes:
		if is_instance_valid(f) and f.dead: pass
	foes.clear()
	_save()
	_roam()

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
	doctor = Folk.spawn(_body_of(_rider), "friend", Vector3(at.x, Town.height(at.x, at.z), at.z))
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
		if c.wrecked or c == prey and c.driver or c.has_meta("locked"): continue
		var l := c.global_transform.affine_inverse() * player.global_position
		if absf(l.y) > 2.6: continue
		var sz: Vector3 = c.spec["size"]
		var d := Vector2(maxf(0, absf(l.x) - sz.x * 0.5), maxf(0, absf(l.z) - sz.z * 0.5)).length()
		# a plane is big: its button shows from anywhere round it, under the wings too
		if c is Craft and (c as Craft).way in ["air", "hover"]: d *= 2.2 / (9.0 if c.kind == "jetliner" else 5.0)
		if d < near and d < 2.2 and absf(c.speed) < 7:
			near = d
			best = c
	return best

var _asked := -99999
## Planes, boats and booked flights do not belong to a mission. The first press says so, the second leaves the mission.
func _free_to_go(what: String) -> bool:
	if mission < 0: return true
	if Time.get_ticks_msec() - _asked > 7000:
		_asked = Time.get_ticks_msec()
		ui.note("You're on a mission. Press again to leave it and %s" % what)
		return false
	_asked = -99999
	_run += 1
	ui.quiet()
	_clear_job()
	_roam()
	ui.show_hud(true)
	return true

## Takes the airliner that stands ready, out on the runway and pointing along it.
func _fly_liner() -> void:
	ui.resume.emit()
	if busy or in_car or not is_instance_valid(extras): return
	if police.stars > 0:
		ui.note("Lose the police first")
		return
	busy = true
	var it := _run
	await ui.fade(true, 0.3)
	if it != _run: return
	var c: Craft = null
	for q: Variant in extras.planes:
		if is_instance_valid(q) and q.kind == "jetliner" and not q.wrecked and not q.driver: c = q
	if c == null: c = extras._craft("jetliner", Transform3D.IDENTITY)
	c.place(Transform3D(Basis(), Vector3(Town.spots["runway"], 0.1, -430)))
	car = c
	_sit()
	_yaw = 0
	busy = false
	ui.fade(false, 0.4)
	ui.note("Hold Gas, then Up when you are fast")

## `only` is "ride" for getting in and out, "thing" for everything else, or nothing for whichever is near.
func use(only := "") -> void:
	if state != "play" or busy or player.down: return
	if in_car:
		var no := _may_leave()
		if _can_bail(): _bail()
		elif no != "": ui.note(no)
		elif passenger: ui.say([[_rider, "Where are you going? We're not there yet."]], true)
		elif car is Craft: _step_out()
		else: _get_out()
		return
	if player.floating:
		_float_use()
		return
	if is_instance_valid(room):
		_in_use()
		return
	if only == "ride":              # what is not a vehicle still answers to this button
		only = "" if _nearest_car() == null else only
		var cc := _nearest_car()
		var bb := _near_beast() if cc == null else null
		if cc and _own_way(cc): _get_in(cc)
		elif bb and not bb.tame: _get_in(wild.saddle(bb))
		if cc or bb and not bb.tame: return
	if mission < 0 and player.global_position.distance_to(SHOP_AT) < 2.6 and police.stars == 0:
		_shop()
		return
	if _at_desk():
		if police.stars > 0: ui.note("Lose the police first")
		elif _free_to_go("fly"): _departures()
		return
	if _at_launch():
		if police.stars > 0: ui.note("Lose the police first")
		else: _launches()
		return
	if _at_work():
		_work()
		return
	if is_instance_valid(bustle) and bustle.seller() != "":
		bustle.trade()
		return
	var c := _nearest_car() if only == "" else null
	if c:
		if _own_way(c): _get_in(c)
		return
	var b := _near_beast()
	if b and only != "" and not b.tame: b = null
	if b:
		if b.tame:
			wild.adopt(b)
			pet = b.kind
			ui.note("It goes where you go now")
			_save()
		else: _get_in(wild.saddle(b))
		return
	if _at_door():
		_go_in()
		return
	for w in Folk.all:
		if not w.dead and w.doing != "down" and w.role != "thug" and w.global_position.distance_to(player.global_position) < 2.4:
			w.greet()
			return
	if only == "thing": use("ride")

## Whether you can take this now. A plane in the middle of a mission asks first, unless it is the mission's own.
func _own_way(c: Car) -> bool:
	return not c is Craft or c == car or (c as Craft).way == "beast" or job.has("side") or _free_to_go("sail" if (c as Craft).way == "water" else "fly")

## How far from the middle you stand to get in.
static func _door_off(c: Car) -> float:
	return {"airplane": 1.0, "ufo": 3.3, "boat": 1.5, "horse": 0.9, "camel": 1.0, "elephant": 1.6}.get(c.kind, (c.spec["size"] as Vector3).x * 0.5 + 0.42)

## High enough over the ground to jump out with a parachute.
func _can_bail() -> bool:
	if not in_car or mission >= 0 or Town.wild or not car is Craft or not (car as Craft).way in ["air", "hover"]: return false
	return (car as Craft).below() > 30

func _bail() -> void:
	var c := car as Craft
	var v := c.linear_velocity
	var at := c.global_transform * Vector3(-(c.spec["size"] as Vector3).x * 0.5 - 1.5 if c.kind != "jetliner" else -4.5, -1.0, (c.spec["seat"] as Vector3).z)
	var yaw := c.global_rotation.y
	_leave()
	car = null
	_stand(Vector3(at.x, 0, at.z), yaw)
	player.global_position = at
	player.velocity = v * 0.6
	player.chute_in(1.1)
	player.reset_physics_interpolation()
	ui.note("Your parachute opens by itself. Steer with the stick")

## Why you cannot get out here, or nothing.
func _may_leave() -> String:
	if car.burning > 0 or car.wrecked: return ""
	if car is Craft:
		var c := car as Craft
		match c.way:
			"air": if c.flying or c.air_speed > 4: return "Land first" if c.flying else "Slow down first"
			"hover": if c.below() > 3.4: return "Go down first"
			"water": return "Get closer to the shore" if extras.ashore(c.global_position) == Vector3.INF else ("Slow down first" if absf(c.speed) > 5 else "")
	return "Slow down first" if absf(car.speed) > 4 else ""

func _near_beast() -> Wildlife.Beast:
	return wild.near(player.global_position) if is_instance_valid(wild) and mission < 0 else null

## Thrown off an animal that was shot.
func thrown() -> void:
	var at := car.global_position
	var yaw := car.global_rotation.y
	_leave()
	car = null
	_stand(at, yaw)
	hurt(10, Vector3.INF)

func felled(kind: String, tame: bool) -> void:
	if tame:
		police.crime(me(), 1, true)
		return
	var pay := 80 if kind in ["lion", "bear", "wolf", "elephant"] else 20
	cash += pay
	ui.note("The farmers pay ₵%d" % pay)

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
	var to := c.global_transform * Vector3(out * _door_off(c), 0, (c.spec["seat"] as Vector3).z)
	if c is Craft: to = player.global_position.move_toward(Vector3(to.x, player.global_position.y, to.z), 1.6 if (c as Craft).way != "water" else 0.5)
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
	if not taken and not (car is Craft and (car as Craft).way == "beast"): Sound.at("car-start", car.global_position, -4)
	if car is Craft and mission < 0: ui.note(["Gas to roll, then pull up", "Up and down with the stick", "Mind the shallow water", "Easy, now"][["air", "hover", "water", "beast"].find((car as Craft).way)])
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
	var half: float = _door_off(c) + 0.13
	var z: float = (c.spec["seat"] as Vector3).z
	var way := 1.0
	var q := PhysicsRayQueryParameters3D.create(c.global_position + Vector3.UP, c.global_transform * Vector3(half + 0.5, 1, z), 1)
	if get_world_3d().direct_space_state.intersect_ray(q): way = -1.0
	var spot := c.global_transform * Vector3(way * half, 0, z)
	var yaw := c.global_rotation.y
	if c is Craft and (c as Craft).way == "water": spot = extras.ashore(c.global_position)
	_leave()
	c.handbrake = true
	if c is Craft and (c as Craft).way == "beast" and is_instance_valid(wild):
		var b := wild._add(c.spec["animal"], c.global_position, yaw, c.global_position)
		b.hp = minf(b.hp, c.hp * 1.2)
		b.size = 1.0
		car = null
		c.queue_free()
		_stand(spot, yaw)
		return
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
var _locked: Folk = null
var _signed := 0.0

## Keeps your aim on the one in front of you, until they fall, get away, or you let go.
func _lock_on() -> void:
	if _locked != null:
		_locked = null
		return
	if not in_car: _locked = _mark(cam.global_position, -cam.global_basis.z, 0.6, 60)
	Sound.ui("ui-pick" if _locked else "ui-no")
	ui.note("Target locked" if _locked else "Nobody to lock on to")

func _hold_lock(dt: float) -> void:
	if _locked == null: return
	if not is_instance_valid(_locked) or _locked.dead or in_car or _locked.global_position.distance_to(player.global_position) > 60:
		_locked = null
		return
	var to := _locked.global_position + Vector3.UP * 1.25 - (player.global_position + Vector3.UP * 1.5)
	_yaw = lerp_angle(_yaw, atan2(to.x, to.z), 1 - exp(-9 * dt))
	_pitch = lerpf(_pitch, clampf(atan2(to.y, Vector2(to.x, to.z).length()), -0.8, 0.4), 1 - exp(-9 * dt))
	if gun not in ["fists", "bomb"]: _raised = maxf(_raised, 0.3)

# ---- jumps, one after another, and what is said about them
var _aloft := 0.0
var _run_of := 0
var _run_left := 0.0

func _tricks(dt: float) -> void:
	_hold_lock(dt)
	_signed -= dt
	_run_left -= dt
	if _run_left < 0: _run_of = 0
	if in_car and not car is Craft and not Town.wild and absf(car.speed) > 6 and not car.wheels_down():
		_aloft += dt
	else:
		if _aloft > 0.8 and in_car and not car.wrecked:
			var pay := int(_aloft * 380)
			cash += pay
			ui.note("Air stunt! %.1f s, +₵%d" % [_aloft, pay])
			Sound.play("ui-go")
		_aloft = 0

func _mark(from: Vector3, look: Vector3, wide: float, far: float) -> Folk:
	if is_instance_valid(_locked) and not _locked.dead and Town.clear(from, _locked.global_position + Vector3.UP * 1.3): return _locked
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

## A car, boat or ship that has to go, near where you look.
func _mark_car(from: Vector3, look: Vector3, wide: float, far: float) -> Car:
	var l: Array = aims.duplicate()
	if is_instance_valid(hunters): l.append_array(hunters.marks())
	if is_instance_valid(prey) and prey != car and prey.driver: l.append(prey)
	var best: Car = null
	for c: Variant in l:
		if not is_instance_valid(c) or c.wrecked: continue
		var to: Vector3 = c.global_position + Vector3.UP * 0.8 - from
		if to.length() > far or look.angle_to(to) > wide or not Town.clear(from, c.global_position + Vector3.UP * 1.2): continue
		wide = look.angle_to(to)
		best = c
	return best

func _fight(dt: float) -> void:
	_next_shot -= dt
	_raised -= dt
	var pad := ui.pad
	var held: bool = pad.fire or joy.fire() or not pad.touch and Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT) and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED
	if bot: held = bot_fire
	var tap := held and not _was_fire
	_was_fire = held
	if in_car and car is Craft and (car as Craft).guns:
		if held and _next_shot <= 0 and not _over: _nose_guns()
		return
	if _reload > 0:
		_reload -= dt
		if _reload <= 0: clip[gun] = mini(Combat.GUNS[gun]["clip"], _shots_left())
	if gun == "bomb":
		player.aim = false
		_aimed = Vector3.INF
		if tap and _next_shot <= 0 and not busy and not player.down: _throw()
		return
	if gun == "fists" and in_car and tap and way_armed() != "": take(way_armed())      # the hand finds a gun that fits a seat
	if gun == "fists":
		player.aim = false
		_aimed = Vector3.INF
		if held and not in_car and not busy and not player.down: punch("")
		return
	var g: Dictionary = Combat.GUNS[gun]
	var aiming: bool = pad.aim or joy.aim() or not pad.touch and Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT)
	if held or aiming: _raised = 1.3
	# a short tap still counts when the gun has to come up first
	_wish = 0.8 if tap else _wish - dt
	if in_car:
		if true:
			if held and _next_shot <= 0 and _reload <= 0:
				_car_shot(g)
				if not g["auto"]: _next_shot *= 1.3
		return
	player.aim = _raised > 0 and not busy and not player.down
	_aimed = Vector3.INF
	if not player.aim: return
	var f := -cam.global_basis.z
	var foe := _mark(cam.global_position, f, 0.24 if pad.touch or joy.on or bot else 0.07, 48)
	var at: Vector3
	var tin: Car = null if foe else _mark_car(cam.global_position, f, 0.2 if pad.touch or joy.on or bot else 0.05, 80)
	if foe: at = foe.global_position + Vector3.UP * (1.28 if foe.doing != "cower" else 0.7)
	elif tin: at = tin.global_position + Vector3.UP * 0.8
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
	if (_wish > 0 or held) and _next_shot <= 0 and _reload <= 0 and absf(angle_difference(player.rotation.y, player.aim_yaw)) < 0.35 and player.body.hands._aim > 0.8:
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

## A bomb flies a little way, blinks and goes off.
func _throw() -> void:
	if guns.get("bomb", 0) <= 0:
		_empty()
		return
	_next_shot = 1.1
	guns["bomb"] -= 1
	clip["bomb"] = mini(5, guns["bomb"])
	var f := -cam.global_basis.z
	var from := player.global_position + Vector3.UP * 1.5 + f * 0.5
	if in_car: from = car.global_position + Vector3.UP * ((car.spec["size"] as Vector3).y + 0.5) + f * 1.2
	else: player.body.act("jab", 1.1)
	var b := RigidBody3D.new()
	b.mass = 1.2
	b.collision_layer = 0
	b.collision_mask = 1
	b.angular_damp = 2
	var cs := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(0.24, 0.12, 0.16)
	cs.shape = box
	b.add_child(cs)
	var m := MeshInstance3D.new()
	m.mesh = load("res://vehicles/bomb.res")
	b.add_child(m)
	b.position = from
	world.add_child(b)
	b.linear_velocity = f * 10 + Vector3.UP * 3.4 + (car.linear_velocity if in_car else player.velocity * 0.6)
	b.angular_velocity = Vector3(randf(), randf(), randf()) * 6
	for k in 6:
		await get_tree().create_timer(0.3, false).timeout
		if not is_instance_valid(b): return
		Sound.at("ui-move", b.global_position, 4, 1.5)
	var at := b.global_position
	b.queue_free()
	Fx.blast(at)
	for a in aims:                      # built to be hard to break, but not that hard
		if is_instance_valid(a) and not a.wrecked and a.global_position.distance_to(at) < 9: a.damage(70)
	police.crime(at, 2, true)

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

## The guns built into a plane or a saucer. They help you hold on to what flies in front.
func _nose_guns() -> void:
	_next_shot = 0.1
	var f := car.global_basis.z
	var from := car.global_position + Vector3.UP * 1.3 + f * 3.6 + car.global_basis.x * (0.8 if Engine.get_process_frames() % 2 else -0.8)
	var at := from + f * 200
	var best := 0.30
	for c in _air_marks():
		var to := c.global_position + Vector3.UP * 1.2 + c.linear_velocity * (from.distance_to(c.global_position) / 420.0) - from
		var a := f.angle_to(to)
		if to.length() < 320 and a < best:
			best = a
			at = from + to
	if best >= 0.30:
		var foe := _mark(from, f, 0.25, 110)
		if foe: at = foe.global_position + Vector3.UP
		elif _mark_car(from, f, 0.25, 200): at = _mark_car(from, f, 0.25, 200).global_position + Vector3.UP * 0.7
	Combat.fire(from, (at - from).normalized(), "rifle", null, car, 0.006)

func _air_marks() -> Array[Car]:
	var l: Array[Car] = []
	for x in fleet:
		if is_instance_valid(x.craft) and not x.craft.wrecked: l.append(x.craft)
	if is_instance_valid(prey) and not prey.wrecked and prey.driver: l.append(prey)
	return l

func way_armed() -> String:
	for k in ["smg", "pistol", "rifle", "shotgun"]:
		if int(guns.get(k, 0)) > 0: return k
	return ""

func _car_shot(g: Dictionary) -> void:
	if clip.get(gun, 0) <= 0:
		_empty()
		return
	var from := car.global_transform * ((car.spec["seat"] as Vector3) + Vector3(0.75 if not car.bike else 0.3, 0.75, 0.5))
	var f := -cam.global_basis.z
	var foe := _mark(from, f, 0.7, 45)
	var at := from + f * 60
	var tin := _mark_car(from, f, 0.8, 75)
	if tin and (foe == null or tin.global_position.distance_to(from) < foe.global_position.distance_to(from)): at = tin.global_position + Vector3.UP * 0.8
	elif foe: at = foe.global_position + Vector3.UP * 1.2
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
	foe.hurt({"jab": 17.0, "cross": 22.0, "hook": 30.0, "kick": 34.0}[what], d.normalized() * (4.2 if hard and randf() < 0.6 else 1.0), foe.global_position + Vector3.UP * (1.4 if what != "kick" else 1.0), true, true)
	Folk.alarm(foe.global_position, 14, 1)
	_shake = 0.05

## You are hit. `from` is where it came from.
func hurt(n: float, from: Vector3, fist := false) -> void:
	if state != "play" or hp <= 0 or _over: return
	if mission >= 0 and in_car and police.stars > 0: n *= 0.7 - 0.08 * mercy()          # getting away has to be possible
	if armour > 0 and from != Vector3.INF:
		var a := minf(armour, n * 0.7)
		armour -= a
		n -= a
	hp -= n
	_hurt = 5.0
	ui.pain(clampf(n / 25.0, 0.25, 1.0))
	if not in_car:
		var at := player.global_position + Vector3.UP * 1.25
		if fist: Sound.at(Sound.one("body-fall", 3), at, -5, 1.5)
		elif from != Vector3.INF:
			Sound.at(Sound.one("shot-body", 6), at, 0)
			Fx.blood(at, (at - from).normalized())
	if randf() < 0.5: Sound.at("pain-woman-%d" % (1 + randi() % 4) if who == "abena" else "pain-man-%d" % (1 + randi() % 6), me() + Vector3.UP, -3)
	if hp <= 0: _die(from)

func _die(from: Vector3) -> void:
	hp = 0
	var push := (me() - from).normalized() * 2.0 if from != Vector3.INF else Vector3.UP
	if not in_car:
		if player.floating: player.floating = false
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
	if by_you and w.role != "friend":
		takedowns += 1
		_run_of += 1
		_run_left = 5.5
		var pay: int = {"thug": 280, "cop": 240}.get(w.role, 150)
		cash += pay
		ui.note("%s+₵%d" % ["%d in a row! " % _run_of if _run_of > 1 else "", pay])
	if w.weapon != "fists" and by_you:
		var g := w.weapon
		var extra: int = {"pistol": 15, "smg": 30, "shotgun": 8, "rifle": 30, "bomb": 1}[g]
		guns[g] = int(guns.get(g, 0)) + extra
		clip.get_or_add(g, mini(Combat.GUNS[g]["clip"], guns[g]))
		ui.note(ui.said() + "+%d %s bullets" % [extra, Combat.GUNS[g]["name"]])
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
	for g: String in ["pistol", "smg", "shotgun", "rifle", "bomb"]:
		var d: Dictionary = Combat.GUNS[g]
		if guns.has(g): l.append([g, "%s bullets" % d["name"], "%d for the %s" % [d["clip"] * 3, d["name"].to_lower() if g != "smg" else "SMG"], d["ammo"]])
		else: l.append([g, d["name"], "With %d bullets" % (int(d["clip"]) * 3), maxi(d["price"], 300)])
	return l

func _buy(k: String, price: int) -> void:
	if cash < price:
		Sound.ui("ui-no")
		return
	cash -= price
	match k:
		"food": hp = 100
		"clean": police.set_stars(0)
		"armour": armour = 100
		_: 
			guns[k] = int(guns.get(k, 0)) + int(Combat.GUNS[k]["clip"]) * 3
			clip.get_or_add(k, Combat.GUNS[k]["clip"])
	_save()
	if is_instance_valid(room) and room.what() != "armory": _resume()
	else: ui.shop(_goods(), cash)


# ---------------------------------------------------------------- every frame
## `siren` picks one of the two on a controller; on screen a police car has only its siren.
func _horn(siren: Variant = null) -> void:
	if not in_car: return
	if car is Craft and (car as Craft).way != "water": return
	if car.kind == "interceptor" and siren != false: car.siren(not car.beacon)
	elif siren != true: Sound.at("horn-1", car.global_position)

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
		KEY_M: if state == "play": _open_map_now()
		KEY_C: if state == "play": _view()
		KEY_N: if state == "play" and in_car: _tune()
		KEY_L: if state == "play" and in_car: _lamps_on()
		KEY_V:
			if state == "play" and in_car and car is Craft: _fly_self("hold")
			elif state == "play" and not in_car: player.dodge()
		KEY_X: if state == "play" and in_car and car is Craft: _fly_self("land")
		KEY_Z: if state == "play" and mission < 0 and is_instance_valid(_day) and not Town.wild: _day.at_hour(fmod(_day.hour + 3.0, 24.0))
		KEY_T: if state == "play": _lock_on()
		KEY_1, KEY_2, KEY_3, KEY_4, KEY_5, KEY_6:
			var w: int = (e as InputEventKey).physical_keycode - KEY_1
			if state == "play" and w < Combat.ORDER.size() and guns.has(Combat.ORDER[w]): take(Combat.ORDER[w])
		KEY_SPACE: if state == "play" and not in_car: player.jump()
		KEY_ESCAPE, KEY_P:
			if state == "play": pause()
			elif state == "paused": _resume()

func _key(a: Key, b: Key) -> float:
	return 1.0 if Input.is_physical_key_pressed(a) or Input.is_physical_key_pressed(b) else 0.0

var _tidy := 0.0
var _more_cars := 0.0
var _more_folk := 0.0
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
	if state == "scene":
		_scene_view()
		return
	if state == "play":
		if _sharp:
			var to := _sharp.frame(dt)
			if to > 0: get_viewport().scaling_3d_scale = to
		Car.eye = cam.global_position; Sound.ear = Car.eye
		if in_car and not is_instance_valid(car): _leave()
		_tricks(dt)
		_controls(dt)
		_fight(dt)
		_mission(dt)
		_signs()
		_hurt -= dt
		if hp > 0 and _hurt < 0 and hp < 60: hp = minf(60, hp + 5 * dt)
		if mission < 0: _mood(dt)
		_edge()
		_travelled(dt)
		_more_cars -= dt
		if _more_cars < 0:                     # one at a time, so nothing stutters
			_more_cars = 0.4 if mission < 0 else 3.0
			if not Town.wild and _up() < 60: traffic.keep(_cars(), cam)
		_tidy -= dt
		if _tidy < 0:
			_tidy = 6
			_clean_up()
		_more_folk -= dt
		if _more_folk < 0:
			_more_folk = 0.15
			if _up() < 60: _people(true)
		if in_car and car.burning > 0 and _tidy > 0 and not _warned:
			_warned = true
			ui.note("It's on fire! Get out!" if not (car is Craft and (car as Craft).flying) else "You're on fire! Land, quickly!")
		elif not in_car: _warned = false
		if in_car and car.wrecked and hp > 0: hurt(400, Vector3.INF)
		if not in_car and not player.down: _run_down()
		_water()
		_ambience(dt)
	_camera(dt)

## Cars left far behind disappear, and new ones join the traffic.
func _clean_up() -> void:
	for c: Car in Car.all.duplicate():
		if c == car or c == prey or _scenery.has(c) or is_instance_valid(bustle) and bustle.mine(c) or c.driver or police.units.has(c) or traffic.trip_of(c): continue
		if c.global_position.distance_to(me()) > 70 and not cam.is_position_in_frustum(c.global_position): c.queue_free()

## A car that hits you on foot.
func _run_down() -> void:
	for c in Car.all:
		var v := c.global_basis.z * c.speed
		if absf(c.speed) < 5: continue
		var l := c.global_transform.affine_inverse() * player.global_position
		if absf(l.y) > 1.9: continue
		var sz: Vector3 = c.spec["size"]
		if absf(l.x) < sz.x * 0.5 + 0.3 and absf(l.z) < sz.z * 0.5 + 0.4 and _hurt < 4.4:
			hurt(c.speed * c.speed * 0.35, c.global_position, true)
			player.velocity = v * 0.7 + Vector3.UP * 3
			return

var _offer := ["", "hand"]
var _offer_t := 0
var _offer_in := false
## The word and the picture on the Use button.
func _at_hand() -> Array:
	var icon := "hand"
	var words := ""
	if in_car: words = "Jump" if _can_bail() else "Exit"
	elif player.floating: words = _float_words()
	elif not busy:
		if is_instance_valid(room):
			words = _in_words()
			icon = "enter" if words == "Exit" else "hand"
		elif mission < 0 and player.global_position.distance_to(SHOP_AT) < 2.6: words = "Shop"; icon = "enter"
		elif _at_desk(): words = "Board" if _at_jet() else "Book a flight"; icon = "plane"
		elif _at_launch(): words = "Board"; icon = "enter"
		elif _at_work(): words = "Small jobs"
		elif is_instance_valid(bustle) and bustle.seller() != "": words = Bustle.WARES[bustle.seller()]["words"]; icon = "hand"
		else:
			var c := _nearest_car()
			var b := _near_beast() if c == null else null
			if c:
				words = "Hijack" if c.driver else ("Ride" if c.bike else ({"air": "Fly", "hover": "Fly", "water": "Sail"}.get((c as Craft).way, "Ride") if c is Craft else "Drive"))
				icon = "car"
			elif b: words = wild.words(b)
			else:
				for w in Folk.all:
					if not w.dead and w.role != "thug" and w.doing in ["walk", "talk", "stay"] and w.global_position.distance_to(player.global_position) < 2.0: words = "Talk"; icon = "talk"
				if _at_door(): words = "Enter"; icon = "enter"
	return [words, icon]

func _controls(dt: float) -> void:
	var pad := ui.pad
	var way: String = (car as Craft).way if in_car and car is Craft else ""
	pad.mode = "none" if busy and not in_car or player.down or _over else (("air" if way in ["air", "hover"] else "car") if in_car else ("float" if player.floating else "foot"))
	pad.beast = way == "beast"
	pad.hold = "yoke" if way in ["air", "hover"] else ("bars" if in_car and car.bike else "wheel")
	pad.afloat = way == "water"
	pad.siren = 0 if not in_car or car.kind != "interceptor" else (2 if car.beacon else 1)
	pad.lit = _lights
	pad.auto = _pilot
	pad.kmh = absf(car.speed) * 3.6 if in_car else 0.0
	pad.stereo = in_car and way not in ["hover", "beast"] and not Town.wild
	pad.swim = not in_car and Town.water(player.global_position.x, player.global_position.z) > player.global_position.y + 0.7
	_offer_t -= 1
	if _offer_t < 0 or in_car != _offer_in or busy:             # what is at hand is looked up ten times a second
		_offer_t = 5
		_offer_in = in_car
		_offer = _at_hand()
	pad.use_text = _offer[0]
	pad.use_icon = _offer[1]
	pad.gun = gun
	pad.armed_car = in_car and way != "beast" or in_car and gun != "fists"
	pad.locked = _locked != null
	pad.fresh()
	var lk := pad.look
	pad.look = Vector2.ZERO
	var jr := joy.right()
	lk += jr * jr.length() * 640.0 * dt * float(ui.settings["look"])
	var jl := joy.left()
	var x := _key(KEY_D, KEY_RIGHT) - _key(KEY_A, KEY_LEFT) + jl.x
	var y := _key(KEY_W, KEY_UP) - _key(KEY_S, KEY_DOWN) - (jl.y if not in_car else 0.0)
	if in_car:
		_swing = clampf(_swing - lk.x * 0.005, -PI, PI)
		_pitch = clampf(_pitch - lk.y * 0.003, -0.6, 0.12 if way not in ["air", "hover"] else 0.4)
		_swing_rest = 1.4 if lk != Vector2.ZERO else _swing_rest - dt
		if _swing_rest < 0: _swing = lerpf(_swing, 0, 1 - exp(-3 * dt))
		if busy or _over:
			car.throttle = 0
			car.steer = 0
			car.handbrake = true
		elif bot: car.handbrake = false
		else:
			car.steer = clampf(x + signf(pad.wheel) * pow(absf(pad.wheel), 1.25), -1, 1)
			car.throttle = clampf(y + float(pad.gas) - float(pad.brake) + joy.gas() - joy.brake(), -1, 1)
			car.handbrake = pad.hand or joy.drift() or Input.is_physical_key_pressed(KEY_SPACE)
			if way in ["air", "hover"]:
				(car as Craft).lift = clampf(float(pad.rise) - float(pad.sink) + _key(KEY_SPACE, KEY_PAGEUP) - _key(KEY_CTRL, KEY_PAGEDOWN) + joy.lift(), -1, 1)
				if _pilot == "hold":
					var cr := car as Craft
					if cr.lift != 0 or not cr.flying: _pilot = ""
					else: cr.lift = clampf((clampf((_high - cr.global_position.y) * 0.5, -8, 8)) / (maxf(cr.air_speed, 15) * 0.62) if way == "air" else (_high - cr.global_position.y) * 0.08, -0.6, 0.6)
				elif _pilot != "":
					if car.steer != 0 or (car as Craft).lift != 0 or pad.brake or joy.brake() > 0.2 or y < 0: _pilot = ""
					else: _self_flown()
	else:
		var slow := 0.6 if player.aim else 1.0
		_yaw -= lk.x * 0.0046 * slow
		_pitch = clampf(_pitch - lk.y * 0.0034 * slow, -0.9 if not player.floating else -1.35, 0.45 if not player.floating else 1.35)
		if player.floating and not bot:
			var v := Vector2(x, y)
			if pad.stick != Vector2.ZERO: v = Vector2(pad.stick.x, -pad.stick.y)
			var f := Basis(Vector3.UP, _yaw) * Basis(Vector3.RIGHT, -_pitch)
			var up := float(pad.rise) - float(pad.sink) + _key(KEY_SPACE, KEY_PAGEUP) - _key(KEY_CTRL, KEY_C) + joy.lift()
			player.want = (f.z * v.y - f.x * v.x + Vector3.UP * up).limit_length(1.0) if not _over and not busy else Vector3.ZERO
			player.running = pad.run or joy.run() or Input.is_physical_key_pressed(KEY_SHIFT)
		elif player.down or _over: player.want = Vector3.ZERO
		elif not bot:
			var v := Vector2(x, y) * (1.0 if Input.is_physical_key_pressed(KEY_SHIFT) or not Input.is_physical_key_pressed(KEY_CTRL) else 0.5)
			if pad.stick != Vector2.ZERO: v = Vector2(pad.stick.x, -pad.stick.y)
			var f := Basis(Vector3.UP, _yaw)
			player.want = (f.z * v.y - f.x * v.x).limit_length(1.0)
			player.running = (pad.run or joy.run() or Input.is_physical_key_pressed(KEY_SHIFT)) and not _puffed
			var hard: bool = player.running and player.want.length() > 0.3
			breath = clampf(breath + (-7.0 if hard else 15.0) * dt, 0, 100)
			if breath <= 0: _puffed = true
			elif breath > 25: _puffed = false
		if gun == "fists" and _raised < 0: player.body.hands.fist = 0.0

var _puffed := false
var _lights := false
var _pilot := ""
var _leg := 0
var _high := 0.0                       # the height that is held

## The plane flies itself: straight on at a safe height, or down to the runway.
func _self_flown() -> void:
	var c := car as Craft
	var p := c.global_position
	var low := maxf(Town.land(p.x, p.z), Town.water(p.x, p.z))
	if _pilot == "land":
		if not c.flying and c.way == "air":
			c.throttle = -1.0 if c.air_speed > 1 else 0.0
			if c.air_speed < 1.5: _pilot = ""
			return
		if c.way == "hover":
			c.throttle = -signf(c.speed) if absf(c.speed) > 1.5 else 0.0
			c.lift = -0.8 if c.below() > 2 else 0.0
			if c.below() < 2 and absf(c.speed) < 2: _pilot = ""
			return
		# The runway keeps its place on the Earth, whichever town the drawn world is set out from just now.
		if _strip == null: _strip = _port_near()
		if _strip == null:
			ui.note("No runway near here")
			_pilot = ""
			return
		var on := Earth.local(_strip.x + 655, _strip.z, _strip.y)
		var r := p - on
		var short := 40.0 if c.kind == "jetliner" else 34.0
		if _leg == 0:                                    # out to where the way down begins, in line with the runway
			var off := Vector2(r.x, r.z + 760).length()
			var high := on.y + 85
			for k in 5:
				var q := p + c.global_basis.z * 110 * k
				high = maxf(high, maxf(Town.land(q.x, q.z), Town.water(q.x, q.z)) + (60 if off < 1500 else 120))
			c.head_for(Vector3(on.x, high, on.z - 760), 50 if off > 400 else short, 0.016)
			if off < 130: _leg = 1
			return
		if r.y > 14 and (r.z > 120 or r.z > -330 and absf(r.x) > 26):      # too high or beside it: once more
			_leg = 0
			return
		var drop := maxf(14, r.y * 110 / maxf(-r.z - 200, 110))
		c.head_for(p + Vector3(-r.x, 0, 110), (15 if r.y < 9 else 24) if r.y < 30 else short, 0.016)
		c.lift = 0.0 if r.y < 9 else clampf(atan2(-drop if absf(r.x) < 45 else 85.0 - r.y, 110) * 2.2, -1, 1)      # all the way down
		return
	var t := target()
	var to := Vector3(t.x, 0, t.z) if t != Vector3.INF else p + c.global_basis.z * 400
	to.y = low + 110
	for k in 5:
		var q := p + c.global_basis.z * 90 * k
		to.y = maxf(to.y, Town.land(q.x, q.z) + 90)
	c.head_for(to, 50, 0.016)

var _strip: Earth.Town1 = null
func _port_near() -> Earth.Town1:
	var best: Earth.Town1 = null
	var near := INF
	for t: Earth.Town1 in Earth.by_id.values():
		if not t.port: continue
		var d := Vector2(Earth.dx(t.x - me().x - Earth.ox), t.z - me().z - Earth.oz).length()
		if d < near:
			near = d
			best = t
	return best

func _fly_self(what: String) -> void:
	if what == "hold":
		if not (car is Craft and (car as Craft).flying): ui.note("Take off first")
		else:
			_pilot = "" if _pilot == "hold" else "hold"
			_high = car.global_position.y
			ui.note("Holding this height" if _pilot != "" else "You have it")
		return
	_strip = null
	if what == "land" and _pilot != "land" and car is Craft and (car as Craft).way == "air":
		_strip = Earth.by_id[Town.id] if Town.spots.has("runway") and Earth.by_id.has(Town.id) else _port_near()
		_leg = 0
		_pilot = "land" if _strip else ""
		ui.note("Going to land at %s" % _strip.name if _strip else "No runway near here")
		return
	_leg = 0
	_pilot = "" if _pilot == what else what
	ui.note(("The pilot has it" if what == "auto" else "Going down") if _pilot != "" else "You have it")

func _view() -> void:
	ui.settings["camera"] = float((int(ui.settings["camera"]) + 1) % 4)
	ui.note("Camera: " + ["far", "close", "bonnet", "cinematic"][int(ui.settings["camera"])])
	_cam_pos = Vector3.ZERO
	_save()

func _tune() -> void:
	ui.settings["station"] = float(int(ui.settings["station"]) + 1)
	ui.settings["radio"] = 1.0
	if int(ui.settings["station"]) >= Radio.STATIONS.size():
		ui.settings["station"] = 0.0
		ui.settings["radio"] = 0.0
		ui.note("Radio off")
	else: ui.note("%s, %s" % [Radio.STATIONS[int(ui.settings["station"])][0], Radio.STATIONS[int(ui.settings["station"])][1].to_lower()])
	if ui.settings["radio"] == 0.0 and _on_air: ui.settings["station"] = 0.0
	_song = ""
	_save()

func _radio_flip() -> void:
	ui.settings["radio"] = 0.0 if ui.settings["radio"] > 0 else 1.0
	ui.note("Radio on" if ui.settings["radio"] > 0 else "Radio off")
	_song = ""
	_save()

var _on_air := false
var _song := ""

func _lamps_on() -> void:
	_lights = not _lights
	if in_car: car.lamps(_lights)

# ---- inside buildings
var room: Room
var _served := false
var _door := {}                          # the door you stand at: {at, yaw, kind}
var _door_t := 0.0
var _doing := ""
var _doing_t := 0.0
var _keep: Node3D

## The nearest door among the sides of the houses round you.
func _doors(dt: float) -> void:
	_door_t -= dt
	if _door_t > 0: return
	_door_t = 0.35
	_door = {}
	if in_car or Town.wild or mission >= 0 or player.floating or police.stars > 3 or not Town.in_city(me()): return
	var p := Vector2(me().x, me().z)
	var best := 7.0
	for o: PackedVector2Array in Town.houses():
		if o.size() < 3 or o[0].distance_squared_to(p) > 3600: continue
		for i in o.size():
			var a := o[i]
			var b := o[(i + 1) % o.size()]
			if a.distance_to(b) < 4: continue
			var m := (a + b) * 0.5
			var l := m.distance_to(p)
			if l >= best: continue
			var n := (b - a).normalized().orthogonal()
			if Geometry2D.is_point_in_polygon(m + n * 0.4, o): n = -n
			var out := m + n * 1.1
			var y := Town.height(out.x, out.y)
			if absf(y - me().y) > 1.6 or not Town.clear(me() + Vector3.UP * 1.2, Vector3(out.x, y + 1.2, out.y)): continue
			best = l
			var size := 0.0
			for k in o.size(): size = maxf(size, o[k].distance_to(o[0]))
			_door = {"at": Vector3(out.x, y, out.y), "yaw": atan2(n.x, n.y), "kind": Room.kind_at(Vector3(out.x, 0, out.y), size > 24, Town.id)}
	if _door.is_empty() or police.stars: return
	if gps.is_empty() and not ring.visible: _show_ring(_door["at"], 0.8)

func _at_door() -> bool: return _door.size() > 0 and room == null and me().distance_to(_door["at"]) < 1.7

func _go_in() -> void:
	busy = true
	var it := _run
	Sound.play("door-open", -4)
	await ui.fade(true, 0.35)
	if it != _run: return
	room = Room.new(_door["kind"], _door["at"], _door["yaw"])
	room.position = Vector3(room.door.x, room.door.y + Room.HIGH, room.door.z)
	world.add_child(room)
	room.fill()
	if is_instance_valid(_day): _day.inside = true
	_keep = Node3D.new()
	world.add_child(_keep)
	_keep.global_position = room.door + Vector3.UP * 2
	if is_instance_valid(wide): wide.land.focus = _keep
	_served = false
	_doing = ""
	ring.visible = false
	take("fists")
	_stand(room.way_out() + Vector3(0, 0.05, -1.5), PI)
	_yaw = PI
	_cam_pos = Vector3.ZERO
	busy = false
	ui.card(Room.title(room.kind))
	ui.fade(false, 0.45)

func _go_out() -> void:
	if not is_instance_valid(room): return
	busy = true
	var it := _run
	Sound.play("door-close", -4)
	await ui.fade(true, 0.35)
	if it != _run: return
	var at := room.door
	var yaw := room.door_yaw
	_shut()
	_stand(at, yaw)
	_yaw = yaw
	_cam_pos = Vector3.ZERO
	busy = false
	ui.fade(false, 0.45)

func _shut() -> void:
	if is_instance_valid(_day): _day.inside = false
	if is_instance_valid(room): room.queue_free()
	room = null
	if is_instance_valid(_keep): _keep.queue_free()
	if is_instance_valid(wide): wide.land.focus = cam

## What the button does where you stand in the room.
func _in_words() -> String:
	var k := room.what()
	match room.near(me()):
		"exit": return "Exit"
		"vault": return "Crack vault" if not room.opened and _doing == "" else ""
		"eat": return {"office": "Coffee", "store": "Snack ₵30", "chopbar": "Eat ₵120"}.get(k, "Eat") if _doing == "" else ""
		"relax": return ("Pray" if k in ["church", "prayer"] else "Rest") if _doing == "" else ""
		"counter": return {"bank": "Bank desk", "church": "Blessing", "prayer": "", "safehouse": "Heal and arm", "armory": "Shop", "club": "Bar", "chopbar": "Order"}.get(k, "Rob" if not Room.robbed.has(room.key) else "")
	return ""

func _in_use() -> void:
	var k := room.what()
	var words := _in_words()
	if words == "": return
	match room.near(me()):
		"exit":
			_go_out()
			return
		"vault":
			_doing = "vault"
			_doing_t = 9.0
			if is_instance_valid(room.guard) and not room.guard.dead:
				room.guard.arm("pistol")
				room.guard.angry = true
				room.guard.begin_to("fight")
			ui.note("Stay by the vault while it drills")
			Sound.play("door-close")
			police.crime(room.door, 2, true)
			_served = true
			return
		"eat":
			var cost: int = {"chopbar": 120, "store": 30}.get(k, 0)
			if cash < cost:
				ui.note("You need ₵%d" % cost)
				return
			cash -= cost
			_doing = "eat"
			_doing_t = 2.4
		"relax":
			_doing = "relax"
			_doing_t = 3.0
		"counter":
			if k == "safehouse" or k == "church":
				hp = 100; breath = 100
				if k == "safehouse":
					armour = maxf(armour, 80)
					for g: String in ["pistol", "smg"]:
						if guns.has(g): guns[g] = int(guns[g]) + 60
				if police.stars: police.set_stars(maxi(0, police.stars - 2))
				ui.note("Rested, healed and saved" if k == "safehouse" else "You feel at peace")
				Sound.play("ui-go")
				_save()
			elif k in ["armory", "club", "chopbar"]:
				_halt()
				ui.shop(_goods() if k == "armory" else [["food", "House special" if k == "chopbar" else "Drink and a snack", "Full health", 120 if k == "chopbar" else 150]], cash)
			elif k == "bank":
				_halt()
				ui.shop([["clean", "Make the police forget", "Your stars go away", 1200]], cash)
			else:
				Room.robbed[room.key] = Time.get_ticks_msec()
				var got := randi_range(25, 90) * 10 if k == "office" else (randi_range(12, 50) * 10 if k == "store" else randi_range(6, 38) * 10)
				cash += got
				if k == "depot":
					for g: String in ["pistol", "smg"]: guns[g] = int(guns.get(g, 0)) + 40; clip.get_or_add(g, Combat.GUNS[g]["clip"])
				police.crime(room.door, 2, true)
				if is_instance_valid(room.clerk) and not room.clerk.dead: room.clerk.begin_to("cower")
				ui.note("You took ₵%d. They called the police" % got)
				Sound.play("ui-go")
	_served = true

func _in_room(dt: float) -> void:
	if _doing != "":
		_doing_t -= dt
		var all: float = {"vault": 9.0, "eat": 2.4, "relax": 3.0}[_doing]
		ui.boss({"vault": "Drilling the vault", "eat": "Eating", "relax": "Resting"}[_doing], 1.0 - _doing_t / all)
		if _doing == "vault":
			if room.near(me()) != "vault": _doing_t += dt * 2
			elif randf() < dt * 2.4: Fx.sparks(room.to_global(Vector3(room.plan["vault"][0], 1.2, room.plan["vault"][1] - 1.6)), Vector3.BACK)
			if _doing_t > 10.5:
				_doing = ""
				ui.boss("", 0)
				ui.note("You left the drill")
				return
		if _doing_t <= 0:
			match _doing:
				"vault":
					room.open_vault()
					ui.note("The vault is open. Walk in and take the gold")
				"eat": hp = minf(100, hp + 60); breath = 100
				"relax":
					hp = 100; breath = 100
					if police.stars: police.set_stars(police.stars - 1)
			_doing = ""
			ui.boss("", 0)
			Sound.play("ui-go", -4)
	if room.opened:
		for l: Array in room.loot.duplicate():
			if me().distance_to(l[1]) < 1.6:
				room.loot.erase(l)
				if is_instance_valid(l[0]): l[0].visible = false
				cash += l[2]
				Room.robbed[room.key] = 1
				ui.note("Gold: ₵%d" % l[2])
				Sound.play("ui-go")

# ---- lessons
var _class := {}
func _lesson(id: String) -> void:
	_go_to("accra" if Town.wild or Town.id == "open" else Town.id)
	while state != "play": await get_tree().process_frame
	_class = {"id": id, "k": 0, "t": 0.0, "from": me(), "gun": gun, "steps": {
		"patrol": [["Walk about", "Use the stick on the left, and swipe to look round", "W A S D to walk, mouse to look"], ["Run or jump", "Push the stick all the way, or tap Jump", "Shift to run, Space to jump"], ["Change weapon", "Tap the weapon at the top right", "Q, or the keys 1 to 6"], ["Stop the gunman", "Hold Fire. It helps you aim", "Right mouse button to aim, left to fire"]],
		"driving": [["Take the police car", "Walk up to it and tap Drive", "Walk up to it and press F"], ["Drive faster than 40 km/h", "Hold Gas and slide the wheel", "W to drive, A and D to steer"], ["Use the horn, drift or siren", "Tap Horn, Drift or Siren", "H for horn and siren, Space to drift"], ["Change the camera, then get out", "Tap the camera at the top, then Exit", "C for the camera, F to get out"]],
		"heist": [["Go into a building", "Walk to a door that glows and tap Enter", "Walk to a door that glows and press E"], ["Eat, rest or crack the vault", "Stand next to it and tap the button", "Stand next to it and press E"], ["Leave the building", "Walk to the door and tap Exit", "Walk to the door and press E"]]}[id]}
	if id == "patrol":
		guns["pistol"] = maxi(int(guns.get("pistol", 0)), 60)
		clip["pistol"] = 15
	if id == "driving":
		var h := Town.home()
		_give_car(["interceptor", h * Vector3(-1.9, 0, 3), h.basis.get_euler().y])
	_teach(0)

func _teach(k: int) -> void:
	_class["k"] = k
	_class["t"] = 0.0
	_class["cam"] = ui.settings["camera"]
	_class["gun"] = gun
	if k >= _class["steps"].size():
		var id: String = _class["id"]
		_class = {}
		cash += 50
		_save()
		_halt()
		for e: Array in Pages.LESSONS:
			if e[0] == id: ui.pages.lesson_done(e[1])
		return
	Sound.play("ui-go", -8)
	if _class["id"] == "patrol" and k == 3:
		var p := Town.road_near(me() + Vector3(sin(_yaw), 0, cos(_yaw)) * 17)[0] as Vector3
		foes.append(_guard(p, 2, "pistol", 60))

func _class_frame(dt: float) -> void:
	var k: int = _class["k"]
	_class["t"] += dt
	var ok := false
	match _class["id"] + str(k):
		"patrol0": ok = me().distance_to(_class["from"]) > 6
		"patrol1": ok = player.running and player.velocity.length() > 3.5 or not player.is_on_floor() and _class["t"] > 1
		"patrol2": ok = gun != _class["gun"]
		"patrol3": ok = foes.all(func(f: Variant) -> bool: return not is_instance_valid(f) or f.dead)
		"driving0": ok = in_car
		"driving1": ok = in_car and absf(car.speed) * 3.6 > 40
		"driving2": ok = in_car and (car.beacon or car.handbrake or ui.pad.brake)
		"driving3":
			if ui.settings["camera"] != _class["cam"]: _class["seen"] = true
			ok = _class.has("seen") and not in_car
		"heist0": ok = is_instance_valid(room)
		"heist1": ok = _served
		"heist2": ok = not is_instance_valid(room)
	if ok and _class["t"] > 0.8: _teach(k + 1)

func can_resume() -> bool: return true if done.size() else (_last.size() > 0)

func rank() -> String:
	var r := "Street Driver"
	for m: Dictionary in Missions.ALL:
		if done.has(m["id"]): r = m["rank"]
	return r

func where_words(with_country := true) -> String:
	var n := Places.label(Town.id) if Town.id != "open" else ""
	if not Town.wild:
		var s := Earth.suburb(me().x + Earth.ox, me().z + Earth.oz)
		if s != "" and s != n: n = s if n == "" else "%s, %s" % [s, n]
	if with_country and not Town.wild:
		var k := Earth.land_at(me().x + Earth.ox, me().z + Earth.oz)
		if k >= 0: n += (", " if n != "" else "") + String(Earth.lands[k][0]).trim_suffix(" of America")
	return n if n != "" else "Out in the open"

func now_words() -> String:
	if Town.wild: return Places.here()["country"]
	var h: float = _day.hour if is_instance_valid(_day) else 16.0
	var k := Earth.land_at(me().x + Earth.ox, me().z + Earth.oz)
	return "%s%02d:%02d %s, %s" % [String(Earth.lands[k][0]) + ", " if k >= 0 else "", (int(h) + 11) % 12 + 1, int(fmod(h, 1.0) * 60), "AM" if h < 12 else "PM", _day.weather if is_instance_valid(_day) else "clear"]

## The time and the sky, for the screen.
func now_time() -> String:
	if Town.wild: return "No air" if Town.id == "moon" else "In orbit"
	if not is_instance_valid(_day): return ""
	var h: float = _day.hour
	return "%d:%02d %s, %s" % [(int(h) + 11) % 12 + 1, int(fmod(h, 1.0) * 60), "AM" if h < 12 else "PM", _day.weather]

var _where_t := 0.0

var _quarter := ""
## Another part of town: its name on a sign for a moment.
func _new_quarter() -> void:
	if Town.wild or mission >= 0 or _signed > 0 or _up() > 60: return
	var s := Earth.suburb(me().x + Earth.ox, me().z + Earth.oz)
	if s == "" or s == _quarter: return
	_quarter = s
	_signed = 8.0
	ui.card(s)

func _signs() -> void:
	var at := me()
	var g := target()
	var fwd := car.global_basis.z if in_car else Basis(Vector3.UP, _yaw).z
	var facing := atan2(fwd.x, fwd.z)
	var words: String = now().get("sign", "")
	if mission < 0:
		words = gps.get("name", "")
		if words == "" and _giver() != Vector3.INF: words = "%s has a job" % Missions.ALL[next_mission()].get("by", "Kojo")
		elif words == "" and next_mission() >= 0 and not Town.wild: words = "Next job: %s" % Places.label(_next_place())
		elif words == "" and _next_sight().size(): words = _next_sight()[0]
	ui.sign_look(mission < 0 and (words == "Airport" or words.begins_with("Next job")))
	var needs: bool = mission >= 0 and not in_car and (now().get("do", "") in ["pickup", "drive", "swarm", "land", "race", "tail", "chase"] or now().get("do", "") == "gates" and not now().get("walk", false))
	if needs:
		words = "Get in a car or on a bike" if passenger == null and not car is Craft else "Get back in"
		g = car.global_position if is_instance_valid(car) and not car.wrecked else Vector3.INF
	if _class.size():
		var e: Array = _class["steps"][_class["k"]]
		words = e[0]
		if fmod(_class["t"], 12.0) < 6.0: ui.note(e[1] if ui.pad.touch else e[2])
	ui.vitals(hp, armour, cash, Combat.GUNS[gun]["name"], clip.get(gun, 0), _shots_left() - int(clip.get(gun, 0)) if gun != "fists" else -1, _reload > 0)
	if g == Vector3.INF:
		ui.guide(words, -1, 0, "part %d of %d" % [step + 1, job["steps"].size()] if mission >= 0 and job["steps"].size() > 1 else "")
		ui.map(Vector2(at.x, at.z), facing, PackedVector2Array(), Vector2.INF)
	else:
		_route_t -= get_process_delta_time()
		if in_car and not Town.wild and not car is Craft and Town.links.size() and (_route_t < 0 or _route_to != g or _route.size() < 2):
			_route_t = 0.2
			_route_to = g
			_route = Town.route(at, g)
		elif _route.size(): _route[0] = Vector2(at.x, at.z)
		var r := _route if in_car and not Town.wild and not car is Craft and Town.links.size() else PackedVector2Array([Vector2(at.x, at.z), Vector2(g.x, g.z)])
		var l := 0.0
		for i in r.size() - 1: l += r[i].distance_to(r[i + 1])
		if gps.has("town") and mission < 0: l += float(gps.get("left", 0.0))
		var to := r[1] - r[0]
		ui.guide(words, l, -angle_difference(facing, atan2(to.x, to.y)), "part %d of %d" % [step + 1, job["steps"].size()] if mission >= 0 and job["steps"].size() > 1 else "")
		ui.map(Vector2(at.x, at.z), facing, r, Vector2(g.x, g.z))
	_dots_t = (_dots_t + 1) % 3
	if _dots_t == 0: _dots(at)
	_where_t -= get_process_delta_time()
	if _where_t < 0:
		_where_t = 0.5
		ui.place(where_words(), now_time(), ui.pad.swim)
		_new_quarter()
	ui.speed(car.speed * 3.6 if in_car else 0.0, in_car, me().y - maxf(Town.land(at.x, at.z), Town.water(at.x, at.z)) if in_car and car is Craft and (car as Craft).way in ["air", "hover"] else -1.0, clampf(car.hp / 100.0, 0, 1) if in_car else 1.0, _name_of(car) if in_car else "")
	if now().get("do", "") != "last": ui.clock(left)
	_who_is_it()
	ui.sight(player.aim, _aimed, cam)
	if mission < 0 or now().get("do", "") in ["enter", "reach", "drive", "pickup", "take", "lose", "fight", "wreck", "meet", "land", "rocket"]: ui.boss("", 0)
	if now().get("do", "") == "race":
		var place := 0
		for r: Array in runners:
			if is_instance_valid(r[0]) and _left_of(r[1], r[0].global_position) < _left_of(leg, at): place += 1
		ui.boss("%s of %d, ring %d of %d" % [["1st", "2nd", "3rd", "4th", "5th"][mini(place, 4)], runners.size() + 1, mini(leg + 1, legs.size()), legs.size()], -1)

var _dots_t := 0
var _route := PackedVector2Array()
var _route_t := 0.0
var _route_to := Vector3.INF
## Everything that moves on the small map.
func _dots(at: Vector3) -> void:
	var dots: Array = []
	for w in Folk.all:
		if w.dead: continue
		if w.role == "thug" or w.angry: dots.append([Vector2(w.global_position.x, w.global_position.z), Color("ff4030")])
		elif w.role == "cop" and police.stars > 0: dots.append([Vector2(w.global_position.x, w.global_position.z), Color("3f8cff")])
	for c in police.units:
		if is_instance_valid(c): dots.append([Vector2(c.global_position.x, c.global_position.z), Color("3f8cff")])
	for x in fleet:
		if is_instance_valid(x.craft) and not x.craft.wrecked: dots.append([Vector2(x.craft.global_position.x, x.craft.global_position.z), Color("ff4030")])
	for c in aims:
		if is_instance_valid(c) and not c.wrecked: dots.append([Vector2(c.global_position.x, c.global_position.z), Color("ffc928")])
	if is_instance_valid(hunters) and not hunters.air():
		for c: Car in hunters.marks(): dots.append([Vector2(c.global_position.x, c.global_position.z), Color("ff4030")])
	if mission < 0 and not Town.wild: dots.append([Vector2(SHOP_AT.x, SHOP_AT.z), Color("5fb2e6")])
	for i in dots.size():
		if (dots[i][1] as Color) != Color("5fb2e6"): dots[i].append("dot!")          # these stay at the edge when they are further away
	if not Town.wild:
		for c in Car.all:
			if c == car or c.wrecked or police.units.has(c) or c.global_position.distance_squared_to(at) > 40000: continue
			var p2 := Vector2(c.global_position.x, c.global_position.z)
			if c is Craft: dots.append([p2, Color("f5c518") if (c as Craft).way in ["air", "hover"] else Color("5fd0e6"), "plane" if (c as Craft).way in ["air", "hover"] else "boat", c.global_rotation.y])
			else: dots.append([p2, Color("e8eef0"), "car", c.global_rotation.y])
		if mission < 0:
			if is_instance_valid(bustle):
				for s: Array in bustle.sellers: dots.append([Vector2(s[2].x, s[2].z), Color("5fb2e6"), "shop"])
				if bustle.garage != Vector3.INF: dots.append([Vector2(bustle.garage.x, bustle.garage.z), Color("f08a4b"), "shop"])
			for s: Array in _next_sights(): dots.append([s[0], Color("ffc928"), "star"])
	ui.dots(dots)

func _name_of(c: Car) -> String:
	if c is Craft: return c.spec["name"]
	return {"sports": "Phantom V8", "vortex": "Vortex GT", "interceptor": "Police Interceptor", "cruiser": "Ranger 4x4", "sedan": "City Sedan", "taxi": "Taxi", "trotro": "Minibus", "superbike": "Superbike", "okada": "Okada", "rover": "Moon rover"}.get(c.kind, "")

## The one you aim at, with their health.
func _who_is_it() -> void:
	if not player.aim and _locked == null or in_car:
		ui.foe("", 0)
		return
	var w := _mark(cam.global_position, -cam.global_basis.z, 0.12, 48)
	if w == null: ui.foe("", 0)
	else: ui.foe("%s, %d m%s" % [{"thug": "Gunman", "cop": "Officer"}.get(w.role, "Somebody"), roundi(w.global_position.distance_to(player.global_position)), "  locked" if w == _locked else ""], clampf(w.hp / 100.0, 0, 1))

## From the bonnet, or from the roadside as in a film.
var _film := Vector3.INF
func _other_view(view: int, dt: float, set_fov: float) -> void:
	var t := car.get_global_transform_interpolated()
	var sz: Vector3 = car.spec["size"]
	_yaw = lerp_angle(_yaw, atan2(t.basis.z.x, t.basis.z.z), 1 - exp(-9 * dt))
	_shake = maxf(0, _shake - dt * 0.7)
	if view == 2:
		var at := t * Vector3(0, sz.y * (0.72 if not car.bike else 1.0) + 0.12, sz.z * (0.16 if not car.bike else 0.34))
		if car is Craft: at = t * ((car.spec["seat"] as Vector3) + Vector3(0, 0.95 if (car as Craft).way != "air" else 1.2, 1.4 if (car as Craft).way != "hover" else 2.4))
		var b := t.basis * Basis(Vector3.UP, _swing) * Basis(Vector3.RIGHT, -_pitch * 0.6 + 0.06)
		cam.near = 0.12
		cam.fov = lerpf(cam.fov, set_fov + 8 + minf(absf(car.speed) * 0.3, 8), 1 - exp(-4 * dt))
		cam.look_at_from_position(at, at + b.z, t.basis.y)
		return
	var p := t.origin + Vector3.UP
	var to := _film.distance_to(p) if _film != Vector3.INF else INF
	if to > 38 or to < 38 and not Town.clear(_film, p) or _film.y < Town.height(_film.x, _film.z) + 0.3:
		var ahead := t.basis.z * clampf(absf(car.speed) * 1.5, 7, 26)
		var side := t.basis.x * (1 if randf() < 0.5 else -1)
		for k in 6:
			var q := p + ahead * (1 - k * 0.14) + side * (6.5 - k * 0.7)
			q.y = maxf(Town.height(q.x, q.z), Town.water(q.x, q.z)) + 1.2 + randf() * 1.6
			if car is Craft and p.y > q.y + 12: q.y = p.y + randf_range(-3, 5)
			_film = q
			if Town.clear(q, p): break
	cam.near = 0.2
	cam.fov = lerpf(cam.fov, clampf(900.0 / maxf(_film.distance_to(p), 8), 26, 62), 1 - exp(-5 * dt))
	cam.look_at_from_position(_film, p)

## While people talk: a slow walk round you with the camera.
func _scene_view() -> void:
	var t := (Time.get_ticks_msec() - _scene_from) * 0.001
	var on: Node3D = car if in_car and is_instance_valid(car) else player
	var big := 1.0
	if on == car: big = clampf((car.spec["size"] as Vector3).length() / 4.8, 1.0, 3.0)
	var a := on.global_rotation.y + 0.75 + sin(t * 0.09) * 0.9
	var at := on.global_position + Vector3.UP * (1.45 if on == player else 1.1 * big)
	if player.floating: at -= Vector3.UP * 0.4
	var d := (3.1 if on == player else 6.4 * big) - minf(t * 0.03, 0.8)
	var want := at + Vector3(sin(a), 0.16 + 0.05 * sin(t * 0.13), cos(a)) * d
	if player.floating and not space.out: want = Space.hold(want, 0.12)
	else:
		var hit := get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(at, want, 1))
		if hit: want = at + (want - at) * clampf(at.distance_to(hit["position"]) / at.distance_to(want) - 0.08, 0.2, 1)
	cam.fov = 48
	cam.look_at_from_position(want, at + Vector3.DOWN * 0.42 * big)

func _camera(dt: float) -> void:
	var look: Vector3
	var want: Vector3
	var set_fov: float = ui.settings["fov"]
	var fov := set_fov
	var view := int(ui.settings["camera"])
	if in_car and is_instance_valid(car) and view >= 2 and not (car is Craft and (car as Craft).way == "beast"):
		_other_view(view, dt, set_fov)
		return
	if is_instance_valid(player.body): player.body.visible = true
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
		var way: String = (car as Craft).way if car is Craft else ""
		if way in ["air", "hover"]: b = Basis(Vector3.UP, _yaw + _swing) * Basis(Vector3.RIGHT, -_pitch * 0.9 + 0.02 - (car as Craft).pitch * (0.7 if way == "air" else 0.0))
		look = t.origin + Vector3.UP * (1.05 if sz.y < 1.5 and not car.bike else sz.y * 0.5 + (0.75 if not car.bike else 0.9))
		var back := (3.1 if not car.bike else 2.6) + sz.z * 0.52 + minf(absf(car.speed) * 0.035, 1.2)
		if way != "":
			look = t.origin + Vector3.UP * {"air": 2.5, "hover": 2.6, "water": 1.7, "beast": (car.spec["seat"] as Vector3).y + 0.75}[way]
			back = {"air": 9.5, "hover": 9.0, "water": 7.0, "beast": 3.4 + sz.z * 0.6}[way] + minf(absf(car.speed) * 0.05, 2.6)
			if car.kind == "jetliner":
				look.y += 5.5
				back += 23
		if view == 1: back *= 0.74
		want = look - b.z * back + Vector3.UP * 0.45
		fov = set_fov - 2 + minf(absf(car.speed) * 0.5, 16)
	elif player.floating:
		var p := player.global_position + Vector3.UP * 1.25
		var b := Basis(Vector3.UP, _yaw) * Basis(Vector3.RIGHT, -_pitch)
		look = p - b.x * 0.34
		want = look - b.z * (1.7 if not space.out else 3.4)
		if not space.out:
			look = Space.hold(look, 0.12)
			want = Space.hold(want, 0.10)
		cam.fov = lerpf(cam.fov, 72, 1 - exp(-6 * dt))
		_shake = maxf(0, _shake - dt * 0.7)
		_cam_pos = _cam_pos.lerp(want - look, 1 - exp(-14 * dt)) if _cam_pos != Vector3.ZERO else want - look
		var at := look + _cam_pos
		if not space.out: at = Space.hold(at, 0.10)
		cam.look_at_from_position(at, at + b.z, Vector3.UP if absf(b.z.y) < 0.99 else b.y)
		return
	else:
		var p := player.get_global_transform_interpolated().origin
		if player.down: p = player.body.lies_at() - Vector3.UP * 0.6
		var b := Basis(Vector3.UP, _yaw) * Basis(Vector3.RIGHT, -_pitch)
		var head := p + Vector3.UP * 1.55
		look = head - b.x * (0.38 if not player.aim else 0.52)
		var side := get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(head, head + (look - head) * 1.6, 1))
		if side: look = head + (look - head) * clampf(head.distance_to(side["position"]) / 0.55 - 0.45, 0, 1)
		want = look - b.z * ((2.9 if view != 1 else 2.0) if not player.aim else 1.75)
		if player.aim: fov = set_fov - 10
	var q := PhysicsRayQueryParameters3D.create(look, want, 1)
	var hit := get_world_3d().direct_space_state.intersect_ray(q)
	if hit: want = look + (want - look).normalized() * maxf(0.25, look.distance_to(hit["position"]) - 0.22)
	want.y = maxf(want.y, maxf(Town.height(want.x, want.z) + 0.3, Town.water(want.x, want.z) + 0.4))
	var arm := want - look
	if _cam_pos == Vector3.ZERO: _cam_pos = arm
	_cam_pos = _cam_pos.lerp(arm, 1 - exp(-(16.0 if arm.length() > _cam_pos.length() else 40.0) * dt))
	_shake = maxf(0, _shake - dt * 0.7)
	cam.fov = lerpf(cam.fov, fov, 1 - exp(-(4 if in_car else 12) * dt))
	cam.near = 0.12 if not in_car else (0.2 if not car is Craft else 0.5)      # far things flicker less the further this is
	cam.look_at_from_position(look + _cam_pos + Vector3(randf() - 0.5, randf() - 0.5, randf() - 0.5) * _shake * 0.4, look + _cam_pos.normalized() * -2.0)


# ---------------------------------------------------------------- places and flights
var _beds := {}

func _red() -> Array:
	var at := frame * Vector3(-1.9, 0, 0)
	return ["sports", at, frame.basis.get_euler().y + (PI if not Town.left else 0.0)]

## Brings a place under your feet without stopping the picture. `fine`: wait for the ground as well.
func _open_place(id: String, fine := true) -> void:
	ground = Node3D.new()
	ground.name = "Ground"
	if Places.SPACE.has(id):
		if is_instance_valid(wide):
			wide.queue_free()
			await get_tree().process_frame
		wide = null
		await Web.fetch(id)
		var job := WorkerThreadPool.add_task(Places.unpack.bind(id))
		while not WorkerThreadPool.is_task_completed(job): await get_tree().process_frame
		WorkerThreadPool.wait_for_task_completion(job)
		Web.used(id)
		var file := Web.room(id)
		if not Web.on: ResourceLoader.load_threaded_request(file, "", false, ResourceLoader.CACHE_MODE_REPLACE)
		while not Web.on and ResourceLoader.load_threaded_get_status(file) == ResourceLoader.THREAD_LOAD_IN_PROGRESS: await get_tree().process_frame
		var town: Node = ((ResourceLoader.load(file, "", ResourceLoader.CACHE_MODE_REPLACE) if Web.on else ResourceLoader.load_threaded_get(file)) as PackedScene).instantiate()
		DirAccess.remove_absolute(file)
		Town.open(town)
		ground.add_child(town)
	else:
		if not is_instance_valid(wide):
			wide = Wide.new()
			wide.visible = not flight is Voyage
			world.add_child(wide)
			wide.land.focus = cam
		await wide.arrive(Earth.by_id[id], fine)
		_land = wide.here.land
		_town = id
	var day: Node3D = load("res://scripts/daylight.gd").new()
	day.place = id
	day.hour = _hour
	ground.add_child(day)
	if is_instance_valid(_day):
		world.remove_child(_day)
		_day.queue_free()
	_day = day
	if flight is Voyage:                       # hidden until the rocket comes down here
		ground.remove_child(day)
		_held = day
		ground.visible = false
	world.add_child(ground)
	PhysicsServer3D.area_set_param(world.get_world_3d().space, PhysicsServer3D.AREA_PARAM_GRAVITY, 2.6 if id == "moon" else 9.8)
	await _bearings()
	gps = {}

## Where you start, shop and find work in this place.
func _bearings() -> void:
	var id := Town.id
	frame = Town.home()
	HOME = frame * Vector3(1.4, 0, -7)
	SHOP_AT = Vector3.INF
	WORK_AT = Vector3.INF
	if Town.wild:
		HOME = frame.origin
		return
	if id == "open": return
	SHOP_AT = frame * Vector3(3.1 if id == "accra" else 2.6, 0, -36 if id == "accra" else -19)
	WORK_AT = frame * Vector3(2.6, 0, 3.5) if id != "accra" else Vector3(11.7, 0, 72)
	if not Town._boxed:
		for z: float in [-19.0, -16.0, -13.0, -10.0, 9.0]:
			SHOP_AT = frame * Vector3(2.0, 0, z)
			if not Town.on_road(SHOP_AT): break
	if id != "accra":
		await get_tree().physics_frame
		await get_tree().physics_frame
		if Town.id == id: HOME = _roomy(HOME)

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
	Places._made.clear()
	traffic.clear()
	police.reset()
	for x in fleet:
		if is_instance_valid(x): x.queue_free()
	fleet.clear()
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
	wild = null
	extras = null
	space = null
	for i in 3: await get_tree().process_frame

## Whatever a place has besides its streets.
func _fill_place() -> void:
	extras = Extras.new()
	extras.game = self
	ground.add_child(extras)
	extras.setup()
	if Town.wild:
		space = Space.new()
		space.game = self
		ground.add_child(space)
		space.setup()
	else:
		wild = Wildlife.new()
		wild.game = self
		ground.add_child(wild)
		if not Town._boxed and Town.id != "open":        # the corner shop, and the board with small jobs
			for e: Array in [["Shop", SHOP_AT], ["Work", WORK_AT]]:
				var b := Wide.post(e[0])
				extras.add_child(b)
				b.global_transform = Transform3D(frame.basis * Basis(Vector3.UP, PI / 2), e[1] + frame.basis.x * -1.7 + Vector3.UP * Town.KERB)

	if not Town.wild and Town.id != "open":
		bustle = Bustle.new()
		bustle.game = self
		ground.add_child(bustle)
		bustle.setup()

## Cars left at the kerb here and there.
func _park() -> void:
	_fill_place()
	if Town.wild: return
	if Town.id == "accra":
		for p: Array in [[Vector3(-6.9, 0.35, -36), 0.0, "e8e6df", "202226", "2a2d31"], [Vector3(6.9, 0.35, -78), PI, "1d3f66", "15171a", "b9b2a4"]]:
			var c := Car.make(Color(p[2]), Color(p[3]), Color(p[4]))
			_stand_car(c, p[0], p[1])
		for p: Array in [["okada", Vector3(7.2, 0.3, 18), PI], ["sedan", Vector3(-6.8, 0.35, 82), 0.0], ["superbike", Vector3(-7.2, 0.3, -62), 0.0]]: _stand_car(Car.make_kind(p[0]), p[1], p[2])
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
	var bits := Node3D.new()
	bits.position = Vector3(0, 0, -1.5)
	cam.add_child(bits)
	Fx.ready(bits)
	for k in 8:
		cam.look_at_from_position(at + Vector3.UP * (1.5 if k < 4 else 60.0), at + Basis(Vector3.UP, k * PI / 2) * Vector3(0, 0 if k < 4 else 20, 40))
		for i in 2: await get_tree().process_frame
	bits.queue_free()
	Fx.clean()

## Another place, behind the loading picture.
func _travel(id: String, words: String) -> void:
	state = "load"
	ui.wait(words)
	await get_tree().process_frame
	await _close_place()
	await _open_place(id)
	_park()
	_dress()
	_stand(HOME, 0)
	_traffic_in()
	await _look_round()
	ui.wait("")
	_save()

func _next_place() -> String: return Missions.ALL[next_mission()].get("place", "accra") if next_mission() >= 0 else ""

## Where somebody waits with the next mission, if they are here.
func _giver() -> Vector3:
	if next_mission() < 0 or _next_place() != Town.id: return Vector3.INF
	if Town.id == "accra": return JOB_AT
	if Town.id == "station": return Space.CREW[0][4]
	if Town.id == "moon": return Vector3(14.4, Town.height(14.4, 9.0), 9.0)
	return frame * Vector3(2.7, 0, -13)

var _told_planes := false
func _next_sights() -> Array:
	var l: Array = []
	for s: Array in Town.spots.get("sights", []):
		if not sights.has(Town.id + "/" + s[0]): l.append([Vector2(s[1].x, s[1].z)])
	return l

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
	if in_car or not Town.spots.has("airport") or mission >= 0 and _nearest_car(): return false
	return player.global_position.distance_to(Town.spots["airport"]) < 4.2 or _at_jet()

## Beside one of the airliners outside, or on its stairs.
func _at_jet() -> bool:
	var p := player.global_position
	return absf(p.x - 590) < 24 and absf(absf(p.z) - 72) < 19

## Between missions: rings, famous places and the way somebody asked for.
func _free(_dt: float) -> void:
	if not in_car and not _told_planes and Town.spots.has("airport") and me().distance_to(Town.spots["airport"]) < 24:
		_told_planes = true
		ui.note("Book a flight at the desk, or fly one of the planes outside")
	if is_instance_valid(room):
		if _class.size(): _class_frame(_dt)
		if is_instance_valid(room): _in_room(_dt)
		return
	_doors(_dt)
	_postcards(_dt)
	if _class.size():
		_class_frame(_dt)
		if _class.size(): return
	if police.stars == 0:
		if _giver() != Vector3.INF and gps.is_empty() and not player.floating:
			_show_ring(_giver(), 1.4)
		elif _at_near(WORK_AT, 26): _show_ring(WORK_AT, 1.2)
		elif Town.spots.has("airport") and me().distance_to(Town.spots["airport"]) < 90: _show_ring(Town.spots["airport"], 1.4)
		elif gps.size() and me().distance_to(gps["at"]) < 120: _show_ring(gps["at"], 1.6)
		if _giver() != Vector3.INF and not in_car and me().distance_to(_giver()) < (1.5 if not player.floating else 1.8):
			begin(next_mission())
			return
	if gps.has("town"):
		if wide.here == gps["town"] and Town.in_city(me()): gps = {}
	elif gps.size() and me().distance_to(gps["at"]) < (5.0 if in_car else 3.0): gps = {}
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

# ---- postcards: twelve of them, in the eight great cities
const CARDS := {"accra": [1, 6], "london": [2, 7], "paris": [3, 8], "newyork": [1, 5], "rio": [4], "cairo": [7], "tokyo": [2], "sydney": [6]}
var _cards_in := ""
var _cards: Array = []
func _postcards(dt: float) -> void:
	if _cards_in != Town.id:
		_cards_in = Town.id
		for c: Array in _cards:
			if is_instance_valid(c[1]): c[1].queue_free()
		_cards.clear()
		if CARDS.has(Town.id):
			for i: int in CARDS[Town.id]:
				var k := "%s/%d" % [Town.id, i]
				if cards.has(k) or i >= Town.nodes.size(): continue
				var n := Town.crossing(i)
				var m := _postcard()
				world.add_child(m)
				m.global_position = _stand_free(Vector3(n.x + 11, Town.height(n.x + 11, n.y + 11), n.y + 11))
				_cards.append([k, m])
	for c: Array in _cards:
		if not is_instance_valid(c[1]) or not c[1].visible: continue
		(c[1] as Node3D).rotate_y(dt * 1.4)
		if me().distance_to(c[1].global_position) < 2.4:
			c[1].visible = false
			cards[c[0]] = true
			cash += 250
			rep += 5
			Sound.play("passed", -10)
			ui.note("Postcard %d of 12: ₵250" % cards.size())
			_save()

func _postcard() -> Node3D:
	var n := Node3D.new()
	var m := MeshInstance3D.new()
	var b := BoxMesh.new()
	b.size = Vector3(0.62, 0.42, 0.012)
	m.mesh = b
	m.position.y = 1.15
	var paper := StandardMaterial3D.new()
	paper.albedo_color = Color("f7f4ea")
	m.material_override = paper
	n.add_child(m)
	for z: float in [0.0075, -0.0075]:
		var f := MeshInstance3D.new()
		var q := QuadMesh.new()
		q.size = Vector2(0.56, 0.36)
		f.mesh = q
		f.position = Vector3(0, 1.15, z)
		if z < 0: f.rotation.y = PI
		var pic := StandardMaterial3D.new()
		pic.albedo_texture = load("res://ui/world.png")
		pic.emission_enabled = true
		pic.emission_texture = pic.albedo_texture
		pic.emission_energy_multiplier = 0.35
		f.material_override = pic
		n.add_child(f)
	return n

func _at_near(p: Vector3, r: float) -> bool: return p != Vector3.INF and me().distance_to(p) < r

func _guide_to(n: String, at: Vector3) -> void:
	gps = {"name": n, "at": at}
	_resume()

func _open_map_now() -> void:
	if state == "play": pause()
	_open_map()

func _open_map() -> void:
	if Town.id == "station":
		ui.note("There is no map up here")
		return
	var pins: Array = []
	if not Town.wild:
		if Town.spots.has("airport"): pins = [["Airport", Town.spots["airport"], Color("f5c518")], ["Light plane", Extras.PLANE, Color("f5c518")]]
		if is_instance_valid(extras) and extras.planes.size() and Town.spots.has("gate_out"): pins.append(["Planes to fly", Vector3(576, 0.1, 13), Color("f5c518")])
		if is_instance_valid(bustle):
			if bustle.garage != Vector3.INF: pins.append(["Garage", bustle.garage, Color("c8553d")])
			for e: Array in bustle.sellers: pins.append([Bustle.WARES[e[1]]["sign"], e[2], Color("2c6fa8")])
		if SHOP_AT != Vector3.INF: pins.append_array([["Shop", SHOP_AT, Color("2c6fa8")], ["Small jobs", WORK_AT, Color("2c6fa8")]])
	if Town.spots.has("jetty"): pins.append(["Speedboat", Town.spots["jetty"], Color("2c6fa8")])
	if Town.spots.has("launch"): pins.append(["Rocket", Town.spots["launch"], Color("2c6fa8")])
	if _giver() != Vector3.INF: pins.append([Missions.ALL[next_mission()].get("by", "Kojo"), _giver(), Look.CORAL])
	for s: Array in Town.spots.get("sights", []): pins.append([s[0], s[1], Look.GREEN if not sights.has(Town.id + "/" + s[0]) else Color("5d7780")])
	var f := car.global_basis.z if in_car else Basis(Vector3.UP, _yaw).z
	var t := target()
	var line := Town.route(me(), t) if t != Vector3.INF and Town.links.size() else PackedVector2Array()
	if Town.wild: ui.city_map(Places.label(Town.id), Places.here()["country"], pins, me(), atan2(f.x, f.z), t, line, mission < 0)
	else: ui.earth_map(wide.here, pins, me(), atan2(f.x, f.z), t, line, mission < 0 and police.stars == 0, cash)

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
	_last = []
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
	await _open_place(to, false)
	if it != _run: return
	_traffic_in()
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
	if _tidy < 0 and flight is Flight and flight.phase != "over":
		_tidy = 1.0
		traffic.keep(CARS + 8, cam)

func _water() -> void:
	if Town.wild or _over or busy or in_car and car is Craft: return
	var p := me()
	var g := Town.land(p.x, p.z)
	if p.y < g - 2.5 and p.y < Town.height(p.x, p.z) - 2.5:                  # never under the ground
		if in_car:
			car.linear_velocity = Vector3.ZERO
			car.global_position.y = g + 0.8
			car.reset_physics_interpolation()
		else: _stand(Vector3(p.x, 0, p.z), _yaw)
		return
	var w := Town.water(p.x, p.z)
	if w < -900 or p.y > w - 0.55 or g > w: return
	Sound.at("splash-1", p, 0)
	busy = true
	var it := _run
	await ui.fade(true, 0.35)
	if it != _run: return
	if Town.links.is_empty() or (Town.road_near(p)[0] as Vector3).distance_to(p) > 2500:         # far out at sea
		_leave()
		await _travel(Earth.nearest(p.x + Earth.ox, p.z + Earth.oz).id, "A ship picked you up")
		if it != _run: return
		_own_car()
		_stand(HOME, _home_yaw())
		busy = false
		_play_on(Places.label(Town.id))
		return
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
	var inside := is_instance_valid(room)
	var shut: bool = in_car and is_instance_valid(car) and not car.bike and not (car is Craft)
	player.indoors = inside
	Sound.air("none" if Town.id == "moon" or Town.wild and space.out else ("room" if inside else ("car" if shut else "")))
	if Town.wild:
		if Town.id == "station": _bed("bed-wind", _beds["bed-wind"].volume_db if _beds.has("bed-wind") else -58.0)
		for k: String in _beds: _bed(k, -34.0 if k == "bed-wind" and Town.id == "station" and not space.out else -80.0)
		return
	var town := 1.0 if Town.in_city(p) else 0.0
	var sea := 0.0
	var stream := 0.0
	var life := Earth.life_at(p.x + Earth.ox, p.z + Earth.oz)
	var up := _up()
	if up < 60:
		for k in 8:
			for d: float in [12.0, 35.0, 70.0]:
				var q := p + Vector3(sin(k * PI / 4), 0, cos(k * PI / 4)) * d
				var w := Town.water(q.x, q.z)
				if Town.land(q.x, q.z) < w and not Town.in_city(q):
					if absf(w - Town.sea) < 0.3: sea = maxf(sea, 1.0 - d / 90.0)
					else: stream = maxf(stream, 1.0 - d / 90.0)
	var high := clampf((up - 25) / 60.0, 0, 1)
	var out := 0.0 if town > 0 or high > 0.3 else 1.0
	var night := _hour < 5.7 or _hour > 19.2
	var cold := life in ["ice", "tundra"]
	var bare := cold or life in ["sand", "rock"]
	var wet: float = _day.grey if is_instance_valid(_day) else 0.0
	# a house or a car keeps some of it out, and rain sends people and birds home
	var less := -14.0 if inside else (-5.0 - 5.0 * clampf(absf(car.speed) / 40.0, 0, 1) if shut else 0.0)
	var hush := -9.0 * wet
	_bed("bed-jungle", (-20.0 if night else -23.0) + less + hush if out > 0 and life in ["jungle", "tropic"] else -60.0)
	_bed("bed-wind", (-18.0 if high > 0.4 else (-30.0 if out > 0 and (bare or life == "steppe") else (-40.0 if out > 0 else -60.0))) + less)
	_bed("bed-traffic", (-21.0 if town > 0 else (-36.0 if Town._boxed else -46.0)) - high * 30 - (3.0 if night else 0.0) + less)
	_bed("bed-people", (-23.0 - (6.0 if night else 0.0) + less + hush) if high < 0.2 and town > 0 or p.distance_to(Town.spots.get("airport", Vector3.INF)) < 45 else -60.0)
	_bed("bed-birds", (-40.0 if town > 0 else -21.0) + less + hush if high < 0.3 and not bare and not night else -60.0)
	_bed("bed-night", (-34.0 if town > 0 else (-30.0 if bare else -23.0)) + less + hush if high < 0.3 and night and not cold else -60.0)
	_bed("bed-surf", linear_to_db(maxf(sea, 0.001) * 0.11) + less)
	_bed("bed-river", linear_to_db(maxf(stream * (1.0 - sea), 0.001) * 0.09) + less)
	_far_t -= 0.25
	if _far_t < 0 and state == "play" and not inside and up < 50:
		_far_t = randf_range(4, 13)
		_far_off(town, sea, night, life, less)

func _bed(n: String, to: float) -> void:
	var a: AudioStreamPlayer = _beds.get(n)
	if a == null:
		if to < -59: return
		a = Sound.loop(n, -60)
		_beds[n] = a
	a.volume_db = move_toward(a.volume_db, to, 5.0)
	a.stream_paused = a.volume_db <= -59          # what nobody hears costs nothing

var _far_t := 5.0
## Now and then one thing from somewhere out of sight.
func _far_off(town: float, sea: float, night: bool, life: String, less: float) -> void:
	var l: Array = []
	if town > 0: l += [["horn-1", -15], ["horn-1", -17], ["dog", -18]]
	if _hour > 5.0 and _hour < 7.5: l += [["rooster", -15], ["rooster", -17]]
	if sea > 0.2 and not night: l += [["gull", -14], ["gull", -17]]
	if town <= 0:
		if night and life in ["taiga", "tundra", "steppe"]: l += [["wolf", -16], ["wolf", -19]]
		if night and life in ["woods", "farm", "taiga", "med"]: l += [["owl", -13], ["owl", -16]]
		if night and life == "savanna": l += [["lion", -17]]
		if life == "jungle": l += [["monkey-1", -17]]
		if not night and life in ["woods", "farm", "med", "steppe"]: l += [["crow-1", -17]]
	if l.is_empty(): return
	var e: Array = l[randi() % l.size()]
	var many := {"dog": 5, "rooster": 3, "gull": 3, "wolf": 2, "owl": 2, "lion": 2}
	var a := randf() * TAU
	var from := me() + Vector3(sin(a), 0.1, cos(a)) * 30.0
	for k in {"dog": 3, "crow-1": 3, "horn-1": 1 + randi() % 2}.get(e[0], 1):
		if k: await get_tree().create_timer(0.45, false).timeout
		Sound.at(Sound.one(e[0], many[e[0]]) if many.has(e[0]) else e[0], from, e[1] + 12 + less, randf_range(0.92, 1.08))


# ---------------------------------------------------------------- the air, the sea and space
var _held: Node3D            # the sky of the next place, kept until it can be seen
var _mood_t := 0.0
var _where := false

## Quiet music for where you are; it does not change with every step.
func _mood(dt: float) -> void:
	_mood_t -= dt
	if is_instance_valid(_day) and not Town.wild: _hour = _day.hour
	if police.stars >= 2 or fleet.size(): _music("chase")
	elif _tuned() or _on_radio: _music("theme")
	elif _mood_t < 0 or _track in ["chase", "battle", "battle-2", "chase-2", "chase-3"]:
		_mood_t = 14
		if Town.wild: _music("space")
		elif in_car and car is Craft and (car as Craft).flying: _music("sky")
		elif not Town.in_city(me()) and me().distance_to(Town.spots.get("airport", Vector3.INF)) > 150: _music("wild")
		else: _music("theme")

func _at_launch() -> bool:
	return mission < 0 and not in_car and not player.floating and Town.spots.has("launch") and player.global_position.distance_to(Town.spots["launch"]) < 3.4

func _launches() -> void:
	_halt()
	var l: Array = []
	for to: String in ["station", "moon", "newyork"]:
		if to == Town.id: continue
		var pay := {"station": 400, "moon": 800, "newyork": 0}[to] as int
		if Town.wild: pay = 0
		l.append([to, pay])
	ui.launches(l, cash)

func _halt() -> void:
	state = "paused"
	ui.pad.clear()
	ui.pad.mode = "none"
	get_tree().paused = true
	_mouse(false)

## The Earth has no edge, only ice at both ends. The Moon's map has one.
func _edge() -> void:
	if not in_car or not car is Craft or busy or _over: return
	var c := car as Craft
	var p := c.global_position
	var back := Vector3(90 - p.x, 0, -p.z)
	if Town.wild:
		if absf(p.x - 90) < 900 and absf(p.z) < 860:
			_where = false
			return
	else:
		var z := p.z + Earth.oz
		if absf(z) < 255000:
			_where = false
			return
		back = Vector3(0, 0, -signf(z))
	if c.global_basis.z.dot(back) < 0: c.heading = lerp_angle(c.heading, atan2(back.x, back.z), 0.05)
	if not _where:
		_where = true
		ui.note("The way is back there" if Town.wild else "Nothing but ice that way")

# ---- the whole Earth
var _look_for := 0.0
var _land := -2
var _town := ""

## Every second or so: another town may be the one that counts now, or another country begins.
func _travelled(dt: float) -> void:
	_look_for -= dt
	if _look_for > 0 or Town.wild or not is_instance_valid(wide): return
	_look_for = 0.4
	var p := me()
	if mission < 0 and not busy and not _over and hp > 0:
		var l := wide.better(p)
		if l.size(): _move_over(l[0])
	p = me()
	var n := Earth.land_at(p.x + Earth.ox, p.z + Earth.oz)
	if mission < 0 and n >= 0 and n != _land:
		if _land >= 0: ui.card(Earth.lands[n][0])
		_land = n
	if mission < 0 and wide.here and wide.here.id != _town and _up() < 60 and Town.in_city(p):
		if _town != "" and n == _land: ui.card(wide.here.name)
		_town = wide.here.id

## How high you are above the ground.
func _up() -> float:
	var p := me()
	return p.y - maxf(Town.height(p.x, p.z), Town.water(p.x, p.z))

## The drawn world gets a new middle. Everything near you moves with it, so that nothing is seen of it.
func _move_over(t: Earth.Town1) -> void:
	var p := me()
	var d := wide.settle(t, p.x + Earth.ox, p.z + Earth.oz)
	for w: Folk in Folk.all.duplicate():
		if w.ride == null and w.role in ["civ", "cop"] and not (w.global_position.distance_to(p) < 60 and w.doing in ["down", "fight"]): w.queue_free()
	for n in world.get_children():
		if not n is Node3D or n == ground or n == wide or n == traffic or n == police: continue
		(n as Node3D).position += d
		if n is Craft and (n as Craft).way == "water": (n as Craft)._level += d.y
		(n as Node3D).reset_physics_interpolation()
	cam.position += d
	police.last += d
	for c in police.units:
		if is_instance_valid(c) and c.has_meta("goal"): c.remove_meta("goal")
	if gps.size() and not gps.has("town"): gps["at"] += d
	Fx.clean()
	if is_instance_valid(extras):
		for c: Craft in extras.planes + [extras.boat]:
			if is_instance_valid(c) and c != car:
				_scenery.erase(c)
				c.queue_free()
		extras.queue_free()
	if is_instance_valid(bustle): bustle.queue_free()
	bustle = null
	var kept: String = wild.pet.kind if is_instance_valid(wild) and wild.pet else ""
	if is_instance_valid(wild): wild.queue_free()
	extras = null
	wild = null
	_bearings()
	_day.turn(Town.id)
	traffic.remap(d)
	_fill_place()
	if kept != "": wild.bring(kept, me() + Vector3(1.2, 0, -0.8))
	_people()

## The way to a town: the next one on the road there.
func _next_stop() -> Vector3:
	var to: Earth.Town1 = gps["town"]
	var from := wide.here if wide.here else Earth.nearest(me().x + Earth.ox, me().z + Earth.oz)
	if from == to: return Town.home().origin if wide.here else Earth.local(to.x, to.z, 0) * Vector3(1, 0, 1)
	if gps.get("from", -1) != from.n:
		gps["from"] = from.n
		gps["path"] = Wide.road(from, to)
		gps["left"] = 0.0
		for i in range(1, gps["path"].size() - 1): gps["left"] += Wide.apart(Earth.towns[gps["path"][i]], Earth.towns[gps["path"][i + 1]])
	var l: PackedInt64Array = gps["path"]
	var next: Earth.Town1 = Earth.towns[l[1]] if l.size() > 1 else to
	for k: Dictionary in Town.links:
		if not k.has("way"): continue
		var e := Earth.road_ends(k["way"])
		if e == Vector2i(from.n, next.n) or e == Vector2i(next.n, from.n):
			var q := Town.nodes[k["b"]]
			return Vector3(q.x, 0, q.y)
	var v := Earth.local(next.x, next.z, 0)
	return Vector3(v.x, 0, v.z)

func _guide_town(id: String) -> void:
	gps = {"name": Earth.by_id[id].name, "town": Earth.by_id[id]}
	gps["at"] = _next_stop()
	_resume()

## By taxi: to any town that a road leads to.
func _taxi(id: String, port := false) -> void:
	var spot: Earth.Town1 = null
	if id.begins_with("v") and id.substr(1).is_valid_int():      # a village: by its town, and on from there
		var n := int(id.substr(1))
		spot = Earth.village(n)
		id = (Earth.towns[Earth.v_ref[n]] if Earth.v_kind[n] == 0 else Earth.nearest(spot.x, spot.z)).id
	var to: Earth.Town1 = Earth.by_id[id]
	var pay := Wide.fare(Earth.nearest(me().x + Earth.ox, me().z + Earth.oz), to)
	if cash < pay or police.stars > 0: return
	cash -= pay
	_run += 1
	var it := _run
	get_tree().paused = false
	state = "load"
	await ui.fade(true, 0.4)
	if it != _run: return
	ui.close()
	ui.quiet()
	ui.show_hud(false)
	_leave()
	_clear_job()
	_fresh()
	gps = {}
	await _travel(id, "On the road to %s" % to.name)
	if it != _run: return
	if port:
		await _ground_at(Vector3(529.2, 0, 1.0))
		if it != _run: return
		_stand(Vector3(529.2, 0, 1.0), -PI / 2)
	else:
		_own_car()
		_stand(HOME, _home_yaw())
	if spot:
		await _drop_at(spot)
		if it != _run: return
	_play_on(spot.name if spot else to.name)

## You and your car, in a village or a part of a town.
func _drop_at(v: Earth.Town1) -> void:
	var p := Earth.local(v.x, v.z, v.y)
	await _ground_at(p)
	var n := -1 - v.n
	if Earth.v_kind[n] == 0:
		p = Town.road_near(p)[0]
		await _ground_at(p)
	var d := Earth.lane(n).normalized() if Earth.v_kind[n] == 2 else Vector2.ZERO
	var yaw := atan2(d.x, d.y)
	if Earth.v_kind[n] == 1:
		var w := Earth.way(Earth.v_ref[n])
		var i := clampi(Earth.v_more[n], 1, w.x.size() - 1)
		yaw = atan2((w.x[i] - w.x[i - 1]) * 0.1, (w.z[i] - w.z[i - 1]) * 0.1)
		p += Basis(Vector3.UP, yaw).x * 1.9
	elif Earth.v_kind[n] == 0: yaw = Town.road_near(p)[1]
	p.y = Town.height(p.x, p.z)
	if is_instance_valid(car):
		car.global_transform = Transform3D(Basis(Vector3.UP, yaw), p + Vector3.UP * 0.5)
		car.reset_physics_interpolation()
	_stand(p + Basis(Vector3.UP, yaw).x * 3.0, yaw)
	_yaw = yaw

func _play_on(words := "") -> void:
	_people()
	state = "play"
	_mouse(true)
	_apply_settings()
	_roam()
	ui.show_hud(true)
	ui.fade(false, 0.7)
	if words != "": ui.card(words)

## The whole way by rocket. On a job the job goes on when you get there.
func _voyage(to: String, on_job := false) -> void:
	var pay := {"station": 400, "moon": 800}.get(to, 0) as int if Town.id == "newyork" and not on_job else 0
	if cash < pay: return
	cash -= pay
	_run += 1
	var it := _run
	var from := Town.id
	get_tree().paused = false
	state = "load"
	Sound.play("ui-go", -4)
	await ui.fade(true, 0.5)
	if it != _run: return
	ui.close()
	ui.quiet()
	ui.show_hud(false)
	_leave()
	if not on_job: _clear_job()
	_fresh()
	take("fists")
	player.visible = false
	player.active = false
	player.floating = false
	player.collision_layer = 0
	player.global_position = Vector3(0, -60, 0)
	for w: Folk in Folk.all.duplicate(): w.queue_free()
	for k: String in _beds: _beds[k].volume_db = -80
	if is_instance_valid(extras) and is_instance_valid(extras.rocket): extras.rocket.visible = false
	if is_instance_valid(space): space.ship.visible = false
	var v := Voyage.new()
	v.from = from
	v.to = to
	v.cam = cam
	v.game = self
	flight = v
	state = "fly"
	world.add_child(v)
	_mouse(false)
	_music("space-2")
	ui.voyage(to)
	ui.fade(false, 0.8)
	v.arriving.connect(func() -> void:
		if is_instance_valid(ground): ground.visible = true
		if is_instance_valid(wide): wide.visible = true
		if is_instance_valid(_held):
			ground.add_child(_held)
			_held = null)
	await v.above
	if it != _run: return
	if is_instance_valid(_day):
		_day.queue_free()
		_day = null
	await _close_place()
	await _open_place(to)
	if it != _run: return
	_traffic_in()
	v.ready_below = true
	_save()
	await v.landed
	if it != _run: return
	if is_instance_valid(wide): wide.visible = true
	state = "load"
	await ui.fade(true, 0.6)
	if it != _run: return
	_end_flight()
	ui.voyage("")
	_park()
	_dress()
	_own_car()
	var at: Vector3 = Space.GATE + Vector3(0, 0, -1.0) if to == "station" else Town.spots["launch"]
	_stand(at, PI if to == "station" else 0.0)
	_yaw = PI if to != "newyork" else 0.0
	player.visible = true
	player.active = true
	player.collision_layer = 4
	_people()
	state = "play"
	_mouse(true)
	_apply_settings()
	ui.show_hud(true)
	ui.fade(false, 0.7)
	ui.card(Places.label(to))
	if on_job: _next_step()
	else: _roam()
	_save()

# ---- without weight
func _float_words() -> String:
	var p := me()
	if space.out: return "Go in" if p.distance_to(Space.OUTSIDE) < 3.2 else ""
	if p.distance_to(Space.HATCH) < 1.7: return "Go out"
	if p.distance_to(Space.GATE) < 1.7 and mission < 0: return "Board"
	return "Talk" if space.near_crew(p).size() else ""

func _float_use() -> void:
	match _float_words():
		"Go in": _airlock(false)
		"Go out": _airlock(true)
		"Board": _launches()
		"Talk": ui.say([[space.near_crew(me())[0], Places.here()["hello"][randi() % 6]]], true)

func _airlock(out: bool) -> void:
	busy = true
	var it := _run
	Sound.play("door-close", -4)
	await ui.fade(true, 0.45)
	if it != _run: return
	space.out = out
	_dress()
	_stand(Space.OUTSIDE if out else Space.HATCH, -PI / 2 if out else PI / 2)
	if out: _yaw = PI * 0.75
	take("fists")
	busy = false
	if out: ui.note("Don't let go of the station")
	ui.fade(false, 0.6)

# ---- from the pages
## Straight to a city, in free play.
func _go_to(id: String, _part := "") -> void:
	_run += 1
	var it := _run
	get_tree().paused = false
	state = "load"
	await ui.fade(true, 0.3)
	if it != _run: return
	ui.close()
	_leave()
	_clear_job()
	_last = []
	if Town.id != id: await _travel(id, "On the way to %s" % Places.label(id))
	if it != _run: return
	await free_play()
	if _part == "xenon" and Town.id == "moon":
		_give_car(["rover", Vector3(20, 0, 26), 0.0])
		_stand(Vector3(24, 0, 24), 0)

func _plan_flight() -> void:
	if Town.wild: return
	ui.departures(Town.id if Town.id != "open" and Earth.by_id.has(Town.id) and Earth.by_id[Town.id].port else Wide.airport(Earth.nearest(me().x + Earth.ox, me().z + Earth.oz)).id, cash)

func _nearest_city() -> void:
	if Town.wild: free_play()
	else: _go_to(Earth.nearest(me().x + Earth.ox, me().z + Earth.oz).id)

func _erase() -> void:
	done.clear(); times.clear(); sights.clear(); cards.clear()
	cash = 4500; armour = 50; rep = 0; takedowns = 0; jobs = 0; pet = ""; paint = ""
	guns = Combat.START.duplicate()
	clip.clear()
	_last = []
	if Town.id != "accra": await _travel("accra", "On the way to Accra")
	_title()
	_save()

# ---- small jobs
func _at_work() -> bool:
	return mission < 0 and not in_car and not player.floating and police.stars == 0 and player.global_position.distance_to(WORK_AT) < 2.4

func _work() -> void:
	_halt()
	ui.work(Missions.SIDE)

func _side_job(k: int) -> void: begin(SIDE + k, 0)

# ---- once, the first time you look around
var _told := false
func _tell_guns() -> void:
	if _told: return
	_told = true
	await get_tree().create_timer(5.0, false).timeout
	if state == "play" and gun == "fists": ui.note("Tap the fist on the right to change weapon" if ui.pad.touch else ("LB and RB change your weapon" if joy.on else "Keys 1 to 6 change your weapon"))
