class_name GameUi
extends CanvasLayer
## Every screen: what you see while playing is here, the full pages are in pages.gd.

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
signal lesson(id: String)
signal travel(id: String, part: String)
signal plan_flight
signal nearest
signal erase

const START := {"steering": 1.0, "volume": 1.0, "music": 0.8, "blood": 1.0, "fps": 0.0, "arrows": 0.0, "look": 1.0, "size": 1.15, "with": 0.0, "quality": 1.0, "shadows": 1.0, "camera": 0.0, "fov": 62.0, "sound": 1.0, "clicks": 1.0, "rumble": 1.0, "radio": 1.0, "station": 0.0}
const TIPS := ["Every big town has an airport. Pick a town on the map and tap Fly there.", "Police only chase what they can see. Break their line of sight and the stars fade.", "You can ride horses, camels and elephants.", "Rockets leave from Cape Canaveral, near New York on this map.", "Hold Gas and steer with your thumb. Drift swings the car round tight corners.", "Twelve postcards are hidden in the eight big cities."]

var pad: Pad
var pages: Pages
var settings := START.duplicate()
var safe := 0.0                    # room to leave at the sides for round corners and cameras
var far := -1.0                    # metres to where you should go, or -1

var _root: Control
var _hud: Control
var _menu: Control
var _black: ColorRect
var _load: Control
var _load_pic: TextureRect
var _load_text: Label
var _load_small: Label
var _load_road: Control
var _sign: Look.Sign
var _sign_text: Label
var _sign_dist: Label
var _arrow: SignArrow
var _frame: PanelContainer
var _map: MiniMap
var _hp: Look.Bar
var _hp_n: Label
var _ar: Look.Bar
var _st: Look.Bar
var _speed: PanelContainer
var _speed_n: Label
var _speed_up: Label
var _speed_bar: Look.Bar
var _dial: SpeedDial
var _clock: PanelContainer
var _clock_text: Label
var _count: PanelContainer
var _count_text: Label
var _talk: PanelContainer
var _talk_text: RichTextLabel
var _talk_pic: TextureRect
var _fps: Label
var _cash: Label
var _stars: StarRow
var _note: Label
var _note_left := 0.0
var _card: CenterContainer
var _card_sign: Look.Sign
var _card_text: Label
var _pain: ColorRect
var _cross: Control
var _boss: VBoxContainer
var _boss_text: Label
var _boss_bar: Look.Bar
var _foe: PanelContainer
var _foe_text: Label
var _foe_bar: Look.Bar
var _strip: HBoxContainer
var _strip_box: VBoxContainer
var _strip_name: Label
var _strip_ammo: Label
var _keys: Control
var _lines: Array = []
var _talk_left := 0.0
var _laid := -1

## One of the web game's pixels in ours, so that every button is as big on the glass as it was there.
func _unit() -> float:
	if OS.has_environment("TOUCH"): return 720.0 / 390.0         # pictures and tests, as on a phone
	var tall := 390.0
	if Web.on: tall = float(JavaScriptBridge.eval("window.innerHeight"))
	else: tall = DisplayServer.window_get_size().y / maxf(DisplayServer.screen_get_scale(), DisplayServer.screen_get_dpi() / 170.0 if OS.has_feature("android") else 1.0)
	return get_viewport().get_visible_rect().size.y / clampf(tall, 330.0, 560.0)

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	Look.u = _unit() if DisplayServer.is_touchscreen_available() or OS.has_environment("TOUCH") else 1.42
	_root = Control.new()
	_root.set_anchors_preset(Control.PRESET_FULL_RECT)
	_root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_root)
	_make_hud()
	_menu = Control.new()
	_menu.set_anchors_preset(Control.PRESET_FULL_RECT)
	_menu.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(_menu)
	pages = Pages.new(self)
	_make_loader()
	_edges()
	get_viewport().size_changed.connect(_edges)

## Phones with a hole or round corners need a little room at the sides.
func _edges() -> void:
	var w := DisplayServer.window_get_size()
	var a := DisplayServer.get_display_safe_area()
	var k := get_viewport().get_visible_rect().size.x / maxf(1, w.x)
	safe = maxf(a.position.x, w.x - a.end.x) * k if OS.has_feature("mobile") and a.size.x > 0 else 0.0
	if Web.on: safe = Web.edge() * get_viewport().get_visible_rect().size.x
	safe = clampf(safe, 0, 110)
	_laid = -1

# ------------------------------------------------------------ loading
func _make_loader() -> void:
	_black = ColorRect.new()
	_black.color = Look.NIGHT
	_black.set_anchors_preset(Control.PRESET_FULL_RECT)
	_root.add_child(_black)
	_load = Control.new()
	_load.set_anchors_preset(Control.PRESET_FULL_RECT)
	_black.add_child(_load)
	_load_pic = TextureRect.new()
	_load_pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_load_pic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	_load_pic.set_anchors_preset(Control.PRESET_FULL_RECT)
	_load_pic.texture = load("res://ui/pics/load_paris.jpg")
	_load.add_child(_load_pic)
	var logo := Look.plate(10, 7, Color(Look.NIGHT, 0.88), 10)
	logo.position = Vector2(Look.px(20), Look.px(16))
	logo.add_child(pages._emblem())
	_load.add_child(logo)
	var bar := ColorRect.new()
	bar.color = Color(Look.NIGHT, 0.94)
	_load.add_child(bar)
	bar.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	bar.offset_top = -Look.px(104)
	var v := Look.col(5)
	bar.add_child(v)
	Look.full(v, 24, 10, 24, 10)
	var h := Look.row(10)
	v.add_child(h)
	_load_text = Look.wide(Look.head("Starting", 30)) as Label
	h.add_child(_load_text)
	_load_small = Look.say("", 14, Look.MIST, 600)
	_load_small.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	h.add_child(_load_small)
	var ver := Look.say("Version " + str(ProjectSettings.get_setting("application/config/version")), 14, Look.PAPER, 700)
	ver.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	h.add_child(ver)
	_load_road = Road.new()
	_load_road.custom_minimum_size.y = Look.px(13)
	v.add_child(_load_road)
	v.add_child(Look.say(TIPS[randi() % TIPS.size()], 13, Look.PAPER, 500))

## A strip of road whose yellow line runs while something loads.
class Road extends Control:
	func _process(_d: float) -> void: if is_visible_in_tree(): queue_redraw()
	func _draw() -> void:
		draw_style_box(Look.box(Color("2b3238"), 3), Rect2(Vector2.ZERO, size))
		var l := float(Look.px(26))
		var x := fmod(Time.get_ticks_msec() * 0.16 * Look.u * 0.5, l * 1.7) - l * 1.7
		while x < size.x:
			var a := maxf(x, 0)
			var b := minf(x + l, size.x)
			if b > a: draw_rect(Rect2(a, size.y * 0.38, b - a, size.y * 0.24), Look.YELLOW)
			x += l * 1.7

func loading(t: String) -> void: _load_text.text = t

func fade(to_black: bool, secs := 0.4) -> void:
	_load.visible = false
	if to_black:
		_black.visible = true
	var t := create_tween()
	t.tween_property(_black, "modulate:a", 1.0 if to_black else 0.0, secs)
	await t.finished
	_black.visible = to_black

## The loading picture with other words, or gone again when there are none.
func wait(t: String) -> void:
	_load.visible = t != ""
	_load_text.text = t
	if t != "":
		var k: String = "load_moon" if t.contains("Moon") or t.contains("Station") or t.contains("station") else ["load_paris", "load_sydney", "load_chase"][randi() % 3]
		_load_pic.texture = load("res://ui/pics/%s.jpg" % k)
		_black.visible = true
		_black.modulate.a = 1

# ------------------------------------------------------------ while playing
var _where: PanelContainer
var _where_time: Label
var _where_name: Label
var _swim_sign: Control

func place(name: String, time: String, swim: bool) -> void:
	if _where_name.text != name or _where_time.text != time or _swim_sign.visible != swim:
		_where_name.text = name
		_where_time.text = time
		_swim_sign.visible = swim
		_where.reset_size()

## What is on the screen just now, to say two things at once.
func said() -> String: return _note.text + "  " if _note_left > 2.55 else ""

func _make_hud() -> void:
	_hud = Control.new()
	_hud.set_anchors_preset(Control.PRESET_FULL_RECT)
	_hud.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(_hud)
	pad = Pad.new()
	pad.ui = self
	_hud.add_child(pad)

	_frame = PanelContainer.new()
	_frame.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_frame.add_theme_stylebox_override("panel", Look.box(Look.INK, 9, 3, 3))
	_hud.add_child(_frame)
	var fv := Look.col(2)
	_frame.add_child(fv)
	_map = MiniMap.new()
	fv.add_child(_map)
	var bars := Look.row(3)
	fv.add_child(bars)
	_hp = Look.Bar.new(1, Color("4fb878"), 13)
	_ar = Look.Bar.new(1, Color("4a9fd4"), 13)
	_st = Look.Bar.new(1, Look.YELLOW, 4)
	for b: Look.Bar in [_hp, _ar, _st]: b.back = Color("24505c")
	_hp.size_flags_stretch_ratio = 2
	bars.add_child(_hp)
	bars.add_child(_ar)
	fv.add_child(_st)
	_hp_n = Look.say("150", 10, Look.PAPER, 800)
	_hp_n.position = Vector2(Look.px(5), -Look.px(0.5))
	_hp.add_child(_hp_n)

	# where you are and what time it is, next to the map
	_where = Look.plate(8, 4, Color(Look.NIGHT, 0.66), 8)
	_where.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_hud.add_child(_where)
	var wv := Look.col(-2)
	_where.add_child(wv)
	_where_time = _shadowed(20)
	_where_name = _shadowed(13.5, Look.PAPER)
	_where_name.add_theme_font_override("font", Look.text(700))
	_where_name.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_where_name.max_lines_visible = 3
	_swim_sign = Look.plate(9, 2, Look.SPACE, 6)
	_swim_sign.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	_swim_sign.add_child(Look.say("Swimming", 13, Look.PAPER, 800))
	for c: Control in [_where_time, _where_name, _swim_sign]: wv.add_child(c)

	_sign = Look.Sign.new(Look.GREEN, 7, 4)
	_hud.add_child(_sign)
	var row := Look.row(8)
	_sign.add_child(row)
	_arrow = SignArrow.new()
	_arrow.big = 24
	row.add_child(_arrow)
	var col := Look.col(-1)
	row.add_child(col)
	_sign_text = Look.head("", 19)
	_sign_dist = Look.say("", 11.5, Look.PAPER, 700)
	col.add_child(_sign_text)
	col.add_child(_sign_dist)

	_talk = Look.plate(8, 7, Color(Look.NIGHT, 0.8), 10)
	_hud.add_child(_talk)
	var r2 := Look.row(8)
	_talk.add_child(r2)
	var pf := PanelContainer.new()
	pf.add_theme_stylebox_override("panel", Look.box(Color.WHITE, 7, 1.6, 1.6))
	pf.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	_talk_pic = TextureRect.new()
	_talk_pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_talk_pic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	_talk_pic.custom_minimum_size = Vector2(Look.px(40), Look.px(40))
	pf.add_child(_talk_pic)
	r2.add_child(pf)
	_talk_text = RichTextLabel.new()
	_talk_text.bbcode_enabled = true
	_talk_text.fit_content = true
	_talk_text.scroll_active = false
	_talk_text.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_talk_text.add_theme_font_override("normal_font", Look.text(600))
	_talk_text.add_theme_font_override("bold_font", Look.text(800))
	for k in ["normal_font_size", "bold_font_size"]: _talk_text.add_theme_font_size_override(k, Look.px(13.5))
	_talk_text.custom_minimum_size.x = Look.px(232)
	r2.add_child(_talk_text)

	_cash = _shadowed(27, Look.MINT)
	_cash.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	_hud.add_child(_cash)
	_stars = StarRow.new()
	_hud.add_child(_stars)

	# in the middle at the top: time left, how far, and a bar with a name
	var mid := Look.col(4)
	mid.name = "Mid"
	_hud.add_child(mid)
	mid.set_anchors_preset(Control.PRESET_CENTER_TOP)
	mid.grow_horizontal = Control.GROW_DIRECTION_BOTH
	var mh := Look.row(6)
	mh.alignment = BoxContainer.ALIGNMENT_CENTER
	mid.add_child(mh)
	_clock = Look.plate(12, 2, Color(Look.INK, 0.9), 8)
	_clock_text = Look.head("1:00", 26)
	_clock.add_child(_clock_text)
	mh.add_child(_clock)
	_count = Look.plate(11, 3, Look.PAPER, 8)
	_count_text = Look.head("", 20, Look.INK)
	_count.add_child(_count_text)
	mh.add_child(_count)
	_boss = Look.col(2)
	_boss.custom_minimum_size.x = Look.px(190)
	_boss_text = _shadowed(13)
	_boss_text.add_theme_font_override("font", Look.text(800))
	_boss_text.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_boss.add_child(_boss_text)
	var bf := PanelContainer.new()
	bf.add_theme_stylebox_override("panel", Look.box(Look.INK, 4, 2, 2, Color.WHITE, 1.6))
	_boss_bar = Look.Bar.new(1, Look.CORAL, 6)
	bf.add_child(_boss_bar)
	_boss.add_child(bf)
	mid.add_child(_boss)
	_foe = Look.plate(10, 6)
	_foe.custom_minimum_size.x = Look.px(168)
	_foe.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	var fo := Look.col(4)
	_foe.add_child(fo)
	_foe_text = Look.say("", 12.5, Look.PAPER, 700)
	fo.add_child(_foe_text)
	_foe_bar = Look.Bar.new(1, Look.CORAL, 7)
	fo.add_child(_foe_bar)
	mid.add_child(_foe)
	_foe.visible = false

	_note = _shadowed(27, Look.YELLOW)
	_hud.add_child(_note)
	_note.set_anchors_preset(Control.PRESET_CENTER_TOP)
	_note.grow_horizontal = Control.GROW_DIRECTION_BOTH
	_note.offset_left = 0
	_note.offset_right = 0
	_note.offset_top = Look.px(96)
	_note.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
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

	_card = CenterContainer.new()
	_card.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(_card)
	_card.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	_card.offset_top = Look.px(104)
	_card.offset_bottom = Look.px(184)
	_card_sign = Look.Sign.new(Look.GREEN, 24, 8)
	_card_text = Look.head("", 40)
	_card_sign.add_child(_card_text)
	_card.add_child(_card_sign)
	_card.modulate.a = 0

	# how fast: a plate on phones, a round dial on computers
	_speed = Look.plate(12, 5, Look.PLATE, 10)
	_hud.add_child(_speed)
	var sv := Look.col(3)
	_speed.add_child(sv)
	var sh := Look.row(6)
	sh.alignment = BoxContainer.ALIGNMENT_CENTER
	sv.add_child(sh)
	_speed_n = Look.head("0", 40)
	sh.add_child(_speed_n)
	var ku := Look.say("km/h", 12, Look.MIST, 700)
	ku.size_flags_vertical = Control.SIZE_SHRINK_END
	sh.add_child(ku)
	_speed_bar = Look.Bar.new(1, Color("4fb878"), 6)
	_speed_bar.back = Look.INK
	_speed_bar.custom_minimum_size.x = Look.px(96)
	sv.add_child(_speed_bar)
	_speed_up = Look.say("", 11, Look.YELLOW, 700)
	_speed_up.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	sv.add_child(_speed_up)
	_dial = SpeedDial.new()
	_hud.add_child(_dial)

	# the weapons, on computers
	_strip_box = Look.col(5)
	_hud.add_child(_strip_box)
	var sw := Look.row(10)
	sw.alignment = BoxContainer.ALIGNMENT_END
	_strip_name = _shadowed(16)
	_strip_name.add_theme_font_override("font", Look.text(700))
	_strip_name.size_flags_vertical = Control.SIZE_SHRINK_END
	_strip_ammo = _shadowed(42)
	sw.add_child(_strip_name)
	sw.add_child(_strip_ammo)
	_strip_box.add_child(sw)
	_strip = Look.row(4)
	_strip_box.add_child(_strip)

	_keys = Look.plate(9, 0, Look.PLATE, 9)
	_hud.add_child(_keys)
	var kh := Look.row(10)
	kh.custom_minimum_size.y = Look.px(40)
	_keys.add_child(kh)
	var kk := PanelContainer.new()
	kk.add_theme_stylebox_override("panel", Look.box(Look.PAPER, 5, 8, 2))
	kk.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	var kl := Look.say("E", 15, Look.INK, 800)
	kk.add_child(kl)
	_keys.set_meta("key", kl)
	kh.add_child(kk)
	var kt := Look.say("", 15, Look.PAPER, 600)
	kt.name = "Words"
	kt.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	kh.add_child(kt)
	_keys.set_meta("words", kt)

	_fps = Look.say("", 11, Look.PAPER, 700)
	_hud.add_child(_fps)
	_hud.visible = false
	_talk.visible = false
	_clock.visible = false
	_boss.visible = false
	_count.visible = false

func _shadowed(size: float, c := Look.PAPER) -> Label:
	var l := Look.head("", size, c)
	l.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.7))
	l.add_theme_constant_override("shadow_offset_x", 0)
	l.add_theme_constant_override("shadow_offset_y", Look.px(1))
	l.add_theme_constant_override("shadow_outline_size", Look.px(2.5))
	return l

## Where everything goes: phones have the map at the top left, computers at the bottom left.
func _lay() -> void:
	var t := pad.touch
	if _laid == int(t): return
	_laid = int(t)
	var l := maxf(Look.px(8 if t else 24), safe)
	var top := Look.px(8 if t else 20)
	_map.custom_minimum_size = Vector2(Look.px(104), Look.px(92)) if t else Vector2(Look.px(250), Look.px(168))
	for b: Look.Bar in [_hp, _ar]: b.custom_minimum_size.y = Look.px(13 if t else 17)
	_hp_n.add_theme_font_size_override("font_size", Look.px(10 if t else 13))
	_arrow.big = 24 if t else 42
	_where_name.custom_minimum_size.x = Look.px(116 if t else 330)
	_where_time.add_theme_font_size_override("font_size", Look.px(20 if t else 28))
	_where_name.add_theme_font_size_override("font_size", Look.px(12.5 if t else 16))
	_sign_text.add_theme_font_size_override("font_size", Look.px(19 if t else 30))
	_sign_dist.add_theme_font_size_override("font_size", Look.px(11.5 if t else 15.5))
	_cash.add_theme_font_size_override("font_size", Look.px(27 if t else 42))
	_boss.custom_minimum_size.x = Look.px(190 if t else 360)
	_talk_text.custom_minimum_size.x = Look.px(232 if t else 440)
	for k in ["normal_font_size", "bold_font_size"]: _talk_text.add_theme_font_size_override(k, Look.px(13.5 if t else 18))
	_talk_pic.custom_minimum_size = Vector2.ONE * Look.px(40 if t else 72)
	_note.offset_top = Look.px(96 if t else 128)
	for c: Control in [_frame, _sign, _talk, _speed, _strip_box, _keys, _dial]: c.reset_size()
	if t:
		_frame.set_anchors_and_offsets_preset(Control.PRESET_TOP_LEFT)
		_frame.position = Vector2(l, top)
		_sign.position = Vector2(l + Look.px(118), top)
		_where.set_anchors_and_offsets_preset(Control.PRESET_TOP_LEFT)
		_where.position = Vector2(l, top + Look.px(124))
		_talk.position = Vector2(l + Look.px(121), top + Look.px(56))
		_speed.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
		_speed.grow_vertical = Control.GROW_DIRECTION_BEGIN
		_speed.position = Vector2(_hud.size.x * 0.235 + safe * 0.6, _hud.size.y - _speed.size.y - Look.px(12))
	else:
		_frame.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
		_frame.grow_vertical = Control.GROW_DIRECTION_BEGIN
		_frame.offset_left = l
		_frame.offset_bottom = -Look.px(20)
		_frame.offset_top = -Look.px(20)
		_sign.position = Vector2(l, top)
		_where.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
		_where.grow_vertical = Control.GROW_DIRECTION_BEGIN
		_where.offset_left = l
		_where.offset_bottom = -Look.px(226)
		_where.offset_top = _where.offset_bottom
		_talk.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
		_talk.grow_horizontal = Control.GROW_DIRECTION_BOTH
		_talk.grow_vertical = Control.GROW_DIRECTION_BEGIN
		_talk.offset_bottom = -Look.px(28)
		_talk.offset_top = -Look.px(28)
		_talk.offset_left = 0
		_talk.offset_right = 0
	for c: Control in [_dial, _strip_box]:
		c.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
		c.grow_horizontal = Control.GROW_DIRECTION_BEGIN
		c.grow_vertical = Control.GROW_DIRECTION_BEGIN
		c.offset_right = -maxf(Look.px(24), safe)
		c.offset_left = c.offset_right
		c.offset_bottom = -Look.px(20)
		c.offset_top = c.offset_bottom
	_keys.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	_keys.grow_horizontal = Control.GROW_DIRECTION_BOTH
	_keys.grow_vertical = Control.GROW_DIRECTION_BEGIN
	_keys.offset_bottom = -Look.px(130)
	_keys.offset_top = -Look.px(130)
	_cash.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	_cash.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	_stars.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	_stars.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	_fps.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	_fps.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	var mid := _hud.get_node("Mid") as Control
	mid.anchor_left = 0.57 if t else 0.5
	mid.anchor_right = mid.anchor_left
	mid.offset_top = top

func show_hud(on: bool) -> void:
	_hud.visible = on
	if on: _laid = -1

## A whole page hides the world: it need not be drawn then.
func shade_world(solid: bool) -> void: get_viewport().disable_3d = solid

func vitals(hp: float, armour: float, cash: int, gun: String, clip: int, rest: int, loading_gun: bool) -> void:
	_lay()
	_hp.put(hp / 100)
	var c := Color("4fb878") if hp > 30 else Look.CORAL
	if _hp.colour != c:
		_hp.colour = c
		_hp.queue_redraw()
	_hp_n.text = str(ceili(hp * 1.5))
	_ar.put(armour / 100)
	var g: Node = Folk.game
	_st.put(g.breath / 100.0)
	_cash.text = Pages.money(cash)
	var bar := pad.bar_width()
	_cash.offset_right = -bar - Look.px(10)
	_cash.offset_left = _cash.offset_right
	_cash.offset_top = Look.px(11) if pad.touch else Look.px(20)
	_stars.offset_right = -maxf(Look.px(12), safe)
	_stars.offset_left = _stars.offset_right - _stars.custom_minimum_size.x
	_stars.offset_top = Look.px(52)
	_stars.offset_bottom = _stars.offset_top + _stars.custom_minimum_size.y
	_fps.offset_right = -maxf(Look.px(12), safe)
	_fps.offset_left = _fps.offset_right
	_fps.offset_top = Look.px(78)
	pad.ammo = "" if rest < 0 else ("..." if loading_gun else str(clip))
	pad.rest = maxi(rest, 0)
	_strip_box.visible = not pad.touch and not g.in_car and not g.player.floating
	if _strip_box.visible:
		_strip_name.text = "Reloading" if loading_gun else gun
		_strip_ammo.visible = rest >= 0
		_strip_ammo.text = "%d / %d" % [clip, maxi(rest, 0)]
		var have: Array = Combat.ORDER.filter(func(k: String) -> bool: return g.guns.has(k))
		var key: String = str(have) + g.gun
		if _strip.get_meta("key", "") != key:
			_strip.set_meta("key", key)
			for x in _strip.get_children():
				_strip.remove_child(x)
				x.queue_free()
			for k: String in have:
				var on: bool = k == g.gun
				var p := PanelContainer.new()
				p.custom_minimum_size = Vector2(Look.px(58), Look.px(44))
				p.add_theme_stylebox_override("panel", Look.box(Look.PAPER if on else Color(Look.NIGHT, 0.75), 7, 6, 3))
				var n := Look.say(str(Combat.ORDER.find(k) + 1), 10.5, Look.INK if on else Look.MIST, 800)
				n.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
				p.add_child(n)
				var i := Look.pic("fist" if k == "fists" else k, 19, Look.INK if on else Look.PAPER)
				i.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
				i.size_flags_vertical = Control.SIZE_SHRINK_END
				p.add_child(i)
				_strip.add_child(p)
	var kt: Label = _keys.get_meta("words")
	var key: String = "E" if not g.joy.on else ("Y" if pad.use_text in ["Drive", "Hijack", "Ride", "Fly", "Sail"] else "X")
	if _keys.get_meta("key").text != key: _keys.get_meta("key").text = key
	_keys.visible = not pad.touch and pad.use_text != "" and not g.in_car
	if kt.text != pad.use_text:
		kt.text = pad.use_text
		_keys.reset_size()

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

var _card_run: Tween
## The name of a mission or a place on a sign, for a moment.
func card(t: String, c := Look.GREEN) -> void:
	if Town.wild and c == Look.GREEN: c = Look.SPACE
	_card_text.text = t
	_card_text.add_theme_font_size_override("font_size", Look.px(40 if t.length() < 24 else 28))
	_card_sign.colour = c
	_card_sign.queue_redraw()
	if _card_run: _card_run.kill()
	_card_run = create_tween()
	_card.modulate.a = 0
	_card_run.tween_property(_card, "modulate:a", 1.0, 0.35)
	_card_run.tween_interval(1.7)
	_card_run.tween_property(_card, "modulate:a", 0.0, 0.5)

func big(t: String) -> void: card(t, Look.LOST)

## `k` from 0 to 1 shows a bar with a name, -1 only a counter.
func boss(t: String, k: float) -> void:
	_boss.visible = t != "" and k >= 0
	_count.visible = t != "" and k < 0
	if t == "": return
	if k < 0:
		if _count_text.text != t: _count_text.text = t
		return
	_boss_text.text = t
	_boss_bar.put(k)

## Somebody you aim at: name and health.
func foe(t: String, k: float) -> void:
	_foe.visible = t != "" and not _boss.visible
	if t == "": return
	_foe_text.text = t
	_foe_bar.put(k)

func sight(on: bool, at: Vector3, cam: Camera3D) -> void:
	_cross.visible = on
	if on and at != Vector3.INF and not cam.is_position_behind(at):
		_cross.position = cam.unproject_position(at)

static func metres(m: float) -> String:
	if m <= 8: return "Here"
	return "%d m" % (roundi(m / 5.0) * 5) if m < 1000 else "%.1f km" % (m / 1000.0)

func guide(t: String, m: float, turn: float, small := "") -> void:
	_sign.visible = t != ""
	if _sign_text.text != t:
		_sign_text.text = t
		_sign.reset_size()
	far = m
	_arrow.visible = m >= 0
	var d := (metres(m) if m >= 0 else "") + (", " if m >= 0 and small != "" else "") + small
	_sign_dist.visible = d != ""
	if _sign_dist.text != d:
		var n := _sign_dist.text.length() != d.length()
		_sign_dist.text = d
		if n: _sign.reset_size()
	_arrow.angle = lerp_angle(_arrow.angle, turn, 0.2)
	_arrow.queue_redraw()

func map(at: Vector2, facing: float, route: PackedVector2Array, target: Vector2) -> void:
	_map.at = at; _map.facing = facing; _map.route = route; _map.target = target
	_map.queue_redraw()

func speed(kmh: float, on: bool, high := -1.0, whole := 1.0, name := "") -> void:
	_speed.visible = on and pad.touch
	_dial.visible = on and not pad.touch
	if not on: return
	_speed_n.text = str(roundi(absf(kmh)))
	_speed_bar.put(whole)
	var c := Color("4fb878") if whole > 0.45 else Look.CORAL
	if _speed_bar.colour != c:
		_speed_bar.colour = c
		_speed_bar.queue_redraw()
	_speed_up.visible = high > 2
	_speed_up.text = "%d m up" % high
	if _dial.visible: _dial.put(absf(kmh), whole, name if high <= 2 else "%d m up" % high)

func clock(left: float) -> void:
	_clock.visible = left >= 0
	if left >= 0:
		var s := ceili(left)
		_clock_text.text = "%d:%02d" % [s / 60, s % 60]
		if _clock.get_meta("low", false) != (left < 10):
			_clock.set_meta("low", left < 10)
			_clock.add_theme_stylebox_override("panel", Look.box(Look.CORAL if left < 10 else Color(Look.INK, 0.9), 8, 12, 2))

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
		_talk_text.text = "[b][color=#ffc928]%s:[/color][/b] %s" % [l[0], l[1]] if l[0] != "" else l[1]
		var f := Cast.face(l[0])
		_talk_pic.get_parent().visible = f != null
		_talk_pic.texture = f
		_talk.reset_size()
		_talk.visible = true
		_talk_left = 1.6 + String(l[1]).length() * 0.045

# ------------------------------------------------------------ pages
func _clear() -> void:
	for c in _menu.get_children():
		_menu.remove_child(c)
		c.queue_free()

func close() -> void:
	_clear()
	shade_world(false)

func title(_done: Dictionary, _next: int, _cash_: int, _who: String, _place := "", _seen := 0) -> void: pages.front()
func _missions() -> void: pages.hub("missions")
func _settings(_back := Callable()) -> void: pages.hub("settings")
func paused(_on_job: bool) -> void: pages.pause()
func failed(word: String, why: String) -> void: pages.failed(word, why)
func passed(medal: String, rows: Array, this: int, next: int) -> void: pages.passed(medal, rows, this, next)
func departures(from: String, _cash_: int) -> void: pages.departures(from)

func shop(goods: Array, cash: int) -> void:
	pages.sheet("Corner shop", "", goods.map(func(g: Array) -> Array: return [g[1], g[2], Pages.money(g[3]), func() -> void: buy.emit(g[0], g[3]), cash >= g[3]]), "Leave")

func launches(l: Array, cash: int) -> void:
	pages.sheet("Rocket flights", "You ride the whole way, from the launch pad to the landing.", l.map(func(e: Array) -> Array: return [Places.label(e[0]) if e[0] != "newyork" else "Back to Earth", {"station": "400 km up, round the world in 92 minutes", "moon": "384,000 km away", "newyork": "Landing at the launch pad by New York"}[e[0]], Pages.money(e[1]) if e[1] else "Free", func() -> void: launch.emit(e[0]), cash >= e[1]]), "Stay here", true)

func work(l: Array) -> void:
	var rows: Array = []
	for i in l.size(): rows.append([l[i]["title"], l[i]["about"], Pages.money(l[i]["pay"]), func() -> void: job.emit(i), true])
	pages.sheet("Small jobs", "Do them as often as you like.", rows, "Not now")

func sign_look(airport: bool) -> void:
	var c := Look.YELLOW if airport else (Look.SPACE if Town.wild else Look.GREEN)
	if _sign.colour == c: return
	_sign.colour = c
	_sign.line = Look.INK if airport else Color.WHITE
	_sign.queue_redraw()
	for l: Label in [_sign_text, _sign_dist]: l.add_theme_color_override("font_color", Look.INK if airport else Look.PAPER)
	_arrow.colour = Look.INK if airport else Color.WHITE

# ------------------------------------------------------------ maps
## The panel at the left of a map.
func _panel(back: Callable) -> VBoxContainer:
	show_hud(false)
	_clear()
	shade_world(true)
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", Look.box(Look.NIGHT, 0, 0, 0))
	_menu.add_child(p)
	p.set_anchors_and_offsets_preset(Control.PRESET_LEFT_WIDE)
	var l := maxf(Look.px(12), safe)
	p.offset_right = l + Look.px(246)
	var m := MarginContainer.new()
	m.add_theme_constant_override("margin_left", l)
	m.add_theme_constant_override("margin_right", Look.px(12))
	m.add_theme_constant_override("margin_top", Look.px(10))
	m.add_theme_constant_override("margin_bottom", Look.px(8))
	p.add_child(m)
	var v := Look.col(6)
	m.add_child(v)
	var b := Look.button("Back", "", "back")
	b.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	b.custom_minimum_size.y = Look.px(38)
	b.pressed.connect(func() -> void: back.call())
	v.add_child(b)
	return v

func _row(v: Control, t: String, small: String, right: String, f: Callable, on := true) -> void:
	var b := Button.new()
	b.disabled = not on
	b.custom_minimum_size.y = Look.px(46)
	b.mouse_filter = Control.MOUSE_FILTER_PASS
	for k in ["normal", "hover", "pressed", "focus", "disabled"]:
		var s := Look.box(Color(1, 1, 1, 0.1) if k in ["hover", "pressed"] else Color.TRANSPARENT, 0)
		s.border_width_bottom = 1
		s.border_color = Look.YELLOW if k == "focus" else Look.LINE
		b.add_theme_stylebox_override(k, s)
	var h := Look.row(6)
	Look.full(h, 2, 0, 4, 0)
	b.add_child(h)
	var c := Look.wide(Look.col(-1)) as VBoxContainer
	c.alignment = BoxContainer.ALIGNMENT_CENTER
	var a := Look.head(t, 18)
	var d := Look.say(small, 11.5, Look.MIST)
	for x: Label in [a, d]:
		x.clip_text = true
		x.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
		c.add_child(x)
	h.add_child(c)
	var r := Look.say(right, 13, Look.PAPER, 800)
	r.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	h.add_child(r)
	if not on: h.modulate.a = 0.45
	b.pressed.connect(func() -> void: Sound.ui("ui-tap"))
	b.pressed.connect(f)
	v.add_child(b)

func _words(v: Control, t: String) -> void: v.add_child(Look.say(t, 13, Look.MIST, 500, true))

func _heading(v: Control, t: String, small: String) -> void:
	v.add_child(Look.head(t, 28 if t.length() < 17 else 21))
	if small != "": v.add_child(Look.say(small, 12.5, Look.MIST))

func _signs_on(m: Control) -> void:
	var h := Look.row(6)
	_menu.add_child(h)
	h.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_RIGHT)
	h.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	h.grow_vertical = Control.GROW_DIRECTION_BEGIN
	h.offset_right = -maxf(Look.px(12), safe)
	h.offset_bottom = -Look.px(12)
	for e: Array in [["minus", 1.0 / 1.7], ["plus", 1.7], ["orbit", 0.0]]:
		var b := Look.button("", "", e[0])
		b.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
		b.custom_minimum_size = Vector2(Look.px(44), Look.px(44))
		b.pressed.connect(func() -> void: m.step(e[1]))
		h.add_child(b)

static func _away(d: float) -> String: return metres(d) + ("" if metres(d) == "Here" else " from here")

func city_map(place: String, country: String, pins: Array, me: Vector3, facing: float, target: Vector3, route: PackedVector2Array, free: bool) -> void:
	var v := _panel(func() -> void: pages.pause())
	var m := CityMap.new()
	m.pins = pins
	m.me = Vector2(me.x, me.z)
	m.facing = facing
	m.route = route
	if target != Vector3.INF: m.target = Vector2(target.x, target.z)
	_menu.add_child(m)
	_menu.move_child(m, 0)
	_heading(v, place, country)
	var b := Look.scroll(v)
	if free:
		m.picked.connect(func(n: String, at: Vector3) -> void: guide_to.emit(n, at))
		for p: Array in pins: _row(b, p[0], _away(Vector2(p[1].x - me.x, p[1].z - me.z).length()), "Go", func() -> void: guide_to.emit(p[0], p[1]))
	else: _words(b, "Finish or leave the mission to be guided somewhere else.")

## The map of the Earth, with the town you are in on the left, or the one you tapped.
func earth_map(here: Earth.Town1, pins: Array, me: Vector3, facing: float, target: Vector3, route: PackedVector2Array, free: bool, cash: int) -> void:
	var back := [Callable()]
	var v := _panel(func() -> void: if back[0].is_valid(): back[0].call() else: pages.pause())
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
	_signs_on(m)
	var find := Look.field("Town, suburb or country")
	var card := Look.col(5)
	card.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(find)
	v.add_child(card)
	var local := func() -> void:
		m.chosen = null
		m.way = PackedVector2Array()
		m.queue_redraw()
		var on: int = Earth.land_at(x, z)
		back[0] = Callable()
		_heading(card, here.name if here else "Near " + near.name, Earth.lands[on][0] if on >= 0 else "At sea")
		var b := Look.scroll(card)
		if not free: _words(b, "Finish or leave the mission, and lose the police, to be guided somewhere else.")
		else:
			for p: Array in pins:
				var d := Vector2(p[1].x - me.x, p[1].z - me.z).length()
				_row(b, p[0], _away(d), "Go", func() -> void: guide_to.emit(p[0], p[1]))
			if not near.port:
				var a := Wide.airport(near)
				if Wide.road(near, a).size() > 1: _row(b, "Taxi to %s Airport" % a.name, "The nearest one, %d km away" % roundi(Wide.along(Wide.road(near, a)) / 1000), "₵%d" % Wide.fare(near, a), func() -> void: taxi.emit(a.id, true), cash >= Wide.fare(near, a))
			var l: Array = Earth.towns_near(x, z, 14000).filter(func(t: Earth.Town1) -> bool: return t != here)
			l.sort_custom(func(p: Earth.Town1, q: Earth.Town1) -> bool: return Vector2(p.x - x, p.z - z).length() < Vector2(q.x - x, q.z - z).length())
			for t: Earth.Town1 in l.slice(0, 7): _row(b, t.name, "%.1f km from here" % (Vector2(t.x - x, t.z - z).length() / 1000), "Show", func() -> void: fill[0].call(t))
	var empty := func() -> void:
		for c in card.get_children():
			card.remove_child(c)
			c.queue_free()
	fill[0] = func(t: Earth.Town1) -> void:
		empty.call()
		m.show_town(t)
		if t.k < 0:                             # a village, or a part of a town
			var base: Earth.Town1 = Earth.towns[Earth.v_ref[-1 - t.n]] if Earth.v_kind[-1 - t.n] == 0 else Earth.nearest(t.x, t.z)
			m.way = PackedVector2Array()
			_heading(card, t.name, ("Part of %s, " if Earth.v_kind[-1 - t.n] == 0 else "Near %s, ") % base.name + Earth.lands[t.land][0])
			var c := Look.scroll(card)
			var far := Vector2(Earth.dx(t.x - x), t.z - z).length()
			if not free: _words(c, "Finish or leave the mission, and lose the police, to be guided somewhere else.")
			else:
				if far < 9000: _row(c, "Guide me there", "%.1f km from here" % (far / 1000), "Go", func() -> void: guide_to.emit(t.name, Earth.local(t.x, t.z, t.y)))
				if Wide.road(near, base).size() > 1 or near == base: _row(c, "Take a taxi", "You arrive at once", "₵%d" % Wide.fare(near, base), func() -> void: taxi.emit(t.id, false), cash >= Wide.fare(near, base))
				_row(c, base.name, "The town next to it" if Earth.v_kind[-1 - t.n] else "The town it belongs to", "Show", func() -> void: fill[0].call(base))
			back[0] = func() -> void:
				empty.call()
				local.call()
			return
		var road := Wide.road(near, t)
		m.way = PackedVector2Array()
		for i in road: m.way.append(Vector2(Earth.towns[i].x, Earth.towns[i].z))
		_heading(card, t.name, Earth.lands[t.land][0] + (", the capital" if t.cap else ""))
		var b := Look.scroll(card)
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
		back[0] = func() -> void:
			empty.call()
			local.call()
	m.town.connect(func(t: Earth.Town1) -> void: fill[0].call(t))
	if free: m.picked.connect(func(n: String, at: Vector3) -> void: guide_to.emit(n, at))
	find.text_changed.connect(func(w: String) -> void:
		empty.call()
		if w.strip_edges().length() < 2:
			local.call()
			return
		var b := Look.scroll(card)
		var l := search(w, false, 24)
		for t: Earth.Town1 in l: _row(b, t.name, Earth.lands[t.land][0], "Show", func() -> void:
			find.release_focus()
			fill[0].call(t))
		for n: int in Earth.find_villages(plain(w.strip_edges()), 24 if l.size() < 12 else 12):
			var o := Earth.village(n)
			_row(b, o.name, ("In " + Earth.towns[Earth.v_ref[n]].name + ", " if Earth.v_kind[n] == 0 else "") + Earth.lands[o.land][0], "Show", func() -> void:
				find.release_focus()
				fill[0].call(o))
			l.append(o)
		if l.is_empty(): _words(b, "Nothing by that name. Try the beginning of it.")
		back[0] = func() -> void:
			find.text = ""
			empty.call()
			local.call())
	local.call()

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


func _add_button(v: Control, t: String, f: Callable, main := false) -> Button:
	var b := Look.button(t, "main" if main else "")
	b.pressed.connect(f)
	v.add_child(b)
	return b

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
	var p := Look.Sign.new(Look.YELLOW, 10, 6, Look.INK)
	p.position = Vector2(maxf(Look.px(12), safe), Look.px(12))
	_air.add_child(p)
	var c := VBoxContainer.new()
	c.add_theme_constant_override("separation", -2)
	p.add_child(c)
	c.add_child(Look.head("%s to %s" % [Places.label(from), Places.label(to)], 22, Look.INK))
	c.add_child(Look.say("%s km" % Pages.money(int(Places.distance(from, to))).trim_prefix("₵"), 12.5, Look.INK, 700))
	var f := PanelContainer.new()
	var fs := Look.board(Look.INK, 10, 4)
	fs.set_content_margin_all(4)
	f.add_theme_stylebox_override("panel", fs)
	f.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	f.grow_vertical = Control.GROW_DIRECTION_BEGIN
	f.offset_left = maxf(Look.px(14), safe)
	f.offset_bottom = -28
	_air.add_child(f)
	_air_map = RouteMap.new()
	_air_map.custom_minimum_size = Vector2(Look.px(170), Look.px(64))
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
	h.offset_right = -maxf(Look.px(14), safe)
	h.offset_bottom = -28
	_air.add_child(h)
	_air_view = _add_button(h, "Look outside", func() -> void: flight_view.emit())
	_air_quick = _add_button(h, "Faster", func() -> void: flight_quick.emit())
	var skip := _add_button(h, "Skip", func() -> void: flight_skip.emit())

func flight_share(k: float, quick: bool, inside: bool) -> void:
	if _air == null: return
	_air_quick.text = "Normal speed" if quick else "Faster"
	if _air_map == null: return
	_air_map.share = k
	_air_map.queue_redraw()
	_air_view.text = "Look outside" if inside else "Window seat"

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
	var p := Look.Sign.new(Look.SPACE, 10, 6)
	p.position = Vector2(maxf(Look.px(12), safe), Look.px(12))
	_air.add_child(p)
	p.add_child(Look.head("Back to Earth" if to == "newyork" else "To the " + Places.label(to).trim_prefix("The ").trim_prefix("the "), 22))
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 12)
	h.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	h.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	h.grow_vertical = Control.GROW_DIRECTION_BEGIN
	h.offset_right = -maxf(Look.px(14), safe)
	h.offset_bottom = -28
	_air.add_child(h)
	_air_view = null
	_air_quick = _add_button(h, "Faster", func() -> void: flight_quick.emit())
	var skip := _add_button(h, "Skip", func() -> void: flight_skip.emit())
