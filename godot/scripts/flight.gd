class_name Flight
extends Node3D
## A flight as a passenger: taxi, take-off past the city, up through the clouds, and down again somewhere else.
## The game changes the place below while the clouds hide it.

signal above          # the old place is out of sight
signal landed

var from := ""
var to := ""
var ready_below := false      # the new place is loaded
var jet: Node3D
var cam: Camera3D
var inside := true
var quick := 1.0
var phase := "out"            # out, over, in, done
var ended := false

var _plane: Node3D
var _way: Curve3D
var _speeds: Array = []
var _s := 0.0
var _v := 0.0
var _t := 0.0
var _white: ShaderMaterial
var _sheet: MeshInstance3D
var _sheet_mat: ShaderMaterial
var _bank := 0.0
var _yaw := 0.0
var _look := Vector2.ZERO
var _hum: AudioStreamPlayer
var _cabin: Node3D
var _drift := Vector2.ZERO
var _lights := 0.0

const SEAT := Vector3(-1.42, 0, 0)          # right-hand window

# place, metres a second. The city lies on the right all the way.
const OUT := [[606, 0, 6, 2], [606, 0, -60, 12], [612, 0, -92, 9], [634, 0, -104, 8], [652, 0, -92, 8], [655, 0, -60, 22], [655, 0, 60, 46], [655, 0, 210, 66], [655, 16, 380, 80], [640, 70, 640, 92],
	[545, 145, 950, 100], [260, 225, 1120, 105], [-70, 275, 960, 105], [-265, 300, 560, 105], [-300, 330, 60, 110], [-280, 400, -480, 120], [-240, 540, -1000, 140], [-200, 760, -1600, 160], [-150, 980, -2200, 170]]
const IN := [[-420, 900, 2500, 150], [-400, 640, 1800, 140], [-350, 430, 1100, 125], [-310, 330, 480, 112], [-290, 300, -120, 105], [-200, 270, -720, 98], [60, 235, -1180, 92], [400, 190, -1240, 86], [610, 135, -1030, 80], [655, 82, -760, 76],
	[655, 34, -560, 72], [655, 3, -430, 68], [655, 0, -360, 62], [655, 0, -200, 40], [655, 0, -40, 20], [655, 0, 50, 10], [648, 0, 88, 8], [630, 0, 100, 8], [612, 0, 90, 8], [606, 0, 60, 8], [606, 0, 6, 1]]

func _ready() -> void:
	process_mode = PROCESS_MODE_PAUSABLE
	jet = Node3D.new()
	jet.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	add_child(jet)
	_plane = (load("res://air/jet.scn") as PackedScene).instantiate()
	jet.add_child(_plane)
	_cabin = Node3D.new()
	_cabin.position = Vector3(0, 3.95, -4.2)
	jet.add_child(_cabin)
	_cabin.add_child((load("res://air/cabin.scn") as PackedScene).instantiate())
	# the others on board
	var n := 0
	for r: Array in [[1, 1.42], [1, 0.93], [2, -1.42], [2, 0.44], [3, 1.42], [3, -0.93], [4, 0.93], [0, -0.93], [0, 0.93], [3, -0.44], [-1, 0.44], [2, 1.42]]:
		var p := Folk.look(Places.look(from if n % 2 == 0 else to, n * 3 + 1))
		_cabin.add_child(p)
		p.position = Vector3(r[1], 0.45 - 0.42, float(r[0]) * 0.86 - 0.16)
		p.play("sit", 0)
		p.anim.seek(randf() * 2)
		n += 1
	var lamp := OmniLight3D.new()
	lamp.position = Vector3(0, 2.0, 0.6)
	lamp.omni_range = 5.5
	lamp.light_energy = 0.55
	lamp.light_color = Color("fff0d8")
	_cabin.add_child(lamp)
	var sphere := SphereMesh.new()
	sphere.radius = 1
	sphere.height = 2
	var w := MeshInstance3D.new()
	w.mesh = sphere
	w.scale = Vector3(75, 75, 75)
	_white = ShaderMaterial.new()
	_white.shader = load("res://shaders/cloud.gdshader")
	_white.set_shader_parameter("noise", load("res://textures/noise.png"))
	_white.set_shader_parameter("thick", 0.0)
	_white.render_priority = 5
	w.material_override = _white
	w.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	jet.add_child(w)
	var plane := PlaneMesh.new()
	plane.size = Vector2(7600, 7600)
	plane.subdivide_width = 90
	plane.subdivide_depth = 90
	_sheet = MeshInstance3D.new()
	_sheet.mesh = plane
	_sheet_mat = _white.duplicate()
	_sheet_mat.set_shader_parameter("sheet", true)
	_sheet_mat.set_shader_parameter("thick", 1.0)
	_sheet_mat.render_priority = -10
	_sheet.material_override = _sheet_mat
	_sheet.visible = false
	_sheet.extra_cull_margin = 400
	add_child(_sheet)
	_hum = Sound.loop("engine-jet-1", -30)
	_path(OUT)
	_place(0.0)

func _exit_tree() -> void:
	if is_instance_valid(_hum): _hum.queue_free()

func _path(l: Array) -> void:
	_way = Curve3D.new()
	_way.bake_interval = 3.0
	_speeds.clear()
	var p: Array[Vector3] = []
	for e: Array in l: p.append(Vector3(e[0], e[1], e[2]))
	# never close to a hill or a tower
	for i in p.size():
		if p[i].y > 60: p[i].y = maxf(p[i].y, Town.height(p[i].x, p[i].z) + 130)
	for i in p.size():
		var a := p[maxi(i - 1, 0)]
		var b := p[mini(i + 1, p.size() - 1)]
		var d := (b - a).normalized()
		_way.add_point(p[i], -d * p[i].distance_to(a) / 3.0, d * p[i].distance_to(b) / 3.0)
	for i in p.size(): _speeds.append([_way.get_closest_offset(p[i]) if i > 0 and i < p.size() - 1 else (0.0 if i == 0 else _way.get_baked_length()), float(l[i][3])])
	_s = 0
	_v = _speeds[0][1]
	_yaw = INF

func _want() -> float:
	for i in _speeds.size() - 1:
		if _s <= _speeds[i + 1][0]:
			return lerpf(_speeds[i][1], _speeds[i + 1][1], clampf((_s - _speeds[i][0]) / maxf(_speeds[i + 1][0] - _speeds[i][0], 0.1), 0, 1))
	return _speeds[-1][1]

func _place(dt: float) -> void:
	var p := _way.sample_baked(_s, true)
	var l := _way.get_baked_length()
	var f := (_way.sample_baked(minf(_s + 7, l), true) - _way.sample_baked(maxf(_s - 7, 0), true)).normalized()
	var yaw := atan2(f.x, f.z)
	if _yaw == INF: _yaw = yaw
	var turn := angle_difference(_yaw, yaw) / maxf(dt, 0.001)
	_yaw = yaw
	var up := clampf(p.y / 12.0, 0, 1)
	_bank = lerpf(_bank, clampf(turn * 3.4, -0.42, 0.42) * up, 1 - exp(-1.3 * dt * quick))
	var nose := asin(clampf(f.y, -1, 1)) * 0.9 + 0.035 * up
	if phase == "out" and p.y < 14 and _v > 58: nose = maxf(nose, 0.09 * clampf((_v - 58) / 8, 0, 1))
	var rough := (0.0016 * clampf(_v / 40, 0, 1) if p.y < 0.5 else 0.0012)
	jet.global_transform = Transform3D(Basis(Vector3.UP, yaw) * Basis(Vector3.RIGHT, -nose) * Basis(Vector3.BACK, -_bank), p + Vector3(0, sin(_t * 31) * rough * 6, 0))

func skip() -> void: ended = true

func _process(dt: float) -> void:
	if phase == "done": return
	var d := dt * quick
	_t += d
	if phase in ["out", "in"]:
		var w := _want()
		_v = move_toward(_v, w, (7.0 if w > _v else 9.0) * d)
		_s += maxf(_v, 1.0) * d
		_place(d)
		var y := jet.position.y
		var top := 620.0
		(_plane.get_node("Gear") as Node3D).visible = y < 95
		_white.set_shader_parameter("thick", smoothstep(top - 60, top + 170, y))
		if phase == "out" and (_s >= _way.get_baked_length() - 60 or ended or y > top + 230): _over()
		elif phase == "in" and (_s >= _way.get_baked_length() - 1 or ended):
			phase = "done"
			landed.emit()
	elif phase == "over":
		var k := clampf(_t / 2.6, 0, 1)
		var leave := ready_below and (_t > 13.0 or ended)
		if leave: _end = minf(_end + d / 2.2, 1.0)
		_white.set_shader_parameter("thick", maxf(1.0 - smoothstep(0.0, 1.0, k), smoothstep(0.0, 1.0, _end)))
		_sheet.position = Vector3(0, 2650 + 60 * (1 - k) + 210 * _end, 0)
		_drift += Vector2(0, 160) * d
		_sheet_mat.set_shader_parameter("drift", _drift)
		jet.global_transform = Transform3D(Basis(Vector3.BACK, sin(_t * 0.4) * 0.02) * Basis(Vector3.RIGHT, -0.02 + sin(_t * 0.7) * 0.004), Vector3(0, 3000 + sin(_t * 0.5) * 1.5, 0))
		if _end >= 1.0:
			_sheet.visible = false
			phase = "in"
			_path(IN)
			_place(0.0)
	_hum.volume_db = lerpf(-22.0, -9.0, clampf(_v / 70, 0, 1)) - (5.0 if inside else 0.0)
	_hum.pitch_scale = lerpf(0.6, 1.0, clampf(_v / 80, 0, 1)) * (1.0 if quick == 1.0 else 1.05)
	_view(dt)

var _end := 0.0

func _over() -> void:
	phase = "over"
	_t = 0
	_v = 170
	_end = 0
	_sheet.visible = true
	above.emit()

## How far the journey is: 0 at the start, 1 on arrival.
func share() -> float:
	match phase:
		"out": return 0.12 * _s / _way.get_baked_length()
		"over": return 0.12 + 0.74 * clampf(_t / 13.0, 0, 1)
		"in": return 0.86 + 0.14 * _s / _way.get_baked_length()
	return 1.0

func look(by: Vector2) -> void: _look += by

func _view(_dt: float) -> void:
	if cam == null: return
	_cabin.visible = inside
	if inside:
		_look.x = clampf(_look.x, -0.75, 1.9)
		_look.y = clampf(_look.y, -0.6, 0.6)
		var eye := _cabin.transform * (SEAT + Vector3(-0.02, 1.36, -0.10))
		# through the window, a little forward and down
		var b := Basis(Vector3.UP, -PI / 2 + 0.16 + _look.x) * Basis(Vector3.RIGHT, 0.13 + _look.y)
		cam.fov = 66
		cam.near = 0.05
		var t := jet.global_transform * Transform3D(b, eye)
		cam.look_at_from_position(t.origin, t.origin + t.basis.z, t.basis.y)
	else:
		_look.y = clampf(_look.y, -0.9, 0.7)
		var b := Basis(Vector3.UP, jet.global_rotation.y + 0.65 + _look.x + _t * 0.012) * Basis(Vector3.RIGHT, 0.2 + _look.y)
		var c := jet.global_position + Vector3.UP * 4.0
		var at := c - b.z * 46.0
		at.y = maxf(at.y, 1.2)
		if phase != "over": at.y = maxf(at.y, Town.land(at.x, at.z) + 1.5)
		cam.fov = 58
		cam.near = 0.12
		cam.look_at_from_position(at, c)
