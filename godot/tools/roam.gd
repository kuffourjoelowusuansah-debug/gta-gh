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
	c.place(Transform3D(Basis(Vector3.UP, PI / 2), Vector3(985, 200, 0)), 50)
	c.throttle = 1
	var t := 0.0
	while g.state == "play" and t < 8: t += 0.1; await wait(0.1)
	ok("asked where to", g.state == "paused")
	await shot("where")
	g.ui.hop.emit(a[1])
	await wait(0.5); await ready_again()
	ok("arrived over " + a[1], Town.id == a[1] and g.in_car and g.me().y > 100)
	await shot("arrive")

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
