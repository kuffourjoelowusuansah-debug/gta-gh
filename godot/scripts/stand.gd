class_name Stand
extends SubViewportContainer
## Somebody standing on a piece of road, seen from the front. Drag to turn them.

var who := "kwame"
var gun := "pistol"
var _view: SubViewport
var _body: Person
var _turn := 0.62
var _spin: Node3D
var _held := false

func _ready() -> void:
	stretch = true
	mouse_filter = MOUSE_FILTER_STOP
	_view = SubViewport.new()
	_view.own_world_3d = true
	_view.transparent_bg = true
	_view.msaa_3d = Viewport.MSAA_4X
	_view.render_target_update_mode = SubViewport.UPDATE_WHEN_VISIBLE
	add_child(_view)
	var env := Environment.new()
	env.background_mode = Environment.BG_CLEAR_COLOR
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("c4d2de")
	env.ambient_light_energy = 0.75
	env.tonemap_mode = Environment.TONE_MAPPER_AGX
	env.tonemap_exposure = 1.3
	var we := WorldEnvironment.new()
	we.environment = env
	_view.add_child(we)
	for l: Array in [[Vector3(1.6, 2.2, 2.6), "fff0da", 1.7, true], [Vector3(-2.4, 1.4, -1.6), "9fc8e8", 0.9, false]]:
		var d := DirectionalLight3D.new()
		_view.add_child(d)
		d.look_at_from_position(l[0], Vector3.ZERO)
		d.light_color = Color(l[1])
		d.light_energy = l[2]
		d.shadow_enabled = l[3]
		d.directional_shadow_max_distance = 8
	var c := Camera3D.new()
	c.fov = 27
	_view.add_child(c)
	c.look_at_from_position(Vector3(0, 1.35, 5.0), Vector3(0, 0.87, 0))
	_spin = Node3D.new()
	_view.add_child(_spin)
	for r: Array in [[1.12, 0.10, "2b3238", -0.105], [1.06, 0.02, "e9ece8", -0.018], [1.0, 0.02, "3a4148", -0.012], [0.66, 0.02, "ffc928", -0.008], [0.625, 0.02, "3a4148", -0.004]]:
		var m := CylinderMesh.new()
		m.top_radius = r[0]
		m.bottom_radius = r[0]
		m.height = r[1]
		m.radial_segments = 72
		var mat := StandardMaterial3D.new()
		mat.albedo_color = Color(r[2])
		mat.roughness = 0.9
		m.material = mat
		var mi := MeshInstance3D.new()
		mi.mesh = m
		mi.position.y = float(r[3])
		_view.add_child(mi)
	show_as(who, gun)

func show_as(w: String, g: String) -> void:
	if _body and w == who and g == gun: return
	var old := _body
	who = w
	gun = g
	_body = Player.person(w)
	_spin.add_child(_body)
	if g != "fists": _body.hold(g)
	_body.weapon = g
	_body.hands.aiming = g != "fists"
	_body.play("aim" if g != "fists" else "idle", 0)
	_body.hands.fist = 0.0
	_spin.rotation.y = _turn
	if old: old.queue_free()

func _gui_input(e: InputEvent) -> void:
	if e is InputEventMouseButton: _held = e.pressed
	elif e is InputEventMouseMotion and _held or e is InputEventScreenDrag:
		_turn += e.relative.x * 0.01
		_spin.rotation.y = _turn
