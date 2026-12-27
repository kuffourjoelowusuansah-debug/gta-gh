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
		add_child.call_deferred(p)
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
