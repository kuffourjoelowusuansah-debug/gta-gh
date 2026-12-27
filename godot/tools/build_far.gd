extends SceneTree
## Lighter copies for whatever is some way off, where the finest detail is smaller than a dot on the screen:
## one joined model of the sports car (vehicles/sports_far.res) and a body of a few thousand triangles for each person
## (people/far/*.res), made of the same detail levels the game would choose there anyway, but without the unused points.
##   godot --headless --path . -s tools/build_far.gd

func _initialize() -> void:
	DirAccess.make_dir_recursive_absolute("res://vehicles/far")
	for k: String in ["sedan", "taxi", "trotro", "cruiser", "interceptor", "vortex", "okada", "superbike"]: whole(k)
	if OS.get_cmdline_user_args().has("cars"):
		quit()
		return
	DirAccess.make_dir_recursive_absolute("res://animals/far")
	for f in DirAccess.get_files_at("res://animals"):
		if f.ends_with(".res") and not f.begins_with("sea_"): animal(f)
	car()
	DirAccess.make_dir_recursive_absolute("res://people/far")
	if OS.get_cmdline_user_args().has("quick"):
		quit()
		return
	for f in DirAccess.get_files_at("res://people"):
		if f.ends_with(".glb") and not f.begins_with("moves"): person(f.get_basename())
	quit()

func texel(im: Image, uv: Vector2) -> Color:
	return im.get_pixel(int(fposmod(uv.x, 1.0) * (im.get_width() - 1)), int(fposmod(uv.y, 1.0) * (im.get_height() - 1))) if im else Color.WHITE

## Body and wheels of a traffic car as one model, for when it is too far off to see the wheels turn.
func whole(k: String) -> void:
	var src: Node3D = load("res://vehicles/%s.scn" % k).instantiate()
	var im := ImporterMesh.new()
	var st := [SurfaceTool.new(), SurfaceTool.new()]
	for t: SurfaceTool in st: t.begin(Mesh.PRIMITIVE_TRIANGLES)
	var mats := [null, null]
	for mi: MeshInstance3D in src.find_children("*", "MeshInstance3D", true, false):
		if mi.name == "Shade": continue
		var at := mi.transform
		var up := mi.get_parent()
		while up is Node3D and up != src:
			at = up.transform * at
			up = up.get_parent()
		for s in mi.mesh.get_surface_count():
			var mat := mi.mesh.surface_get_material(s)
			var i := 0 if mat is ShaderMaterial else 1
			if mats[i] == null: mats[i] = mat
			st[i].append_from(mi.mesh, s, at)
	for i in 2:
		if mats[i] == null: continue
		st[i].index()
		im.add_surface(Mesh.PRIMITIVE_TRIANGLES, st[i].commit_to_arrays(), [], {}, mats[i], ["body", "glass"][i])
	im.generate_lods(25, 60, [])
	var out := ImporterMesh.new()                       # only the points the finest level still wanted from forty metres
	for s in im.get_surface_count(): out.add_surface(Mesh.PRIMITIVE_TRIANGLES, light(im, s, 9000), [], {}, im.get_surface_material(s), im.get_surface_name(s))
	out.generate_lods(25, 60, [])
	print(k, " ", im.get_surface_arrays(0)[Mesh.ARRAY_INDEX].size() / 3, " -> ", out.get_surface_arrays(0)[Mesh.ARRAY_INDEX].size() / 3, " ", error_string(ResourceSaver.save(out.get_mesh(), "res://vehicles/far/%s.res" % k, ResourceSaver.FLAG_COMPRESS)))
	src.free()

func car() -> void:
	var src: Node3D = load("res://car/car.scn").instantiate()
	var im := ImporterMesh.new()
	var st := {}
	for mi: MeshInstance3D in src.get_children():
		if mi.name == "Shade": continue
		for s in mi.mesh.get_surface_count():
			var m: StandardMaterial3D = mi.mesh.surface_get_material(s)
			var n := m.resource_name
			var glass := m.transparency != BaseMaterial3D.TRANSPARENCY_DISABLED
			var key := "glass" if glass else "body"
			if not st.has(key):
				st[key] = SurfaceTool.new()
				st[key].begin(Mesh.PRIMITIVE_TRIANGLES)
			var o: SurfaceTool = st[key]
			var part := 0
			if n.begins_with("Paint 1"): part = 1
			elif n.begins_with("Paint 2"): part = 7
			elif n.begins_with("Interior 3"): part = 8
			elif n == "Brakelight": part = 2
			elif n == "Headlight": part = 3
			var pic: Image = null
			if m.albedo_texture:
				pic = m.albedo_texture.get_image()
				if pic.is_compressed(): pic.decompress()
			var a := mi.mesh.surface_get_arrays(s)
			var v: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
			var nn: PackedVector3Array = a[Mesh.ARRAY_NORMAL]
			var uv: PackedVector2Array = a[Mesh.ARRAY_TEX_UV]
			for q in a[Mesh.ARRAY_INDEX] as PackedInt32Array:
				o.set_color((m.albedo_color * texel(pic, uv[q])).srgb_to_linear())
				o.set_uv(Vector2(m.roughness, m.metallic))
				o.set_uv2(Vector2(part, 0))
				o.set_normal((mi.transform.basis * nn[q]).normalized())
				o.add_vertex(mi.transform * v[q])
	for key: String in ["body", "glass"]:
		if not st.has(key): continue
		st[key].index()
		var mat: Material
		if key == "body":
			mat = ShaderMaterial.new()
			mat.shader = load("res://shaders/vehicle.gdshader")
		else:
			mat = StandardMaterial3D.new()
			mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
			mat.albedo_color = Color(0.02, 0.035, 0.04, 0.42)
			mat.roughness = 0.05
		im.add_surface(Mesh.PRIMITIVE_TRIANGLES, st[key].commit_to_arrays(), [], {}, mat, key)
	im.generate_lods(25, 60, [])
	print("car ", im.get_surface_arrays(0)[Mesh.ARRAY_INDEX].size() / 3, " levels ", range(im.get_surface_lod_count(0)).map(func(i: int) -> int: return im.get_surface_lod_indices(0, i).size() / 3))
	var sh := ArrayMesh.new()
	sh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, light(im, 0, 7000))
	ResourceSaver.save(sh, "res://vehicles/sports_shade.res", ResourceSaver.FLAG_COMPRESS)
	# the points only the finest level needs are left out
	var out := ImporterMesh.new()
	for s in im.get_surface_count():
		out.add_surface(Mesh.PRIMITIVE_TRIANGLES, light(im, s, 26000), [], {}, im.get_surface_material(s), im.get_surface_name(s))
	out.generate_lods(25, 60, [])
	print("  saved with ", out.get_surface_arrays(0)[Mesh.ARRAY_INDEX].size() / 3, " ", error_string(ResourceSaver.save(out.get_mesh(), "res://vehicles/sports_far.res", ResourceSaver.FLAG_COMPRESS)))

## The arrays of the finest detail level with no more triangles than `most`, with only the points it uses.
func light(im: ImporterMesh, s: int, most: int) -> Array:
	var a := im.get_surface_arrays(s)
	var idx: PackedInt32Array = a[Mesh.ARRAY_INDEX]
	for i in im.get_surface_lod_count(s):
		if idx.size() / 3 <= most: break
		idx = im.get_surface_lod_indices(s, i)
	var to := {}
	var keep := PackedInt32Array()
	var ni := PackedInt32Array()
	for q in idx:
		if not to.has(q):
			to[q] = keep.size()
			keep.append(q)
		ni.append(to[q])
	var n: int = a[Mesh.ARRAY_VERTEX].size()
	var o := []
	o.resize(Mesh.ARRAY_MAX)
	for k in Mesh.ARRAY_MAX:
		if a[k] == null or k == Mesh.ARRAY_INDEX: continue
		var each: int = a[k].size() / n
		var w: Variant = a[k].duplicate()
		w.resize(keep.size() * each)
		for i in keep.size():
			for e in each: w[i * each + e] = a[k][keep[i] * each + e]
		o[k] = w
	o[Mesh.ARRAY_INDEX] = ni
	return o

func animal(f: String) -> void:
	var m: ArrayMesh = load("res://animals/" + f)
	var im := ImporterMesh.new()
	im.add_surface(Mesh.PRIMITIVE_TRIANGLES, m.surface_get_arrays(0), [], {}, null, "", m.surface_get_format(0))
	im.generate_lods(60, 60, [])
	var a := light(im, 0, 1700)
	var out := ArrayMesh.new()
	out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a, [], {}, m.surface_get_format(0) & ~(Mesh.ARRAY_FLAG_COMPRESS_ATTRIBUTES))
	print(f, " ", m.get_surface_count(), " ", m.surface_get_array_index_len(0) / 3, " to ", a[Mesh.ARRAY_INDEX].size() / 3, " ", error_string(ResourceSaver.save(out, "res://animals/far/" + f, ResourceSaver.FLAG_COMPRESS)))

func person(id: String) -> void:
	var n: Node = load("res://people/%s.glb" % id).instantiate()
	var b: MeshInstance3D = n.find_children("*", "MeshInstance3D", true, false)[0]
	var im := ImporterMesh.new()
	im.add_surface(Mesh.PRIMITIVE_TRIANGLES, b.mesh.surface_get_arrays(0), [], {}, null, "", b.mesh.surface_get_format(0))
	im.generate_lods(60, 60, [])
	var flags: int = b.mesh.surface_get_format(0) & ~(Mesh.ARRAY_FLAG_COMPRESS_ATTRIBUTES)
	var a := light(im, 0, 5200)
	var out := ImporterMesh.new()
	out.add_surface(Mesh.PRIMITIVE_TRIANGLES, a, [], {}, null, "", flags)
	out.generate_lods(60, 60, [])
	var e := ResourceSaver.save(out.get_mesh(), "res://people/far/%s.res" % id, ResourceSaver.FLAG_COMPRESS)
	print(id, " surfaces ", b.mesh.get_surface_count(), " ", b.mesh.surface_get_array_len(0), " points ", b.mesh.surface_get_array_index_len(0) / 3, " tris to ", a[Mesh.ARRAY_VERTEX].size(), " points ", a[Mesh.ARRAY_INDEX].size() / 3, " tris ", error_string(e))
	n.free()
