extends "res://tools/build_vehicles.gd"

var turned := 0
## The plane, boat, rocket, rover, saucer, space station and the animals.
##   godot --headless --path . -s tools/build_extras.gd

func _initialize() -> void:
	check = true
	for k in ["airplane", "boat", "ship", "rocket", "rover", "ufo"]: vehicle(k)
	for k in ["iss_out", "iss_in", "helmet", "pack"]: station(k)
	for f in DirAccess.get_files_at("res://tools/animals"):
		if f.ends_with(".bin"): animal(f.get_basename())
	quit()

## Everything with the same look becomes one mesh; painted-on pictures are kept.
func station(k: String) -> void:
	var src := open(k)
	var root := Node3D.new()
	root.name = "Model"
	var by := {}
	var n_tri := 0
	for n: MeshInstance3D in src.find_children("*", "MeshInstance3D", true, false) + ([src] if src is MeshInstance3D else []):
		var top: Node = n
		while top and not String(top.name).begins_with("Float"): top = top.get_parent()
		for i in n.mesh.get_surface_count():
			var m: BaseMaterial3D = n.mesh.surface_get_material(i)
			var has: bool = n.mesh.surface_get_arrays(i)[Mesh.ARRAY_COLOR] != null
			var key := "%s|%s|%s|%.2f|%.2f|%s|%s|%s" % [top.name if top else &"", m.albedo_color, m.albedo_texture != null, m.roughness, m.metallic, m.emission if m.emission_enabled else Color.BLACK, m.transparency, has]
			if not by.has(key): by[key] = [SurfaceTool.new(), m, top, has]
			if by[key][0].get_primitive_type() != Mesh.PRIMITIVE_TRIANGLES or not by[key][0].has_meta("on"):
				by[key][0].begin(Mesh.PRIMITIVE_TRIANGLES)
				by[key][0].set_meta("on", true)
			var t := where(n, src)
			if top: t = where(n, top) if n != top else Transform3D.IDENTITY
			var clean := tidy(n.mesh, i, where(n, src))
			if clean == null: continue
			by[key][0].append_from(clean, 0, t)
			var a := n.mesh.surface_get_arrays(i)
			n_tri += (a[Mesh.ARRAY_INDEX].size() if a[Mesh.ARRAY_INDEX] != null else a[Mesh.ARRAY_VERTEX].size()) / 3
	var box := AABB()
	for key: String in by:
		var e: Array = by[key]
		var mat: BaseMaterial3D = e[1].duplicate()
		mat.vertex_color_use_as_albedo = e[3]
		mat.vertex_color_is_srgb = false
		e[0].index()
		var im := ImporterMesh.new()
		im.add_surface(Mesh.PRIMITIVE_TRIANGLES, e[0].commit_to_arrays(), [], {}, mat, "s")
		im.generate_lods(25, 60, [])
		var mi := MeshInstance3D.new()
		mi.mesh = im.get_mesh()
		var up: Node3D = root
		if e[2]:
			mi.name = String(e[2].name) + "_" + str(root.get_child_count())
			mi.transform = where(e[2], src)
			mi.set_meta("floats", true)
		root.add_child(mi)
		mi.owner = root
		box = box.merge(mi.transform * mi.mesh.get_aabb())
	print(k, " ", n_tri, " triangles in ", by.size(), " meshes, ", box.size.snapped(Vector3.ONE * 0.1), " from ", box.position.snapped(Vector3.ONE * 0.1))
	save(root, "space/%s.scn" % k)

## Leaves out what the web game parked far below, out of sight.
func tidy(m: Mesh, i: int, t: Transform3D) -> Mesh:
	var a := m.surface_get_arrays(i)
	var v: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
	var idx: PackedInt32Array = a[Mesh.ARRAY_INDEX] if a[Mesh.ARRAY_INDEX] != null else PackedInt32Array(range(v.size()))
	var keep := PackedInt32Array()
	for k in range(0, idx.size(), 3):
		if (t * v[idx[k]]).y > -100 and (t * v[idx[k + 1]]).y > -100 and (t * v[idx[k + 2]]).y > -100: keep.append_array([idx[k], idx[k + 1], idx[k + 2]])
	a[Mesh.ARRAY_INDEX] = keep
	if keep.is_empty(): return null
	var o := ArrayMesh.new()
	o.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
	if keep.size() == idx.size(): return o
	var st2 := SurfaceTool.new()
	st2.create_from(o, 0)
	st2.deindex()
	return st2.commit()

## Vertices know which leg they belong to, so a shader can make thousands of them walk.
func animal(k: String) -> void:
	var skin := "res://tools/animals/skin/%s.bin" % k      # tools/skin_animals.py
	var f := FileAccess.open(skin if FileAccess.file_exists(skin) else "res://tools/animals/%s.bin" % k, FileAccess.READ)
	var h: Dictionary = JSON.parse_string(f.get_buffer(f.get_32()).get_string_from_utf8())
	var n := int(h["n"])
	var g := {}
	for a: String in ["position", "normal", "color", "aPart", "aPivot", "aWeight", "aKnee", "aPat"]:
		if h["at"].has(a): g[a] = f.get_buffer(n * int(h["at"][a]) * 4).to_float32_array()
	var idx := f.get_buffer(int(h["idx"]) * 4).to_int32_array() if h["idx"] > 0 else PackedInt32Array(range(n))
	var P := PackedVector3Array(); var N := PackedVector3Array(); var C := PackedColorArray(); var U := PackedVector2Array()
	var c0 := PackedFloat32Array(); var c1 := PackedFloat32Array()
	c0.resize(n * 4); c1.resize(n * 4)
	for i in n:
		P.append(Vector3(g["position"][i * 3], g["position"][i * 3 + 1], g["position"][i * 3 + 2]))
		N.append(Vector3(g["normal"][i * 3], g["normal"][i * 3 + 1], g["normal"][i * 3 + 2]))
		C.append(Color(g["color"][i * 3], g["color"][i * 3 + 1], g["color"][i * 3 + 2]))
		U.append(Vector2(g["aWeight"][i] if g.has("aWeight") else 1.0, g["aPat"][i] if g.has("aPat") else 0.0))
		for j in 3: c0[i * 4 + j] = g["aPivot"][i * 3 + j] if g.has("aPivot") else 0.0
		c0[i * 4 + 3] = g["aPart"][i] if g.has("aPart") else 0.0
		for j in 4: c1[i * 4 + j] = g["aKnee"][i * 4 + j] if g.has("aKnee") else 0.0
	turned = 0
	for i in range(0, idx.size(), 3):
		var u := idx[i]; var v := idx[i + 1]; var w := idx[i + 2]
		if (P[v] - P[u]).cross(P[w] - P[u]).dot(N[u] + N[v] + N[w]) > 0:       # Godot's outside is the clockwise one
			idx[i + 1] = w
			idx[i + 2] = v
			turned += 1
	var A := []
	A.resize(Mesh.ARRAY_MAX)
	A[Mesh.ARRAY_VERTEX] = P; A[Mesh.ARRAY_NORMAL] = N; A[Mesh.ARRAY_COLOR] = C; A[Mesh.ARRAY_TEX_UV] = U
	A[Mesh.ARRAY_CUSTOM0] = c0; A[Mesh.ARRAY_CUSTOM1] = c1; A[Mesh.ARRAY_INDEX] = idx
	var im := ImporterMesh.new()
	im.add_surface(Mesh.PRIMITIVE_TRIANGLES, A, [], {}, null, k, (Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT) | (Mesh.ARRAY_CUSTOM_RGBA_FLOAT << Mesh.ARRAY_FORMAT_CUSTOM1_SHIFT))
	im.generate_lods(25, 60, [])
	var m := im.get_mesh()
	print(k, " ", idx.size() / 3, " ", m.get_aabb().size.snapped(Vector3.ONE * 0.01), " turned ", turned, " floor ", snappedf(m.get_aabb().position.y, 0.01))
	ResourceSaver.save(m, "res://animals/%s.res" % k, ResourceSaver.FLAG_COMPRESS)
