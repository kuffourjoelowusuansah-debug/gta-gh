extends Node3D
## Takes everybody's picture for the talk box:  xvfb-run godot --path . --rendering-driver opengl3 res://tools/portraits.tscn
func _ready() -> void:
	DirAccess.make_dir_recursive_absolute("res://ui/cast")
	var v := SubViewport.new()
	v.size = Vector2i(576, 576)
	v.msaa_3d = Viewport.MSAA_8X
	v.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	v.own_world_3d = true
	add_child(v)
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("aab4c0")
	env.ambient_light_energy = 0.42
	env.tonemap_mode = Environment.TONE_MAPPER_AGX
	env.tonemap_exposure = 1.05
	env.adjustment_enabled = true
	env.adjustment_saturation = 1.05
	env.adjustment_contrast = 1.08
	var we := WorldEnvironment.new()
	we.environment = env
	v.add_child(we)
	for l: Array in [[Vector3(-1.4, 1.2, 1.6), 0.62, "fff0dc", true], [Vector3(2.0, 0.3, 0.6), 0.16, "b9d2ff", false], [Vector3(0.6, 1.0, -2.0), 0.7, "ffe2c0", false]]:
		var d := DirectionalLight3D.new()
		d.look_at_from_position(l[0], Vector3.ZERO)
		d.light_energy = l[1]
		d.light_color = Color(l[2])
		d.shadow_enabled = l[3]
		d.directional_shadow_max_distance = 6
		v.add_child(d)
	var cam := Camera3D.new()
	cam.fov = 19
	v.add_child(cam)
	for n: String in Cast.WHO:
		var p := Cast.body(n)
		v.add_child(p)
		p.play("idle", 0)
		env.background_color = Color(Cast.WHO[n][7]).darkened(0.1)
		for i in 6: await get_tree().process_frame
		var h := (p.skeleton.global_transform * p.skeleton.get_bone_global_pose(p.skeleton.find_bone("head"))).origin
		var side := -0.34 if hash(n) % 2 else 0.34
		cam.look_at_from_position(h + Vector3(side, 0.07, 1.32), h + Vector3(0, 0.0, 0))
		p.hands.look = cam.global_position
		for i in 14: await get_tree().process_frame
		await RenderingServer.frame_post_draw
		var im := v.get_texture().get_image()
		im.resize(256, 256, Image.INTERPOLATE_LANCZOS)
		im.save_webp(Cast.file(n), true, 0.86)
		p.queue_free()
	get_tree().quit()
