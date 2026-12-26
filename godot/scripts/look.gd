class_name Look
## Colours, fonts and panels: made like road signs.

const NIGHT := Color("0b1c23")
const PANEL := Color("12303b")
const GREEN := Color("0b6b47")
const CORAL := Color("ff6b4a")
const YELLOW := Color("f5c518")
const INK := Color("101214")
const SAND := Color("e9dfca")

static func title(weight := 800) -> Font:
	var f := FontVariation.new()
	f.base_font = load("res://ui/sofia.ttf")
	f.variation_opentype = {"wght": weight}
	return f

static func text(weight := 600) -> Font:
	var f := FontVariation.new()
	f.base_font = load("res://ui/overpass.ttf")
	f.variation_opentype = {"wght": weight}
	return f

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

static func label(t: String, size: int, heading := false, c := Color.WHITE) -> Label:
	var l := Label.new()
	l.text = t
	l.add_theme_font_override("font", title() if heading else text())
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", c)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l

static func button(t: String, main := false) -> Button:
	var b := Button.new()
	b.text = t
	b.alignment = HORIZONTAL_ALIGNMENT_LEFT
	b.add_theme_font_override("font", title())
	b.add_theme_font_size_override("font_size", 44 if main else 34)
	b.add_theme_stylebox_override("normal", board(CORAL if main else PANEL, 12, 22))
	b.add_theme_stylebox_override("hover", board(Color.WHITE, 12, 22))
	b.add_theme_stylebox_override("pressed", board(SAND, 12, 22))
	b.add_theme_stylebox_override("focus", board(Color.TRANSPARENT, 12, 22, Color.WHITE))
	for k in ["font_hover_color", "font_pressed_color", "font_hover_pressed_color"]:
		b.add_theme_color_override(k, NIGHT)
	b.add_theme_color_override("font_color", Color.WHITE)
	b.add_theme_color_override("font_focus_color", Color.WHITE)
	b.custom_minimum_size = Vector2(340, 72)
	b.pressed.connect(func() -> void: Sound.play("ui-go" if main else "ui-tap", -6))
	return b
