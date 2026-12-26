extends Node
## Things that must work in every place: police that come and give up, driving into the water, sights, the map, a story mission started from abroad.
##   … res://tools/abroad.tscn -- <place…>
var g: Node3D
func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	RenderingServer.render_loop_enabled = false
	seed(9)
	g = load("res://scenes/main.tscn").instantiate()
	g.bot = true
	add_child(g)
	while g.state != "title": await get_tree().process_frame
	for id: String in OS.get_cmdline_user_args():
		await g._travel(id, id)
		g.free_play()
		while g.state != "play": await get_tree().process_frame
		await wait(2)
		# police
		g.police.cap = 3
		g.police.set_stars(2)
		var near := 999.0
		var seen := false
		for i in 60:
			await wait(0.5)
			g.hp = 100.0
			if g.police.stars == 0: break
			for w: Folk in Folk.all:
				if w.role == "cop": near = minf(near, w.global_position.distance_to(g.me()))
			seen = seen or g.police.seen
		say(id, near < 30, "police came to %.0f m, saw you %s" % [near, seen])
		g.police.reset()
		# sights
		var s: Array = Town.spots["sights"]
		var had: int = g.sights.size()
		for k: Array in s:
			g._stand(Vector3(k[1].x, Town.height(k[1].x, k[1].z), k[1].z), 0)
			await wait(0.6)
			if g.player.global_position.y < Town.height(k[1].x, k[1].z) - 2: say(id, false, "fell through at " + k[0])
		say(id, g.sights.size() - had == s.size(), "sights %d of %d, cash %d" % [g.sights.size() - had, s.size(), g.cash])
		# every sight and the airport can be reached by road
		for k: Array in s + [["airport", Town.spots["airport"], 5]]:
			var r: PackedVector2Array = Town.route(g.HOME, k[1])
			var e := r[-1].distance_to(Vector2(k[1].x, k[1].z)) if r.size() else 999.0
			say(id, r.size() > 1 and e < 60, "way to %s: %d points, ends %.0f m away" % [k[0], r.size(), e])
		# water
		if Town.sea > -50:
			var w := Vector3.INF
			for i in 4000:
				var p := Vector3(randf_range(-600, 600), 0, randf_range(-600, 600))
				if Town.land(p.x, p.z) < Town.sea - 2.5: w = p; break
			if w == Vector3.INF: say(id, true, "no deep water")
			else:
				g._stand(Vector3(w.x, Town.sea + 2, w.z), 0)
				await wait(4)
				say(id, g.me().y > Town.sea and Town.on_road(g.me()) or Town.in_city(g.me()), "out of the water at %s" % g.me().snapped(Vector3.ONE))
		g.pause()
		g._open_map()
		await get_tree().process_frame
		await get_tree().process_frame
		say(id, Town.houses().size() > 20, "map with %d houses" % Town.houses().size())
		g._resume()
		await wait(0.3)
		say(id, g.state == "play" and not get_tree().paused, "back in play")
	g.begin(0, 0)
	while Town.id != "accra" or g.state != "play": await get_tree().process_frame
	await wait(2)
	say("story", g.mission == 0 and g.me().distance_to(g.HOME) < 40, "starts in Accra at %s" % g.me().snapped(Vector3.ONE))
	get_tree().quit()
func wait(s: float) -> void: await get_tree().create_timer(s, true).timeout
func say(id: String, ok: bool, t: String) -> void: print("ok    " if ok else "WRONG ", id, ": ", t)
