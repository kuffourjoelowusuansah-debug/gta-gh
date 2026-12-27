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

## Cars and planes point the way they go, shops are squares, sights are diamonds. Whoever is after you, and what you
## look for, stays at the edge when it is further away.
func _shapes(k: float) -> void:
	var mid := Vector2(size.x * 0.5, size.y * 0.66)
	var u := Look.u
	var edge := Rect2(Vector2.ZERO, size).grow(-5 * u)
	for d: Array in dots:
		var what: String = d[2] if d.size() > 2 else "dot"
		var p: Vector2 = mid + (d[0] - at).rotated(facing + PI) * k
		if not edge.has_point(p):
			if what != "dot!": continue
			p = p.clamp(edge.position, edge.end)
		var c: Color = d[1]
		match what:
			"car", "plane", "boat":
				draw_set_transform(p, facing - float(d[3]), Vector2.ONE * u * (0.8 if what == "car" else 1.15))
				if what == "car": draw_rect(Rect2(-1.9, -3.6, 3.8, 7.2), Color(0.1, 0.2, 0.25)); draw_rect(Rect2(-1.3, -3, 2.6, 6), c)
				elif what == "boat": draw_colored_polygon(PackedVector2Array([Vector2(0, -5), Vector2(2.4, -1), Vector2(2, 4), Vector2(-2, 4), Vector2(-2.4, -1)]), c)
				else:
					draw_rect(Rect2(-0.9, -5, 1.8, 9.5), c)
					draw_colored_polygon(PackedVector2Array([Vector2(0, -2.4), Vector2(6, 0.8), Vector2(6, 2), Vector2(0, 0.8), Vector2(-6, 2), Vector2(-6, 0.8)]), c)
					draw_rect(Rect2(-2.4, 3.2, 4.8, 1.4), c)
			"shop":
				draw_set_transform(p, 0, Vector2.ONE * u)
				draw_rect(Rect2(-3.6, -3.6, 7.2, 7.2), Color.WHITE)
				draw_rect(Rect2(-2.7, -2.7, 5.4, 5.4), c)
			"star":
				draw_set_transform(p, PI / 4, Vector2.ONE * u)
				draw_rect(Rect2(-3, -3, 6, 6), Color.WHITE)
				draw_rect(Rect2(-2.2, -2.2, 4.4, 4.4), c)
			_:
				draw_set_transform(p, 0, Vector2.ONE * u)
				draw_circle(Vector2.ZERO, 3.6, Color.WHITE)
				draw_circle(Vector2.ZERO, 2.8, c)
	if target != Vector2.INF:
		var p := mid + (target - at).rotated(facing + PI) * k
		p = p.clamp(edge.position, edge.end)
		draw_set_transform(p, 0, Vector2.ONE * u)
		draw_circle(Vector2.ZERO, 4.6, Color.WHITE)
		draw_circle(Vector2.ZERO, 3.2, Look.CORAL)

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
	_shapes(k)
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
