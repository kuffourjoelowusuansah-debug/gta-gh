class_name GameUi
extends CanvasLayer
## Every screen: loading, title, playing, pause, passed and failed.

signal play
signal resume
signal retry
signal restart
signal to_title
signal setting(key: String, value: float)

var pad: Pad
var settings := {"steering": 1.0, "volume": 1.0, "music": 1.0, "fps": 0.0}

var _root: Control
var _hud: Control
var _menu: Control
var _black: ColorRect
var _black_text: Label
var _sign: PanelContainer
var _sign_text: Label
var _sign_dist: Label
var _arrow: SignArrow
var _map: MiniMap
var _speed: Label
var _clock: PanelContainer
var _clock_text: Label
var _talk: PanelContainer
var _talk_name: Label
var _talk_text: Label
var _talk_pic: TextureRect
var _fps: Label
var _lines: Array = []
var _talk_left := 0.0

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_root = Control.new()
	_root.set_anchors_preset(Control.PRESET_FULL_RECT)
	_root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_root)
	_make_hud()
	_menu = Control.new()
	_menu.set_anchors_preset(Control.PRESET_FULL_RECT)
	_menu.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(_menu)
	_black = ColorRect.new()
	_black.color = Look.NIGHT
	_black.set_anchors_preset(Control.PRESET_FULL_RECT)
	_root.add_child(_black)
	var box := VBoxContainer.new()
	box.set_anchors_preset(Control.PRESET_CENTER)
	box.grow_horizontal = Control.GROW_DIRECTION_BOTH
	box.grow_vertical = Control.GROW_DIRECTION_BOTH
	_black.add_child(box)
	var logo := TextureRect.new()
	logo.texture = load("res://ui/logo.png")
	logo.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	logo.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	logo.custom_minimum_size = Vector2(300, 220)
	box.add_child(logo)
	_black_text = Look.label("Building the street", 30, true)
	_black_text.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	box.add_child(_black_text)

func loading(t: String) -> void:
	_black_text.text = t

func fade(to_black: bool, secs := 0.4) -> void:
	_black.get_child(0).visible = false
	if to_black:
		_black.visible = true
	var t := create_tween()
	t.tween_property(_black, "modulate:a", 1.0 if to_black else 0.0, secs)
	await t.finished
	_black.visible = to_black

# ------------------------------------------------------------ while playing
func _make_hud() -> void:
	_hud = Control.new()
	_hud.set_anchors_preset(Control.PRESET_FULL_RECT)
	_hud.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(_hud)
	pad = Pad.new()
	_hud.add_child(pad)

	_sign = PanelContainer.new()
	_sign.add_theme_stylebox_override("panel", Look.board(Look.GREEN, 14, 16, Color.WHITE))
	_sign.position = Vector2(46, 28)
	_hud.add_child(_sign)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 16)
	_sign.add_child(row)
	_arrow = SignArrow.new()
	row.add_child(_arrow)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", -4)
	row.add_child(col)
	_sign_text = Look.label("", 34, true)
	_sign_dist = Look.label("", 21)
	col.add_child(_sign_text)
	col.add_child(_sign_dist)

	var frame := PanelContainer.new()
	var st := Look.board(Color.WHITE, 14, 4)
	st.set_content_margin_all(4)
	frame.add_theme_stylebox_override("panel", st)
	frame.position = Vector2(46, 142)
	_hud.add_child(frame)
	_map = MiniMap.new()
	frame.add_child(_map)

	_clock = PanelContainer.new()
	_clock.add_theme_stylebox_override("panel", Look.board(Color(Look.NIGHT, 0.85), 14, 20))
	_clock.set_anchors_preset(Control.PRESET_CENTER_TOP)
	_clock.grow_horizontal = Control.GROW_DIRECTION_BOTH
	_clock.offset_top = 26
	_hud.add_child(_clock)
	_clock_text = Look.label("1:00", 50, true)
	_clock_text.custom_minimum_size.x = 96
	_clock_text.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_clock.add_child(_clock_text)

	_speed = Look.label("", 52, true)
	_speed.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	_speed.grow_horizontal = Control.GROW_DIRECTION_BOTH
	_speed.grow_vertical = Control.GROW_DIRECTION_BEGIN
	_speed.offset_bottom = -20
	_speed.add_theme_color_override("font_outline_color", Color(Look.NIGHT, 0.7))
	_speed.add_theme_constant_override("outline_size", 10)
	_hud.add_child(_speed)

	_talk = PanelContainer.new()
	_talk.add_theme_stylebox_override("panel", Look.board(Color(Look.NIGHT, 0.9), 14, 16))
	_talk.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_talk.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	var low := VBoxContainer.new()
	low.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	low.offset_bottom = -18
	low.alignment = BoxContainer.ALIGNMENT_END
	low.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_hud.add_child(low)
	low.add_child(_talk)
	var r2 := HBoxContainer.new()
	r2.add_theme_constant_override("separation", 18)
	_talk.add_child(r2)
	_talk_pic = TextureRect.new()
	_talk_pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_talk_pic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	_talk_pic.custom_minimum_size = Vector2(92, 92)
	r2.add_child(_talk_pic)
	var c2 := VBoxContainer.new()
	c2.add_theme_constant_override("separation", 0)
	r2.add_child(c2)
	_talk_name = Look.label("", 26, true, Look.SAND)
	_talk_text = Look.label("", 23)
	_talk_text.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_talk_text.custom_minimum_size = Vector2(400, 60)
	c2.add_child(_talk_name)
	c2.add_child(_talk_text)

	_fps = Look.label("", 20)
	_fps.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	_fps.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	_fps.offset_right = -130
	_fps.offset_top = 44
	_hud.add_child(_fps)
	_hud.visible = false
	_talk.visible = false
	_clock.visible = false

func show_hud(on: bool) -> void:
	_hud.visible = on

func guide(t: String, metres: float, turn: float) -> void:
	_sign.visible = t != ""
	if _sign_text.text != t:
		_sign_text.text = t
		_sign.reset_size()
	_sign_dist.text = "%d m" % (roundi(metres / 5.0) * 5) if metres > 8 else "Here"
	_arrow.angle = lerp_angle(_arrow.angle, turn, 0.2)
	_arrow.queue_redraw()

func map(at: Vector2, facing: float, route: PackedVector2Array, target: Vector2) -> void:
	_map.at = at; _map.facing = facing; _map.route = route; _map.target = target
	_map.queue_redraw()

func speed(kmh: float, on: bool) -> void:
	_speed.visible = on and not _talk.visible
	_speed.text = "%d km/h" % absf(kmh)

func clock(left: float) -> void:
	_clock.visible = left >= 0
	if left >= 0:
		var s := ceili(left)
		_clock_text.text = "%d:%02d" % [s / 60, s % 60]
		_clock_text.add_theme_color_override("font_color", Look.CORAL if left < 15 else Color.WHITE)

## Queues lines: [who, words]
func say(lines: Array, now := false) -> void:
	if now:
		_lines.clear()
		_talk_left = 0
	_lines.append_array(lines)

func quiet() -> void:
	_lines.clear()
	_talk_left = 0
	_talk.visible = false

func talking() -> bool:
	return _talk_left > 0 or not _lines.is_empty()

func _process(dt: float) -> void:
	_fps.visible = settings["fps"] > 0
	_fps.text = "%d fps" % Engine.get_frames_per_second()
	if get_tree().paused:
		return
	if _talk_left > 0:
		_talk_left -= dt
		if _talk_left <= 0:
			_talk.visible = false
	elif not _lines.is_empty():
		var l: Array = _lines.pop_front()
		var pics := {"Kwame": "kwame", "Kojo": "kojo", "Dr. Owusu": "owusu"}
		_talk_name.text = l[0]
		_talk_text.text = l[1]
		_talk_pic.visible = pics.has(l[0])
		if pics.has(l[0]):
			_talk_pic.texture = load("res://ui/%s.webp" % pics[l[0]])
		_talk.reset_size()
		_talk.visible = true
		_talk_left = 1.6 + String(l[1]).length() * 0.045

# ------------------------------------------------------------ menus
func _clear() -> void:
	for c in _menu.get_children():
		c.queue_free()

func close() -> void:
	_clear()

func _side(shade_all := false) -> VBoxContainer:
	_clear()
	if shade_all:
		var d := ColorRect.new()
		d.color = Color(Look.NIGHT, 0.45)
		d.set_anchors_preset(Control.PRESET_FULL_RECT)
		_menu.add_child(d)
	var p := PanelContainer.new()
	var st := Look.board(Look.NIGHT, 0, 60)
	st.content_margin_top = 36
	st.content_margin_bottom = 30
	p.add_theme_stylebox_override("panel", st)
	p.set_anchors_preset(Control.PRESET_LEFT_WIDE)
	p.custom_minimum_size.x = 480
	_menu.add_child(p)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 14)
	p.add_child(v)
	return v

func _add_button(v: Control, t: String, f: Callable, main := false) -> Button:
	var b := Look.button(t, main)
	b.pressed.connect(f)
	v.add_child(b)
	return b

func title() -> void:
	show_hud(false)
	var v := _side()
	var logo := TextureRect.new()
	logo.texture = load("res://ui/logo.png")
	logo.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	logo.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	logo.custom_minimum_size = Vector2(340, 190)
	v.add_child(logo)
	var s := PanelContainer.new()
	s.add_theme_stylebox_override("panel", Look.board(Look.GREEN, 14, 20, Color.WHITE))
	var c := VBoxContainer.new()
	c.add_theme_constant_override("separation", -2)
	c.add_child(Look.label("The missing driver", 36, true))
	c.add_child(Look.label("One street, one car, one job", 20))
	s.add_child(c)
	v.add_child(s)
	_add_button(v, "Play", func() -> void: play.emit(), true)
	_add_button(v, "Settings", func() -> void: _settings(title))
	_add_button(v, "Credits", _credits)

func paused() -> void:
	var v := _side(true)
	v.add_child(Look.label("Paused", 62, true))
	_add_button(v, "Keep playing", func() -> void: resume.emit(), true)
	_add_button(v, "Try this part again", func() -> void: retry.emit())
	_add_button(v, "Settings", func() -> void: _settings(paused))
	_add_button(v, "Main menu", func() -> void: to_title.emit())
	if not pad.touch:
		v.add_child(Look.label("W A S D to walk and drive, Shift to run\nE to get in or out, Space to drift, H for the horn\nHold the mouse button and move it to look round", 16, false, Look.SAND))

func failed(why: String) -> void:
	show_hud(false)
	var v := _side(true)
	v.add_child(Look.label("Too late", 62, true))
	var l := Look.label(why, 23)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.custom_minimum_size = Vector2(340, 90)
	v.add_child(l)
	_add_button(v, "Try this part again", func() -> void: retry.emit(), true)
	_add_button(v, "Main menu", func() -> void: to_title.emit())

func passed(medal: String, rows: Array) -> void:
	show_hud(false)
	var v := _side(true)
	v.add_child(Look.label("Mission passed", 62, true))
	var s := PanelContainer.new()
	var mc: Color = {"Gold": Color("d9a21b"), "Silver": Color("8d9aa0"), "Bronze": Color("a9683a")}[medal]
	s.add_theme_stylebox_override("panel", Look.board(mc, 14, 20, Color.WHITE))
	s.add_child(Look.label(medal, 38, true))
	v.add_child(s)
	for r: Array in rows:
		var h := HBoxContainer.new()
		var a := Look.label(r[0], 23, false, Look.SAND)
		a.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		h.add_child(a)
		h.add_child(Look.label(r[1], 23))
		v.add_child(h)
	_add_button(v, "Play again", func() -> void: restart.emit(), true)
	_add_button(v, "Drive around", func() -> void: resume.emit())
	_add_button(v, "Main menu", func() -> void: to_title.emit())

func _settings(back: Callable) -> void:
	var v := _side(true)
	v.add_child(Look.label("Settings", 54, true))
	for r: Array in [["steering", "Steering sensitivity", 0.5, 2.0], ["volume", "Sound", 0.0, 1.0], ["music", "Music", 0.0, 1.0]]:
		var h := HBoxContainer.new()
		var a := Look.label(r[1], 23)
		a.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var n := Look.label("%d%%" % roundi(settings[r[0]] * 100), 23, false, Look.SAND)
		h.add_child(a)
		h.add_child(n)
		v.add_child(h)
		var sl := HSlider.new()
		sl.min_value = r[2]
		sl.max_value = r[3]
		sl.step = 0.05
		sl.value = settings[r[0]]
		sl.custom_minimum_size = Vector2(340, 40)
		var key: String = r[0]
		sl.value_changed.connect(func(x: float) -> void:
			n.text = "%d%%" % roundi(x * 100)
			settings[key] = x
			setting.emit(key, x))
		v.add_child(sl)
	var f := _add_button(v, "", func() -> void: pass)
	var show_f := func() -> void: f.text = "Frame counter: " + ("on" if settings["fps"] > 0 else "off")
	show_f.call()
	f.pressed.connect(func() -> void:
		settings["fps"] = 0.0 if settings["fps"] > 0 else 1.0
		setting.emit("fps", settings["fps"])
		show_f.call())
	_add_button(v, "Back", back, true)

func _credits() -> void:
	var v := _side(true)
	v.add_child(Look.label("Credits", 54, true))
	var sc := ScrollContainer.new()
	sc.custom_minimum_size = Vector2(360, 400)
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	var l := Look.label(FileAccess.get_file_as_string("res://CREDITS.txt"), 17)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.custom_minimum_size.x = 350
	sc.add_child(l)
	v.add_child(sc)
	_add_button(v, "Back", title, true)
