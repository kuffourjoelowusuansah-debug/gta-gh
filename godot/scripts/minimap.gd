class_name MiniMap
extends Control
## The streets around you, turned so that ahead is up.

var at := Vector2.ZERO
var facing := 0.0
var route: PackedVector2Array
var target := Vector2.INF
var dots: Array = []

func _ready() -> void:
	custom_minimum_size = Vector2(190, 150)
	clip_contents = true

func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, size), Color("1b4350"))
	var k := 1.15
	draw_set_transform_matrix(Transform2D(facing + PI, Vector2(size.x * 0.5, size.y * 0.66)) * Transform2D(0, Vector2(k, k), 0, Vector2.ZERO) * Transform2D(0, -at))
	for x: float in [-74.0, 0.0, 74.0]:
		draw_line(Vector2(x, -123), Vector2(x, 123), Color("d8dfe0"), 17 if x == 0 else 10)
	for z: float in [-118.0, 0.0, 118.0]:
		draw_line(Vector2(-79, z), Vector2(79, z), Color("d8dfe0"), 10)
	if route.size() > 1:
		draw_polyline(route, Look.CORAL, 5)
	for d: Array in dots:
		draw_circle(d[0], 6.5, Color.WHITE)
		draw_circle(d[0], 5, d[1])
	if target != Vector2.INF:
		draw_circle(target, 8, Color.WHITE)
		draw_circle(target, 5.5, Look.CORAL)
	draw_set_transform(Vector2(size.x * 0.5, size.y * 0.66))
	draw_colored_polygon(PackedVector2Array([Vector2(0, -14), Vector2(10, 11), Vector2(0, 5), Vector2(-10, 11)]), Look.NIGHT)
	draw_polyline(PackedVector2Array([Vector2(0, -14), Vector2(10, 11), Vector2(0, 5), Vector2(-10, 11), Vector2(0, -14)]), Color.WHITE, 2, true)
