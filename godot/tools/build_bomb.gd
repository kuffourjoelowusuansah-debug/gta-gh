extends SceneTree
## The sticky bomb you throw: a taped charge with a lamp. godot --headless --path . -s tools/build_bomb.gd
func _initialize() -> void:
	var out := ArrayMesh.new()
	for e: Array in [["box", Vector3(0.2, 0.05, 0.13), Vector3(0, 0, 0), Color("5b5f45"), 0.9, 0.0], ["box", Vector3(0.21, 0.054, 0.022), Vector3(0, 0, 0.034), Color("17191b"), 0.5, 0.0], ["box", Vector3(0.21, 0.054, 0.022), Vector3(0, 0, -0.034), Color("17191b"), 0.5, 0.0],
			["box", Vector3(0.09, 0.022, 0.07), Vector3(0.02, 0.035, 0), Color("24282b"), 0.4, 0.3], ["cyl", Vector3(0.009, 0.014, 0), Vector3(0.045, 0.052, 0.018), Color("ff3b20"), 0.2, 0.0], ["cyl", Vector3(0.004, 0.09, 0), Vector3(-0.055, 0.06, 0.03), Color("8b9094"), 0.3, 0.8]]:
		var p: PrimitiveMesh
		if e[0] == "box":
			p = BoxMesh.new()
			p.size = e[1]
		else:
			p = CylinderMesh.new()
			p.top_radius = e[1].x
			p.bottom_radius = e[1].x
			p.height = e[1].y
			p.radial_segments = 12
		var st := SurfaceTool.new()
		st.append_from(p, 0, Transform3D(Basis(), e[2] + Vector3(0, -0.03, 0.04)))
		var m := StandardMaterial3D.new()
		m.albedo_color = e[3]
		m.roughness = e[4]
		m.metallic = e[5]
		if e[3] == Color("ff3b20"):
			m.emission_enabled = true
			m.emission = e[3]
		st.set_material(m)
		st.commit(out)
	ResourceSaver.save(out, "res://vehicles/bomb.res")
	quit()
