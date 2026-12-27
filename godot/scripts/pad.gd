class_name Pad
extends Control
## Touch controls: a stick on foot, a steering wheel and pedals in the car. Every finger is followed on its own.

const INK := Color("0b1c23")
const CORAL := Color("ff6b4a")

var mode := "none"            # none, foot, car
var touch := false            # draw the controls at all
var use_text := ""
var gun := "fists"
var armed_car := false
var fire := false
var aim := false
var stick := Vector2.ZERO
var run := false
var wheel := 0.0
var gas := false
var brake := false
var hand := false
var look := Vector2.ZERO      # how far a finger was dragged since the last read

signal use
signal pause
signal horn
signal swap
signal kick
signal jump

var rise := false
var sink := false
var beast := false            # no horn, no drift
var jumps := false            # there is so little weight that a jump is worth it

var _fingers := {}
var _stick_at := Vector2.ZERO
var _wheel_from := 0.0
var _font: Font

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_font = Look.title()

func clear() -> void:
	_fingers.clear()
	stick = Vector2.ZERO
	fire = false; aim = false
	run = false; gas = false; brake = false; hand = false; rise = false; sink = false
	wheel = 0
	queue_redraw()

func spots() -> Dictionary:
	var w := size.x
	var h := size.y
	var d := {"pause": [Vector2(w - 78, 58), 34.0]}
	if mode == "foot":
		d["fire"] = [Vector2(w - 140, h - 170), 84.0]
		d["run"] = [Vector2(w - 316, h - 112), 62.0]
		d["kick" if gun == "fists" else "aim"] = [Vector2(w - 300, h - 268), 54.0]
		d["swap"] = [Vector2(w - 134, h - 346), 56.0]
		if use_text != "":
			d["use"] = [Vector2(w - 470, h - 120), 62.0]
		if jumps: d["jump"] = [Vector2(w - 440, h - 262), 52.0]
	elif mode == "float":
		d["rise"] = [Vector2(w - 140, h - 280), 66.0]
		d["sink"] = [Vector2(w - 140, h - 130), 66.0]
		d["run"] = [Vector2(w - 296, h - 120), 58.0]
		if use_text != "": d["use"] = [Vector2(w - 300, h - 268), 62.0]
	elif mode == "air":
		d["gas"] = [Vector2(w - 128, h - 160), 86.0]
		d["brake"] = [Vector2(w - 308, h - 120), 72.0]
		d["use"] = [Vector2(w - 90, h - 330), 48.0]
		d["fire"] = [Vector2(w - 300, h - 290), 66.0]
	elif mode == "car":
		d["gas"] = [Vector2(w - 128, h - 160), 86.0]
		d["brake"] = [Vector2(w - 308, h - 120), 72.0]
		if not beast: d["hand"] = [Vector2(w - 268, h - 288), 52.0]
		d["use"] = [Vector2(w - 90, h - 330), 48.0]
		if not beast: d["horn"] = [Vector2(w - 420, h - 250), 44.0]
		if armed_car: d["fire"] = [Vector2(w - 400, h - 370), 50.0]
	return d

func _input(e: InputEvent) -> void:
	if mode == "none" or not is_visible_in_tree():
		return
	if e is InputEventScreenTouch:
		touch = true
		var p: Vector2 = e.position
		if e.pressed:
			var what := "look"
			var s := spots()
			for k: String in s:
				if p.distance_to(s[k][0]) < s[k][1] * 1.2:
					what = k
			if what == "look" and p.x < size.x * 0.42 and p.y > size.y * 0.3:
				what = "wheel" if mode == "car" else "stick"
				_stick_at = p
				_wheel_from = p.x - wheel * 95
			_fingers[e.index] = what
			match what:
				"use": use.emit()
				"pause": pause.emit()
				"horn": horn.emit()
				"swap": swap.emit()
				"kick": kick.emit()
				"jump": jump.emit()
			get_viewport().set_input_as_handled()
		else:
			var was: String = _fingers.get(e.index, "")
			_fingers.erase(e.index)
			if was == "stick": stick = Vector2.ZERO
			if was == "wheel": wheel = 0
		_read()
	elif e is InputEventScreenDrag:
		match _fingers.get(e.index, ""):
			"look", "fire", "aim": look += e.relative
			"stick": stick = ((e.position - _stick_at) / 80.0).limit_length(1.0)
			"wheel": wheel = clampf((e.position.x - _wheel_from) / 95.0, -1, 1)
		queue_redraw()
	elif e is InputEventMouseMotion and not touch and (Input.mouse_mode == Input.MOUSE_MODE_CAPTURED or e.button_mask != 0):
		look += e.relative

func _read() -> void:
	var v := _fingers.values()
	fire = v.has("fire"); aim = v.has("aim")
	run = v.has("run"); gas = v.has("gas"); brake = v.has("brake"); hand = v.has("hand")
	rise = v.has("rise"); sink = v.has("sink")
	queue_redraw()

func _button(p: Vector2, r: float, label: String, on: bool, main := false) -> void:
	draw_circle(p, r, Color.WHITE if on else (Color(CORAL, 0.92) if main else Color(INK, 0.62)))
	draw_arc(p, r - 2, 0, TAU, 48, Color(1, 1, 1, 0.75), 3, true)
	if label != "":
		var fs := int(r * 0.52) if label.length() < 6 else int(r * 0.42)
		var w := _font.get_string_size(label, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x
		draw_string(_font, p + Vector2(-w * 0.5, fs * 0.34), label, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, INK if on else Color.WHITE)

func _draw() -> void:
	if mode == "none":
		return
	var s := spots()
	var p: Vector2 = s["pause"][0]
	_button(p, s["pause"][1], "", false)
	for x: float in [-9.0, 3.0]:
		draw_rect(Rect2(p + Vector2(x, -11), Vector2(6, 22)), Color.WHITE)
	if not touch:
		return
	if mode != "car":
		var b := _stick_at if _fingers.values().has("stick") else Vector2(180, size.y - 170)
		draw_circle(b, 104, Color(INK, 0.35))
		draw_arc(b, 104, 0, TAU, 64, Color(1, 1, 1, 0.5), 3, true)
		draw_circle(b + stick * 80, 46, Color(1, 1, 1, 0.85))
	if mode == "air":
		for a: Array in [["Up", -84.0], ["Down", 104.0]]:
			var c := (_stick_at if _fingers.values().has("stick") else Vector2(180, size.y - 170)) + Vector2(0, a[1])
			var tw := _font.get_string_size(a[0], HORIZONTAL_ALIGNMENT_LEFT, -1, 24).x
			draw_string(_font, c - Vector2(tw * 0.5, 0), a[0], HORIZONTAL_ALIGNMENT_LEFT, -1, 24, Color(1, 1, 1, 0.8))
		_button(s["gas"][0], s["gas"][1], "Gas", gas, true)
		_button(s["brake"][0], s["brake"][1], "Brake", brake)
		_button(s["fire"][0], s["fire"][1], "Fire", fire)
		_button(s["use"][0], s["use"][1], "Out", false)
	elif mode == "float":
		_button(s["rise"][0], s["rise"][1], "Up", rise, true)
		_button(s["sink"][0], s["sink"][1], "Down", sink, true)
		_button(s["run"][0], s["run"][1], "Faster", run)
		if use_text != "": _button(s["use"][0], s["use"][1], use_text, false, true)
	elif mode == "foot":
		if jumps: _button(s["jump"][0], s["jump"][1], "Jump", false)
		_button(s["fire"][0], s["fire"][1], "Punch" if gun == "fists" else "Fire", fire, true)
		_button(s["run"][0], s["run"][1], "Run", run)
		if gun == "fists": _button(s["kick"][0], s["kick"][1], "Kick", false)
		else: _button(s["aim"][0], s["aim"][1], "Aim", aim)
		_button(s["swap"][0], s["swap"][1], Combat.GUNS[gun]["name"], false)
		if use_text != "": _button(s["use"][0], s["use"][1], use_text, false, true)
	else:
		var c := Vector2(196, size.y - 178)
		draw_set_transform(c, wheel * 1.9)
		draw_circle(Vector2.ZERO, 128, Color(INK, 0.22))
		draw_arc(Vector2.ZERO, 122, 0, TAU, 72, Color("0a0c0e"), 28, true)
		draw_arc(Vector2.ZERO, 128, 0, TAU, 72, Color(1, 1, 1, 0.16), 4, true)
		for a: Array in [[2.7, 3.55], [-0.41, 0.41]]:
			draw_arc(Vector2.ZERO, 122, a[0], a[1], 20, Color("2b3238"), 24, true)
		draw_arc(Vector2.ZERO, 122, -PI / 2 - 0.07, -PI / 2 + 0.07, 6, CORAL, 28, true)
		for a: float in [0.12, PI - 0.12, PI / 2]:
			var d := Vector2.from_angle(a)
			draw_line(d * 34, d * 112, Color("161b1f"), 30, true)
			draw_line(d * 44, d * 106, Color("3a434a"), 10, true)
		draw_circle(Vector2.ZERO, 44, Color("12171b"))
		draw_arc(Vector2.ZERO, 42, 0, TAU, 40, Color(1, 1, 1, 0.28), 2, true)
		draw_set_transform(Vector2.ZERO)
		_button(s["gas"][0], s["gas"][1], "Gas", gas, true)
		_button(s["brake"][0], s["brake"][1], "Brake", brake)
		if not beast: _button(s["hand"][0], s["hand"][1], "Drift", hand)
		_button(s["use"][0], s["use"][1], "Out", false)
		if not beast: _button(s["horn"][0], s["horn"][1], "Horn", false)
		if armed_car: _button(s["fire"][0], s["fire"][1], "Fire", fire)
