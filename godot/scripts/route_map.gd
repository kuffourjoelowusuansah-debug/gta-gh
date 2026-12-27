class_name RouteMap
extends Control
## The whole Earth with our eight places, and the line from one to another.

var from := ""
var to := ""
var share := -1.0            # where the aeroplane is, or -1
var names := true
var seen := {}
var light := Color("f5c518")
var _tex: Texture2D

func _ready() -> void:
	_tex = load("res://ui/world.png")
	mouse_filter = MOUSE_FILTER_IGNORE
	clip_contents = true

func point(c: Vector2) -> Vector2:                      # degrees east and north
	return Vector2((c.x + 180) / 360 * size.x, (80.0 - c.y) / 137.0 * size.y)

func _arc(a: Vector2, b: Vector2) -> PackedVector2Array:       # the shortest way round the globe
	var v := func(c: Vector2) -> Vector3:
		var x := deg_to_rad(c.x); var y := deg_to_rad(c.y)
		return Vector3(cos(y) * cos(x), sin(y), cos(y) * sin(x))
	var p: Vector3 = v.call(a)
	var q: Vector3 = v.call(b)
	var out := PackedVector2Array()
	for i in 65:
		var r := p.slerp(q, i / 64.0)
		out.append(Vector2(rad_to_deg(atan2(r.z, r.x)), rad_to_deg(asin(clampf(r.y, -1, 1)))))
	return out

func _draw() -> void:
	# the picture reaches from pole to pole; the ice at both ends is left out
	draw_texture_rect_region(_tex, Rect2(Vector2.ZERO, size), Rect2(0, 10.0 / 180 * _tex.get_height(), _tex.get_width(), 137.0 / 180 * _tex.get_height()))
	if from != "" and to != "" and from != to:
		var l := _arc(Places.about(from)["at"], Places.about(to)["at"])
		for i in 64:
			if absf(l[i].x - l[i + 1].x) > 180: continue
			var gone := share >= 0 and i / 64.0 < share
			draw_line(point(l[i]), point(l[i + 1]), Color.WHITE if gone else light, 4.0 if gone or share < 0 else 2.5, true)
		if share >= 0:
			var i := clampi(int(share * 64), 0, 63)
			var a := point(l[i])
			var b := point(l[i + 1])
			var g := (b - a).angle()
			if absf(l[i].x - l[i + 1].x) > 180: g = 0
			draw_set_transform(a.lerp(b, share * 64 - i) if absf(l[i].x - l[i + 1].x) < 180 else a, g)
			draw_colored_polygon(PackedVector2Array([Vector2(14, 0), Vector2(5, 2.2), Vector2(1, 12), Vector2(-3, 12), Vector2(-1.5, 2.4), Vector2(-8, 2), Vector2(-11, 5), Vector2(-13, 5), Vector2(-11.5, 0), Vector2(-13, -5), Vector2(-11, -5), Vector2(-8, -2), Vector2(-1.5, -2.4), Vector2(-3, -12), Vector2(1, -12), Vector2(5, -2.2)]), Color.WHITE)
			draw_set_transform(Vector2.ZERO)
	var f := Look.title()
	var l2: Array = Places.ORDER.duplicate()
	for k: String in [from, to]:
		if k != "" and not k in l2: l2.append(k)
	for k: String in l2:
		var p := point(Places.about(k)["at"])
		var on := k == from or k == to
		draw_circle(p, 8 if on else 6, Color("0b1c23"), true, -1, true)
		draw_circle(p, 5.5 if on else 3.8, light if on else Color.WHITE, true, -1, true)
		if names:
			var t := Places.label(k)
			var w := f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, 24).x
			var o := Vector2(12, 8) if p.x + w + 16 < size.x else Vector2(-w - 12, 8)
			if k == "london": o = Vector2(-w * 0.5 - 14, -12)
			if k == "paris": o = Vector2(12, 14)
			draw_string_outline(f, p + o, t, HORIZONTAL_ALIGNMENT_LEFT, -1, 24, 7, Color("0b1c23"))
			draw_string(f, p + o, t, HORIZONTAL_ALIGNMENT_LEFT, -1, 24, Color.WHITE)
