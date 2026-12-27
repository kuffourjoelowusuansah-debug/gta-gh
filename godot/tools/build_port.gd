extends "res://tools/build_city.gd"
## The airport that every larger town of the wide Earth shares: earth/airport.scn. Same plan and same place as in the great cities.
func _initialize() -> void:
	id = ""
	look = Styles.look("british")
	plan = {"ground": ["grass", "ffffff", "forest", "ffffff"], "rock": "ffffff"}
	_start()
	rng.seed = 5
	more_materials()
	front = Front.new(); front.b = self
	front.L = look
	wild = Wild.new(); wild.b = self
	port = Port.new(); port.b = self
	port.build()
	finish_shadows()
	town.name = "Airport"
	var ps := PackedScene.new()
	ps.pack(town)
	print(error_string(ResourceSaver.save(ps, "res://earth/airport.scn", ResourceSaver.FLAG_COMPRESS)), " ", tris, " triangles")
	quit()
