extends Node
## Tries everything you can do outside the missions, with checks and pictures.
##   godot --fixed-fps 12 --path . res://tools/roam.tscn -- <picture prefix or -> <beasts city | sea city | air city city2 | space | jobs city>
var g: Node3D
var pics := "-"
func ok(what: String, yes: bool) -> void: print("ok    " if yes else "WRONG ", what)
func wait(s: float) -> void: await get_tree().create_timer(s, true).timeout
func ready_again(most := 90.0) -> void:
	var t := 0.0
	while (g.state != "play" or g.busy) and t < most:
		await get_tree().process_frame
		if g.state != "load": t += get_process_delta_time()
	if g.state != "play" or g.busy: ok("back in play, state %s busy %s" % [g.state, g.busy], false)
func shot(n: String) -> void:
	if pics == "-": return
	RenderingServer.render_loop_enabled = true
	for i in 3: await RenderingServer.frame_post_draw
	RenderingServer.render_loop_enabled = false
	get_viewport().get_texture().get_image().save_jpg("%s_%s.jpg" % [pics, n], 0.88)
func put(p: Vector3, yaw := 0.0) -> void:
	g._stand(p, yaw)
	await wait(0.4)
func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	var a := OS.get_cmdline_user_args()
	pics = a[0]
	RenderingServer.render_loop_enabled = false
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://progress.cfg"))
	g = load("res://scenes/main.tscn").instantiate()
	add_child(g)
	while g.state != "title": await get_tree().process_frame
	for m: Dictionary in Missions.ALL: g.done[m["id"]] = "gold"
	g.cash = 90000
	g.free_play()
	await ready_again()
	await call(a[1], a.slice(2))
	print("end")
	get_tree().quit()

func to(city: String) -> void:
	if Town.id == city: return
	g._fly(city)
	while g.state != "fly": await get_tree().process_frame
	g.flight.skip()
	await ready_again()

func beasts(a: Array) -> void:
	await to(a[0])
	var w: Wildlife = g.wild
	var kinds := {}
	for b in w.herd: kinds[b.kind] = kinds.get(b.kind, 0) + 1
	print(a[0], " animals ", kinds)
	var rode := {}
	for b in w.herd.duplicate():
		if rode.has(b.kind) or not (b.tame or Wildlife.KINDS[b.kind].get("ride", false)): continue
		rode[b.kind] = true
		await put(b.at + Vector3(1.6, 0.1, 0.4))
		b.doing = "graze"; b.v = 0
		if b.tame:
			g.use()
			ok("adopted a " + b.kind, g.pet == b.kind)
			for i in 20: g.player.want = Vector3(1, 0, 0.2); await wait(0.2)
			g.player.want = Vector3.ZERO
			await wait(2)
			ok("it follows: %.1f m" % (w.pet.at.distance_to(g.me()) if w.pet else 999.0), w.pet != null and w.pet.at.distance_to(g.me()) < 9)
			await shot("pet_" + b.kind)
		else:
			g.use()
			await wait(2.6)
			ok("rides a %s (car %s, busy %s, down %s, words %s)" % [b.kind, g.car.kind if is_instance_valid(g.car) else "none", g.busy, g.player.down, w.words(b)], g.in_car and g.car.kind == b.kind)
			if not g.in_car: continue
			var p: Vector3 = g.me()
			for i in 25: g.car.throttle = 1; g.car.steer = 0.15; g.bot = true; await wait(0.1)
			await shot("ride_" + b.kind)
			for i in 15: g.car.throttle = 1; await wait(0.1)
			ok("goes %.0f m" % p.distance_to(g.me()), p.distance_to(g.me()) > 9)
			g.car.throttle = 0; g.bot = false
			await wait(1.5)
			g.use(); await wait(1.6)
			ok("off again", not g.in_car)
	var prey: Wildlife.Beast = null
	for b in w.herd: if not b.tame and b.doing != "dead" and b.hp < 200: prey = b
	if prey:
		await put(prey.at + Vector3(0, 0.1, 9), PI)
		await wait(3)
		await shot("wild_" + prey.kind)
		var hits: Array = w.aim_at(g.me() + Vector3.UP * 1.4, (prey.at + Vector3.UP * float(Wildlife.KINDS[prey.kind]["h"]) - g.me() - Vector3.UP * 1.4).normalized(), 40)
		ok("a shot finds the " + prey.kind, hits.size() > 0)
		w.hurt(prey, 900, Vector3.FORWARD, true)
		await wait(1.0)
		ok("it dies", prey.doing == "dead")

func sea(a: Array) -> void:
	await to(a[0])
	ok("there is a jetty", g.extras.has_jetty)
	await put(g.extras.landing(), 0)
	await wait(3)
	await shot("jetty")
	g.use(); await wait(2.5)
	ok("in the boat", g.in_car and g.car.kind == "boat")
	var p: Vector3 = g.me()
	g.bot = true
	for i in 60: g.car.throttle = 1; g.car.steer = 0; await wait(0.1)
	await shot("boat")
	ok("sails %.0f m, %.0f km/h" % [p.distance_to(g.me()), g.car.speed * 3.6], p.distance_to(g.me()) > 40)
	g.car.throttle = 0; await wait(6)
	var no: String = g._may_leave()
	print("    leave at sea: ", no)
	g.car.place(g.extras.mooring()); await wait(1)
	g.use(); await wait(2)
	ok("out again", not g.in_car and g.me().y > Town.sea)

func air(a: Array) -> void:
	await to(a[0])
	await put(Extras.PLANE + Vector3(0, 0.1, 3.5))
	g._yaw = 2.6
	await wait(3)
	await shot("plane")
	g.use(); await wait(2.5)
	ok("in the plane", g.in_car and g.car.kind == "airplane")
	var c: Craft = g.car
	c.place(Transform3D(Basis(), Vector3(655, 0.2, -440)))
	g.bot = true
	for i in 90: c.throttle = 1; c.lift = 0.7 if c.air_speed > 26 else 0.0; await wait(0.1)
	ok("in the air: %.0f m up" % c.global_position.y, c.flying and c.global_position.y > 15)
	await shot("fly")
	# to another town in your own plane, without a break
	var goal: Earth.Town1 = Earth.by_id[a[1]]
	var moves := 0
	var was := Town.id
	var t := 0.0
	while t < 240 and Town.id != goal.id:
		var d := Earth.local(goal.x, goal.z, goal.y) - c.global_position
		c.head_for(c.global_position + Vector3(d.x, 0, d.z).limit_length(300) + Vector3.UP * (maxf(Town.land(c.global_position.x, c.global_position.z), Town.water(c.global_position.x, c.global_position.z)) + 170 - c.global_position.y), 60, 0.1)
		await wait(0.1); t += 0.1
		if Town.id != was:
			moves += 1
			was = Town.id
			print("    now over %s, %.0f m to go, %.0f m up" % [was, d.length(), g._up()])
		if int(t * 10) % 250 == 0: await shot("way%d" % int(t))
	ok("flew to %s in %.0f s, over %d towns" % [a[1], t, moves], Town.id == a[1] and g.in_car)
	await shot("arrive")

## earth town next : by taxi to a town, a look round, then by road to the next one.
func earth(a: Array) -> void:
	var home: Earth.Town1 = Earth.by_id[a[0]]
	var next: Earth.Town1 = Earth.by_id[a[1]] if a.size() > 1 else null
	g._taxi(home.id)
	await wait(0.6)
	var t0 := Time.get_ticks_msec()
	await ready_again()
	print("    there in %d ms" % (Time.get_ticks_msec() - t0))
	ok("in %s, %s" % [Places.label(Town.id), Places.here()["country"]], Town.id == home.id)
	await wait(4)
	var p: Vector3 = g.me()
	ok("stands on the ground: %.2f" % (p.y - Town.floor_at(p)), absf(p.y - Town.floor_at(p)) < 0.4)
	ok("%d people, %d cars, %d animals, jetty %s" % [Folk.all.size(), Car.all.size(), g.wild.herd.size(), g.extras.has_jetty], Folk.all.size() > 4)
	await shot("home")
	await put(g.SHOP_AT); g._controls(0.0)
	ok("shop: " + g.ui.pad.use_text, g.ui.pad.use_text == "Shop")
	await shot("shop")
	if Town.spots.has("airport"):
		await put(Town.spots["airport"]); await wait(1.5); g._controls(0.0)
		ok("desk: " + g.ui.pad.use_text, g.ui.pad.use_text == "Book a flight")
		await shot("desk")
	if next == null: return
	var c: Car = null
	for o in Car.all: if o.kind == "sports" and o.driver == null: c = o
	if c == null:
		g._own_car(); c = g.car
	await put(c.global_position + c.global_basis.x * 1.8)
	g.use(); await wait(2.6)
	ok("in the car", g.in_car)
	g.gps = {"name": next.name, "town": next}
	g.bot = true
	g.police.off = true
	var t := 0.0
	var stuck := 0.0
	var was := Town.id
	var back := 0.0
	var worst := 0.0
	var long := float(a[2]) if a.size() > 2 else 400.0
	while t < long and g.gps.size() and g.in_car:
		var r: PackedVector2Array = Town.route(g.me(), g.target())
		var at: Vector2 = Vector2(g.me().x, g.me().z)
		var look: float = 9.0 + g.car.speed * 0.55
		var q: Vector2 = r[-1]
		for i in r.size() - 1:
			var l: float = r[i].distance_to(r[i + 1])
			if look < l:
				q = r[i].lerp(r[i + 1], look / l)
				break
			look -= l
		var side: Vector2 = (q - at).normalized().orthogonal() * (-2.2 if Town.left else 2.2) * -1.0
		q += side
		var f: Vector3 = g.car.global_basis.z
		var turn: float = angle_difference(atan2(f.x, f.z), atan2(q.x - at.x, q.y - at.y))
		if back > 0:
			back -= 0.1
			g.car.throttle = -1; g.car.steer = signf(turn)
		else:
			g.car.steer = clampf(-turn * 2.2, -1, 1)
			g.car.throttle = 1.0 if g.car.speed < minf(24.0 if absf(turn) < 0.25 else 9.0, maxf(1.5, float(g.traffic.room(g.car, 40.0)[0]) * 0.8 - 1.0)) else -0.4
		await wait(0.1); t += 0.1
		stuck = stuck + 0.1 if absf(g.car.speed) < 1.0 else 0.0
		if not g.in_car: break
		if stuck > 2.5: back = 1.6; stuck = 0
		var low: float = Town.height(g.me().x, g.me().z) - g.me().y
		if Town.water(g.me().x, g.me().z) > g.me().y - 0.6: print('    wet at ', g.me(), ' land ', Town.land(g.me().x, g.me().z), ' road ', Town.height(g.me().x, g.me().z), ' water ', Town.water(g.me().x, g.me().z))
		if int(t * 10) % 10 == 0 and t < 12: print('    t%d hp %.0f car %.0f v %.0f at %s on road %s busy %s over %s' % [t, g.hp, g.car.hp, g.car.speed, g.me().round(), Town.on_road(g.me()), g.busy, g._over])
		if stuck > 1.9 and stuck < 2.05: print('    stuck %.0f s at %s look %s target %s turn %.2f cars %s' % [t, g.me(), q, g.target(), turn, Car.all.filter(func(o: Car) -> bool: return o != g.car and o.global_position.distance_to(g.me()) < 9).map(func(o: Car) -> String: return '%s %s driver %s v %.1f' % [o.kind, o.global_position.round(), o.driver, o.speed])])
		if low > worst:
			worst = low
		if Town.id != was:
			was = Town.id
			var w: Vector3 = g.me()
			print("    %.0f s: now at %s, %.1f km from its middle, %.1f over the ground, %d cars" % [t, was, Vector2(w.x, w.z).length() / 1000, w.y - Town.height(w.x, w.z), Car.all.size()])
			await shot("over_" + was)
		if int(t * 10) % 300 == 0: await shot("road%d" % int(t))
	if g.car: print("    up %s speed %.1f at %s, near %s" % [g.car.global_basis.y, g.car.speed, g.car.global_position, Folk.all.filter(func(w: Folk) -> bool: return w.global_position.distance_to(g.me()) < 5).map(func(w: Folk) -> String: return w.role + " " + w.doing)])
	print("    in car %s, state %s, gps %s, car %s" % [g.in_car, g.state, g.gps.keys(), g.car.hp if is_instance_valid(g.car) else -1.0])
	ok("drove to %s in %.0f s (at %s, %.0f m from its middle, never deeper than %.1f, hp %.0f)" % [next.name, t, Town.id, Vector2(g.me().x, g.me().z).length(), worst, g.hp], g.gps.is_empty() and Town.id == next.id)
	await shot("there")

## map : the map at several sizes, a search, a town.
func map(_a: Array) -> void:
	g._halt(); g._open_map(); await wait(1.0); await shot("street")
	var m: EarthMap = g.ui.find_children("*", "EarthMap", true, false)[0]
	for z: float in [0.12, 0.03, 0.009, 0.003, 0.0011]:
		m.zoom = z; m._changed(); await wait(1.2); await shot("z%d" % int(z * 10000))
	m.town.emit(Earth.by_id["kumasi"]); await wait(1.0); await shot("town")
	var e: LineEdit = g.ui.find_children("*", "LineEdit", true, false)[0]
	e.text = "sao pa"; e.text_changed.emit(e.text); await wait(0.5); await shot("find")
	ok("finds São Paulo", GameUi.search("sao paulo", true, 3).size() > 0 and GameUi.search("sao paulo", true, 3)[0].id == "sao-paulo")
	g._resume()
	g._departures(); await wait(1.0); await shot("board")
	e = g.ui.find_children("*", "LineEdit", true, false)[0]
	e.text = "japan"; e.text_changed.emit(e.text); await wait(0.5); await shot("board2")
	g._resume()

func space(_a: Array) -> void:
	await to("newyork")
	await put(g.extras.door(), PI)
	await wait(3)
	await shot("pad")
	for leg: Array in [["station", "up"], ["moon", "moon"], ["newyork", "back"]]:
		if leg[0] == "moon":
			await put(Vector3(0, 1.35, 0))
			ok("floats", g.player.floating)
			g.player.want = Vector3(0, 0, -1); await wait(2); g.player.want = Vector3.ZERO
			await shot("cabin")
			await put(Space.HATCH)
			g._float_use(); await wait(1.5)
			ok("outside", g.space.out)
			await wait(1.5); await shot("walk")
			await put(Vector3(-20, 9, 4), PI * 0.8); await shot("walk2")
			await put(Space.OUTSIDE); g._float_use(); await wait(1.5)
			ok("inside again", not g.space.out)
		elif leg[0] == "newyork":
			await shot("moon")
			g.player.jump(); await wait(0.9); await shot("jump")
			ok("jumps %.1f m" % (g.me().y - Town.height(g.me().x, g.me().z)), g.me().y - Town.height(g.me().x, g.me().z) > 0.8)
			for k: String in ["rover", "ufo"]:
				var c: Car = null
				for o in Car.all: if o.kind == k: c = o
				ok("there is a " + k, c != null)
				if c == null: continue
				await put(c.global_position + Vector3(2.6, 0.3, 0)); g.use(); await wait(2.4)
				ok("in the " + k, g.in_car and g.car == c)
				g.bot = true
				for i in 40: c.throttle = 1; if c is Craft: (c as Craft).lift = 0.5
				await wait(3); await shot(k)
				ok("moves", c.linear_velocity.length() > 3)
				c.throttle = 0; if c is Craft: (c as Craft).lift = -1
				await wait(6); g.use(); await wait(2); g.bot = false
				ok("out", not g.in_car)
		g._voyage(leg[0])
		var seen := {}
		var t := 0.0
		while (g.state != "play" or g.busy) and t < 400:
			await get_tree().process_frame
			if g.state != "load": t += get_process_delta_time()
			var v: Array = g.find_children("*", "Voyage", true, false)
			if v.is_empty(): v = get_tree().root.find_children("*", "", true, false).filter(func(n: Node) -> bool: return n is Voyage)
			if v.size() and v[0].phase != "":
				seen[v[0].phase] = seen.get(v[0].phase, 0.0) + get_process_delta_time()
				var n: float = seen[v[0].phase]
				for q: float in [3.0, 10.0]:
					if n >= q and n - get_process_delta_time() < q: await shot("%s_%s_%d" % [leg[1], v[0].phase, q])
		ok("arrived at %s after %.0f s, %s" % [leg[0], t, seen.keys()], Town.id == leg[0])
	await shot("home")

func jobs(a: Array) -> void:
	await to(a[0])
	for k in 5:
		g._side_job(k)
		await ready_again()
		ok("job %d starts: %s" % [k, g.now().get("do", "?")], g.mission >= 0 and not g.now().is_empty())
		await wait(2)
		await shot("job%d" % k)

func pages(a: Array) -> void:
	await to(a[0])
	g._halt()
	await wait(0.3)
	g.done.erase("tower"); g.done.erase("countdown"); g.done.erase("home")
	g.ui.title(g.done, g.next_mission(), g.cash, g.who, Places.label(Town.id), g.sights.size())
	await wait(0.5); await shot("title")
	g.ui._missions(); await wait(0.3); await shot("missions")
	g.ui._settings(func() -> void: pass); await wait(0.3); await shot("settings")
	g.ui.paused(false); await wait(0.3); await shot("pause")
	g.ui.work(Missions.SIDE); await wait(0.3); await shot("work")

## see town [name x z up yaw pitch]... : pictures from given places round a town, metres from its middle.
func see(a: Array) -> void:
	if a[0] != Town.id:
		g._taxi(a[0])
		await wait(0.6); await ready_again()
	var i := 1
	while i + 5 < a.size():
		var x := float(a[i + 1]); var z := float(a[i + 2])
		g.wide.mark.position = Vector3(x, 2, z); g.wide.land.focus = g.wide.mark
		await wait(1.0)
		g.set_process(false); g.set_physics_process(false)
		g.ui.show_hud(false)
		var y := maxf(Town.height(x, z), Town.water(x, z))
		g.cam.global_position = Vector3(x, y + float(a[i + 3]), z)
		g.cam.rotation = Vector3(deg_to_rad(float(a[i + 5])), deg_to_rad(float(a[i + 4])), 0)
		g.wide.land.focus = g.cam
		await wait(1.0)
		var t0 := Time.get_ticks_msec()
		while not g.wide.land.fine_at(x, z) and Time.get_ticks_msec() - t0 < 9000: await get_tree().process_frame
		while g.wide.land._wait.size() and Time.get_ticks_msec() - t0 < 12000: await get_tree().process_frame
		print("    ground ready after %d ms: %s, %d pieces, %d to come" % [Time.get_ticks_msec() - t0, g.wide.land.fine_at(x, z), g.wide.land.pieces.size(), g.wide.land._wait.size()])
		await shot(a[i])
		g.set_process(true); g.set_physics_process(true)
		i += 6
	ok("pictures", true)

## gates town : where the highways leave, and the border posts near them.
func gates(a: Array) -> void:
	var t: Earth.Town1 = Earth.by_id[a[0]]
	for q: Array in t.gates:
		var w := Earth.way(q[1])
		for s: Dictionary in Wide.spots_of(q[1]): if s["what"] == "border": print("    border %s x %.0f z %.0f d %s" % [s["text"], Earth.dx(s["x"] - t.x), s["z"] - t.z, s["d"]])

## prof town x z x2 z2 n : heights along a line, and what a ray down hits.
func prof(a: Array) -> void:
	if a[0] != Town.id:
		g._taxi(a[0]); await wait(0.6); await ready_again()
	var p := Vector3(float(a[1]), 0, float(a[2])); var q := Vector3(float(a[3]), 0, float(a[4]))
	g.wide.mark.position = p; g.wide.land.focus = g.wide.mark
	await wait(3)
	for i in int(a[5]) + 1:
		var o := p.lerp(q, float(i) / float(a[5]))
		var h := g.get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(o + Vector3.UP * 60, o + Vector3.DOWN * 60, 1))
		print("    (%.0f, %.0f) land %.2f height %.2f water %.2f lie %.2f ray %s %s" % [o.x, o.z, Town.land(o.x, o.z), Town.height(o.x, o.z), Town.water(o.x, o.z), g.wide.land.height(o.x, o.z), h["position"].y if h else "none", h["collider"].get_parent().name if h else ""])

## feel town x y z : what stands round a place, by rays in all directions.
func feel(a: Array) -> void:
	if a[0] != Town.id:
		g._taxi(a[0]); await wait(0.6); await ready_again()
	var o := Vector3(float(a[1]), float(a[2]), float(a[3]))
	g.wide.mark.position = o; g.wide.land.focus = g.wide.mark
	await wait(4)
	for y in [0.3, 0.8, 1.6]:
		for i in 16:
			var h := g.get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(o + Vector3.UP * y, o + Vector3.UP * y + Vector3(cos(i * TAU / 16), 0, sin(i * TAU / 16)) * 8, 7))
			if h: print("    y %.1f to %s: %.1f m %s %s" % [y, Vector2(cos(i * TAU / 16), sin(i * TAU / 16)), h["position"].distance_to(o + Vector3.UP * y), h["collider"].get_path(), h["normal"]])

## Which towns have a jetty, and how much open water there is for a boat mission.
func shores(ids: Array) -> void:
	for id: String in ids:
		if not Earth.by_id.has(id):
			print("no town ", id)
			continue
		g._run += 1
		g.state = "load"
		await g._travel(id, "")
		g._stand(g.HOME, 0)
		g._play_on("")
		await wait(6)
		var w: Array = g._river(8) if g.extras.has_jetty else []
		print("SHORE ", id, " jetty ", g.extras.has_jetty, " way ", w.size(), " coast ", Earth.raw(Earth.ox, Earth.oz).y)
