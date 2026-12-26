class_name StarRow
extends Control
## Up to five stars: how badly the police want you.
var n := 0
func _ready() -> void:
	custom_minimum_size = Vector2(170, 34)
	mouse_filter = MOUSE_FILTER_IGNORE
func _draw() -> void:
	if n == 0: return
	for i in 5:
		var c := Vector2(17 + i * 34, 17)
		var p := PackedVector2Array()
		for k in 10: p.append(c + Vector2.from_angle(-PI / 2 + k * PI / 5) * (15.0 if k % 2 == 0 else 6.4))
		draw_colored_polygon(p, Color("f2c230") if i < n else Color(Look.NIGHT, 0.6))
