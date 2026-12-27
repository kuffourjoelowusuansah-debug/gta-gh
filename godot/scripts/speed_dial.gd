class_name SpeedDial
extends Control
## A round dial, 0 to 260, with the state of the car below it.

var kmh := 0.0
var whole := 1.0
var words := ""

func _ready() -> void:
	custom_minimum_size = Vector2(Look.px(172), Look.px(168))
	mouse_filter = MOUSE_FILTER_IGNORE

func put(v: float, w: float, t: String) -> void:
	kmh = lerpf(kmh, v, 0.3)
	whole = w
	words = t
	queue_redraw()

func _draw() -> void:
	var u := Look.u
	var c := Vector2(size.x * 0.5, 80 * u)
	var r := 76 * u
	draw_circle(c, r, Color(Look.INK, 0.82), true, -1, true)
	draw_arc(c, r, 0, TAU, 80, Color(1, 1, 1, 0.85), 2 * u, true)
	var a0 := PI * 0.75
	var f := Look.title()
	for i in 27:
		var a := a0 + i / 26.0 * PI * 1.5
		var d := Vector2.from_angle(a)
		var big := i % 4 == 0
		draw_line(c + d * (r - 5 * u), c + d * (r - (14 if big else 9) * u), Color(1, 1, 1, 0.9 if big else 0.45), (1.8 if big else 1.0) * u, true)
		if big:
			var t := str(i * 10)
			var fs := Look.px(12)
			draw_string(f, c + d * (r - 24 * u) + Vector2(-f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x * 0.5, fs * 0.36), t, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, Look.MIST)
	var n := Vector2.from_angle(a0 + clampf(kmh / 260.0, 0, 1) * PI * 1.5)
	draw_line(c - n * 9 * u, c + n * (r - 15 * u), Look.CORAL, 3 * u, true)
	draw_circle(c, 6 * u, Look.PAPER, true, -1, true)
	var s := str(roundi(kmh))
	var fs := Look.px(34)
	draw_string(f, c + Vector2(-f.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x * 0.5, 48 * u), s, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, Look.PAPER)
	draw_string(Look.text(700), c + Vector2(-13 * u, 61 * u), "km/h", HORIZONTAL_ALIGNMENT_LEFT, -1, Look.px(10.5), Look.MIST)
	draw_style_box(Look.box(Color(Look.INK, 0.8), 3), Rect2(c.x - 50 * u, r * 2 + 9 * u, 100 * u, 7 * u))
	draw_style_box(Look.box(Color("4fb878") if whole > 0.45 else Look.CORAL, 3), Rect2(c.x - 50 * u, r * 2 + 9 * u, 100 * u * clampf(whole, 0.02, 1), 7 * u))
