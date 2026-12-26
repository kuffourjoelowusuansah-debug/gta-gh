extends SceneTree
## Gives every car and bike one simple mesh that throws its shadow, in place of all its separate parts.
## Run it after build_vehicles.gd or build_car.gd:  godot --headless --path . -s tools/shade.gd
func _initialize() -> void:
	for k in ["sedan", "taxi", "trotro", "cruiser", "interceptor", "okada", "superbike"]: shade("vehicles/%s.scn" % k, 5000)
	shade("car/car.scn", 9000)
	quit()

func shade(path: String, most: int) -> void:
	var n: Node3D = (load("res://" + path) as PackedScene).instantiate()
	var old := n.get_node_or_null("Shade")
	if old:
		n.remove_child(old)
		old.free()
	var v := PackedVector3Array()
	for m: MeshInstance3D in n.find_children("*", "MeshInstance3D", true, false):
		m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var t := m.transform
		var p := m.get_parent()
		while p != n:
			t = (p as Node3D).transform * t
			p = p.get_parent()
		for i in m.mesh.get_surface_count():
			var mat := m.mesh.surface_get_material(i)
			if mat is BaseMaterial3D and mat.transparency != BaseMaterial3D.TRANSPARENCY_DISABLED: continue
			var a := m.mesh.surface_get_arrays(i)
			for j: int in a[Mesh.ARRAY_INDEX]: v.append(t * a[Mesh.ARRAY_VERTEX][j])
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for q in v:
		st.set_smooth_group(0)
		st.add_vertex(q)
	st.index()
	st.generate_normals()
	var im := ImporterMesh.new()
	im.add_surface(Mesh.PRIMITIVE_TRIANGLES, st.commit_to_arrays())
	im.generate_lods(60, 60, [])
	# keep only a light version: the first level with few enough triangles
	var idx: PackedInt32Array = im.get_surface_arrays(0)[Mesh.ARRAY_INDEX]
	for l in im.get_surface_lod_count(0):
		if idx.size() / 3 <= most: break
		idx = im.get_surface_lod_indices(0, l)
	var all: PackedVector3Array = im.get_surface_arrays(0)[Mesh.ARRAY_VERTEX]
	var small := SurfaceTool.new()
	small.begin(Mesh.PRIMITIVE_TRIANGLES)
	for j in idx: small.add_vertex(all[j])
	small.index()
	var light := small.commit()
	var s := MeshInstance3D.new()
	s.name = "Shade"
	s.mesh = light
	s.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY
	n.add_child(s)
	s.owner = n
	var ps := PackedScene.new()
	ps.pack(n)
	print(path, " ", v.size() / 3, " to ", idx.size() / 3, " ", error_string(ResourceSaver.save(ps, "res://" + path, ResourceSaver.FLAG_COMPRESS)))
