class_name CityMap
extends Control
## The city from above. Drag to move, pinch or turn the wheel to zoom, tap a sign to be guided there.

signal picked(name: String, at: Vector3)

var pins: Array = []         # [name, place, colour]
var me := Vector2.ZERO
var facing := 0.0
var target := Vector2.INF
var route := PackedVector2Array()
var mid := Vector2.ZERO
var zoom := 1.35
var _ground: Sprite2D
var _fingers := {}
var _moved := 0.0
var _boxes: Array = []

static var _made := {}

static func land() -> Texture2D:
	if _made.has(Town.id): return _made[Town.id]
	_made.clear()
	var n := Town._n
	var im := Image.create_from_data(n.x, n.y, false, Image.FORMAT_RF, Town._heights.to_byte_array())
	im.convert(Image.FORMAT_RH)
	_made[Town.id] = ImageTexture.create_from_image(im)
	return _made[Town.id]

static func _low() -> Color: return Color({"cairo": "d8c08c", "accra": "a7b27c", "sydney": "a9b684"}.get(Town.id, "8fb078"))

func _ready() -> void:
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	mouse_filter = MOUSE_FILTER_STOP
	var back := ColorRect.new()
	back.color = Color("3b7c9e") if Town.sea > -50 else _low()
	_ground = Sprite2D.new()
	_ground.texture = land()
	_ground.centered = false
	_ground.texture_filter = TEXTURE_FILTER_LINEAR
	var m := ShaderMaterial.new()
	m.shader = load("res://shaders/map.gdshader")
	m.set_shader_parameter("low", _low())
	m.set_shader_parameter("high", Color({"cairo": "b99a68", "accra": "8d9a66", "sydney": "a88f6c"}.get(Town.id, "7d8f6a")))
	m.set_shader_parameter("sea", Town.sea)
	_ground.material = m
	for c: CanvasItem in [back, _ground]:
		c.show_behind_parent = true
		add_child(c)
	back.mouse_filter = MOUSE_FILTER_IGNORE
	back.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	mid = me

func to_screen(p: Vector2) -> Vector2: return (p - mid) * zoom + _centre()
func _centre() -> Vector2: return Vector2((size.x + Look.px(258)) * 0.5, size.y * 0.5)

func _gui_input(e: InputEvent) -> void:
	if e is InputEventScreenTouch:
		if e.pressed:
			_fingers[e.index] = e.position
			if _fingers.size() == 1: _moved = 0
		else:
			_fingers.erase(e.index)
			if _fingers.is_empty() and _moved < 14: _tap(e.position)
	elif e is InputEventScreenDrag and _fingers.has(e.index):
		var was: Vector2 = _fingers[e.index]
		_moved += e.relative.length()
		if _fingers.size() == 1: mid -= (e.position - was) / zoom
		else:
			var o := Vector2.ZERO
			for k: int in _fingers:
				if k != e.index: o = _fingers[k]
			_zoom(clampf(e.position.distance_to(o) / maxf(was.distance_to(o), 10), 0.7, 1.4), (e.position + o) * 0.5)
			mid -= (e.position - was) / zoom * 0.5
		_fingers[e.index] = e.position
	elif e is InputEventMouseButton and e.device != InputEvent.DEVICE_ID_EMULATION:
		if e.button_index == MOUSE_BUTTON_WHEEL_UP and e.pressed: _zoom(1.15, e.position)
		elif e.button_index == MOUSE_BUTTON_WHEEL_DOWN and e.pressed: _zoom(1 / 1.15, e.position)
		elif e.button_index == MOUSE_BUTTON_LEFT:
			if e.pressed: _moved = 0
			elif _moved < 8: _tap(e.position)
	elif e is InputEventMouseMotion and e.device != InputEvent.DEVICE_ID_EMULATION and e.button_mask & MOUSE_BUTTON_MASK_LEFT:
		mid -= e.relative / zoom
		_moved += e.relative.length()
	mid = mid.clamp(Vector2(-660, -660), Vector2(820, 660))
	queue_redraw()

func step(k: float) -> void:
	if k > 0: _zoom(k, _centre())
	else:
		mid = me
		queue_redraw()

func _zoom(k: float, at: Vector2) -> void:
	var z := clampf(zoom * k, 0.45, 7.0)
	mid += (at - _centre()) * (1.0 / zoom - 1.0 / z)
	zoom = z

func _tap(p: Vector2) -> void:
	for b: Array in _boxes:
		if (b[0] as Rect2).grow(8).has_point(p):
			picked.emit(b[1][0], b[1][1])
			return

func _draw() -> void:
	_ground.position = to_screen(Town._corner - Vector2.ONE * Town._cell * 0.5)
	_ground.scale = Vector2.ONE * Town._cell * zoom
	draw_set_transform_matrix(Transform2D(Vector2(zoom, 0), Vector2(0, zoom), to_screen(Vector2.ZERO)))
	if Town._hull.size() > 2: draw_colored_polygon(Town._hull, Color("d9d3c4"))
	draw_rect(Rect2(566, -480, 124, 960), Color("b9c0c0"))
	draw_line(Vector2(655, -470), Vector2(655, 470), Color("6c7a80"), 40)
	draw_rect(Rect2(534, -46, 28, 92), Color("f5c518"))
	for h: PackedVector2Array in Town.houses(): draw_colored_polygon(h, Color("bdb3a0"))
	for l: Dictionary in Town.links: draw_polyline(l["line"], Color("a9a28f"), float(l["h"]) * 2.0 + 3.0)
	for l: Dictionary in Town.links:
		draw_polyline(l["line"], Color("f0c65a") if l["h"] > 7 else Color.WHITE, float(l["h"]) * 2.0)
		for q: Vector2 in l["line"]: draw_circle(q, l["h"], Color("f0c65a") if l["h"] > 7 else Color.WHITE)
	if route.size() > 1: draw_polyline(route, Look.CORAL, maxf(5.0, 6.0 / zoom))
	draw_set_transform_matrix(Transform2D.IDENTITY)
	_boxes.clear()
	var f := Look.title()
	for p: Array in pins:
		var q := to_screen(Vector2(p[1].x, p[1].z))
		var w := f.get_string_size(p[0], HORIZONTAL_ALIGNMENT_LEFT, -1, 26).x
		var r := Rect2(q + Vector2(-w * 0.5 - 12, -54), Vector2(w + 24, 38))
		for b: Array in _boxes:                       # signs stand above one another, never on top
			if (b[0] as Rect2).intersects(r): r.position.y = (b[0] as Rect2).position.y - 42
		draw_line(q, Vector2(q.x, r.end.y - 2), Color.WHITE, 4)
		draw_circle(q, 7, Color.WHITE, true, -1, true)
		draw_circle(q, 5, p[2], true, -1, true)
		draw_style_box(Look.board(p[2], 9, 4, Color.WHITE), r)
		draw_string(f, r.position + Vector2(12, 28), p[0], HORIZONTAL_ALIGNMENT_LEFT, -1, 26, Look.NIGHT if p[2].get_luminance() > 0.5 else Color.WHITE)
		_boxes.append([r, p])
	if target != Vector2.INF:
		draw_circle(to_screen(target), 13, Color.WHITE, true, -1, true)
		draw_circle(to_screen(target), 9, Look.CORAL, true, -1, true)
	draw_set_transform(to_screen(me), PI - facing)
	draw_circle(Vector2.ZERO, 19, Color(1, 1, 1, 0.9), true, -1, true)
	draw_colored_polygon(PackedVector2Array([Vector2(0, -14), Vector2(10, 10), Vector2(0, 5), Vector2(-10, 10)]), Look.NIGHT)
	draw_set_transform(Vector2.ZERO)
