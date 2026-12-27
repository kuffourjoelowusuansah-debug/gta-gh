class_name EarthMap
extends Control
## One map from the street under your feet to the whole Earth. Drag to move, pinch or turn the wheel to zoom, tap a sign or a town.

signal picked(name: String, at: Vector3)
signal town(t: Earth.Town1)

const WHOLE := 0.0011                         # pixels to a metre when the whole Earth is seen
const PIC := Vector2i(300, 250)

var pins: Array = []
var me := Vector2.ZERO                       # in the drawn world, as pins, route and target
var facing := 0.0
var target := Vector2.INF
var route := PackedVector2Array()
var chosen: Earth.Town1
var way := PackedVector2Array()            # the road to the chosen town, in degrees of the world (metres)
var mx := 0.0                                      # the middle, in world metres
var mz := 0.0
var zoom := 1.35
var panel := Look.px(258)
var _fingers := {}
var _moved := 0.0
var _boxes: Array = []
var _dots: Array = []
var _world: TextureRect
var _near: TextureRect
var _job := -1
var _made: Array = []                      # [x, z, metres to a point] of the picture
var _next: Array = []
var _bytes: PackedByteArray
var _still := 0.0
var _streets: Control

static var lines: Array = []               # [kind, box, points] in metres
static var names: Array = []
static var _tint: Texture2D

static func load_lines() -> void:
	if lines.size(): return
	var f := FileAccess.open("res://earth/borders.dat", FileAccess.READ)
	while f.get_position() < f.get_length():
		var k := f.get_8()
		var n := f.get_16()
		var b := f.get_buffer(n * 4)
		var p := PackedVector2Array()
		p.resize(n)
		var box := Rect2()
		for i in n:
			p[i] = Vector2(b.decode_s16(i * 4), b.decode_s16(i * 4 + 2)) * (Earth.M / 180.0)
			box = Rect2(p[i], Vector2.ZERO) if i == 0 else box.expand(p[i])
		lines.append([k, box, p])
	names = JSON.parse_string(FileAccess.get_file_as_string("res://earth/names.json"))
	_tint = load("res://ui/world.png")

func _ready() -> void:
	load_lines()
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	mouse_filter = MOUSE_FILTER_STOP
	clip_contents = true
	var back := ColorRect.new()
	back.color = Color("2f6f91")
	back.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	_world = TextureRect.new()
	_world.texture = _tint
	_world.stretch_mode = TextureRect.STRETCH_TILE
	_near = TextureRect.new()
	_near.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_near.stretch_mode = TextureRect.STRETCH_SCALE
	var m := ShaderMaterial.new()
	m.shader = load("res://shaders/map.gdshader")
	m.set_shader_parameter("sea", 0.0)
	_near.material = m
	_near.visible = false
	for c: Control in [back, _world, _near]:
		c.show_behind_parent = true
		c.mouse_filter = MOUSE_FILTER_IGNORE
		add_child(c)
	mx = me.x + Earth.ox
	mz = me.y + Earth.oz
	_ask()

func _exit_tree() -> void:
	if _job >= 0: WorkerThreadPool.wait_for_task_completion(_job)

func _centre() -> Vector2: return Vector2((size.x + panel) * 0.5, size.y * 0.5)
func to_screen(x: float, z: float) -> Vector2: return Vector2(Earth.dx(x - mx) * zoom, (z - mz) * zoom) + _centre()
func here(p: Vector2) -> Vector2: return to_screen(p.x + Earth.ox, p.y + Earth.oz)
func show_town(t: Earth.Town1) -> void:
	chosen = t
	mx = t.x
	mz = t.z
	zoom = clampf(zoom, 0.02, 0.05) if t.k >= 0 else maxf(zoom, 0.12)
	_changed()

func _changed() -> void:
	mx = Earth.dx(mx)
	mz = clampf(mz, -262000, 262000)
	_still = 0
	queue_redraw()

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
		if _fingers.size() == 1: _shift(e.position - was)
		else:
			var o := Vector2.ZERO
			for k: int in _fingers:
				if k != e.index: o = _fingers[k]
			_zoom(clampf(e.position.distance_to(o) / maxf(was.distance_to(o), 10), 0.7, 1.4), (e.position + o) * 0.5)
			_shift((e.position - was) * 0.5)
		_fingers[e.index] = e.position
	elif e is InputEventMouseButton and e.device != InputEvent.DEVICE_ID_EMULATION:
		if e.button_index == MOUSE_BUTTON_WHEEL_UP and e.pressed: _zoom(1.2, e.position)
		elif e.button_index == MOUSE_BUTTON_WHEEL_DOWN and e.pressed: _zoom(1 / 1.2, e.position)
		elif e.button_index == MOUSE_BUTTON_LEFT:
			if e.pressed: _moved = 0
			elif _moved < 8: _tap(e.position)
	elif e is InputEventMouseMotion and e.device != InputEvent.DEVICE_ID_EMULATION and e.button_mask & MOUSE_BUTTON_MASK_LEFT:
		_shift(e.relative)
		_moved += e.relative.length()

func _shift(by: Vector2) -> void:
	mx -= by.x / zoom
	mz -= by.y / zoom
	_changed()

func step(k: float) -> void:
	if k > 0:
		_zoom(k, _centre())
		return
	mx = me.x + Earth.ox
	mz = me.y + Earth.oz
	zoom = maxf(zoom, 1.35)
	_changed()

func _zoom(k: float, at: Vector2) -> void:
	var z := clampf(zoom * k, WHOLE, 5.0)
	var d := at - _centre()
	mx += d.x * (1.0 / zoom - 1.0 / z)
	mz += d.y * (1.0 / zoom - 1.0 / z)
	zoom = z
	_changed()

func _tap(p: Vector2) -> void:
	for b: Array in _boxes:
		if (b[0] as Rect2).grow(8).has_point(p):
			picked.emit(b[1][0], b[1][1])
			return
	var best: Array = []
	var far := 34.0
	for d: Array in _dots:
		var l: float = minf((d[0] as Vector2).distance_to(p), 0.0 if (d[2] as Rect2).has_point(p) else INF)
		if l < far:
			far = l
			best = d
	if best.size(): town.emit(best[1] if best[1] is Earth.Town1 else Earth.village(best[1]))

# ---------------------------------------------------------------- the ground, painted once you stand still
func _process(dt: float) -> void:
	if _job >= 0 and WorkerThreadPool.is_task_completed(_job):
		WorkerThreadPool.wait_for_task_completion(_job)
		_job = -1
		var im := Image.create_from_data(PIC.x, PIC.y, false, Image.FORMAT_RF, _bytes)
		im.convert(Image.FORMAT_RH)
		_near.texture = ImageTexture.create_from_image(im)
		_made = _next
		queue_redraw()
	_still += dt
	if _still > 0.12 and _job < 0: _ask()

func _ask() -> void:
	if zoom < 0.006: return
	var step := 1.25 * maxf(get_viewport_rect().size.x - panel, 700.0) / zoom / PIC.x
	if _made.size() and absf(Earth.dx(mx - _made[0])) < step * 30 and absf(mz - _made[1]) < step * 18 and step / float(_made[2]) < 1.04 and step / float(_made[2]) > 0.6: return
	_next = [mx, mz, step]
	var c := Earth.tint_at(mx, mz)
	c = c.lerp(Color("a9b88a"), 0.45)
	(_near.material as ShaderMaterial).set_shader_parameter("low", c.lightened(0.12))
	(_near.material as ShaderMaterial).set_shader_parameter("high", c.darkened(0.12))
	_job = WorkerThreadPool.add_task(_paint.bind(mx, mz, step), true, "map")

func _paint(cx: float, cz: float, step: float) -> void:
	var out := PackedFloat32Array()
	out.resize(PIC.x * PIC.y)
	for j in PIC.y:
		var z := clampf(cz + (j - PIC.y * 0.5 + 0.5) * step, -269000, 269000)
		for i in PIC.x:
			var r := Earth.raw(cx + (i - PIC.x * 0.5 + 0.5) * step, z)
			out[j * PIC.x + i] = maxf(r.x * 0.5, r.y / 40.0) + 0.1 if r.y > 0 else r.y / 60.0
	_bytes = out.to_byte_array()

# ---------------------------------------------------------------- drawing
func _draw() -> void:
	var see := Rect2(mx - _centre().x / zoom, mz - _centre().y / zoom, size.x / zoom, size.y / zoom)
	var wide := Earth.ROUND * zoom
	_world.size = Vector2(_tint.get_size())
	_world.stretch_mode = TextureRect.STRETCH_SCALE
	_world.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_world.visible = false
	var o := to_screen(-Earth.ROUND * 0.5, -270000)
	while o.x > 0: o.x -= wide
	if zoom < 0.02 or _made.is_empty():
		while o.x < size.x:
			draw_texture_rect(_tint, Rect2(o, Vector2(wide, wide * 0.5)), false)
			o.x += wide
	else:                                     # under the finer picture, for the edges until the next one is ready
		_world.visible = true
		_world.size = Vector2(wide, wide * 0.5)
		_world.position = o if o.x + wide > _centre().x else o + Vector2(wide, 0)
	_near.visible = _made.size() > 0 and zoom >= 0.006
	if _near.visible:
		_near.size = Vector2(PIC) * float(_made[2]) * zoom
		_near.position = to_screen(_made[0], _made[1]) - _near.size * 0.5
		if zoom < 0.02 : _near.visible = false
	# coasts and borders
	if zoom < 0.35:
		for l: Array in lines:
			var b: Rect2 = l[1]
			var off := Earth.dx(b.get_center().x - mx) + mx - b.get_center().x
			if not see.intersects(Rect2(b.position + Vector2(off, 0), b.size).grow(10 / zoom)): continue
			if maxf(b.size.x, b.size.y) * zoom < 2.5: continue
			if l[0] == 0 and zoom >= 0.02: continue
			draw_set_transform_matrix(Transform2D(Vector2(zoom, 0), Vector2(0, zoom), Vector2(off - mx, -mz) * zoom + _centre()))
			draw_polyline(l[2], Color("f6efe0") if l[0] else Color(0.06, 0.2, 0.28, 0.6), (2.2 if l[0] else 1.3) / zoom)
		draw_set_transform_matrix(Transform2D.IDENTITY)
	if zoom > 0.012: _draw_roads(see)
	if zoom > 0.09: _draw_streets()
	var f := Look.title()
	if way.size() > 1:
		var s := PackedVector2Array()
		for p in way: s.append(to_screen(p.x, p.y))
		draw_polyline(s, Color.WHITE, 8, true)
		draw_polyline(s, Color("2c6fa8"), 5, true)
	elif route.size() > 1 and zoom > 0.03:
		var s := PackedVector2Array()
		for p in route: s.append(here(p))
		draw_polyline(s, Look.CORAL, 6, true)
	var taken: Array[Rect2] = []
	_draw_towns(see, f, taken)
	if zoom > 0.055 or chosen and chosen.k < 0: _draw_villages(f, taken)
	if zoom < 0.035: _draw_lands(f, taken)
	_boxes.clear()
	if zoom > 0.25:
		for p: Array in pins:
			var q := here(Vector2(p[1].x, p[1].z))
			var w := f.get_string_size(p[0], HORIZONTAL_ALIGNMENT_LEFT, -1, 26).x
			var r := Rect2(q + Vector2(-w * 0.5 - 12, -54), Vector2(w + 24, 38))
			for b: Array in _boxes:
				if (b[0] as Rect2).intersects(r): r.position.y = (b[0] as Rect2).position.y - 42
			draw_line(q, Vector2(q.x, r.end.y - 2), Color.WHITE, 4)
			draw_circle(q, 7, Color.WHITE, true, -1, true)
			draw_circle(q, 5, p[2], true, -1, true)
			draw_style_box(Look.board(p[2], 9, 4, Color.WHITE), r)
			draw_string(f, r.position + Vector2(12, 28), p[0], HORIZONTAL_ALIGNMENT_LEFT, -1, 26, Look.NIGHT if p[2].get_luminance() > 0.5 else Color.WHITE)
			_boxes.append([r, p])
	if target != Vector2.INF and zoom > 0.03:
		draw_circle(here(target), 13, Color.WHITE, true, -1, true)
		draw_circle(here(target), 9, Look.CORAL, true, -1, true)
	draw_set_transform(here(me), PI - facing)
	draw_circle(Vector2.ZERO, 19, Color(1, 1, 1, 0.92), true, -1, true)
	draw_colored_polygon(PackedVector2Array([Vector2(0, -14), Vector2(10, 10), Vector2(0, 5), Vector2(-10, 10)]), Look.NIGHT)
	draw_set_transform(Vector2.ZERO)

func _draw_roads(see: Rect2) -> void:
	var c := see.get_center()
	var skip := clampi(int(6.0 / (zoom * 14.0)), 1, 60)
	var w := clampf(8.8 * zoom, 1.6 if zoom < 0.05 else 3.0, 60)
	for river: bool in [true, false]:
		if river and zoom < 0.02: continue
		var l := Earth.rivers_near(c.x, c.y, maxf(see.size.x, see.size.y) * 0.5) if river else Earth.roads_near(c.x, c.y, maxf(see.size.x, see.size.y) * 0.5)
		if l.size() > 230: l = l.slice(0, 230)
		for n: int in l:
			var q := Earth.way(n, river)
			var s := PackedVector2Array()
			var m := q.x.size()
			var i := 0
			while i < m:
				s.append(to_screen(q.x[i] * 0.1, q.z[i] * 0.1))
				if i == m - 1: break
				i = mini(i + skip, m - 1)
			if s.size() < 2 or absf(s[0].x - s[-1].x) > size.x * 4: continue
			if river: draw_polyline(s, Color("4d93b3"), maxf(1.6, q.half * 2 * zoom))
			else:
				if zoom > 0.03: draw_polyline(s, Color("9b9482"), w + 2)
				draw_polyline(s, Color("fff6dc"), w)

## The streets of the town you are in.
func _draw_streets() -> void:
	draw_set_transform_matrix(Transform2D(Vector2(zoom, 0), Vector2(0, zoom), here(Vector2.ZERO)))
	if Town._hull.size() > 2: draw_colored_polygon(Town._hull, Color("d9d3c4"))
	if Town.spots.has("airport"):
		draw_rect(Rect2(566, -480, 124, 960), Color("b9c0c0"))
		draw_line(Vector2(655, -470), Vector2(655, 470), Color("6c7a80"), 40)
		draw_rect(Rect2(534, -46, 28, 92), Color("f5c518"))
	if zoom > 0.4:
		for h: PackedVector2Array in Town.houses(): draw_colored_polygon(h, Color("bdb3a0"))
	for l: Dictionary in Town.links:
		if not l.has("way"): draw_polyline(l["line"], Color("a9a28f"), float(l["h"]) * 2.0 + 3.0)
	for l: Dictionary in Town.links:
		if l.has("way"): continue
		var c := Color("f0c65a") if l["h"] > 7 else Color.WHITE
		draw_polyline(l["line"], c, float(l["h"]) * 2.0)
		if zoom > 0.4:
			for q: Vector2 in l["line"]: draw_circle(q, l["h"], c)
	draw_set_transform_matrix(Transform2D.IDENTITY)

func _draw_towns(see: Rect2, f: Font, taken: Array[Rect2]) -> void:
	_dots.clear()
	var least := 5
	for e: Array in [[0.0, 4], [0.0028, 3], [0.007, 2], [0.016, 1], [0.034, 0]]:
		if zoom >= e[0]: least = e[1]
	var list: Array[Earth.Town1] = []
	var half := maxf(see.size.x, see.size.y) * 0.5
	if half > 60000: list = Earth.towns
	else: list = Earth.towns_near(mx, mz, half + 1000)
	var show: Array = []
	for t in list:
		if t.k < least and t != chosen and not (t.great and zoom > 0.0018): continue
		var p := to_screen(t.x, t.z)
		if p.x < panel - 20 or p.x > size.x + 20 or p.y < -20 or p.y > size.y + 20: continue
		show.append([p, t, (10 if t == chosen else 0) + (5 if t.great else 0) + t.k + (0.5 if t.cap else 0.0)])
	show.sort_custom(func(a: Array, b: Array) -> bool: return a[2] > b[2])
	for e: Array in show.slice(0, 260):
		var t: Earth.Town1 = e[1]
		var p: Vector2 = e[0]
		var big := 24 if t.k >= 3 or t.great or t == chosen else (21 if t.k == 2 else 18)
		var w := f.get_string_size(t.name, HORIZONTAL_ALIGNMENT_LEFT, -1, big).x
		var r := Rect2(p + Vector2(9, -big * 0.55), Vector2(w + 4, big))
		var free := t == chosen or not taken.any(func(o: Rect2) -> bool: return o.intersects(r))
		if not free:
			r.position.x = p.x - w - 13
			free = not taken.any(func(o: Rect2) -> bool: return o.intersects(r))
		if not free and zoom < 0.02 and t.k < 4: continue
		var d := 3.0 + t.k * 0.7 + (1.5 if t == chosen else 0.0)
		draw_circle(p, d + 2, Look.NIGHT, true, -1, true)
		draw_circle(p, d, Look.CORAL if t == chosen else (Look.YELLOW if t.port else Color.WHITE), true, -1, true)
		if free and zoom < 0.9:
			taken.append(r)
			var at := Vector2(r.position.x, p.y + big * 0.34)
			draw_string_outline(f, at, t.name, HORIZONTAL_ALIGNMENT_LEFT, -1, big, 7, Color("0b1c23"))
			draw_string(f, at, t.name, HORIZONTAL_ALIGNMENT_LEFT, -1, big, Color.WHITE)
		_dots.append([p, t, r.grow(4) if free else Rect2(p, Vector2.ZERO)])

## Villages and the parts of towns, once you are close enough to read them.
var _held := PackedInt32Array()
var _held_at := Vector3.ZERO
func _draw_villages(f: Font, taken: Array[Rect2]) -> void:
	var r := maxf(size.x, size.y) * 0.5 / zoom
	if zoom > 0.055 and (_held_at.z != zoom or absf(_held_at.x - mx) > r * 0.1 or absf(_held_at.y - mz) > r * 0.1):
		_held_at = Vector3(mx, mz, zoom)
		_held = Earth.villages_near(mx, mz, r * 1.1)
	var many := 0
	for pass_ in 2:                         # those with houses first
		for n in _held if zoom > 0.055 else PackedInt32Array():
			if (Earth.v_kind[n] > 0) != (pass_ == 0): continue
			var q := Earth.v_at(n)
			var p := to_screen(q.x, q.y)
			if p.x < panel - 10 or p.x > size.x or p.y < 0 or p.y > size.y: continue
			if pass_ == 0:
				if zoom > 0.25 and Earth.v_kind[n] == 2:
					var e := Earth.lane(n)
					draw_line(to_screen(q.x - e.x, q.y - e.y), to_screen(q.x + e.x, q.y + e.y), Color("fff6dc"), maxf(3, 5.6 * zoom))
				draw_circle(p, 3.6, Look.NIGHT, true, -1, true)
				draw_circle(p, 2.4, Look.SAND, true, -1, true)
			if many > 170: continue
			var w := Earth.v_name(n)
			var l := f.get_string_size(w, HORIZONTAL_ALIGNMENT_LEFT, -1, 19).x
			var b := Rect2(p + (Vector2(7, -10) if pass_ == 0 else Vector2(-l * 0.5, -10)), Vector2(l + 3, 20))
			if taken.any(func(o: Rect2) -> bool: return o.intersects(b)): continue
			taken.append(b)
			many += 1
			draw_string_outline(f, Vector2(b.position.x, p.y + 6), w, HORIZONTAL_ALIGNMENT_LEFT, -1, 19, 6, Color("0b1c23"))
			draw_string(f, Vector2(b.position.x, p.y + 6), w, HORIZONTAL_ALIGNMENT_LEFT, -1, 19, Look.SAND if pass_ == 0 else Color("cfdcdc"))
			_dots.append([p, n, b])
	if chosen and chosen.k < 0:
		var p := to_screen(chosen.x, chosen.z)
		draw_circle(p, 9, Look.NIGHT, true, -1, true)
		draw_circle(p, 6.5, Look.CORAL, true, -1, true)
		draw_string_outline(f, p + Vector2(13, 8), chosen.name, HORIZONTAL_ALIGNMENT_LEFT, -1, 24, 7, Color("0b1c23"))
		draw_string(f, p + Vector2(13, 8), chosen.name, HORIZONTAL_ALIGNMENT_LEFT, -1, 24, Color.WHITE)

func _draw_lands(f: Font, taken: Array[Rect2]) -> void:
	var most := 2 if zoom < 0.0016 else (3 if zoom < 0.0035 else (5 if zoom < 0.007 else 9))
	for n: Array in names:
		if int(n[3]) > most: continue
		var p := to_screen(float(n[1]) * Earth.M, -float(n[2]) * Earth.M)
		if p.x < panel - 40 or p.x > size.x + 40 or p.y < 0 or p.y > size.y: continue
		var big := 30 if int(n[3]) <= 3 else 25
		var w := f.get_string_size(n[0], HORIZONTAL_ALIGNMENT_LEFT, -1, big).x
		var r := Rect2(p + Vector2(-w * 0.5, -big * 0.6), Vector2(w, big * 1.1))
		for k: float in [0.0, 26.0, -26.0]:
			r.position.y = p.y - big * 0.6 + k
			if not taken.any(func(o: Rect2) -> bool: return o.intersects(r)):
				taken.append(r)
				draw_string_outline(f, Vector2(r.position.x, r.position.y + big * 0.85), n[0], HORIZONTAL_ALIGNMENT_LEFT, -1, big, 6, Color(Look.NIGHT, 0.75))
				draw_string(f, Vector2(r.position.x, r.position.y + big * 0.85), n[0], HORIZONTAL_ALIGNMENT_LEFT, -1, big, Look.SAND)
				break
