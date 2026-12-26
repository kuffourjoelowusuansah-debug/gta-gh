extends SceneTree
## Turns the 97 loose pieces of the "Car Concept" model into a car the game can drive: one body, two doors
## that open, four wheels that spin and a steering wheel. Saves car/car.scn.
##   godot --headless --path godot -s tools/build_car.gd

var car: Node3D

func _initialize() -> void:
	var src: Node3D = load("res://car/car.glb").instantiate()
	car = Node3D.new()
	car.name = "CarModel"
	for w in ["WheelFrontL", "WheelFrontR"]:       # the model is parked with its wheels turned
		var n: Node3D = src.find_child(w, true, false)
		n.basis = Basis.IDENTITY
	var parts := {"Body": {}, "DoorL": {}, "DoorR": {}, "SteeringWheel": {}}
	var pivot := {"Body": Transform3D.IDENTITY, "DoorL": Transform3D(Basis(), Vector3(0.98, 0.6, 0.98)), "DoorR": Transform3D(Basis(), Vector3(-0.98, 0.6, 0.98))}
	var column: Node3D = src.find_child("InteriorSteeringCylinder", true, false)
	pivot["SteeringWheel"] = where(column)
	for w in ["FrontL", "FrontR", "RearL", "RearR"]:
		parts["Wheel" + w] = {}
		parts["Brake" + w] = {}
		var t := Transform3D(Basis(), where(src.find_child("Wheel" + w, true, false)).origin)
		pivot["Wheel" + w] = t
		pivot["Brake" + w] = t
	for m: MeshInstance3D in src.find_children("*", "MeshInstance3D", true, false):
		var part := "Body"
		var p: Node = m
		while p != src and p != null:
			var n := String(p.name)
			if n.begins_with("Wheel") and pivot.has(n): part = n
			if n.begins_with("BodyDoorL"): part = "DoorL"
			if n.begins_with("BodyDoorR"): part = "DoorR"
			if n.begins_with("InteriorSteeringCylinder"): part = "SteeringWheel"
			p = p.get_parent()
		if part.begins_with("Wheel") and String(m.name).contains("BrakePad"):
			part = part.replace("Wheel", "Brake")
		for s in m.mesh.get_surface_count():
			var mat: Material = m.mesh.surface_get_material(s)
			var key := mat.resource_name
			if not parts[part].has(key):
				var st := SurfaceTool.new()
				st.begin(Mesh.PRIMITIVE_TRIANGLES)
				parts[part][key] = [st, mat]
			var a: Array = m.mesh.surface_get_arrays(s)
			a[Mesh.ARRAY_TANGENT] = null
			a[Mesh.ARRAY_COLOR] = null
			a[Mesh.ARRAY_TEX_UV2] = null
			if a[Mesh.ARRAY_TEX_UV] == null:
				var u := PackedVector2Array()
				u.resize(a[Mesh.ARRAY_VERTEX].size())
				a[Mesh.ARRAY_TEX_UV] = u
			var one := ArrayMesh.new()
			one.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
			parts[part][key][0].append_from(one, 0, pivot[part].affine_inverse() * where(m))
	for part: String in parts:
		var im := ImporterMesh.new()
		for key: String in parts[part]:
			var st: SurfaceTool = parts[part][key][0]
			st.index()
			st.generate_tangents()
			im.add_surface(Mesh.PRIMITIVE_TRIANGLES, st.commit_to_arrays(), [], {}, dress(parts[part][key][1]), key)
		im.generate_lods(25, 60, [])
		var mi := MeshInstance3D.new()
		mi.name = part
		mi.mesh = im.get_mesh()
		mi.transform = pivot[part]
		car.add_child(mi)
		mi.owner = car
		if part == "Body":        # a much simpler copy throws the shadow
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			var sh := MeshInstance3D.new()
			sh.name = "Shade"
			sh.mesh = mi.mesh
			sh.lod_bias = 0.01
			sh.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY
			car.add_child(sh)
			sh.owner = car
		print(part, " ", pivot[part].origin.snapped(Vector3.ONE * 0.01), " ", parts[part].keys())
	var ps := PackedScene.new()
	ps.pack(car)
	print("car saved ", error_string(ResourceSaver.save(ps, "res://car/car.scn", ResourceSaver.FLAG_COMPRESS)))
	quit()


func where(n: Node3D) -> Transform3D:
	var t := n.transform
	var p := n.get_parent() as Node3D
	while p:
		t = p.transform * t
		p = p.get_parent() as Node3D
	return t


func dress(m: Material) -> Material:
	var s: StandardMaterial3D = m.duplicate()
	s.ao_enabled = false
	s.ao_texture = null
	s.clearcoat_enabled = false
	if not s.resource_name in ["Headlight", "Brakelight", "Signallight", "Dashboard"]:
		s.emission_enabled = false
		s.emission_texture = null
	match s.resource_name:
		"License":
			s.albedo_texture = load("res://car/plate.png")
		"Tireside":
			s.albedo_texture = null
			s.albedo_color = Color("26272a")
			s.normal_enabled = false
			s.normal_texture = null
			s.roughness = 0.85
		"Glass":
			s = StandardMaterial3D.new()
			s.resource_name = "Glass"
			s.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
			s.albedo_color = Color(0.02, 0.035, 0.04, 0.42)
			s.roughness = 0.03
			s.metallic_specular = 0.8
			s.cull_mode = BaseMaterial3D.CULL_BACK
		"Mirror":
			s.metallic = 1.0
			s.roughness = 0.03
	return s
