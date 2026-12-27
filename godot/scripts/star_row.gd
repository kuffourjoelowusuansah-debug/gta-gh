class_name StarRow
extends Control
## Up to five stars: how badly the police want you.
var n := 0
func _ready() -> void:
	custom_minimum_size = Vector2(Look.px(118), Look.px(22))
	mouse_filter = MOUSE_FILTER_IGNORE
func _draw() -> void:
	if n == 0: return
	var r := size.y * 0.5
	for i in 5:
		var c := Vector2(size.x - r - (4 - i) * r * 2.1, r)
		var p := PackedVector2Array()
		for k in 10: p.append(c + Vector2.from_angle(-PI / 2 + k * PI / 5) * r * (1.0 if k % 2 == 0 else 0.44))
		draw_colored_polygon(p, Look.YELLOW if i < n else Color(Look.INK, 0.6))
		p.append(p[0])
		draw_polyline(p, Color(Look.INK, 0.8) if i < n else Color(1, 1, 1, 0.4), 1.5, true)
