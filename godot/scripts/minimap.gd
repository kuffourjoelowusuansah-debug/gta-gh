class_name MiniMap
extends Control
## The streets around you, turned so that ahead is up.

var at := Vector2.ZERO
var facing := 0.0
var route: PackedVector2Array
var target := Vector2.INF
var dots: Array = []

func _ready() -> void:
	custom_minimum_size = Vector2(Look.px(104), Look.px(92))
	mouse_filter = MOUSE_FILTER_IGNORE
	clip_contents = true

var _cut := {}
var _cut_at := Vector2.INF
var _cut_of := ""

## Only the part of a highway that can be seen here.
func _piece(l: Dictionary) -> PackedVector2Array:
	if _cut_at.distance_to(at) > 60 or _cut_of != Town.id:
		_cut.clear()
		_cut_at = at
		_cut_of = Town.id
	if not _cut.has(l["way"]):
		var out := PackedVector2Array()
		for p: Vector2 in l["line"]:
			if p.distance_squared_to(at) < 90000: out.append(p)
		_cut[l["way"]] = out
	return _cut[l["way"]]

func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, size), Color("4c6353"))
	var k := 0.55 * Look.u
	draw_set_transform_matrix(Transform2D(facing + PI, Vector2(size.x * 0.5, size.y * 0.66)) * Transform2D(0, Vector2(k, k), 0, Vector2.ZERO) * Transform2D(0, -at))
	for l: Dictionary in Town.links:
		var line: PackedVector2Array = l["line"]
		if l.has("way"): line = _piece(l)
		if line.size() > 1 and (line[0] + line[-1]).distance_to(at * 2) < 400 + float(l["long"]): draw_polyline(line, Color("d8dfe0"), float(l["h"]) * 2.0)
	if Town.spots.has("runway"):
		draw_line(Vector2(Town.spots["runway"], -470), Vector2(Town.spots["runway"], 470), Color("8fa3a8"), 38)
		draw_rect(Rect2(534, -46, 28, 92), Color("f5c518"))
	if route.size() > 1:
		draw_polyline(route, Look.YELLOW, 6)
	for d: Array in dots:
		draw_circle(d[0], 6.5, Color.WHITE)
		draw_circle(d[0], 5, d[1])
	if target != Vector2.INF:
		draw_circle(target, 8, Color.WHITE)
		draw_circle(target, 5.5, Look.CORAL)
	draw_set_transform(Vector2(size.x * 0.5, size.y * 0.66), 0, Vector2.ONE * Look.u * 0.55)
	draw_colored_polygon(PackedVector2Array([Vector2(0, -14), Vector2(10, 11), Vector2(0, 5), Vector2(-10, 11)]), Look.INK)
	draw_polyline(PackedVector2Array([Vector2(0, -14), Vector2(10, 11), Vector2(0, 5), Vector2(-10, 11), Vector2(0, -14)]), Color.WHITE, 2.4, true)
	draw_set_transform(Vector2.ZERO)
	# where north is, at the edge
	var c := Vector2(size.x * 0.5, size.y * 0.5)
	var d := Vector2(0, -1).rotated(facing + PI)
	var k2 := minf((size.x * 0.5 - Look.px(7)) / maxf(absf(d.x), 0.001), (size.y * 0.5 - Look.px(7)) / maxf(absf(d.y), 0.001))
	var f := Look.text(800)
	var fs := Look.px(10)
	var at_n := c + d * k2
	draw_style_box(Look.box(Color(Look.INK, 0.85), 3), Rect2(at_n - Vector2.ONE * Look.px(6), Vector2.ONE * Look.px(12)))
	draw_string(f, at_n + Vector2(-f.get_string_size("N", HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x * 0.5, fs * 0.38), "N", HORIZONTAL_ALIGNMENT_LEFT, -1, fs, Color.WHITE)
