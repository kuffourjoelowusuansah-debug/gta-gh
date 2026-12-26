class_name CrossHair
extends Control
func _draw() -> void:
	draw_arc(Vector2.ZERO, 15, 0, TAU, 32, Color(Look.NIGHT, 0.6), 5, true)
	draw_arc(Vector2.ZERO, 15, 0, TAU, 32, Color.WHITE, 2.5, true)
	draw_circle(Vector2.ZERO, 2.4, Color.WHITE)
