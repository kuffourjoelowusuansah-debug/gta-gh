extends SceneTree
## Joins the walls, signs and fine details of neighbouring buildings that share a material, so that a street goes to the
## graphics chip in a few pieces rather than hundreds. Nothing changes in the picture. Works on the finished places/*.city.
##   godot --headless --path . -s tools/join.gd -- accra tokyo
const CELL := {"Shell": 110.0, "Signs": 64.0, "Detail": 48.0}

func _initialize() -> void:
	for id in OS.get_cmdline_user_args(): place(id)
	quit()

func place(id: String) -> void:
	var P: GDScript = load("res://scripts/places.gd")
	var from: String = P.unpack(id)
	var town: Node3D = (ResourceLoader.load(from, "", ResourceLoader.CACHE_MODE_IGNORE) as PackedScene).instantiate()
	var groups := {}
	var before := 0
	for m: MeshInstance3D in town.find_children("*", "MeshInstance3D", true, false):
		var base := ""
		for k: String in CELL: if str(m.name).begins_with(k): base = k
		if base == "" or m.get_child_count() or m.get_script() or not m.visible or m.material_override or m.mesh == null: continue
		var t := m.transform
		var p := m.get_parent()
		while p != town:
			if p is Node3D: t = p.transform * t
			p = p.get_parent()
		var mid := t * m.mesh.get_aabb().get_center()
		var key := [base, floori(mid.x / CELL[base]), floori(mid.z / CELL[base]), m.visibility_range_end, m.cast_shadow]
		groups.get_or_add(key, []).append([m, t])
		before += m.mesh.get_surface_count()
	var after := 0
	for key: Array in groups:
		var by := {}
		for e: Array in groups[key]:
			var mesh: Mesh = e[0].mesh
			for s in mesh.get_surface_count():
				by.get_or_add([mesh.surface_get_material(s), mesh.surface_get_format(s) & (Mesh.ARRAY_FORMAT_TANGENT | Mesh.ARRAY_FORMAT_COLOR | Mesh.ARRAY_FORMAT_TEX_UV | Mesh.ARRAY_FORMAT_TEX_UV2)], []).append([mesh.surface_get_arrays(s), e[1]])
		var out := ArrayMesh.new()
		for k: Array in by:
			out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, joined(by[k]), [], {}, Mesh.ARRAY_FLAG_COMPRESS_ATTRIBUTES)
			out.surface_set_material(out.get_surface_count() - 1, k[0])
		after += out.get_surface_count()
		var mi := MeshInstance3D.new()
		mi.name = "%s_%d_%d" % [key[0], key[1], key[2]]
		mi.mesh = out
		mi.cast_shadow = key[4]
		if key[3] > 0:
			mi.visibility_range_end = key[3] + CELL[key[0]] * 0.4
			mi.visibility_range_end_margin = 6
		town.add_child(mi, true)
		mi.owner = town
		for e: Array in groups[key]:
			e[0].get_parent().remove_child(e[0])
			e[0].free()
	var ps := PackedScene.new()
	ps.pack(town)
	var loose := "user://join-%s.scn" % id
	var err := ResourceSaver.save(ps, loose)
	var size: int = P.pack(loose, id)
	print("%s: %d pieces to %d, %.1f MB %s" % [id, before, after, size / 1048576.0, error_string(err)])
	DirAccess.remove_absolute(ProjectSettings.globalize_path(loose))
	town.free()

func joined(l: Array) -> Array:
	var a := []
	a.resize(Mesh.ARRAY_MAX)
	var v := PackedVector3Array(); var n := PackedVector3Array(); var g := PackedFloat32Array()
	var c := PackedColorArray(); var u := PackedVector2Array(); var u2 := PackedVector2Array(); var idx := PackedInt32Array()
	for e: Array in l:
		var s: Array = e[0]
		var t: Transform3D = e[1]
		var at := v.size()
		var vv: PackedVector3Array = s[Mesh.ARRAY_VERTEX]
		v.append_array(t * vv)
		var nn: PackedVector3Array = s[Mesh.ARRAY_NORMAL]
		var turn := Transform3D(t.basis.orthonormalized(), Vector3.ZERO)
		n.append_array(turn * nn)
		if s[Mesh.ARRAY_TANGENT] != null:
			var tt: PackedFloat32Array = s[Mesh.ARRAY_TANGENT]
			for i in range(0, tt.size(), 4):
				var d := turn.basis * Vector3(tt[i], tt[i + 1], tt[i + 2])
				tt[i] = d.x; tt[i + 1] = d.y; tt[i + 2] = d.z
			g.append_array(tt)
		if s[Mesh.ARRAY_COLOR] != null: c.append_array(s[Mesh.ARRAY_COLOR])
		if s[Mesh.ARRAY_TEX_UV] != null: u.append_array(s[Mesh.ARRAY_TEX_UV])
		if s[Mesh.ARRAY_TEX_UV2] != null: u2.append_array(s[Mesh.ARRAY_TEX_UV2])
		if s[Mesh.ARRAY_INDEX] != null and s[Mesh.ARRAY_INDEX].size():
			for i: int in s[Mesh.ARRAY_INDEX]: idx.append(i + at)
		else:
			for i in vv.size(): idx.append(i + at)
	a[Mesh.ARRAY_VERTEX] = v; a[Mesh.ARRAY_NORMAL] = n; a[Mesh.ARRAY_INDEX] = idx
	if g.size(): a[Mesh.ARRAY_TANGENT] = g
	if c.size(): a[Mesh.ARRAY_COLOR] = c
	if u.size(): a[Mesh.ARRAY_TEX_UV] = u
	if u2.size(): a[Mesh.ARRAY_TEX_UV2] = u2
	return a
