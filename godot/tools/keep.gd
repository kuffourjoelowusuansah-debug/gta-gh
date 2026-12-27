extends Node
## Whether the place where you stopped is kept: first run with a town, second run without.
func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	var a := OS.get_cmdline_user_args()
	RenderingServer.render_loop_enabled = false
	var g: Node3D = load("res://scenes/main.tscn").instantiate()
	add_child(g)
	while g.state != "title": await get_tree().process_frame
	g.free_play()
	while g.state != "play": await get_tree().process_frame
	await get_tree().create_timer(1.0).timeout
	if a.size():
		g.cash = 90000
		g._taxi(a[0])
		await get_tree().create_timer(1.0).timeout
		while g.state != "play" or g.busy: await get_tree().process_frame
		g._stand(Vector3(float(a[1]), Town.height(float(a[1]), float(a[2])), float(a[2])), 0.5)
		await get_tree().create_timer(3.0).timeout
	print("KEEP ", Town.id, " me ", g.me(), " wide ", g.me().x + Earth.ox, " ", g.me().z + Earth.oz, " over ground ", g._up())
	if a.size(): g._save()
	get_tree().quit()
