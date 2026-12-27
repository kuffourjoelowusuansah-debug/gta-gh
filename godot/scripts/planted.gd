extends Node3D
## The same thing standing in many places (palms, trees, lamps), drawn in groups so that far ones cost nothing.

@export var mesh: Mesh
@export var spots: Array[Transform3D]
@export var far := 0.0
@export var near := 0.0        # nearer than this a finer one stands in its place

func _ready() -> void:
	if name == "Lamps":                  # what they throw on the ground after dark
		var p: Node3D = get_script().new()
		p.name = "Pools"
		p.mesh = Glow.pool()
		p.spots = spots
		p.far = 230
		p.add_to_group("after_dark")
		p.visible = Glow.dark
		add_child.call_deferred(p)
	# far trees go to the graphics chip by the hectare: the small groups show only where the fine ones begin
	var wide := {}
	if near > 0 and far > 600:
		for t in spots: wide.get_or_add(Vector2i(int(floorf(t.origin.x / 240)), int(floorf(t.origin.z / 240))), []).append(t)
		for k: Vector2i in wide:
			var big := MultiMesh.new()
			big.transform_format = MultiMesh.TRANSFORM_3D
			big.mesh = mesh
			big.instance_count = wide[k].size()
			for i in wide[k].size(): big.set_instance_transform(i, wide[k][i])
			var one := MultiMeshInstance3D.new()
			one.multimesh = big
			one.visibility_range_begin = 380
			one.visibility_range_end = far + 100
			one.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			add_child(one)
			wide[k] = one
	var groups := {}
	for t in spots:
		var k := Vector2i(int(floorf(t.origin.x / 60)), int(floorf(t.origin.z / 60)))
		if not groups.has(k):
			groups[k] = []
		groups[k].append(t)
	for k: Vector2i in groups:
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = mesh
		mm.instance_count = groups[k].size()
		for i in groups[k].size():
			mm.set_instance_transform(i, groups[k][i])
		var mi := MultiMeshInstance3D.new()
		mi.multimesh = mm
		if far > 0:
			mi.visibility_range_end = far
		if near > 0:
			mi.visibility_range_begin = near
		if near > 0 or far > 0 and far < 70:
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(mi)
		if wide.size(): mi.visibility_parent = mi.get_path_to(wide[Vector2i(floori(k.x / 4.0), floori(k.y / 4.0))])
