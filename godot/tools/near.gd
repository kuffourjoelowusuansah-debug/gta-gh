extends Node
## Which solid shapes stand near a point: … near.tscn -- city x z metres
func _ready() -> void:
	RenderingServer.render_loop_enabled = false
	var g: Node3D = load("res://scenes/main.tscn").instantiate(); g.bot = true; add_child(g)
	while g.state != "title": await get_tree().process_frame
	var a := OS.get_cmdline_user_args()
	for p: Craft in g.extras.planes: print("near plane ", p.kind, " ", p.global_position.round(), " turned ", snappedf(p.heading, 0.01), " ", p.global_rotation.y)
	for s: CollisionShape3D in g.find_children("*", "CollisionShape3D", true, false):
		var d := s.global_position - Vector3(float(a[1]), 0, float(a[2]))
		if Vector2(d.x, d.z).length() < float(a[3]): print("near ", s.global_position.snapped(Vector3.ONE * 0.1), " ", s.shape.size if s.shape is BoxShape3D else s.shape, " ", s.get_parent().name, "/", s.get_parent().get_parent().name)
	get_tree().quit()
