extends "res://tools/look.gd"
## A picture of every page and of the playing screen: res://tools/gallery.tscn -- <prefix> <moment> ...
func _wait(n := 5) -> void:
	for i in n: await get_tree().process_frame
func front() -> void:
	await secs(1.5); await shot("front")
func hubs() -> void:
	for t in ["missions", "character", "cities", "settings"]:
		g.ui.pages.hub(t); await _wait(); await shot("hub_" + t)
func tabs() -> void:
	for t in ["graphics", "sound", "game", "stats"]:
		g.ui.pages.hub("settings", t); await _wait(); await shot("set_" + t)
func pause() -> void:
	await roam(); await secs(4); await shot("play"); g.pause(); await _wait(); await shot("pause"); g._resume()
func drive() -> void:
	if g.state != "play": await roam()
	await secs(1); g._leave(); g._sit(); await secs(2); g.car.throttle = 0; await shot("drive")
func shops() -> void:
	if g.state != "play": await roam()
	g._shop(); await _wait(); await shot("shop"); g._resume(); g.ui.departures("accra", 500); await _wait(); await shot("flights"); g._resume()
	g.pause(); g._open_map(); await secs(3); await shot("map"); g._resume(); g._work(); await _wait(); await shot("work"); g._resume()
func story() -> void:
	g.bot = false; g.begin(1, 0)
	while g.state != "scene": await get_tree().process_frame
	await secs(1.5); await shot("scene1")
	g.ui.pages.scene("Accra, Ghana", "", g._named(Missions.ALL[1]["talk"]), func() -> void: pass); await secs(1); await shot("scene2")
	g.ui.pages.plan(1, func() -> void: pass); await secs(0.5); await shot("plan")
	g.told.emit()
	while g.state != "play": await get_tree().process_frame
	await secs(3); await shot("mission"); g.used = 80; g.ui.pages.passed("gold", [["Time", "1:20"], ["Pay", "₵500"]], 1, 2); await _wait(); await shot("passed")
	g.bot = true
func hours() -> void:
	if g.state != "play": await roam()
	g._yaw = PI
	for h in [6.4, 9.0, 13.0, 18.3, 19.2, 23.0]:
		g._day.at_hour(h); await secs(1.2); await shot("h%d" % int(h * 10))
	g._day.weather_to("storm", true); g._day.at_hour(12); await secs(3); await shot("storm"); g._day.at_hour(22); await secs(2); await shot("storm_n"); g._day.weather_to("clear", true)
func rooms() -> void:
	if g.state != "play": await roam()
	if OS.get_environment("WHERE") != "": g._run += 1; g.state = "load"; await g._travel(OS.get_environment("WHERE"), ""); g._stand(g.HOME, 0); g._play_on(""); await secs(1.0)
	var at: Vector3 = g.me()
	for k: String in Room.plans():
		if OS.get_environment("WHERE") != "" and "-" in k: continue
		if k in ["home-1", "home-3", "home-4", "prayer-1", "office-1", "store-1", "apartment-1"]: continue
		g._door = {"at": at, "yaw": 0.0, "kind": k}; g._door_t = 9.0
		await g._go_in(); g._yaw = PI - 0.35; g._pitch = -0.1; await secs(1.0); await shot("room_" + k)
		await g._go_out()
func more() -> void:
	for t in ["weapons", "vehicles"]:
		g.ui.pages.hub("character", t); await _wait(); await shot("char_" + t)
	g.ui.pages.hub("missions", "lessons"); await _wait(); await shot("lessons")
## Villages: jumps to some of them and looks along their street.
func thorps() -> void:
	await roam()
	for w: Array in [["GHA", 1], ["GHA", 2], ["ITA", 1], ["IND", 2], ["NOR", 2], ["PER", 2], ["JPN", 1]].slice(int(OS.get_environment("FROM")), int(OS.get_environment("TO"))):
		var got := -1
		var base: Earth.Town1 = null
		for t in Earth.towns:
			if Earth.lands[t.land][1] != w[0] or t.k > 1: continue
			for n in Earth.villages_near(t.x, t.z, 2500):
				if Earth.v_kind[n] == w[1] and Earth.v_many[n] >= 6: got = n; base = t; break
			if got >= 0: break
		if got < 0: print("none in ", w); continue
		g._run += 1; g.state = "load"
		await g._travel(base.id, "")
		var v := Earth.village(got)
		var p := Earth.local(v.x, v.z, v.y)
		await g._ground_at(p)
		g._stand(Vector3(p.x, 0, p.z), 0); g._play_on("")
		await secs(2); p = Earth.local(v.x, v.z, v.y); await g._ground_at(p); g._stand(Vector3(p.x, 0, p.z), 0); await secs(2)
		var t0 := Time.get_ticks_msec()
		while Time.get_ticks_msec() - t0 < 9000 and not g.wide.land.close_by(): await get_tree().process_frame
		await secs(1); p = Earth.local(v.x, v.z, v.y)
		print(w, " ", v.name, " near ", base.name, " made ", g.wide.thorps.has(got) and g.wide.thorps[got].made, " houses ", g.wide.thorps[got].houses.size() if g.wide.thorps.has(got) else -1, " thorps ", g.wide.thorps.size(), " here ", g.where_words())
		var d: Vector2 = Earth.lane(got).normalized()
		if w[1] == 1: d = Vector2.from_angle(0.0); var q := Town.road_near(p); d = Vector2(sin(q[1]), cos(q[1]))
		g._stand(Vector3(p.x - d.x * 26, Town.height(p.x - d.x * 26, p.z - d.y * 26), p.z - d.y * 26), 0)
		g._yaw = atan2(d.x, d.y); g._pitch = -0.12; await secs(1.5); await shot("th_%s%d" % [w[0], w[1]])
func vmap() -> void:
	await roam()
	g.cash = 9000
	g._open_map(); await _wait(20)
	var m: EarthMap = g.ui.find_children("*", "EarthMap", true, false)[0]
	m.zoom = 0.12; m._changed(); await secs(2); await shot("vm_accra")
	m.mx = 7.5 * 3000; m.mz = -51.3 * 3000; m._changed(); await secs(2); await shot("vm_ruhr")
	for f in g.ui.find_children("*", "LineEdit", true, false):
		f.text = "begoro"; f.text_changed.emit("begoro"); break
	await _wait(6); await shot("vm_find")
	print("finds ", Earth.find_villages("osu", 9).map(func(n: int) -> String: return Earth.v_name(n)))
	var n: int = Earth.find_villages("begoro", 3)[0]
	g.ui.taxi.emit("v%d" % n, false)
	while g.state != "play": await get_tree().process_frame
	await secs(2); var t0 := Time.get_ticks_msec()
	while Time.get_ticks_msec() - t0 < 9000 and not g.wide.land.close_by(): await get_tree().process_frame
	await secs(1); print(g.where_words()); await shot("vm_begoro")
## In the air and in the rocket.
func rides() -> void:
	await roam()
	g.cash = 9000
	g._book("lagos")
	while g.state != "fly": await get_tree().process_frame
	await secs(4); await shot("fly_in")
	g.flight.inside = false; await secs(2); await shot("fly_out")
	g.ui.flight_skip.emit()
	while g.state != "play": await get_tree().process_frame
	g._travel("newyork", "")
	await secs(2)
	while Town.id != "newyork" or g.busy: await get_tree().process_frame
	g._stand(g.HOME, 0); g._play_on(""); await secs(3)
	g.ui.launch.emit("station")
	await secs(9); await shot("rocket")
