extends "res://tools/build_extras.gd"
## The browser game's own rooms, joined into light models.
##   godot --headless --path . -s tools/build_rooms.gd

func _initialize() -> void:
	check = true
	for f in DirAccess.get_files_at("res://tools/rooms"):
		if f.ends_with(".glb"): station(f.get_basename())
	quit()

func open(k: String) -> Node3D:
	var d := GLTFDocument.new()
	var s := GLTFState.new()
	d.append_from_file(ProjectSettings.globalize_path("res://tools/rooms/%s.glb" % k), s)
	return d.generate_scene(s)

func save(root: Node, _path: String) -> void:
	super(root, "rooms/%s.scn" % _path.get_file().get_basename())
