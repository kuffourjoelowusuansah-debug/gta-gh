extends SceneTree
## Turns the airliner into one light mesh for the airports and flights: air/jet.scn (nose at +z, wheels at 0).
## godot --headless --path . -s tools/build_air.gd -- <jet.glb>
func _initialize() -> void:
	var g := GLTFDocument.new()
	var st := GLTFState.new()
	g.append_from_file(OS.get_cmdline_user_args()[0], st)
	var n := g.generate_scene(st)
	root.add_child(n)
	var jet := part(n, false)
	var gear := part(n, true)
	gear.name = "Gear"
	jet.add_child(gear)
	gear.owner = jet
	var ps := PackedScene.new()
	ps.pack(jet)
	print(ResourceSaver.save(ps, "res://air/jet.scn", ResourceSaver.FLAG_COMPRESS))
	quit()

## The wheels are a part of their own: they are folded away in the air.
func part(n: Node, wheels: bool) -> MeshInstance3D:
	var groups := {}
	for m: MeshInstance3D in n.find_children("*", "MeshInstance3D", true, false):
		var t := m.transform
		var up := m.get_parent()
		var count := 0
		for i in m.mesh.get_surface_count(): count += m.mesh.surface_get_array_len(i)
		if (count in [420, 1584, 840]) != wheels: continue
		while up is Node3D:
			t = (up as Node3D).transform * t
			up = up.get_parent()
		for i in m.mesh.get_surface_count():
			var mat: BaseMaterial3D = m.mesh.surface_get_material(i)
			var kind := "metal" if mat.metallic > 0.4 else ("gloss" if mat.roughness < 0.25 else "paint")
			if not groups.has(kind): groups[kind] = {"v": PackedVector3Array(), "n": PackedVector3Array(), "c": PackedColorArray(), "i": PackedInt32Array()}
			var s: Dictionary = groups[kind]
			var a := m.mesh.surface_get_arrays(i)
			var o: int = s["v"].size()
			var vc: Variant = a[Mesh.ARRAY_COLOR]
			var col := mat.albedo_color.srgb_to_linear() * Color(0.8, 0.8, 0.8)
			for k in a[Mesh.ARRAY_VERTEX].size():
				s["v"].append(t * a[Mesh.ARRAY_VERTEX][k] * 2.7)
				s["n"].append((t.basis * a[Mesh.ARRAY_NORMAL][k]).normalized())
				s["c"].append(col * (vc[k] if vc != null and mat.vertex_color_use_as_albedo else Color.WHITE))
			var flip := t.basis.determinant() < 0
			var ix: PackedInt32Array = a[Mesh.ARRAY_INDEX] if a[Mesh.ARRAY_INDEX] != null else PackedInt32Array(range(a[Mesh.ARRAY_VERTEX].size()))
			for k in range(0, ix.size(), 3): s["i"].append_array([o + ix[k], o + ix[k + (2 if flip else 1)], o + ix[k + (1 if flip else 2)]])
	var im := ImporterMesh.new()
	for k: String in groups:
		var s: Dictionary = groups[k]
		var a := []
		a.resize(Mesh.ARRAY_MAX)
		a[Mesh.ARRAY_VERTEX] = s["v"]; a[Mesh.ARRAY_NORMAL] = s["n"]; a[Mesh.ARRAY_COLOR] = s["c"]; a[Mesh.ARRAY_INDEX] = s["i"]
		var mat := StandardMaterial3D.new()
		mat.vertex_color_use_as_albedo = true
		mat.roughness = {"metal": 0.3, "gloss": 0.12, "paint": 0.38}[k]
		mat.metallic = 0.8 if k == "metal" else 0.0
		im.add_surface(Mesh.PRIMITIVE_TRIANGLES, a, [], {}, mat, k)
		print(k, " ", s["i"].size() / 3)
	im.generate_lods(25, 60, [])
	var mi := MeshInstance3D.new()
	mi.name = "Jet"
	mi.mesh = im.get_mesh()
	print(mi.mesh.get_aabb())
	return mi
