class_name Look
## Colours, letters and panels, made like road signs. Sizes in the short functions are the ones of the web game
## and grow with `u`, so that a page has the same proportions on every screen.

const NIGHT := Color("0f2029")
const PANEL := Color("16303b")
const RAISED := Color("21444f")
const MIST := Color("a9c0c8")
const PAPER := Color("f5f8f4")
const GREEN := Color("006b4d")
const SPACE := Color("14509f")
const CORAL := Color("ff5f42")
const YELLOW := Color("ffc928")
const INK := Color("0b171d")
const SAND := MIST
const MINT := Color("86e6ae")
const ICE := Color("7cc8f2")
const LOST := Color("a5281a")
const PLATE := Color(0.047, 0.11, 0.141, 0.8)
const LINE := Color(1, 1, 1, 0.1)

static var u := 2.1
static var _fonts := {}

static func px(n: float) -> int: return roundi(n * u)

static func title(weight := 800) -> Font: return _font("sofia", weight)
static func text(weight := 600) -> Font: return _font("overpass", weight)
static func _font(n: String, w: int) -> Font:
	var k := "%s%d" % [n, w]
	if not _fonts.has(k):
		var f := FontVariation.new()
		var wght := {TextServerManager.get_primary_interface().name_to_tag("wght"): w}
		f.base_font = load("res://ui/%s.ttf" % n)
		f.variation_opentype = wght
		# letters of other languages, and the sign for cedis: a browser has no fonts of its own to fall back on
		var more: Array[Font] = []
		for e: String in ["sofia-ext", "overpass-ext", "overpass-viet"] if n == "sofia" else ["overpass-ext", "overpass-viet"]:
			var v := FontVariation.new()
			v.base_font = load("res://ui/%s.ttf" % e)
			v.variation_opentype = wght
			more.append(v)
		more.append(load("res://ui/spare.otf"))
		f.fallbacks = more
		_fonts[k] = f
	return _fonts[k]

static func icon(n: String) -> Texture2D: return load("res://ui/icons/%s.svg" % n)

static func board(c: Color, round := 14, pad := 18, edge := Color.TRANSPARENT) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = c
	s.set_corner_radius_all(round)
	s.set_content_margin_all(pad)
	s.content_margin_top = pad * 0.7
	s.content_margin_bottom = pad * 0.7
	s.anti_aliasing_size = 1.0
	if edge.a > 0:
		s.set_border_width_all(4)
		s.border_color = edge
		s.border_blend = false
	return s

## A box in web sizes: corner, room left and right, room above and below, edge.
static func box(c: Color, r := 8.0, x := 0.0, y := 0.0, edge := Color.TRANSPARENT, wide := 2.0) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = c
	s.set_corner_radius_all(px(r))
	s.content_margin_left = x * u
	s.content_margin_right = x * u
	s.content_margin_top = y * u
	s.content_margin_bottom = y * u
	s.anti_aliasing_size = 1.0
	if edge.a > 0:
		s.set_border_width_all(maxi(1, px(wide)))
		s.border_color = edge
	return s

static func label(t: String, size: int, heading := false, c := Color.WHITE) -> Label:
	var l := Label.new()
	l.text = t
	l.add_theme_font_override("font", title() if heading else text())
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", c)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l

## Plain words, and headings in the narrow letters. Sizes as on the web.
static func say(t: String, size := 14.0, c := PAPER, weight := 500, wrap := false) -> Label:
	var l := label(t, px(size), false, c)
	l.add_theme_font_override("font", text(weight))
	l.add_theme_constant_override("line_spacing", px(size * 0.1))
	if wrap: l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	return l

static func head(t: String, size := 22.0, c := PAPER) -> Label:
	var l := label(t, px(size), true, c)
	l.add_theme_constant_override("line_spacing", -px(size * 0.12))
	return l

static func pic(n: String, size := 20.0, c := Color.WHITE) -> TextureRect:
	var t := TextureRect.new()
	t.texture = icon(n)
	t.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	t.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	t.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	t.custom_minimum_size = Vector2(px(size * t.texture.get_width() / t.texture.get_height()), px(size))
	t.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	t.modulate = c
	t.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return t

static func row(gap := 8.0) -> HBoxContainer:
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", px(gap))
	h.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return h

static func col(gap := 8.0) -> VBoxContainer:
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", px(gap))
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return v

static func wide(c: Control) -> Control:
	c.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	return c

static func gap(n: float) -> Control:
	var c := Control.new()
	c.custom_minimum_size = Vector2(px(n), px(n))
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return c

static func full(c: Control, l := 0.0, t := 0.0, r := 0.0, b := 0.0) -> Control:
	c.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	c.offset_left = l * u
	c.offset_top = t * u
	c.offset_right = -r * u
	c.offset_bottom = -b * u
	return c

static func fill(c: Color) -> ColorRect:
	var r := ColorRect.new()
	r.color = c
	r.set_anchors_preset(Control.PRESET_FULL_RECT)
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return r

static func rule(c := LINE) -> ColorRect:
	var r := ColorRect.new()
	r.color = c
	r.custom_minimum_size.y = maxf(1, u * 0.6)
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return r

static func _paint(b: Button, k: Array, c: Color) -> void:
	for n: String in k:
		b.add_theme_color_override("font" + n + "_color", c)
		b.add_theme_color_override("icon" + (n if n != "" else "_normal") + "_color", c)

## kind: "" the usual one, "main" the one thing to do, "white", "plain" without a plate, "yellow", "space"
static func button(t: String, kind: Variant = "", pic := "") -> Button:
	if kind is bool: kind = "main" if kind else ""
	var b := Button.new()
	b.text = t
	b.focus_mode = Control.FOCUS_ALL
	b.add_theme_font_override("font", text(700))
	b.add_theme_font_size_override("font_size", px(14))
	b.add_theme_constant_override("h_separation", px(8))
	if pic != "":
		b.icon = icon(pic)
		b.add_theme_constant_override("icon_max_width", px(16))
	var c: Color = {"": RAISED, "main": CORAL, "white": PAPER, "plain": Color.TRANSPARENT, "yellow": YELLOW, "space": SPACE}[kind]
	var on: Color = INK if kind in ["main", "white", "yellow"] else PAPER
	b.add_theme_stylebox_override("normal", box(c, 8, 18, 7))
	b.add_theme_stylebox_override("hover", box(c.lightened(0.12) if kind != "white" else Color.WHITE, 8, 18, 7))
	b.add_theme_stylebox_override("pressed", box(c.darkened(0.12), 8, 18, 7))
	b.add_theme_stylebox_override("disabled", box(Color(c, c.a * 0.4), 8, 18, 7))
	var f := box(Color.TRANSPARENT, 8, 18, 7, YELLOW, 3)
	b.add_theme_stylebox_override("focus", f)
	_paint(b, ["", "_hover", "_pressed", "_hover_pressed", "_focus"], on)
	_paint(b, ["_disabled"], Color(on, 0.45))
	b.custom_minimum_size.y = px(44)
	b.pressed.connect(func() -> void: Sound.ui("ui-go" if kind == "main" else ("ui-back" if pic == "back" else "ui-tap")))
	return b

## One of several: white when it is the one.
static func opt(t: String, on: bool, small := "") -> Button:
	var b := Button.new()
	b.text = t if small == "" else ""
	b.alignment = HORIZONTAL_ALIGNMENT_LEFT
	b.add_theme_font_override("font", text(700))
	b.add_theme_font_size_override("font_size", px(14))
	b.custom_minimum_size.y = px(44)
	b.set_meta("label", t)
	if small != "":
		var v := col(0)
		full(v, 14, 0, 6, 0)
		v.alignment = BoxContainer.ALIGNMENT_CENTER
		v.add_child(say(t, 14, PAPER, 700))
		v.add_child(say(small, 11.5, MIST, 500))
		b.add_child(v)
		for l: Label in v.get_children():
			l.clip_text = true
			l.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	set_opt(b, on)
	b.pressed.connect(func() -> void: Sound.ui("ui-pick"))
	return b

static func set_opt(b: Button, on: bool) -> void:
	var c := PAPER if on else Color(1, 1, 1, 0.06)
	b.add_theme_stylebox_override("normal", box(c, 8, 14, 6))
	b.add_theme_stylebox_override("hover", box(PAPER if on else Color(1, 1, 1, 0.14), 8, 14, 6))
	b.add_theme_stylebox_override("pressed", box(PAPER if on else Color(1, 1, 1, 0.2), 8, 14, 6))
	b.add_theme_stylebox_override("focus", box(Color.TRANSPARENT, 8, 14, 6, YELLOW, 2))
	_paint(b, ["", "_hover", "_pressed", "_hover_pressed", "_focus"], INK if on else PAPER)
	if b.get_child_count() and b.get_child(0) is VBoxContainer:
		b.get_child(0).get_child(0).add_theme_color_override("font_color", INK if on else PAPER)
		b.get_child(0).get_child(1).add_theme_color_override("font_color", RAISED if on else MIST)

## The plate with a round number, as on a road map.
static func shield(n: String, size := 40.0, c := PAPER, on := INK) -> Control:
	var s := Shield.new()
	s.words = n
	s.colour = c
	s.ink = on
	s.custom_minimum_size = Vector2(px(size), px(size))
	s.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	return s

class Shield extends Control:
	var words := ""
	var colour := PAPER
	var ink := INK
	func _ready() -> void: mouse_filter = MOUSE_FILTER_IGNORE
	func _draw() -> void:
		var w := size.x
		var h := size.y
		var p := PackedVector2Array()
		for i in 9: p.append(Vector2(w * 0.14, h * 0.14) + Vector2(-w * 0.14, 0).rotated(i * PI / 16))
		for i in 9: p.append(Vector2(w * 0.86, h * 0.14) + Vector2(0, -w * 0.14).rotated(i * PI / 16))
		for i in 13: p.append(Vector2(w * 0.5, h * 0.42) + Vector2(cos(i * PI / 12) * w * 0.5, sin(i * PI / 12) * h * 0.58))
		draw_colored_polygon(p, colour)
		p.append(p[0])
		draw_polyline(p, colour, 1.5, true)
		var f := Look.title()
		var fs := int(h * (0.62 if words.length() < 3 else 0.46))
		var tw := f.get_string_size(words, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x
		draw_string(f, Vector2((w - tw) * 0.5, h * 0.48 + fs * 0.34), words, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, ink)

## A road sign: a coloured plate with a white line just inside its edge.
class Sign extends MarginContainer:
	var colour := GREEN
	var line := Color.WHITE
	var ring := Color.TRANSPARENT      # drawn round it when it is the chosen one
	func _init(c := GREEN, x := 14.0, y := 10.0, l := Color.WHITE) -> void:
		colour = c
		line = l
		mouse_filter = MOUSE_FILTER_IGNORE
		for k in ["left", "right"]: add_theme_constant_override("margin_" + k, Look.px(x + 4))
		for k in ["top", "bottom"]: add_theme_constant_override("margin_" + k, Look.px(y + 4))
	func _draw() -> void:
		var r := Rect2(Vector2.ZERO, size)
		if ring.a > 0: draw_style_box(Look.box(ring, 14), r.grow(Look.px(3)))
		draw_style_box(Look.box(colour, 11), r)
		draw_style_box(Look.box(colour, 9, 0, 0, line, 2), r.grow(-Look.px(2.6)))
	func _notification(w: int) -> void:
		if w == NOTIFICATION_RESIZED: queue_redraw()

static func plate(x := 14.0, y := 10.0, c := PLATE, r := 10.0) -> PanelContainer:
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", box(c, r, x, y))
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return p

## A thin bar, full at 1.
class Bar extends Control:
	var share := 1.0
	var colour := MINT
	var back := Color(0, 0, 0, 0.35)
	func _init(k := 1.0, c := MINT, tall := 5.0) -> void:
		share = k
		colour = c
		custom_minimum_size.y = maxf(3, Look.px(tall))
		mouse_filter = MOUSE_FILTER_IGNORE
		size_flags_horizontal = SIZE_EXPAND_FILL
		size_flags_vertical = SIZE_SHRINK_CENTER
	func put(k: float) -> void:
		if absf(k - share) > 0.002:
			share = k
			queue_redraw()
	func _draw() -> void:
		draw_style_box(Look.box(back, 1.5), Rect2(Vector2.ZERO, size))
		if share > 0.004: draw_style_box(Look.box(colour, 1.5), Rect2(0, 0, maxf(3, size.x * clampf(share, 0, 1)), size.y))

## Name on the left, number on the right, a bar below.
static func meter(name: String, value: String, k: float, c := MINT) -> VBoxContainer:
	var v := col(4)
	var h := row(4)
	h.add_child(wide(say(name, 13, MIST, 500)))
	h.add_child(say(value, 13, PAPER, 800))
	v.add_child(h)
	v.add_child(Bar.new(k, c))
	wide(v)
	return v

## On and off.
static func switch(on: bool, f: Callable) -> Button:
	var b := Button.new()
	b.toggle_mode = true
	b.button_pressed = on
	b.custom_minimum_size = Vector2(px(64), px(36))
	b.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	var knob := Panel.new()
	knob.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b.add_child(knob)
	var show := func() -> void:
		var o := b.button_pressed
		for k in ["normal", "hover", "pressed", "hover_pressed"]: b.add_theme_stylebox_override(k, box(GREEN if o else INK, 7, 0, 0, Color(1, 1, 1, 0.85 if o else 0.28), 2))
		b.add_theme_stylebox_override("focus", box(Color.TRANSPARENT, 7, 0, 0, YELLOW, 2))
		knob.add_theme_stylebox_override("panel", box(PAPER if o else MIST, 5))
		knob.size = Vector2(px(26), px(26))
		knob.position = Vector2(px(33 if o else 5), px(5))
	show.call()
	b.toggled.connect(func(o: bool) -> void:
		show.call()
		Sound.ui("ui-on" if o else "ui-off")
		f.call(o))
	return b

## A slider with a minus, a plus and the value beside it.
static func slider(v: float, low: float, high: float, step: float, words: Callable, f: Callable) -> HBoxContainer:
	var h := row(14)
	var s := HSlider.new()
	s.min_value = low
	s.max_value = high
	s.step = step
	s.value = v
	s.custom_minimum_size = Vector2(px(120), px(44))
	wide(s)
	var trackbox := box(RAISED, 3, 0, 2.5)
	s.add_theme_stylebox_override("slider", trackbox)
	for k in ["grabber_area", "grabber_area_highlight"]: s.add_theme_stylebox_override(k, box(MINT, 3, 0, 2.5))
	var g := GradientTexture2D.new()
	g.width = px(14)
	g.height = px(26)
	var gr := Gradient.new()
	gr.colors = PackedColorArray([PAPER, PAPER])
	g.gradient = gr
	for k in ["grabber", "grabber_highlight", "grabber_disabled"]: s.add_theme_icon_override(k, g)
	var n := head(words.call(v), 21)
	n.custom_minimum_size.x = px(58)
	n.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	n.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	s.value_changed.connect(func(x: float) -> void:
		n.text = words.call(x)
		f.call(x))
	for k in [-1, 1]:
		var b := button("", "", "minus" if k < 0 else "plus")
		b.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
		b.custom_minimum_size = Vector2(px(44), px(44))
		for q in ["normal", "hover", "pressed", "focus"]:
			var sb: StyleBoxFlat = b.get_theme_stylebox(q)
			sb.content_margin_left = px(6)
			sb.content_margin_right = px(6)
		b.pressed.connect(func() -> void: s.value += k * step)
		h.add_child(b)
		if k < 0: h.add_child(s)
	h.add_child(n)
	return h

static func field(hint: String) -> LineEdit:
	var e := LineEdit.new()
	e.placeholder_text = hint
	e.add_theme_font_override("font", text(500))
	e.add_theme_font_size_override("font_size", px(15))
	e.add_theme_color_override("font_color", INK)
	e.add_theme_color_override("font_placeholder_color", Color(INK, 0.6))
	e.add_theme_color_override("caret_color", INK)
	e.add_theme_color_override("clear_button_color", INK)
	e.right_icon = null
	if Web.on and Web.phone:
		e.virtual_keyboard_enabled = false
		e.focus_entered.connect(func() -> void:
			e.release_focus.call_deferred()
			e.text = Web.ask(hint, e.text)
			e.text_changed.emit(e.text))
	for k in ["normal", "focus"]:
		var s := box(PAPER, 8, 0, 0)
		s.content_margin_left = px(42)
		s.content_margin_right = px(10)
		e.add_theme_stylebox_override(k, s)
	var p := pic("search", 18, INK)
	p.position = Vector2(px(14), px(13))
	e.add_child(p)
	e.custom_minimum_size.y = px(44)
	e.clear_button_enabled = true
	return e

## Something that scrolls; returns the column inside.
static func scroll(into: Control, gap_ := 0.0) -> VBoxContainer:
	var sc := ScrollContainer.new()
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	sc.follow_focus = true
	sc.scroll_deadzone = px(6)
	var bar := sc.get_v_scroll_bar()
	for k in ["grabber", "grabber_highlight", "grabber_pressed"]: bar.add_theme_stylebox_override(k, box(Color(1, 1, 1, 0.22), 3, 2, 0))
	bar.add_theme_stylebox_override("scroll", box(Color.TRANSPARENT, 0, 2, 0))
	var b := col(gap_)
	wide(b)
	b.mouse_filter = Control.MOUSE_FILTER_PASS
	sc.add_child(b)
	into.add_child(sc)
	return b
