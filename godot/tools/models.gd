extends Node3D
## Pictures of models with somebody in the seat: models.tscn -- <prefix> <name>...
func _ready() -> void:
	var a := OS.get_cmdline_user_args()
	var e := Environment.new()
	e.background_mode = Environment.BG_COLOR
	e.background_color = Color("8fa9b8")
	e.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	e.ambient_light_color = Color("aab4bc")
	e.ambient_light_energy = 0.9
	var w := WorldEnvironment.new(); w.environment = e; add_child(w)
	var l := DirectionalLight3D.new(); l.rotation = Vector3(-0.8, 2.4, 0); l.light_energy = 1.6; l.shadow_enabled = true; add_child(l)
	var cam := Camera3D.new(); add_child(cam); cam.current = true; cam.fov = 34; cam.far = 3000
	Fx.world = self
	if OS.has_environment("NOLOD"): get_viewport().mesh_lod_threshold = 0
	for k in a.slice(1):
		var n: Node3D
		var size := 6.0
		var mid := Vector3(0, 1.2, 0)
		if Craft.MORE.has(k):
			n = Craft.made(k)
			n.set_process(false); n.set_physics_process(false)
			add_child(n)
			n.freeze = true
			(n as Craft).seat(Player.person("kwame"))
			size = (n.spec["size"] as Vector3).length()
			mid.y = n.spec["size"].y * 0.5
		elif ResourceLoader.exists("res://animals/%s.res" % k):
			n = MeshInstance3D.new()
			n.mesh = load("res://animals/%s.res" % k)
			n.material_override = Wildlife.coat(k, true, 2 if k.begins_with("bird") else -1)
			add_child(n)
			var b: AABB = n.mesh.get_aabb()
			size = b.size.length(); mid = b.get_center()
		else:
			var p: String = "res://space/%s.scn" % k if ResourceLoader.exists("res://space/%s.scn" % k) else "res://vehicles/%s.scn" % k
			n = load(p).instantiate()
			add_child(n)
			var b := AABB()
			for m: MeshInstance3D in n.find_children("*", "MeshInstance3D", true, false):
				b = b.merge(m.transform * m.mesh.get_aabb())
				if m.mesh.get_aabb().size.length() > 60: print(k, " ", m.name, " ", m.mesh.get_aabb())
			size = b.size.length(); mid = b.get_center()
		var i := 0
		for d: Vector3 in [Vector3(0.9, 0.35, 1), Vector3(-1, 0.25, 0.05)]:
			cam.look_at_from_position(mid + d.normalized() * size * (1.75 if n is Craft and n.way == "beast" else 1.3), mid)
			for f in 5: await get_tree().process_frame
			get_viewport().get_texture().get_image().save_jpg("%s_%s_%d.jpg" % [a[0], k, i], 0.9)
			i += 1
		n.queue_free()
		await get_tree().process_frame
	get_tree().quit()
