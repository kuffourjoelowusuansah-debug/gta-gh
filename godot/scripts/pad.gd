class_name Pad
extends Control
## Touch controls, laid out like the ones of the web game: a stick on foot, a steering wheel, handlebars or a yoke
## when you ride, and round buttons and pedals under the right thumb. Every finger is followed on its own.

const DARK := Color(0.047, 0.11, 0.141, 0.66)

signal use
signal pause
signal horn
signal swap
signal kick
signal jump
signal map
signal camera
signal radio
signal lights
signal pilot(what: String)
signal lock
signal mute
signal lesson

var ui: GameUi
var mode := "none"            # none, foot, car, air, float
var touch := false            # draw the controls at all
var use_text := ""
var use_icon := "hand"
var gun := "fists"
var ammo := ""
var rest := 0
var armed_car := false
var fire := false
var aim := false
var stick := Vector2.ZERO
var run := false
var wheel := 0.0
var gas := false
var brake := false
var hand := false
var rise := false
var sink := false
var look := Vector2.ZERO      # how far a finger was dragged since the last read
var beast := false            # no horn, no drift
var hold := "wheel"           # wheel, bars or yoke
var siren := 0                # 0 no siren in this car, 1 off, 2 on
var lit := false
var auto := ""                # what the pilot does for you: "auto", "land"
var kmh := 0.0
var afloat := false
var stereo := false           # you sit in something with a radio
var swim := false
var locked := false

var _fingers := {}
var _stick_at := Vector2.ZERO
var _wheel_from := 0.0
var _turn := 0.0
var _all: Array = []          # [name, rect, shape, icon, words]
var _pics := {}

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS

func clear() -> void:
	_fingers.clear()
	stick = Vector2.ZERO
	fire = false; aim = false
	run = false; gas = false; brake = false; hand = false; rise = false; sink = false
	wheel = 0
	queue_redraw()

var _was := []
## Drawn anew only when something on it has changed.
func fresh() -> void:
	var now := [mode, touch, use_text, use_icon, gun, ammo, armed_car, beast, hold, siren, lit, auto, afloat, stereo, swim, _fingers.size(), size, Look.u, roundi(kmh) if hold == "bars" else 0, ui.settings["sound"], ui.settings["size"], ui.settings["arrows"], stick, wheel, ui.safe]
	if now == _was and absf(_turn - wheel) < 0.004: return
	_was = now
	queue_redraw()

func _k() -> float: return Look.u * float(ui.settings["size"])
func _left() -> float: return maxf(Look.px(14), ui.safe)
func _arrows() -> bool: return ui.settings["arrows"] > 0
func home() -> Vector2: return Vector2(_left() + 62 * _k(), size.y - Look.px(14) - 62 * _k())

func bar_width() -> float: return maxf(Look.px(8), ui.safe) + _bar().size() * Look.px(46) - Look.px(6)

func _bar() -> Array:
	var l := ["pause", "map", "camera"]
	if stereo and mode in ["car", "air"]: l.append("radio")
	if not touch: l.append_array(["mute", "lesson"])
	return l

## Everything you can touch now, from the corners inwards.
func _plan() -> Array:
	var l: Array = []
	var x := size.x - maxf(Look.px(8), ui.safe)
	for n: String in _bar():
		l.append([n, Rect2(x - Look.px(40), Look.px(8), Look.px(40), Look.px(40)), "square", n, ""])
		x -= Look.px(46)
	if not touch or mode == "none": return l
	var k := _k()
	var r := size.x - _left()
	var b := size.y - Look.px(14)
	var put := func(n: String, right: float, low: float, w: float, h: float, shape: String, icon: String, words: String) -> void:
		l.append([n, Rect2(r - (right + w) * k, b - (low + h) * k, w * k, h * k), shape, icon, words])
	if mode == "foot":
		put.call("fire", 0, 0, 86, 86, "main", "fist" if gun == "fists" else ("bomb" if gun == "bomb" else "aim"), "Punch" if gun == "fists" else ("Throw" if gun == "bomb" else "Fire"))
		put.call("kick", 12, 96, 62, 62, "round", "kick", "Kick")
		put.call("jump", 96, 0, 66, 66, "round", "jump", "Jump")
		put.call("run", 172, 0, 62, 62, "round", "run", "Swim" if swim else "Run")
		var w := 64.0 if gun == "fists" else 110.0
		put.call("swap", 0, 168, w, 48, "weapon", "fist" if gun == "fists" else gun, ammo if gun != "fists" else "")
		if use_text != "":
			var ww := 48.0 + Look.text(800).get_string_size(use_text, HORIZONTAL_ALIGNMENT_LEFT, -1, 60).x / 60.0 * 16.0
			put.call("use", w + 8, 168, ww, 48, "act", use_icon, use_text)
	elif mode == "float":
		put.call("rise", 0, 78, 72, 68, "round", "up", "Up")
		put.call("sink", 0, 0, 72, 68, "round", "down", "Down")
		put.call("run", 84, 0, 62, 62, "round", "run", "Faster")
		if use_text != "":
			var ww := 48.0 + Look.text(800).get_string_size(use_text, HORIZONTAL_ALIGNMENT_LEFT, -1, 60).x / 60.0 * 16.0
			put.call("use", 0, 168, ww, 48, "act", use_icon, use_text)
	else:
		var air := mode == "air"
		put.call("gas", 0, 0, 72, 112, "gas", "", "Gas")
		put.call("brake", 84, 0, 78, 74, "pedal", "", "Brake")
		var x2 := 174.0
		if armed_car or air:
			put.call("fire", x2, 0, 70, 70, "main", "aim", "Fire")
			x2 += 82
		if air:
			put.call("sink", x2, 0, 60, 46, "box", "down", "Down")
			put.call("rise", x2, 54, 60, 46, "box", "up", "Up")
		elif not beast and not afloat: put.call("hand", x2, 0, 62, 62, "round", "P", "Drift")
		var top: Array = [["use", "exit", "Jump" if use_text == "Jump" else "Exit"]]
		if air:
			var row: Array = [["lights", "lights", "Lights"], ["land", "", "Land"], ["hold", "", "Hold"], ["auto", "", "Auto"]]
			for i in 4: put.call(row[i][0], i * 66, 180, 58, 50, "box", row[i][1], row[i][2])
		elif not beast:
			top.append(["lights", "lights", "Lights"] if siren == 0 else ["siren", "siren", "Siren"])
			top.append(["horn", "horn", "Horn"])
		var x3 := 0.0
		for t: Array in top:
			put.call(t[0], x3, 122, 58, 50, "box", t[1], t[2])
			x3 += 66
		if _arrows() :
			l.append(["left", Rect2(_left(), b - 80 * k, 70 * k, 80 * k), "box", "back", ""])
			l.append(["right", Rect2(_left() + 76 * k, b - 80 * k, 70 * k, 80 * k), "box", "next", ""])
	return l

## Where each button is: name to [middle, radius].
func spots() -> Dictionary:
	var d := {}
	for a: Array in _plan(): d[a[0]] = [(a[1] as Rect2).get_center(), minf(a[1].size.x, a[1].size.y) * 0.5]
	return d

func _input(e: InputEvent) -> void:
	if mode == "none" or not is_visible_in_tree(): return
	if e is InputEventScreenTouch:
		touch = ui.settings["with"] != 2.0
		var p: Vector2 = e.position
		if e.pressed:
			var what := "look"
			var near := Look.u * 9.0
			for a: Array in _plan():
				var r: Rect2 = a[1]
				var d := maxf(maxf(r.position.x - p.x, p.x - r.end.x), maxf(r.position.y - p.y, p.y - r.end.y))
				if d < near:
					near = d
					what = a[0]
			if what == "look" and p.x < size.x * 0.4 and p.y > size.y * 0.42:
				if mode in ["car", "air"]:
					if not _arrows():
						what = "wheel"
						_wheel_from = p.x - wheel * 37.0 * Look.u
				else:
					what = "stick"
					_stick_at = home() if p.distance_to(home()) < 74 * _k() else p
					stick = ((p - _stick_at) / (40.0 * _k())).limit_length(1.0)
			_fingers[e.index] = what
			match what:
				"use": use.emit()
				"pause": pause.emit()
				"map": map.emit()
				"camera": camera.emit()
				"radio": radio.emit()
				"lights": lights.emit()
				"horn", "siren": horn.emit()
				"swap": swap.emit()
				"kick": kick.emit()
				"jump": jump.emit()
				"auto", "land", "hold": pilot.emit(what)
				"lock": lock.emit()
				"mute": mute.emit()
				"lesson": lesson.emit()
			get_viewport().set_input_as_handled()
		else:
			var was: String = _fingers.get(e.index, "")
			_fingers.erase(e.index)
			if was == "stick": stick = Vector2.ZERO
			if was in ["wheel", "left", "right"]: wheel = 0
		_read()
	elif e is InputEventScreenDrag:
		match _fingers.get(e.index, ""):
			"look", "fire", "aim": look += e.relative * float(ui.settings["look"])
			"stick": stick = ((e.position - _stick_at) / (40.0 * _k())).limit_length(1.0)
			"wheel": wheel = clampf((e.position.x - _wheel_from) / (37.0 * Look.u), -1, 1)
		queue_redraw()
	elif e is InputEventMouseMotion and not touch and (Input.mouse_mode == Input.MOUSE_MODE_CAPTURED or e.button_mask != 0):
		look += e.relative * float(ui.settings["look"])

func _read() -> void:
	var v := _fingers.values()
	fire = v.has("fire"); aim = false
	run = v.has("run"); gas = v.has("gas"); brake = v.has("brake"); hand = v.has("hand")
	rise = v.has("rise"); sink = v.has("sink")
	if v.has("left") or v.has("right"): wheel = float(v.has("right")) - float(v.has("left"))
	queue_redraw()

func _pic(n: String) -> Texture2D:
	if not _pics.has(n): _pics[n] = Look.icon(n)
	return _pics[n]

func _icon(n: String, c: Vector2, tall: float, col: Color) -> void:
	if n == "": return
	if n == "P":
		draw_arc(c, tall * 0.5, 0, TAU, 32, col, tall * 0.1, true)
		_words("P", c, tall * 0.62, col)
		return
	var t := _pic(n)
	var w := tall * t.get_width() / t.get_height()
	draw_texture_rect(t, Rect2(c - Vector2(w, tall) * 0.5, Vector2(w, tall)), false, col)

func _words(t: String, c: Vector2, fs: float, col: Color, f: Font = Look.text(800)) -> void:
	var w := f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, int(fs)).x
	draw_string(f, c + Vector2(-w * 0.5, fs * 0.36), t, HORIZONTAL_ALIGNMENT_LEFT, -1, int(fs), col)

func _draw() -> void:
	var k := _k()
	var v := _fingers.values()
	for a: Array in _plan():
		var n: String = a[0]
		var r: Rect2 = a[1]
		var c := r.get_center()
		var down := v.has(n)
		var on: bool = n == "siren" and siren == 2 or n == "lights" and lit or n == auto and n != "" or n == "lock" and locked or n == "mute" and ui.settings["sound"] <= 0
		var ink := Color.WHITE
		var fill := DARK
		match a[2]:
			"square":
				draw_style_box(Look.box(Look.PAPER if down else (Look.YELLOW if on else Color(Look.NIGHT, 0.75)), 8), r)
				_icon(n, c, r.size.y * 0.5, Look.INK if down or on else Color.WHITE)
				continue
			"act":
				draw_style_box(Look.box(Look.YELLOW if down else Look.PAPER, 9), r)
				_icon(a[3], Vector2(r.position.x + 24 * k, c.y), 20 * k, Look.INK)
				var fs := int(16 * k)
				draw_string(Look.text(800), Vector2(r.position.x + 39 * k, c.y + fs * 0.37), a[4], HORIZONTAL_ALIGNMENT_LEFT, -1, fs, Look.INK)
				continue
			"main", "gas": fill = Look.CORAL
		if down or on:
			fill = Look.PAPER if down else Look.YELLOW
			ink = Look.INK
		elif a[2] in ["main", "gas"]: ink = Look.INK
		var edge := Color.WHITE if down or a[2] in ["main", "gas"] else (Look.INK if on else Color(1, 1, 1, 0.55))
		var st := StyleBoxFlat.new()
		st.bg_color = fill
		st.set_border_width_all(maxi(2, roundi(2 * Look.u * 0.8)))
		st.border_color = edge
		st.set_corner_radius_all(int(r.size.y * 0.5) if a[2] in ["round", "main"] else int(10 * k))
		st.anti_aliasing_size = 1.0
		draw_style_box(st, r)
		match a[2]:
			"gas", "pedal":
				var y := r.position.y + 11 * k
				while y < r.end.y - 5 * k:       # ribs, as on a rubber pedal
					draw_rect(Rect2(r.position.x + 2 * k, y, r.size.x - 4 * k, 3 * k), Color(1, 1, 1, 0.16))
					y += 12 * k
				_words(a[4], c, (18 if a[2] == "gas" else 15) * k, ink)
			"weapon":
				if a[4] == "": _icon(a[3], c, 23 * k, ink)
				else:
					_icon(a[3], Vector2(r.position.x + 32 * k, c.y), 19 * k, ink)
					_words(a[4], Vector2(r.end.x - 24 * k, c.y), 25 * k, ink, Look.title())
			_:
				var big := 34.0 if n == "fire" and mode == "foot" else (27.0 if n == "fire" else 22.0)
				if a[4] == "": _icon(a[3], c, 30 * k, ink)
				elif a[3] == "": _words(a[4], c, 14 * k, ink)
				else:
					_icon(a[3], c - Vector2(0, 8 * k), big * k, ink)
					_words(a[4], c + Vector2(0, (big * 0.5 + 3) * k), (14 if n == "fire" else 12) * k, ink)
	if not touch or mode == "none": return
	if mode in ["foot", "float"]:
		var b := _stick_at if v.has("stick") else home()
		draw_circle(b, 61 * k, Color(Look.NIGHT, 0.45), true, -1, true)
		draw_arc(b, 60.5 * k, 0, TAU, 72, Color(1, 1, 1, 0.6), 3 * k, true)
		for q in 4:
			draw_set_transform(b, q * PI / 2)
			draw_colored_polygon(PackedVector2Array([Vector2(0, -53 * k), Vector2(7.5 * k, -43 * k), Vector2(-7.5 * k, -43 * k)]), Color(1, 1, 1, 0.7))
		draw_set_transform(Vector2.ZERO)
		draw_circle(b + stick * 34 * k + Vector2(0, 2 * k), 27 * k, Color(0.02, 0.05, 0.07, 0.4), true, -1, true)
		draw_circle(b + stick * 34 * k, 26 * k, Look.PAPER, true, -1, true)
	elif not _arrows():
		var side := 128 * k * 1.17
		var c := Vector2(_left() + 64 * k, size.y - Look.px(14) - 64 * k)
		_turn = lerpf(_turn, wheel, 0.4)
		draw_circle(c, 70 * k, Color(0.024, 0.055, 0.075, 0.26), true, -1, true)
		draw_set_transform(c, _turn * {"wheel": 1.9, "bars": 0.6, "yoke": 1.15}[hold], Vector2(1, 0.95))
		if not _pics.has(hold): _pics[hold] = load("res://ui/pics/hold_%s.png" % hold)
		draw_texture_rect(_pics[hold], Rect2(-side * 0.5, -side * 0.5, side, side), false)
		if hold == "bars":
			var at := Vector2(0, -0.055 * side)
			draw_set_transform_matrix(Transform2D(_turn * 0.6, Vector2(1, 0.95), 0, c))
			var d := Vector2.UP.rotated(-2.35 + clampf(kmh / 180.0, 0, 1) * 4.7)
			draw_line(at, at + d * side * 0.062, Look.CORAL, 2 * k, true)
			draw_circle(at, 2.4 * k, Look.INK)
		draw_set_transform(Vector2.ZERO)
