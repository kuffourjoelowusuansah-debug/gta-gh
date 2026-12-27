extends "res://tools/build_city.gd"
## Everything that grows on the Earth, from near, from further off and as a flat picture: earth/plants.res
## Needs a screen for the pictures:  xvfb-run -a godot --rendering-driver opengl3 --path . -s tools/build_plants.gd
func _initialize() -> void:
	id = "earth"
	plan = {"relief": "wooded", "tuft": "9aa65c"}
	look = Plans.LOOKS["london"]
	_start()
	more_materials()
	wild = Wild.new(); wild.b = self
	run.call_deferred()

func stone_mesh(seed: int, fine: bool) -> ArrayMesh:
	var n := FastNoiseLite.new()
	n.seed = seed; n.frequency = 0.7
	var sm := SphereMesh.new()
	sm.radial_segments = 14 if fine else 7
	sm.rings = 8 if fine else 4
	var a := sm.get_mesh_arrays()
	var v: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
	for i in v.size():
		var p := v[i] * 2.0
		p *= 1.0 + n.get_noise_3dv(p) * 0.8
		v[i] = Vector3(p.x * 0.85, clampf(p.y * 0.62, -0.35, 0.6), p.z * 0.7)
	var c := PackedColorArray()
	c.resize(v.size())
	for i in v.size(): c[i] = Color(0.5, 0.48, 0.45) * (0.7 + 0.5 * clampf(v[i].y + 0.4, 0, 1))
	var st := SurfaceTool.new()
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = v; arr[Mesh.ARRAY_COLOR] = c; arr[Mesh.ARRAY_INDEX] = a[Mesh.ARRAY_INDEX]
	st.create_from_arrays(arr)
	st.generate_normals()
	var m := StandardMaterial3D.new()
	m.vertex_color_use_as_albedo = true
	m.albedo_texture = tex("rock"); m.uv1_triplanar = true; m.uv1_scale = Vector3.ONE * 0.45; m.albedo_color = Color(1.7, 1.7, 1.7); m.roughness = 0.95
	var im := st.commit()
	im.surface_set_material(0, m)
	return im

func cactus(fine: bool) -> ArrayMesh:
	surf = {}
	xf = Transform3D.IDENTITY
	var g := col("6d8a52")
	var k := 9 if fine else 5
	turned("concrete", Vector3.ZERO, [[0, 0.2], [0.4, 0.24], [3.2, 0.25], [3.9, 0.2], [4.15, 0.02]], g, k)
	for q: Array in [[1.0, 1.5, 1.5], [-1.0, 2.1, 1.1]]:
		var x: float = q[0] * 0.75
		rod("concrete", Vector3(0, q[1], 0), Vector3(x, q[1] + 0.12, 0), 0.15, g)
		turned("concrete", Vector3(x, q[1] - 0.05, 0), [[0, 0.02], [0.1, 0.17], [q[2], 0.17], [q[2] + 0.25, 0.02]], g, k)
	var s: Dictionary = surf["concrete"]
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = s["v"]; arr[Mesh.ARRAY_NORMAL] = s["n"]; arr[Mesh.ARRAY_TEX_UV] = s["t"]; arr[Mesh.ARRAY_COLOR] = s["c"]; arr[Mesh.ARRAY_INDEX] = s["i"]
	var im := ArrayMesh.new()
	im.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	var m := StandardMaterial3D.new()
	m.vertex_color_use_as_albedo = true; m.vertex_color_is_srgb = false; m.roughness = 0.8
	im.surface_set_material(0, m)
	surf = {}
	return im

func run() -> void:
	var out := {}
	for k: String in ["oak", "round", "fir", "gum", "jungle", "acacia", "scrub", "birch", "cypress", "low"]: out[k] = [wild.tree(k), wild.tree(k, true), null]
	out["stone"] = [stone_mesh(3, true), stone_mesh(3, false), null]
	out["cactus"] = [cactus(true), cactus(false), null]
	var pm: ArrayMesh = obj_mesh("res://plants/palm_straight.obj", shader_mat("leaves", "palm", {"sway": 0.22, "base": 5.0, "depth": 4.0}))
	# palms are drawn 25 times smaller than they were made
	var arr := pm.surface_get_arrays(0)
	var v: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
	for i in v.size(): v[i] *= 0.04
	arr[Mesh.ARRAY_VERTEX] = v
	var p2 := ArrayMesh.new()
	p2.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	p2.surface_set_material(0, pm.surface_get_material(0))
	out["palm"] = [p2, p2, null]
	# the pictures
	var kinds := ["oak", "round", "fir", "gum", "jungle", "acacia", "birch", "cypress", "palm"]
	var sheet := Image.create_empty(256 * 3, 256 * 3, false, Image.FORMAT_RGBA8)
	var vp := SubViewport.new()
	vp.size = Vector2i(512, 512)
	vp.transparent_bg = true
	vp.own_world_3d = true
	vp.msaa_3d = Viewport.MSAA_4X
	vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(vp)
	var we := WorldEnvironment.new()
	we.environment = Environment.new()
	we.environment.background_mode = Environment.BG_COLOR
	we.environment.background_color = Color(0, 0, 0, 0)
	we.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	we.environment.ambient_light_color = Color.WHITE
	we.environment.ambient_light_energy = 0.75
	vp.add_child(we)
	var sun := DirectionalLight3D.new()
	sun.light_energy = 0.75
	sun.rotation = Vector3(-1.1, 0.5, 0)
	vp.add_child(sun)
	var cam := Camera3D.new()
	cam.projection = Camera3D.PROJECTION_ORTHOGONAL
	vp.add_child(cam)
	var mi := MeshInstance3D.new()
	vp.add_child(mi)
	var frames := {}
	for i in kinds.size():
		var m: Mesh = out[kinds[i]][0]
		mi.mesh = m
		var box := m.get_aabb()
		var s := maxf(box.size.y + maxf(0, box.position.y), maxf(box.size.x, box.size.z)) * 1.02
		cam.size = s
		cam.position = Vector3(0, s * 0.5, 60)
		cam.far = 200
		for k in 4: await process_frame
		await RenderingServer.frame_post_draw
		var im := vp.get_texture().get_image()
		im.convert(Image.FORMAT_RGBA8)
		im.resize(256, 256, Image.INTERPOLATE_LANCZOS)
		sheet.blit_rect(im, Rect2i(0, 0, 256, 256), Vector2i(i % 3, i / 3) * 256)
		frames[kinds[i]] = [Vector2(i % 3, i / 3) / 3.0, s]
	# leaf colour runs on past the edge of the leaves, so that no dark rim shows
	sheet.fix_alpha_edges()
	sheet.save_png("res://textures/trees_far.png")
	var t := ShaderMaterial.new()
	t.shader = load("res://shaders/flat_tree.gdshader")
	for k: String in kinds:
		var f: Array = frames[k]
		var h: float = f[1] * 0.5
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		for q: Array in [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]:
			st.set_normal(Vector3.UP)
			st.set_uv(f[0] + Vector2((q[0] + 1) * 0.5, 1 - q[1]) * Vector2(0.98, 0.99) / 3.0 + Vector2(0.01, 0.003) / 3.0)
			st.add_vertex(Vector3(q[0] * h, q[1] * h * 2, 0))
		var fm := st.commit()
		fm.surface_set_material(0, t)
		fm.custom_aabb = AABB(Vector3(-h, 0, -h), Vector3(h, h, h) * 2)
		out[k][2] = fm
	t.set_shader_parameter("photo", null)
	var r := Resource.new()
	r.set_meta("kit", out)
	r.set_meta("flat", t)
	print("saved ", ResourceSaver.save(r, "res://earth/plants.res", ResourceSaver.FLAG_COMPRESS))
	quit()
