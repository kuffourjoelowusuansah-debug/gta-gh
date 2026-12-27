extends SceneTree
## Joins the many small parts of each traffic car, bike and gun into one light model.
##   godot --headless --path . -s tools/build_vehicles.gd
## The parts in tools/veh are the browser game's own models, saved as .glb files.

var st := {}
var tris := 0
var check := false        # turn faces that disagree with their own normals

func _initialize() -> void:
	if OS.get_cmdline_user_args().size():
		for k in OS.get_cmdline_user_args(): vehicle(k)
		quit()
		return
	for k in ["vortex", "sedan", "taxi", "trotro", "cruiser", "interceptor", "okada", "superbike"]: vehicle(k)
	for k in ["pistol", "smg", "shotgun", "rifle"]: gun(k)
	quit()

func open(k: String) -> Node3D:
	var d := GLTFDocument.new()
	var s := GLTFState.new()
	d.append_from_file(ProjectSettings.globalize_path("res://tools/veh/%s.glb" % k), s)
	return d.generate_scene(s)

func where(n: Node3D, top: Node) -> Transform3D:
	var t := Transform3D.IDENTITY
	var c: Node = n
	while c != top and c is Node3D:
		t = (c as Node3D).transform * t
		c = c.get_parent()
	return t

func part_of(n: Node, m: BaseMaterial3D) -> int:
	var s := m.resource_name
	if s.begins_with("Paint"): return 1
	if s.begins_with("Tail"): return 2
	if s.begins_with("Headlight"): return 3
	var c := n
	while c:
		if String(c.name).begins_with("SirenRed"): return 4
		if String(c.name).begins_with("SirenBlue"): return 5
		c = c.get_parent()
	return 0

func take(n: MeshInstance3D, t: Transform3D) -> void:
	for i in n.mesh.get_surface_count():
		var m: BaseMaterial3D = n.mesh.surface_get_material(i)
		var clear := m.transparency != BaseMaterial3D.TRANSPARENCY_DISABLED or m.albedo_color.a < 0.95
		var key := "glass" if clear else "body"
		if not st.has(key):
			st[key] = SurfaceTool.new()
			st[key].begin(Mesh.PRIMITIVE_TRIANGLES)
		var o: SurfaceTool = st[key]
		var a := n.mesh.surface_get_arrays(i)
		var v: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
		var nn: PackedVector3Array = a[Mesh.ARRAY_NORMAL]
		var idx: PackedInt32Array = a[Mesh.ARRAY_INDEX] if a[Mesh.ARRAY_INDEX] != null else PackedInt32Array(range(v.size()))
		var flip := t.basis.determinant() < 0
		var nb := t.basis.inverse().transposed()
		var c := m.albedo_color.srgb_to_linear()
		if m.emission_enabled and part_of(n, m) == 0:
			c = c.lerp(m.emission.srgb_to_linear(), 0.5)
		tris += idx.size() / 3
		var vc: PackedColorArray = a[Mesh.ARRAY_COLOR] if a[Mesh.ARRAY_COLOR] != null else PackedColorArray()
		for k in range(0, idx.size(), 3):
			var out := nb * (nn[idx[k]] + nn[idx[k + 1]] + nn[idx[k + 2]])
			var face := (t * v[idx[k + 1]] - t * v[idx[k]]).cross(t * v[idx[k + 2]] - t * v[idx[k]])
			for j: int in ([0, 2, 1] if (face.dot(out) > 0 if check else flip) else [0, 1, 2]):
				var q := idx[k + j]
				o.set_color(c if vc.is_empty() else Color(c.r * vc[q].r, c.g * vc[q].g, c.b * vc[q].b))
				o.set_uv(Vector2(m.roughness, m.metallic))
				o.set_uv2(Vector2(part_of(n, m), 0))
				o.set_normal((nb * nn[q]).normalized())
				o.add_vertex(t * v[q])
			if not (check and not clear and m.cull_mode == BaseMaterial3D.CULL_DISABLED): continue
			for j: int in ([0, 1, 2] if face.dot(out) > 0 else [0, 2, 1]):      # thin sheets have a back as well
				var q := idx[k + j]
				o.set_color(c if vc.is_empty() else Color(c.r * vc[q].r, c.g * vc[q].g, c.b * vc[q].b))
				o.set_uv(Vector2(m.roughness, m.metallic))
				o.set_uv2(Vector2(part_of(n, m), 0))
				o.set_normal(-(nb * nn[q]).normalized())
				o.add_vertex(t * v[q])

func done() -> Mesh:
	var im := ImporterMesh.new()
	for key in ["body", "glass"]:
		if not st.has(key): continue
		var o: SurfaceTool = st[key]
		o.index()
		var mat: Material
		if key == "body":
			mat = ShaderMaterial.new()
			mat.shader = load("res://shaders/vehicle.gdshader")
		else:
			var g := StandardMaterial3D.new()
			g.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
			g.albedo_color = Color(0.03, 0.045, 0.05, 0.62)
			g.roughness = 0.05
			g.metallic = 0.3
			g.cull_mode = BaseMaterial3D.CULL_DISABLED
			mat = g
		im.add_surface(Mesh.PRIMITIVE_TRIANGLES, o.commit_to_arrays(), [], {}, mat, key)
	im.generate_lods(25, 60, [])
	st.clear()
	return im.get_mesh()

func vehicle(k: String) -> void:
	tris = 0
	var src := open(k)
	var root := Node3D.new()
	root.name = "Model"
	var wheels: Array[Node3D] = []
	for i in 4:
		var w := src.find_child("Wheel%d" % i, true, false)
		if w: wheels.append(w)
	var own: Array[Node3D] = wheels.duplicate()
	for x: String in ["Prop", "Leg0", "Leg1", "Leg2", "Leg3"]:       # parts that move by themselves
		var w := src.find_child(x, true, false)
		if w: own.append(w)
	for n: MeshInstance3D in src.find_children("*", "MeshInstance3D", true, false):
		if not own.any(func(w: Node3D) -> bool: return w == n or w.is_ancestor_of(n)):
			take(n, where(n, src))
	var b := MeshInstance3D.new()
	b.name = "Body"
	b.mesh = done()
	root.add_child(b)
	b.owner = root
	for w in own:
		var t := where(w, src)
		var list: Array = w.find_children("*", "MeshInstance3D", true, false)
		if w is MeshInstance3D: list.append(w)
		for n: MeshInstance3D in list:
			var l := where(n, src)
			l.origin -= t.origin
			take(n, l)
		var m := MeshInstance3D.new()
		var bike := wheels.size() == 2
		if not wheels.has(w):
			m.name = w.name
			m.mesh = done()
			m.position = t.origin
			root.add_child(m)
			m.owner = root
			continue
		m.name = "Wheel" + ("Front" if t.origin.z > 0 else "Rear") + ("" if bike else ("L" if t.origin.x > 0 else "R"))
		m.mesh = done()
		m.position = t.origin
		root.add_child(m)
		m.owner = root
	var bb := b.mesh.get_aabb()
	print(k, " ", tris, " triangles, size ", bb.size.snapped(Vector3.ONE * 0.01), " from ", bb.position.snapped(Vector3.ONE * 0.01), " wheels ", wheels.size(), " r ", (root.get_child(1).mesh.get_aabb().size.y / 2 if root.get_child_count() > 1 else 0.0))
	save(root, "vehicles/%s.scn" % k)

func gun(k: String) -> void:
	tris = 0
	var src := open(k)
	for n: MeshInstance3D in src.find_children("*", "MeshInstance3D", true, false): take(n, where(n, src))
	if src is MeshInstance3D: take(src, Transform3D.IDENTITY)
	var m := done()
	print(k, " ", tris, " ", m.get_aabb())
	ResourceSaver.save(m, "res://vehicles/%s.res" % k, ResourceSaver.FLAG_COMPRESS)

func save(n: Node, path: String) -> void:
	var p := PackedScene.new()
	p.pack(n)
	ResourceSaver.save(p, "res://" + path, ResourceSaver.FLAG_COMPRESS)
