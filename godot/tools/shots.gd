extends Node
# pictures of single moments: res://tools/shots.tscn -- <prefix> <names…>
var g: Node3D
func _ready() -> void:
	RenderingServer.render_loop_enabled = false
	var a := OS.get_cmdline_user_args()
	g = load("res://scenes/main.tscn").instantiate()
	add_child(g)
	while g.state != "title": await get_tree().process_frame
	for n in a.slice(1):
		await call(n)
		RenderingServer.render_loop_enabled = true
		for i in 3: await get_tree().process_frame
		await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_png("%s_%s.png" % [a[0], n])
		RenderingServer.render_loop_enabled = false
		print(n, " draws ", RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME), " tris ", RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME))
	get_tree().quit()
func start(n: int) -> void:
	g.set_process(true)
	g.begin(n)
	while g.state != "play": await get_tree().process_frame
	await get_tree().create_timer(0.6).timeout
func look(p: Vector3, t: Vector3, fov := 50.0) -> void:
	g.set_process(false)
	g.ui.show_hud(false)
	g.cam.fov = fov
	g.cam.look_at_from_position(g.car.global_transform * p, g.car.global_transform * t)
func title() -> void: await get_tree().create_timer(1.0).timeout
func foot() -> void:
	await start(0); g.ui.pad.touch = true
func drive() -> void:
	await start(3); g.ui.pad.touch = true; g.ui.pad.wheel = 0.4
func seats() -> void:
	await start(3); look(Vector3(2.6, 1.9, 2.4), Vector3(0, 0.7, -0.2), 40)
func inside() -> void:
	await start(3); g.car.door("L", true, 0.01); g.car.door("R", true, 0.01); await get_tree().create_timer(0.2).timeout
	look(Vector3(2.7, 1.15, 0.5), Vector3(0, 0.7, 0.0), 38)
func over() -> void:
	await start(3); g.car.get_node("Model/Body").set_surface_override_material(1, StandardMaterial3D.new()); look(Vector3(0.0, 3.6, -0.6), Vector3(0, 0.5, 0.0), 40)
func front() -> void:
	await start(3); look(Vector3(0.5, 1.5, 3.2), Vector3(0, 0.75, 0.0), 32)
func hotel() -> void:
	await start(5); g.step = 4; g.left = 20.0; g.ui.pad.touch = true
func salon() -> void:
	await start(4); g.ui.pad.touch = true
func pause() -> void:
	await start(3); g.pause()
func passed() -> void:
	await start(4); g.ui.quiet(); g.state = "end"; g.ui.passed("Gold", [["Time", "41 seconds"], ["Knocks", "0"], ["Pay", "₵400"]])
func settings() -> void: g.ui._settings(g.ui.title)
func faces() -> void:
	await start(2); g.set_process(false); g.ui.show_hud(false)
	g.cam.fov = 30; g.cam.look_at_from_position(g.doctor.global_position + Vector3(2.0, 1.6, 0.6), g.doctor.global_position + Vector3(0, 1.45, 0))
