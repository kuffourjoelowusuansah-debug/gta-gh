extends Node
## How lively a place is, and what it costs: ... res://tools/crowd.tscn -- place …
var g: Node3D
func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	g = load("res://scenes/main.tscn").instantiate(); g.bot = true; add_child(g)
	while g.state != "title": await get_tree().process_frame
	g.free_play()
	while g.state != "play": await get_tree().process_frame
	for id: String in OS.get_cmdline_user_args():
		if Town.id != id:
			await g._travel(id, ""); g.state = "play"
		var hs := {}
		for l: Dictionary in Town.links:
			if not l.has("way"): hs[l["h"]] = hs.get(l["h"], 0) + 1
		await get_tree().create_timer(14).timeout
		var p := 0.0; var ph := 0.0; var top := 0.0
		for i in 240:
			await get_tree().process_frame
			var a: float = Performance.get_monitor(Performance.TIME_PROCESS) * 1000; p += a; top = maxf(top, a)
			ph += Performance.get_monitor(Performance.TIME_PHYSICS_PROCESS) * 1000
		var c := func(l: Array, r: float) -> int: return l.filter(func(n: Node3D) -> bool: return n.global_position.distance_to(g.me()) < r).size()
		print("%s: people %d in 60 m, %d in 120, %d in all; cars %d in 60 m, %d in 120, %d in 200, %d in all (%d driving); frame %.2f ms, physics %.2f ms, longest %.1f; street widths %s" % [id, c.call(Folk.all, 60), c.call(Folk.all, 120), Folk.all.size(), c.call(Car.all, 60), c.call(Car.all, 120), c.call(Car.all, 200), Car.all.size(), g.traffic.trips.size(), p / 240, ph / 240, top, hs])
	get_tree().quit()
