extends SceneTree
func _initialize() -> void:
	quit.call_deferred()
	for f in DirAccess.get_files_at("res://vehicles"):
		if not f.ends_with(".scn"): continue
		var n: Node3D = load("res://vehicles/" + f).instantiate()
		var l := []
		for m: MeshInstance3D in n.find_children("*", "MeshInstance3D", true, false):
			for s in m.mesh.get_surface_count():
				var q := m.mesh.surface_get_material(s)
				l.append("%s/%d %dtri lod%s %s" % [m.name, s, m.mesh.surface_get_array_index_len(s) / 3, m.visibility_range_end, q])
		print(f, " ", l)
	quit()
