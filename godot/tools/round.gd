extends Node
## Flies round the world and writes down how much memory is in use after every landing.
func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	RenderingServer.render_loop_enabled = false
	var g: Node3D = load("res://scenes/main.tscn").instantiate()
	g.bot = true
	add_child(g)
	while g.state != "title": await get_tree().process_frame
	g.free_play()
	while g.state != "play": await get_tree().process_frame
	var top := 0
	for id: String in ["paris", "cairo", "tokyo", "sydney", "rio", "newyork", "london", "accra", "paris", "cairo", "accra"]:
		g._fly(id)
		while g.state != "fly": await get_tree().process_frame
		g.flight.ended = true
		var t := Time.get_ticks_msec()
		while g.state != "play":
			await get_tree().process_frame
			top = maxi(top, OS.get_static_memory_usage())
		print("%s: %d MB (most %d), nodes %d, orphans %d, %d ms" % [Town.id, OS.get_static_memory_usage() / 1048576, top / 1048576, Performance.get_monitor(Performance.OBJECT_NODE_COUNT), Performance.get_monitor(Performance.OBJECT_ORPHAN_NODE_COUNT), Time.get_ticks_msec() - t])
	get_tree().quit()
