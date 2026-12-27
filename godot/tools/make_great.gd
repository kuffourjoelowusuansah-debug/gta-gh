extends SceneTree
## Hands the ground of the great cities to the wide Earth, so that the two fit together: earth/great.dat. Run after tools/build_city.gd.
func _init() -> void:
	var f := FileAccess.open("res://earth/great.dat", FileAccess.WRITE)
	for id: String in ["accra", "london", "paris", "newyork", "rio", "cairo", "tokyo", "sydney"]:
		var town: Node = (load(Places.unpack(id)) as PackedScene).instantiate()
		var h: PackedFloat32Array = town.get_meta("plan")["heights"]
		town.free()
		var b := h.to_byte_array()
		var c := b.compress(FileAccess.COMPRESSION_ZSTD)
		f.store_pascal_string(id)
		f.store_32(b.size()); f.store_32(c.size()); f.store_buffer(c)
		print(id, " ", h.size())
	quit()
