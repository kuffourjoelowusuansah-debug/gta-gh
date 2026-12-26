class_name SignArrow
extends Control
## The arrow on the direction sign. It turns towards the next corner.

var angle := 0.0
var colour := Color.WHITE

func _ready() -> void:
	custom_minimum_size = Vector2(64, 64)

func _draw() -> void:
	draw_set_transform(size * 0.5, angle)
	draw_colored_polygon(PackedVector2Array([Vector2(0, -29), Vector2(22, -4), Vector2(8, -4), Vector2(8, 27), Vector2(-8, 27), Vector2(-8, -4), Vector2(-22, -4)]), colour)
