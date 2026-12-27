class_name SignArrow
extends Control
## The arrow on the direction sign. It turns towards the next corner.

var angle := 0.0
var colour := Color.WHITE
var big := 24.0:
	set(v):
		big = v
		custom_minimum_size = Vector2.ONE * Look.px(v)

func _ready() -> void:
	custom_minimum_size = Vector2.ONE * Look.px(big)
	size_flags_vertical = Control.SIZE_SHRINK_CENTER
	mouse_filter = MOUSE_FILTER_IGNORE

func _draw() -> void:
	draw_set_transform(size * 0.5, angle, Vector2.ONE * size.x / 62.0)
	draw_colored_polygon(PackedVector2Array([Vector2(0, -29), Vector2(22, -4), Vector2(8, -4), Vector2(8, 27), Vector2(-8, 27), Vector2(-8, -4), Vector2(-22, -4)]), colour)
