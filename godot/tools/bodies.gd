extends Node3D
## A line-up of movements, guns and vehicles to look at: res://tools/bodies.tscn -- <file> <what>
func who(id: String, x: float, z := 0.0) -> Person:
	var p := Person.make(id, Color("6f4329"), Color("15110f"), Color("8f2f24"), Color("2b3a4d"), Color("dcd7cc"), {"gear": Color("1b2a4a")})
	p.position = Vector3(x, 0, z); add_child(p); return p
func _ready() -> void:
	var a := OS.get_cmdline_user_args()
	add_child(load("res://scripts/daylight.gd").new())
	var fl := StaticBody3D.new(); var cs := CollisionShape3D.new(); cs.shape = WorldBoundaryShape3D.new(); fl.add_child(cs)
	var pm := MeshInstance3D.new(); pm.mesh = PlaneMesh.new(); pm.mesh.size = Vector2(60, 60); fl.add_child(pm); add_child(fl)
	var cam := Camera3D.new(); add_child(cam); cam.fov = 40; cam.make_current()
	RenderingServer.render_loop_enabled = false
	cam.look_at_from_position(Vector3(0, 1.7, 9.5), Vector3(0, 0.85, 0))
	var wait := 0.6
	match a[1]:
		"moves":
			var c := ["idle", "aim", "run", "guard", "jab", "cross", "hook", "kick", "cower", "phone", "talk"]
			for i in c.size():
				var p := who(["kwame", "abena", "m-stocky"][i % 3], 5.0 - i); p.rotation.y = 0.6; p.play(c[i], 0); p.anim.seek({"jab": 0.27, "cross": 0.26, "hook": 0.26, "kick": 0.5, "walk": 0.2, "run": 0.2}.get(c[i], 1.0), true); p.anim.pause()
				p.hands.fist = 1.0 if c[i] in ["guard", "jab", "cross", "hook"] else 0.0
			wait = 0.15
		"getup":
			for i in 10:
				var p := who("kwame", 5.4 - i * 1.2); p.play("getup" if i < 5 else "getup_front", 0); p.anim.seek((i % 5) * 0.95, true); p.anim.pause()
			wait = 0.15
		"guns":
			var g := ["pistol", "smg", "shotgun", "rifle"]
			for i in 8:
				var p := who(["kwame", "m-police", "f-police", "m-police2"][i % 4], 3.4 - i * 0.95); p.rotation.y = 0.7 if i < 4 else -0.7; p.hold(g[i % 4]); p.hands.aiming = i < 4; p.hands.pitch = 0.0
			cam.look_at_from_position(Vector3(0, 1.6, 7.0), Vector3(0, 1.0, 0)); wait = 0.8
		"close":
			for i in 3:
				var p := who("kwame", 0.95 - i * 0.95); p.rotation.y = -1.0; p.hold(["pistol", "rifle", "shotgun"][i]); p.hands.aiming = true
			var q := who("abena", -1.9); q.hands.up = true
			cam.look_at_from_position(Vector3(0, 1.6, 3.4), Vector3(-0.4, 1.25, 0)); wait = 0.8
		"fall":
			for i in 7:
				var p := who(["kwame", "f-braids", "m-stocky"][i % 3], 4.2 - i * 1.4); p.rotation.y = i * 0.9
				p.fall(Vector3(0, 1, -3.0) if i % 2 else Vector3(1, 0.5, 2), p.global_position + Vector3.UP * (1.4 if i < 5 else 0.5))
			cam.look_at_from_position(Vector3(0, 4.7, 8.5), Vector3(0, 0.3, 0)); wait = float(a[2]) if a.size() > 2 else 2.5
		"cars":
			var k := ["sedan", "taxi", "trotro", "cruiser", "interceptor", "okada", "superbike"]
			for i in 7:
				var v: Node3D = load("res://vehicles/%s.scn" % k[i]).instantiate(); add_child(v); v.position = Vector3(7.0 - i * 2.75 + (1 if i > 4 else 0), 0, 0); v.rotation.y = 0.55
				var c := Color(["1d4f7a", "e8b21c", "ecebe4", "35594a", "f0f0ec", "b02020", "d07a12"][i])
				(v.get_node("Body").mesh.surface_get_material(0) as ShaderMaterial).set_shader_parameter("paint", c)
				if i > 4:
					var p := who("kwame", 0); p.reparent(v, false); p.position = [Vector3(0, 1.02, -0.36), Vector3(0, 0.99, -0.34)][i - 5]; p.play(k[i], 0)
			cam.look_at_from_position(Vector3(0, 3.4, 13), Vector3(0, 0.6, 0)); wait = 0.2
	await get_tree().create_timer(wait).timeout
	if a[1] == "fall" and a.size() > 3:
		var n := 0
		for p in get_children():
			if p is Person: (p as Person).get_up(p); n += 1
		await get_tree().create_timer(float(a[3])).timeout
	RenderingServer.render_loop_enabled = true
	for i in 3: await get_tree().process_frame
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(a[0]); get_tree().quit()
