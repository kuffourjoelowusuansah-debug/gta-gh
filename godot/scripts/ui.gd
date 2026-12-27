class_name GameUi
extends CanvasLayer
## Every screen: loading, title, playing, pause, passed and failed.

signal play(mission: int, step: int)
signal roam
signal choose(who: String)
signal buy(what: String, price: int)
signal resume
signal retry
signal to_title
signal setting(key: String, value: float)
signal book(to: String)
signal guide_to(name: String, at: Vector3)
signal open_map
signal flight_view
signal flight_quick
signal flight_skip
signal launch(to: String)
signal guide_town(id: String)
signal taxi(id: String, port: bool)
signal job(k: int)

var pad: Pad
var settings := {"steering": 1.0, "volume": 1.0, "music": 1.0, "blood": 1.0, "fps": 0.0}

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
var _bar_hp: ColorRect
var _bar_ar: ColorRect
var _cash: Label
var _ammo: Label
var _stars: StarRow
var _note: Label
var _note_left := 0.0
var _card: Label
var _pain: ColorRect
var _cross: Control
var _boss: PanelContainer
var _boss_text: Label
var _boss_bar: ColorRect
var _back: Callable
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

	var bars := HBoxContainer.new()
	bars.position = Vector2(46, 308)
	bars.add_theme_constant_override("separation", 6)
	_hud.add_child(bars)
	for k in 2:
		var bk := ColorRect.new()
		bk.color = Color(Look.NIGHT, 0.75)
		bk.custom_minimum_size = Vector2(96, 13)
		bars.add_child(bk)
		var f := ColorRect.new()
		f.color = [Color("4fc27a"), Color("5fb2e6")][k]
		f.position = Vector2(2, 2)
		f.size = Vector2(92, 9)
		bk.add_child(f)
		if k == 0: _bar_hp = f
		else: _bar_ar = f

	var tr := VBoxContainer.new()
	tr.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	tr.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	tr.offset_right = -132
	tr.offset_top = 26
	tr.alignment = BoxContainer.ALIGNMENT_BEGIN
	tr.add_theme_constant_override("separation", -2)
	tr.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_hud.add_child(tr)
	_cash = _outlined(38)
	_ammo = _outlined(28)
	_stars = StarRow.new()
	_stars.size_flags_horizontal = Control.SIZE_SHRINK_END
	for x: Control in [_cash, _stars, _ammo]: tr.add_child(x)

	_note = _outlined(27)
	_note.set_anchors_preset(Control.PRESET_CENTER_TOP)
	_note.grow_horizontal = Control.GROW_DIRECTION_BOTH
	_note.offset_top = 112
	_note.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_hud.add_child(_note)
	_boss = PanelContainer.new()
	_boss.add_theme_stylebox_override("panel", Look.board(Color(Look.NIGHT, 0.85), 14, 16))
	_boss.set_anchors_preset(Control.PRESET_CENTER_TOP)
	_boss.grow_horizontal = Control.GROW_DIRECTION_BOTH
	_boss.offset_top = 26
	_hud.add_child(_boss)
	var bv := VBoxContainer.new()
	_boss.add_child(bv)
	_boss_text = Look.label("", 32, true)
	_boss_text.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	bv.add_child(_boss_text)
	_boss_bar = ColorRect.new()
	_boss_bar.color = Look.CORAL
	_boss_bar.custom_minimum_size = Vector2(240, 10)
	_boss_bar.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	bv.add_child(_boss_bar)
	_boss.visible = false
	_cross = CrossHair.new()
	_hud.add_child(_cross)
	_pain = ColorRect.new()
	_pain.set_anchors_preset(Control.PRESET_FULL_RECT)
	_pain.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var ps := Shader.new()
	ps.code = "shader_type canvas_item; uniform float k = 0.0; void fragment(){ vec2 d = UV - 0.5; COLOR = vec4(0.6, 0.02, 0.02, smoothstep(0.22, 0.75, length(d)) * k); }"
	var pm := ShaderMaterial.new()
	pm.shader = ps
	_pain.material = pm
	_hud.add_child(_pain)
	_hud.move_child(_pain, 0)
	_card = _outlined(78)
	_card.set_anchors_preset(Control.PRESET_CENTER)
	_card.grow_horizontal = Control.GROW_DIRECTION_BOTH
	_card.grow_vertical = Control.GROW_DIRECTION_BOTH
	_card.offset_top = -190
	_card.offset_bottom = -90
	_card.modulate.a = 0
	_root.add_child(_card)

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
	_fps.offset_top = 6
	_hud.add_child(_fps)
	_hud.visible = false
	_talk.visible = false
	_clock.visible = false

func _outlined(size: int) -> Label:
	var l := Look.label("", size, true)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	l.add_theme_color_override("font_outline_color", Color(Look.NIGHT, 0.75))
	l.add_theme_constant_override("outline_size", 9)
	return l

func show_hud(on: bool) -> void:
	_hud.visible = on

func vitals(hp: float, armour: float, cash: int, gun: String, clip: int, rest: int, loading_gun: bool) -> void:
	_bar_hp.size.x = 92 * clampf(hp / 100, 0, 1)
	_bar_hp.color = Color("4fc27a") if hp > 30 else Look.CORAL
	_bar_ar.size.x = 92 * clampf(armour / 100, 0, 1)
	_cash.text = "₵%d" % cash
	_ammo.visible = rest >= 0
	_ammo.text = "Reloading" if loading_gun else "%s  %d / %d" % [gun, clip, maxi(rest, 0)]

func stars(n: int) -> void:
	_stars.n = n
	_stars.queue_redraw()
	if n > 0: Sound.play("ui-back", -8)

func dots(d: Array) -> void: _map.dots = d

func note(t: String) -> void:
	_note.text = t
	_note_left = 2.6

func pain(k: float) -> void:
	(_pain.material as ShaderMaterial).set_shader_parameter("k", 0.9 * k)
	create_tween().tween_method(func(x: float) -> void: (_pain.material as ShaderMaterial).set_shader_parameter("k", x), 0.9 * k, 0.0, 0.7)

## The name of a mission, for a moment.
func card(t: String, c := Color.WHITE) -> void:
	_card.text = t
	_card.add_theme_color_override("font_color", c)
	var w := create_tween()
	_card.modulate.a = 0
	w.tween_property(_card, "modulate:a", 1.0, 0.4)
	w.tween_interval(1.5)
	w.tween_property(_card, "modulate:a", 0.0, 0.5)

func big(t: String) -> void: card(t, Look.CORAL)

## `k` from 0 to 1 shows a bar, -1 only the words
func boss(t: String, k: float) -> void:
	_boss.visible = t != ""
	if t == "": return
	if _boss_text.text != t:
		_boss_text.text = t
		_boss.reset_size()
	_boss_bar.visible = k >= 0
	_boss_bar.custom_minimum_size.x = 240 * maxf(k, 0.01)
	_boss_text.custom_minimum_size.x = 240 if k >= 0 else 110

func sight(on: bool, at: Vector3, cam: Camera3D) -> void:
	_cross.visible = on
	if on and at != Vector3.INF and not cam.is_position_behind(at):
		_cross.position = cam.unproject_position(at)

func guide(t: String, metres: float, turn: float) -> void:
	_sign.visible = t != ""
	if _sign_text.text != t:
		_sign_text.text = t
		_sign.reset_size()
	_sign_dist.visible = metres >= 0
	_arrow.visible = metres >= 0
	_sign_dist.text = "%d m" % (roundi(metres / 5.0) * 5) if metres > 8 else "Here"
	_arrow.angle = lerp_angle(_arrow.angle, turn, 0.2)
	_arrow.queue_redraw()

func map(at: Vector2, facing: float, route: PackedVector2Array, target: Vector2) -> void:
	_map.at = at; _map.facing = facing; _map.route = route; _map.target = target
	_map.queue_redraw()

func speed(kmh: float, on: bool, high := -1.0) -> void:
	_speed.visible = on and not _talk.visible
	_speed.text = "%d km/h" % absf(kmh) + ("   %d m up" % high if high > 2 else "")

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
	_note_left -= dt
	_note.modulate.a = clampf(_note_left * 2, 0, 1)
	if _talk_left > 0:
		_talk_left -= dt
		if _talk_left <= 0:
			_talk.visible = false
	elif not _lines.is_empty():
		var l: Array = _lines.pop_front()
		_talk_name.text = l[0]
		_talk_text.text = l[1]
		_talk_pic.visible = Cast.WHO.has(l[0])
		if Cast.WHO.has(l[0]):
			_talk_pic.texture = load(Cast.file(l[0]))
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

func _heading(v: Control, t: String, size := 58) -> void:
	v.add_child(Look.label(t, size, true))

var _args: Array = []

func title(done: Dictionary, next: int, cash: int, who: String, place := "Accra", seen := 0) -> void:
	_args = [done, next, cash, who, place, seen]
	show_hud(false)
	var v := _side()
	var logo := TextureRect.new()
	logo.texture = load("res://ui/logo.png")
	logo.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	logo.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	logo.custom_minimum_size = Vector2(340, 140)
	v.add_child(logo)
	var s := PanelContainer.new()
	s.add_theme_stylebox_override("panel", Look.board(Look.GREEN, 14, 18, Color.WHITE))
	var c := VBoxContainer.new()
	c.add_theme_constant_override("separation", -2)
	var m: Dictionary = Missions.ALL[next] if next >= 0 else {}
	if next >= 0: c.add_child(Look.label("%d of %d, %s" % [next + 1, Missions.ALL.size(), Places.label(m.get("place", "accra"))], 17, false, Look.SAND))
	c.add_child(Look.label(m.get("title", "The world is yours"), 34, true))
	var l := Look.label(m.get("about", "Every mission is done. Play any of them again."), 18)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.custom_minimum_size.x = 320
	c.add_child(l)
	s.add_child(c)
	v.add_child(s)
	if next >= 0: _add_button(v, "Play", func() -> void: play.emit(next, 0), true)
	_add_button(v, "Explore " + place, func() -> void: roam.emit(), next < 0)
	_add_button(v, "Missions", _missions)
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 12)
	v.add_child(h)
	var other := "abena" if who == "kwame" else "kwame"
	for b: Array in [["Play as " + other.capitalize(), func() -> void:
			choose.emit(other)
			_args[3] = other
			_title_again()], ["Settings", func() -> void: _settings(_title_again)]]:
		var x := _add_button(h, b[0], b[1])
		x.custom_minimum_size = Vector2(164, 58)
		x.add_theme_font_size_override("font_size", 26)
		x.alignment = HORIZONTAL_ALIGNMENT_CENTER

func _title_again() -> void: title(_args[0], _args[1], _args[2], _args[3], _args[4], _args[5])

func _scroll(v: Control, tall: float) -> VBoxContainer:
	var sc := ScrollContainer.new()
	sc.custom_minimum_size = Vector2(364, tall)
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	var b := VBoxContainer.new()
	b.add_theme_constant_override("separation", 10)
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sc.add_child(b)
	v.add_child(sc)
	return b

## A button with a second, smaller line.
func _row(v: Control, t: String, small: String, right: String, f: Callable, on := true) -> void:
	var b := _add_button(v, "", f)
	b.disabled = not on
	b.add_theme_stylebox_override("disabled", Look.board(Color(Look.PANEL, 0.45), 12, 22))
	b.custom_minimum_size = Vector2(350, 78 if small.length() < 38 else 96)
	var c := VBoxContainer.new()
	c.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	c.offset_left = 18
	c.offset_right = -70
	c.alignment = BoxContainer.ALIGNMENT_CENTER
	c.add_theme_constant_override("separation", -3)
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var a := Look.label(t, 28, true)
	var d := Look.label(small, 16, false, Look.SAND)
	d.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	d.max_lines_visible = 2
	d.text_overrun_behavior = TextServer.OVERRUN_TRIM_WORD_ELLIPSIS
	d.add_theme_constant_override("line_spacing", -3)
	c.add_child(a)
	c.add_child(d)
	b.add_child(c)
	var r := Look.label(right, 25, true)
	r.set_anchors_and_offsets_preset(Control.PRESET_CENTER_RIGHT)
	r.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	r.offset_right = -16
	r.offset_top = -16
	b.add_child(r)
	var tint := func(dark: bool) -> void:
		a.add_theme_color_override("font_color", Look.NIGHT if dark else Color.WHITE)
		d.add_theme_color_override("font_color", Look.PANEL if dark else Look.SAND)
		r.add_theme_color_override("font_color", Look.NIGHT if dark else Color.WHITE)
	b.mouse_entered.connect(func() -> void: if on: tint.call(true))
	b.mouse_exited.connect(func() -> void: tint.call(false))
	if not on: c.modulate.a = 0.55

func _missions() -> void:
	var done: Dictionary = _args[0]
	var next: int = _args[1]
	var v := _side(true)
	_heading(v, "Missions", 50)
	var b := _scroll(v, 380)
	for i in Missions.ALL.size():
		var m: Dictionary = Missions.ALL[i]
		var open: bool = next < 0 or i <= next
		_row(b, "%d. %s" % [i + 1, m["title"]] if open else "%d. Locked" % (i + 1), "%s. %s" % [Places.label(m.get("place", "accra")), m["about"]] if open else "Pass the one before it first", done.get(m["id"], "New" if open else ""), func() -> void: play.emit(i, 0), open)
	_add_button(v, "Back", _title_again, true)

func shop(goods: Array, cash: int) -> void:
	show_hud(false)
	var v := _side(true)
	_heading(v, "Corner shop", 50)
	v.add_child(Look.label("You have ₵%d" % cash, 22, false, Look.SAND))
	var b := _scroll(v, 380)
	for g: Array in goods:
		_row(b, g[1], g[2], "₵%d" % g[3], func() -> void: buy.emit(g[0], g[3]), cash >= g[3])
	_add_button(v, "Leave", func() -> void: resume.emit(), true)

var _on_job := false

func paused(on_job: bool) -> void:
	_on_job = on_job
	var again := func() -> void: paused(_on_job)
	var v := _side(true)
	_heading(v, "Paused")
	_add_button(v, "Keep playing", func() -> void: resume.emit(), true)
	if on_job:
		_add_button(v, "Try this part again", func() -> void: retry.emit())
		_add_button(v, "Leave the mission", func() -> void: roam.emit())
	_add_button(v, "Map", func() -> void: open_map.emit())
	_add_button(v, "Settings", func() -> void: _settings(again))
	_add_button(v, "Main menu", func() -> void: to_title.emit())
	if not pad.touch:
		v.add_child(Look.label("W A S D to move and drive, Shift to run\nMouse to look, left button to punch or fire,\nright button to aim, wheel or Q to change weapon\nE to get in, out or talk, R to reload, K to kick\nSpace to drift, H for the horn\nFlying: W for gas, Space up, Ctrl down", 16, false, Look.SAND))

func failed(word: String, why: String) -> void:
	show_hud(false)
	var v := _side(true)
	_heading(v, word)
	var l := Look.label(why, 23)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.custom_minimum_size = Vector2(340, 90)
	v.add_child(l)
	_add_button(v, "Try this part again", func() -> void: retry.emit(), true)
	_add_button(v, "Leave the mission", func() -> void: roam.emit())
	_add_button(v, "Main menu", func() -> void: to_title.emit())

func passed(medal: String, rows: Array, this: int, next: int) -> void:
	show_hud(false)
	var v := _side(true)
	_heading(v, "Mission passed")
	var s := PanelContainer.new()
	var mc: Color = {"Gold": Color("d9a21b"), "Silver": Color("8d9aa0"), "Bronze": Color("a9683a")}[medal]
	s.add_theme_stylebox_override("panel", Look.board(mc, 14, 20, Color.WHITE))
	s.add_child(Look.label(medal, 36, true))
	v.add_child(s)
	for r: Array in rows:
		var h := HBoxContainer.new()
		var a := Look.label(r[0], 23, false, Look.SAND)
		a.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		h.add_child(a)
		h.add_child(Look.label(r[1], 23))
		v.add_child(h)
	if next >= 0: _add_button(v, "Next mission", func() -> void: play.emit(next, 0), true)
	_add_button(v, "Free play", func() -> void: resume.emit(), next < 0)
	_add_button(v, "Play it again", func() -> void: play.emit(this, 0))
	_add_button(v, "Main menu", func() -> void: to_title.emit())

func _settings(back: Callable) -> void:
	var v := _side(true)
	var side := v
	_heading(v, "Settings", 50)
	v = _scroll(v, 400)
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
	for t: Array in [["blood", "Blood"], ["fps", "Frame counter"]]:
		var f := _add_button(v, "", func() -> void: pass)
		f.custom_minimum_size.y = 56
		f.add_theme_font_size_override("font_size", 28)
		var show_f := func() -> void: f.text = t[1] + ": " + ("on" if settings[t[0]] > 0 else "off")
		show_f.call()
		f.pressed.connect(func() -> void:
			settings[t[0]] = 0.0 if settings[t[0]] > 0 else 1.0
			setting.emit(t[0], settings[t[0]])
			show_f.call())
	_add_button(v, "Credits", _credits.bind(back))
	_add_button(side, "Back", back, true)

func _credits(back: Callable) -> void:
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
	_add_button(v, "Back", func() -> void: _settings(back), true)


# ------------------------------------------------------------ places and flights
func sign_look(airport: bool) -> void:
	if _sign.get_meta("airport", false) == airport: return
	_sign.set_meta("airport", airport)
	_sign.add_theme_stylebox_override("panel", Look.board(Look.YELLOW if airport else Look.GREEN, 14, 16, Look.INK if airport else Color.WHITE))
	for l: Label in [_sign_text, _sign_dist]: l.add_theme_color_override("font_color", Look.INK if airport else Color.WHITE)
	_arrow.colour = Look.INK if airport else Color.WHITE

## The loading picture with other words, or gone again when there are none.
func wait(t: String) -> void:
	_black.get_child(0).visible = t != ""
	_black_text.text = t
	if t != "":
		_black.visible = true
		_black.modulate.a = 1

func city_map(place: String, country: String, pins: Array, me: Vector3, facing: float, target: Vector3, route: PackedVector2Array, free: bool) -> void:
	show_hud(false)
	var v := _side()
	var m := CityMap.new()
	m.pins = pins
	m.me = Vector2(me.x, me.z)
	m.facing = facing
	m.route = route
	if target != Vector3.INF: m.target = Vector2(target.x, target.z)
	_menu.add_child(m)
	_menu.move_child(m, 0)
	_heading(v, place, 50)
	v.add_child(Look.label(country, 21, false, Look.SAND))
	var b := _scroll(v, 360)
	if free:
		m.picked.connect(func(n: String, at: Vector3) -> void: guide_to.emit(n, at))
		for p: Array in pins:
			var d := Vector2(p[1].x - me.x, p[1].z - me.z).length()
			_row(b, p[0], "%d m from here" % (roundi(d / 10) * 10) if d < 1000 else "%.1f km from here" % (d / 1000), "Go", func() -> void: guide_to.emit(p[0], p[1]))
	else:
		var l := Look.label("Finish or leave the mission to be guided somewhere else.", 20)
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.custom_minimum_size.x = 330
		b.add_child(l)
	_add_button(v, "Back", func() -> void: paused(_on_job), true)

## The map of the Earth, with the town you are in on the left, or the one you tapped.
func earth_map(here: Earth.Town1, pins: Array, me: Vector3, facing: float, target: Vector3, route: PackedVector2Array, free: bool, cash: int) -> void:
	show_hud(false)
	var v := _side()
	var m := EarthMap.new()
	m.pins = pins
	m.me = Vector2(me.x, me.z)
	m.facing = facing
	m.route = route
	if target != Vector3.INF: m.target = Vector2(target.x, target.z)
	_menu.add_child(m)
	_menu.move_child(m, 0)
	var x := me.x + Earth.ox
	var z := me.z + Earth.oz
	var near := here if here else Earth.nearest(x, z)
	var fill: Array = [null]
	var find := _finder("Search every town and country")
	var card := VBoxContainer.new()
	card.add_theme_constant_override("separation", 12)
	card.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(find)
	v.add_child(card)
	var local := func() -> void:
		m.chosen = null
		m.way = PackedVector2Array()
		m.queue_redraw()
		var on: int = Earth.land_at(x, z)
		_heading(card, here.name if here else "Near " + near.name, 50)
		card.add_child(Look.label(Earth.lands[on][0] if on >= 0 else "At sea", 21, false, Look.SAND))
		var b := _scroll(card, 260)
		if not free: _words(b, "Finish or leave the mission, and lose the police, to be guided somewhere else.")
		else:
			for p: Array in pins:
				var d := Vector2(p[1].x - me.x, p[1].z - me.z).length()
				_row(b, p[0], "%d m from here" % (roundi(d / 10) * 10) if d < 1000 else "%.1f km from here" % (d / 1000), "Go", func() -> void: guide_to.emit(p[0], p[1]))
			if not near.port:
				var a := Wide.airport(near)
				if Wide.road(near, a).size() > 1: _row(b, "Taxi to %s Airport" % a.name, "The nearest one, %d km away" % roundi(Wide.along(Wide.road(near, a)) / 1000), "₵%d" % Wide.fare(near, a), func() -> void: taxi.emit(a.id, true), cash >= Wide.fare(near, a))
			var l: Array = Earth.towns_near(x, z, 14000).filter(func(t: Earth.Town1) -> bool: return t != here)
			l.sort_custom(func(p: Earth.Town1, q: Earth.Town1) -> bool: return Vector2(p.x - x, p.z - z).length() < Vector2(q.x - x, q.z - z).length())
			for t: Earth.Town1 in l.slice(0, 7): _row(b, t.name, "%.1f km from here" % (Vector2(t.x - x, t.z - z).length() / 1000), "Show", func() -> void: fill[0].call(t))
		_add_button(card, "Back", func() -> void: paused(_on_job), true)
	var empty := func() -> void:
		for c in card.get_children():
			card.remove_child(c)
			c.queue_free()
	fill[0] = func(t: Earth.Town1) -> void:
		empty.call()
		m.show_town(t)
		var road := Wide.road(near, t)
		m.way = PackedVector2Array()
		for i in road: m.way.append(Vector2(Earth.towns[i].x, Earth.towns[i].z))
		_heading(card, t.name, 50 if t.name.length() < 17 else 36)
		card.add_child(Look.label(Earth.lands[t.land][0] + (", the capital" if t.cap else ""), 21, false, Look.SAND))
		var b := _scroll(card, 260)
		var km := roundi(Wide.along(road) / 1000)
		if t == near and here: _words(b, "You are here.")
		elif not free: _words(b, "Finish or leave the mission, and lose the police, to be guided somewhere else.")
		else:
			if road.size() > 1:
				_row(b, "Guide me there", "%d km by road" % maxi(1, km), "Go", func() -> void: guide_town.emit(t.id))
				_row(b, "Take a taxi", "You arrive at once", "₵%d" % Wide.fare(near, t), func() -> void: taxi.emit(t.id, false), cash >= Wide.fare(near, t))
			else: _words(b, "No road leads there from here. Go by air or by sea.")
			if t.port and here and t != near:
				if here.port: _row(b, "Fly there", "Book at %s Airport" % here.name, "₵%d" % Places.price(here.id, t.id), func() -> void:
					for p: Array in pins:
						if p[0] == "Airport": guide_to.emit("Airport", p[1]))
				else: _words(b, "Planes fly there. The nearest airport to you is in %s." % Wide.airport(near).name)
			elif not t.port and road.size() < 2: _words(b, "Its nearest airport is in %s." % Wide.airport(t).name)
		_add_button(card, "Back", func() -> void:
			empty.call()
			local.call(), true)
	m.town.connect(func(t: Earth.Town1) -> void: fill[0].call(t))
	if free: m.picked.connect(func(n: String, at: Vector3) -> void: guide_to.emit(n, at))
	find.text_changed.connect(func(w: String) -> void:
		empty.call()
		if w.strip_edges().length() < 2:
			local.call()
			return
		var b := _scroll(card, 260)
		var l := search(w, false, 24)
		for t: Earth.Town1 in l: _row(b, t.name, Earth.lands[t.land][0], "Show", func() -> void:
			find.release_focus()
			fill[0].call(t))
		if l.is_empty(): _words(b, "Nothing by that name. Try the beginning of it.")
		_add_button(card, "Back", func() -> void:
			find.text = ""
			empty.call()
			local.call(), true))
	local.call()

## A place to type in.
func _finder(hint: String) -> LineEdit:
	var e := LineEdit.new()
	e.placeholder_text = hint
	e.add_theme_font_override("font", Look.text())
	e.add_theme_font_size_override("font_size", 21)
	e.add_theme_color_override("font_color", Look.NIGHT)
	e.add_theme_color_override("font_placeholder_color", Color(Look.NIGHT, 0.6))
	e.add_theme_color_override("caret_color", Look.NIGHT)
	for k in ["normal", "focus"]: e.add_theme_stylebox_override(k, Look.board(Color.WHITE, 12, 16))
	e.custom_minimum_size = Vector2(350, 56)
	e.clear_button_enabled = true
	return e

static var _plain := {}
static func plain(w: String) -> String:
	const FROM := "àáâãäåāăąçćčďđèéêëēėęěğģìíîïīįıķĺľłļñńňņòóôõöøōőŕřśšşșßťţțùúûüūůűųýÿźžżæœðþḩḥṭẕʿʼ’'‘"
	const TO := "aaaaaaaaacccddeeeeeeeeggiiiiiiikllllnnnnoooooooorrssssstttuuuuuuuuyyzzzaodthhtz"
	var out := ""
	for c in w.to_lower():
		var i := FROM.find(c)
		out += c if i < 0 else (TO[i] if i < TO.length() else "")
	return out

## Towns by the beginning of their name or of a word in it, or by country; the largest first.
static func search(w: String, ports: bool, most: int) -> Array:
	var q := plain(w.strip_edges())
	if _plain.is_empty():
		for t in Earth.towns: _plain[t.n] = plain(t.name)
		for i in Earth.lands.size(): _plain["l%d" % i] = plain(Earth.lands[i][0])
	var out: Array = []
	for t in Earth.towns:
		if ports and not t.port: continue
		var n: String = _plain[t.n]
		var s := 0
		if n == q: s = 100
		elif n.begins_with(q): s = 60
		elif n.contains(" " + q): s = 40
		elif String(_plain["l%d" % t.land]).begins_with(q): s = 20
		if s: out.append([s + t.k * 3 + (2 if t.cap else 0) + (4 if t.great else 0), t])
	out.sort_custom(func(a: Array, b: Array) -> bool: return a[0] > b[0])
	return out.slice(0, most).map(func(e: Array) -> Earth.Town1: return e[1])

## The board at the airport: every flight, and the way it goes on the map.
func departures(from: String, cash: int) -> void:
	show_hud(false)
	_clear()
	var back := ColorRect.new()
	back.color = Look.INK
	back.set_anchors_preset(Control.PRESET_FULL_RECT)
	_menu.add_child(back)
	var head := ColorRect.new()
	head.color = Look.YELLOW
	head.set_anchors_preset(Control.PRESET_TOP_WIDE)
	head.offset_bottom = 84
	_menu.add_child(head)
	var t := Look.label("Departures", 54, true, Look.INK)
	t.position = Vector2(56, 10)
	_menu.add_child(t)
	var money := Look.label("₵%d" % cash, 38, true, Look.INK)
	money.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	money.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	money.offset_right = -56
	money.offset_top = 20
	_menu.add_child(money)
	var map := RouteMap.new()
	map.from = from
	map.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	map.offset_left = 520
	map.offset_top = 108
	map.offset_right = -40
	map.offset_bottom = -132
	_menu.add_child(map)
	var go := Look.button("", true)
	go.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_RIGHT)
	go.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	go.grow_vertical = Control.GROW_DIRECTION_BEGIN
	go.offset_right = -40
	go.offset_bottom = -28
	go.custom_minimum_size = Vector2(430, 80)
	go.alignment = HORIZONTAL_ALIGNMENT_CENTER
	var about := Look.label("", 22)
	about.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	about.offset_left = 524
	about.offset_top = -100
	about.offset_right = 860
	about.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	about.custom_minimum_size.x = 330
	var side := VBoxContainer.new()
	side.position = Vector2(40, 104)
	side.set_anchors_preset(Control.PRESET_LEFT_WIDE)
	side.offset_left = 40
	side.offset_top = 104
	side.offset_bottom = -28
	side.offset_right = 494
	side.add_theme_constant_override("separation", 8)
	_menu.add_child(side)
	var find := _finder("Search 1,757 airports")
	side.add_child(find)
	var parts := HBoxContainer.new()
	parts.add_theme_constant_override("separation", 6)
	side.add_child(parts)
	var sc := ScrollContainer.new()
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	side.add_child(sc)
	var list := VBoxContainer.new()
	list.add_theme_constant_override("separation", 6)
	list.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sc.add_child(list)
	var rows := {}
	var chosen := [""]
	var pick := func(to: String) -> void:
		chosen[0] = to
		map.to = to
		map.queue_redraw()
		var pay := Places.price(from, to)
		go.text = "Fly to %s" % Places.label(to)
		go.disabled = cash < pay
		about.text = "%s, %s km" % [Places.about(to)["country"], _thousands(int(Places.distance(from, to)))]
		if cash < pay: about.text += "\nYou need ₵%d more. Famous places pay ₵150 each." % (pay - cash)
		for k: String in rows:
			var on := k == to
			rows[k][0].add_theme_stylebox_override("normal", Look.board(Look.YELLOW if on else Color("1c2023"), 8, 16))
			for l: Label in rows[k][1]: l.add_theme_color_override("font_color", Look.INK if on else Look.YELLOW)
	var fill := func(ids: Array) -> void:
		for c in list.get_children():
			list.remove_child(c)
			c.queue_free()
		rows.clear()
		sc.scroll_vertical = 0
		var n := 0
		for k: String in ids:
			if k == from: continue
			var b := Look.button("")
			b.custom_minimum_size = Vector2(442, 56)
			b.add_theme_stylebox_override("hover", Look.board(Color("2c3236"), 8, 16))
			b.add_theme_stylebox_override("pressed", Look.board(Color("2c3236"), 8, 16))
			b.clip_contents = true
			var name_of := Places.label(k)
			var ls: Array = []
			for e: Array in [["%02d:%02d" % [(16 + n / 3) % 24, (n * 20 + 10) % 60], 18.0, 0, 30], [name_of, 100.0, 0, 30 if name_of.length() < 17 else 23], ["₵%d" % Places.price(from, k), 330.0, 1, 30]]:
				var l := Look.label(e[0], e[3], true, Look.YELLOW)
				l.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
				l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
				l.offset_left = e[1]
				l.offset_right = -18 if e[2] else -100
				if e[2]: l.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
				b.add_child(l)
				ls.append(l)
			rows[k] = [b, ls]
			b.pressed.connect(func() -> void: pick.call(k))
			list.add_child(b)
			n += 1
		if n == 0: list.add_child(Look.label("No airport by that name", 22, false, Look.YELLOW))
		elif not rows.has(chosen[0]): pick.call(rows.keys()[0])
		else: pick.call(chosen[0])
	var some := func(part: String) -> Array:
		if part == "": return Places.ORDER
		var l: Array = Earth.towns.filter(func(t: Earth.Town1) -> bool: return t.port and (t.cap or t.great or t.k > 3) and String(Earth.lands[t.land][2]) == part)
		l.sort_custom(func(p: Earth.Town1, q: Earth.Town1) -> bool: return p.name < q.name)
		return l.map(func(t: Earth.Town1) -> String: return t.id)
	var tabs: Array = []
	for e: Array in [["Top", ""], ["Africa", "Africa"], ["Asia", "Asia"], ["Europe", "Europe"], ["N. Am.", "North America"], ["S. Am.", "South America"], ["Oc.", "Oceania"]]:
		var b := Look.button(e[0])
		b.custom_minimum_size = Vector2(0, 42)
		b.add_theme_font_size_override("font_size", 23)
		tabs.append([b, e[1]])
		var show := func() -> void:
			for q: Array in tabs:
				q[0].add_theme_stylebox_override("normal", Look.board(Look.YELLOW if q[1] == e[1] else Color("1c2023"), 8, 8))
				q[0].add_theme_color_override("font_color", Look.INK if q[1] == e[1] else Look.YELLOW)
			fill.call(some.call(e[1]))
		b.pressed.connect(show)
		parts.add_child(b)
	find.text_changed.connect(func(w: String) -> void:
		if w.strip_edges().length() > 1: fill.call(search(w, true, 30).map(func(t: Earth.Town1) -> String: return t.id))
		else: tabs[0][0].pressed.emit())
	var leave := _add_button(side, "Leave the desk", func() -> void: resume.emit())
	leave.custom_minimum_size = Vector2(454, 60)
	_menu.add_child(about)
	_menu.add_child(go)
	go.add_theme_stylebox_override("disabled", Look.board(Color(Look.CORAL, 0.3), 12, 22))
	go.pressed.connect(func() -> void: book.emit(chosen[0]))
	tabs[0][0].pressed.emit()

static func _thousands(n: int) -> String: return "%d,%03d" % [n / 1000, n % 1000] if n >= 1000 else str(n)

var _air: Control
var _air_map: RouteMap
var _air_quick: Button
var _air_view: Button

## What you see on board: how far it is, and buttons for the view, for time and for leaving it out.
func flying(from: String, to: String) -> void:
	if _air: _air.queue_free()
	_air = null
	if to == "": return
	_air = Control.new()
	_air.set_anchors_preset(Control.PRESET_FULL_RECT)
	_air.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(_air)
	_root.move_child(_air, 1)
	var p := PanelContainer.new()
	var st := Look.board(Look.YELLOW, 12, 16, Look.INK)
	p.add_theme_stylebox_override("panel", st)
	p.position = Vector2(46, 28)
	_air.add_child(p)
	var c := VBoxContainer.new()
	c.add_theme_constant_override("separation", -2)
	p.add_child(c)
	c.add_child(Look.label("%s to %s" % [Places.label(from), Places.label(to)], 34, true, Look.INK))
	c.add_child(Look.label("%s km" % _thousands(int(Places.distance(from, to))), 20, false, Look.INK))
	var f := PanelContainer.new()
	var fs := Look.board(Look.INK, 10, 4)
	fs.set_content_margin_all(4)
	f.add_theme_stylebox_override("panel", fs)
	f.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	f.grow_vertical = Control.GROW_DIRECTION_BEGIN
	f.offset_left = 46
	f.offset_bottom = -28
	_air.add_child(f)
	_air_map = RouteMap.new()
	_air_map.custom_minimum_size = Vector2(340, 129)
	_air_map.names = false
	_air_map.from = from
	_air_map.to = to
	_air_map.share = 0
	f.add_child(_air_map)
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 12)
	h.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	h.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	h.grow_vertical = Control.GROW_DIRECTION_BEGIN
	h.offset_right = -46
	h.offset_bottom = -28
	_air.add_child(h)
	_air_view = _add_button(h, "Look outside", func() -> void: flight_view.emit())
	_air_quick = _add_button(h, "Faster", func() -> void: flight_quick.emit())
	var skip := _add_button(h, "Skip", func() -> void: flight_skip.emit())
	for b: Button in [_air_view, _air_quick, skip]:
		b.custom_minimum_size = Vector2(150, 68)
		b.add_theme_font_size_override("font_size", 30)
		b.alignment = HORIZONTAL_ALIGNMENT_CENTER
		b.add_theme_stylebox_override("normal", Look.board(Color(Look.NIGHT, 0.88), 12, 20))
	_air_view.custom_minimum_size.x = 220

func flight_share(k: float, quick: bool, inside: bool) -> void:
	if _air == null: return
	_air_quick.text = "Normal speed" if quick else "Faster"
	if _air_map == null: return
	_air_map.share = k
	_air_map.queue_redraw()
	_air_view.text = "Look outside" if inside else "Window seat"

# ------------------------------------------------------------ rockets, your own plane, small jobs
func _words(v: Control, t: String) -> void:
	var l := Look.label(t, 20, false, Look.SAND)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.custom_minimum_size.x = 340
	v.add_child(l)

func launches(l: Array, cash: int) -> void:
	show_hud(false)
	var v := _side(true)
	_heading(v, "Rocket flights", 50)
	_words(v, "You have ₵%d" % cash)
	var b := _scroll(v, 380)
	for e: Array in l:
		_row(b, Places.label(e[0]) if e[0] != "newyork" else "Back to Earth", {"station": "400 km up, round the world in 92 minutes", "moon": "384,000 km away", "newyork": "Landing in New York"}[e[0]], "₵%d" % e[1] if e[1] else "Free", func() -> void: launch.emit(e[0]), cash >= e[1])
	_add_button(v, "Stay here", func() -> void: resume.emit(), true)

func work(l: Array) -> void:
	show_hud(false)
	var v := _side(true)
	_heading(v, "Small jobs", 50)
	_words(v, "Do them as often as you like.")
	var b := _scroll(v, 380)
	for i in l.size(): _row(b, l[i]["title"], l[i]["about"], "₵%d" % l[i]["pay"], func() -> void: job.emit(i))
	_add_button(v, "Not now", func() -> void: resume.emit(), true)

## On board a rocket.
func voyage(to: String) -> void:
	if _air: _air.queue_free()
	_air = null
	_air_map = null
	if to == "": return
	_air = Control.new()
	_air.set_anchors_preset(Control.PRESET_FULL_RECT)
	_air.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(_air)
	_root.move_child(_air, 1)
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", Look.board(Color("2c6fa8"), 12, 16, Color.WHITE))
	p.position = Vector2(46, 28)
	_air.add_child(p)
	p.add_child(Look.label("Back to Earth" if to == "newyork" else "To the " + Places.label(to).trim_prefix("The ").trim_prefix("the "), 34, true))
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 12)
	h.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	h.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	h.grow_vertical = Control.GROW_DIRECTION_BEGIN
	h.offset_right = -46
	h.offset_bottom = -28
	_air.add_child(h)
	_air_view = null
	_air_quick = _add_button(h, "Faster", func() -> void: flight_quick.emit())
	var skip := _add_button(h, "Skip", func() -> void: flight_skip.emit())
	for b: Button in [_air_quick, skip]:
		b.custom_minimum_size = Vector2(150, 68)
		b.add_theme_font_size_override("font_size", 30)
		b.alignment = HORIZONTAL_ALIGNMENT_CENTER
		b.add_theme_stylebox_override("normal", Look.board(Color(Look.NIGHT, 0.88), 12, 20))
