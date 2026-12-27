extends Node
## Pictures of the airport, for a look: ... res://tools/pics.tscn -- out-folder
var g: Node3D
func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	g = load("res://scenes/main.tscn").instantiate(); g.bot = true; add_child(g)
	while g.state != "title": await get_tree().process_frame
	g.free_play()
	while g.state != "play": await get_tree().process_frame
	var out: String = OS.get_cmdline_user_args()[0]
	var c := Camera3D.new(); c.far = 3000; c.fov = 60; add_child(c)
	var n := 0
	for a: Array in [[Vector3(553, 0.2, 0), Vector3(545, 2.2, 0), Vector3(567, 1.5, 9)], [Vector3(572, 0.2, 40), Vector3(568, 3, 22), Vector3(584, 2, 74)], [Vector3(579, 3.6, 68.8), Vector3(573, 5.2, 61.5), Vector3(580, 3.8, 70)], [Vector3(606, 0.2, 165), Vector3(622, 3, 158), Vector3(590, 2, 175)]]:
		g._stand(a[0], 0); await get_tree().create_timer(0.7).timeout
		if n == 2: g.take("bomb"); await get_tree().create_timer(0.3).timeout
		g.ui.visible = false; g.set_process(false); c.make_current(); c.global_position = a[1]; c.look_at(a[2])
		for i in 4: await get_tree().process_frame
		await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_png("%s/air_%d.png" % [out, n]); n += 1
		g.set_process(true)
	get_tree().quit()
