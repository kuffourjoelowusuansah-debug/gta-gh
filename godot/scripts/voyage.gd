class_name Voyage
extends Node3D
## A journey by rocket, with nothing left out: countdown, launch, the lower stage falling away, orbit, and the landing.
## The game changes the place below while the Earth hides it.

signal above            # the old place is out of sight
signal arriving         # the new one comes into view
signal landed

const PAD := Extras.PAD + Vector3(0, 1.2, 0)
const LONG := {"count": 9.0, "lift": 40.0, "climb": 24.0, "undock": 11.0, "rise": 13.5, "coast": 17.0, "dock": 19.0, "settle": 21.0, "entry": 15.0, "down": 21.0}

var from := ""
var to := ""
var game: Node
var ready_below := false
var jet: Node3D                 # the ship
var cam: Camera3D
var inside := false
var chose := false              # you picked the view yourself
var quick := 1.0
var phase := ""
var ended := false
var low := true                 # near the ground of a real place
var day: Node3D                 # stars, the Earth and the Moon
var text := ""

var _plan: Array = []
var _n := -1
var _t := 0.0
var _v := 0.0
var _all := 0.0
var _look := Vector2.ZERO
var _body: Node3D
var _booster: Node3D
var _cabin: Node3D
var _fire: Array[Node3D] = []
var _light: OmniLight3D
var _smoke: CPUParticles3D
var _glow: MeshInstance3D
var _white: ShaderMaterial
var _hum: AudioStreamPlayer
var _burn := 0.0
var _shake := 0.0
var _gone := false
var _said := -1
var _orbit := Vector3(0, 3000, 0)

func _ready() -> void:
	process_mode = PROCESS_MODE_PAUSABLE
	_plan = {"station": ["undock"], "moon": ["rise"]}.get(from, ["count", "lift", "climb"]).duplicate()
	if (from == "moon") != (to == "moon"): _plan.append("coast")
	if to == "station": _plan.append("dock")
	elif to == "moon": _plan.append("settle")
	else: _plan.append_array(["entry", "down"])
	jet = Node3D.new()
	jet.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	add_child(jet)
	_body = (load("res://vehicles/rocket.scn") as PackedScene).instantiate()
	jet.add_child(_body)
	_cabin = Node3D.new()
	_cabin.position.y = 12.6
	jet.add_child(_cabin)
	_cabin.add_child((load("res://space/capsule.scn") as PackedScene).instantiate())
	var k := 0
	for s: Array in [[0.46, 0.35], [-0.46, -0.75], [0.46, -0.75]]:
		var p := Person.make(["m-swept", "f-crop", "m-flat"][k], Color(["e3b98f", "8a5a38", "f0c8a4"][k]), Color("15110f"), Color("e3e1da"), Color("d6d4cc"), Color("6c7075"), {})
		_cabin.add_child(p)
		p.position = Vector3(s[0], 0.0, s[1] + 0.02)
		p.play("sit", 0)
		p.anim.seek(k * 0.7)
		k += 1
	var lamp := OmniLight3D.new()
	lamp.position = Vector3(0, 2.1, -0.2)
	lamp.omni_range = 4.5
	lamp.light_energy = 0.8
	lamp.light_color = Color("fff2dc")
	_cabin.add_child(lamp)
	if from != "station" and from != "moon":
		_booster = (load("res://space/booster.scn") as PackedScene).instantiate()
		add_child(_booster)
	for e: Array in [[jet, 0.0, 1.0], [_booster, 0.0, 2.1]]:
		if e[0]: _fire.append(_flame(e[0], e[2]))
	_light = OmniLight3D.new()
	_light.light_color = Color("ffb469")
	_light.omni_range = 90
	_light.light_energy = 0
	add_child(_light)
	_smoke = Fx._puff(self, Vector3.ZERO, 90, 5.0, "smoke", false, 9.0, Color(0.86, 0.85, 0.83, 0.6), false)
	_smoke.local_coords = false
	_smoke.spread = 180
	_smoke.flatness = 0.75
	_smoke.gravity = Vector3(0, 0.8, 0)
	_smoke.initial_velocity_min = 8
	_smoke.initial_velocity_max = 26
	_smoke.damping_min = 5
	_smoke.damping_max = 9
	_smoke.emitting = false
	Fx._fade(_smoke, 3.2)
	_white = ShaderMaterial.new()
	_white.shader = load("res://shaders/cloud.gdshader")
	_white.set_shader_parameter("noise", load("res://textures/noise.png"))
	_white.set_shader_parameter("thick", 0.0)
	_white.render_priority = 5
	var ball := SphereMesh.new()
	var w := MeshInstance3D.new()
	w.mesh = ball
	w.scale = Vector3.ONE * 180
	w.material_override = _white
	w.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	w.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	w.name = "White"
	jet.add_child(w)
	_glow = MeshInstance3D.new()
	var gm := CapsuleMesh.new()
	gm.radius = 4.2
	gm.height = 27
	_glow.mesh = gm
	_glow.material_override = _plasma()
	_glow.position.y = 7
	_glow.visible = false
	_glow.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	jet.add_child(_glow)
	_hum = Sound.loop("engine-rocket-1", -60)
	_next()

func _exit_tree() -> void:
	if is_instance_valid(_hum): _hum.queue_free()

func _flame(parent: Node3D, size: float) -> Node3D:
	var n := Node3D.new()
	parent.add_child(n)
	var sh := Shader.new()
	sh.code = """shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, shadows_disabled, depth_draw_never;
uniform sampler2D noise : repeat_enable;
uniform vec3 hot = vec3(1.0, 0.85, 0.6);
uniform vec3 cold = vec3(1.0, 0.33, 0.06);
uniform float power = 1.0;
void fragment() {
	float k = 1.0 - UV.y;
	float n = texture(noise, vec2(UV.x * 2.0, UV.y * 0.5 - TIME * 3.0)).g;
	float a = pow(max(1.0 - UV.y, 0.0), 1.4) * (0.55 + n * 0.8);
	float edge = pow(abs(dot(normalize(NORMAL), normalize(VIEW))), 1.3);
	ALBEDO = mix(cold, hot, k * k) * a * edge * power * 1.6;
}"""
	for e: Array in [[0.95, 0.35, 16.0, 0.8], [0.5, 0.12, 9.0, 1.4]]:
		var c := CylinderMesh.new()
		c.top_radius = e[0] * size * 0.8
		c.bottom_radius = e[1] * size * 2.6
		c.height = e[2] * size
		c.cap_top = false
		c.cap_bottom = false
		c.radial_segments = 20
		var mi := MeshInstance3D.new()
		mi.mesh = c
		mi.position.y = -e[2] * size * 0.5 + 0.3
		var m := ShaderMaterial.new()
		m.shader = sh
		m.set_shader_parameter("noise", load("res://textures/noise.png"))
		m.set_shader_parameter("power", e[3])
		mi.material_override = m
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		n.add_child(mi)
	n.visible = false
	return n

func _plasma() -> ShaderMaterial:
	var m := ShaderMaterial.new()
	var sh := Shader.new()
	sh.code = """shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, shadows_disabled, depth_draw_never;
uniform sampler2D noise : repeat_enable;
uniform float power = 0.0;
void fragment() {
	float n = texture(noise, vec2(UV.x * 3.0, UV.y * 1.2 + TIME * 2.4)).g;
	float n2 = texture(noise, vec2(UV.x * 7.0, UV.y * 2.0 + TIME * 4.0)).b;
	float e = 1.0 - abs(dot(normalize(NORMAL), normalize(VIEW)));
	ALBEDO = mix(vec3(1.0, 0.28, 0.05), vec3(1.0, 0.75, 0.45), n * n2) * (0.12 + pow(e, 1.6)) * (0.35 + n * n2 * 2.0) * smoothstep(0.0, 0.5, UV.y) * power;
}"""
	m.shader = sh
	m.set_shader_parameter("noise", load("res://textures/noise.png"))
	return m

func share() -> float: return clampf((_n + clampf(_t / LONG.get(phase, 1.0), 0, 1)) / _plan.size(), 0, 1)
func skip() -> void: ended = true
func look(by: Vector2) -> void: _look += by

func _sky() -> void:
	if day: return
	low = false
	day = load("res://scripts/daylight.gd").new()
	day.place = "orbit"
	day.own = true
	add_child(day)

func _leave_ground() -> void:
	if _gone: return
	_gone = true
	above.emit()
	_sky()

func _next() -> void:
	_n += 1
	if _n >= _plan.size():
		phase = "done"
		landed.emit()
		return
	phase = _plan[_n]
	_t = 0
	if not chose:
		inside = phase in ["coast", "entry"]
		_look = Vector2.ZERO
	match phase:
		"climb", "coast", "entry": _leave_ground()
		"dock", "settle", "down":
			arriving.emit()
			if day:
				remove_child(day)
				day.queue_free()
				day = null
			low = true
	text = {"count": "Countdown", "lift": "Lift-off", "climb": "On the way to orbit", "undock": "Leaving the station", "rise": "Leaving the Moon", "coast": "Between the Earth and the Moon",
		"dock": "Docking", "settle": "Landing on the Moon", "entry": "Back into the air", "down": "Landing in New York"}[phase]
	if from in Places.ORDER and phase == "coast": inside = inside or not chose

static func _ease(k: float) -> float: return k * k * (3 - 2 * k)

func _process(dt: float) -> void:
	if phase == "done": return
	var d := dt * quick
	_t += d
	_all += d
	if ended:
		_leave_ground()
		if not ready_below: return
		if phase not in ["dock", "settle", "down"]: arriving.emit()
		phase = "done"
		landed.emit()
		return
	var long: float = LONG[phase]
	var k := clampf(_t / long, 0, 1)
	var fire := 0.0
	var both := false
	var white := 0.0
	_shake = 0
	match phase:
		"count":
			jet.global_transform = Transform3D(Basis(), PAD + Vector3(0, 26, 0))
			_booster.global_transform = Transform3D(Basis(), PAD)
			var left := ceili(8.0 - _t)
			if left != _said and left >= 0:
				_said = left
				game.ui.big(str(left) if left > 0 else "Lift-off")
				Sound.play("ui-tap" if left > 0 else "ui-go", -6)
			fire = clampf((_t - 6.0) / 2.0, 0, 1)
			both = true
			_shake = fire * 0.25
		"lift":
			var h := 1.1 * _t * _t + 0.1 * pow(_t, 3)
			var lean := clampf((h - 250) / 1500.0, 0, 0.2)
			var b := Basis(Vector3.RIGHT, -lean)
			var p := PAD + Vector3(0, h, -maxf(0, h - 250) * lean * 0.5)
			_booster.global_transform = Transform3D(b, p)
			jet.global_transform = Transform3D(b, p + b.y * 26)
			fire = 1
			both = true
			white = smoothstep(560.0, 830.0, h)
			_shake = 0.5 - 0.3 * clampf(h / 600, 0, 1)
			if h > 900: _t = long
		"climb":
			var alt := lerpf(16, 400, _ease(k))
			_space(alt, _t)
			white = 1 - smoothstep(0.0, 2.2, _t)
			day.sky_mat.set_shader_parameter("air", 1 - smoothstep(16.0, 95.0, alt))
			var tip := _ease(clampf(k * 1.3, 0, 1)) * 1.25
			var b := Basis(Vector3.RIGHT, -0.2 - tip)
			jet.global_transform = Transform3D(b, _orbit)
			var part := 9.0
			if _t < part:
				_booster.global_transform = Transform3D(b, _orbit - b.y * 26)
				fire = 1
				both = true
				_shake = 0.2
			else:
				if _said != 100:
					_said = 100
					game.ui.note("The lower stage falls away")
					Sound.play("crash-2", -12)
				var s := _t - part
				_booster.visible = s < 13
				_booster.global_transform = Transform3D(b * Basis(Vector3.RIGHT, s * 0.09), _orbit - b.y * (26 + 1.2 * s + 1.1 * s * s))
				fire = clampf(s - 1.6, 0, 0.75) * float(k < 0.93)
				_shake = 0.05
		"undock":
			var t := Space.docked()
			t.origin.z += 0.35 * _t * _t * 1.6
			jet.global_transform = t
		"dock":
			var t := Space.docked()
			var r := 1 - k
			t.origin += Vector3(sin(r * 3) * 5 * r, 4 * r * r, 95 * r * r)
			t.basis = t.basis * Basis(Vector3.UP, r * r * 1.4)
			jet.global_transform = t
			if k > 0.985 and _said != 101:
				_said = 101
				Sound.play("car-door-1" if ResourceLoader.exists("res://sounds/car-door-1.mp3") else "door-close", -2)
				game.ui.note("Docked")
		"rise":
			var h := 1.3 * _t * _t + 0.2 * pow(_t, 3)
			jet.global_transform = Transform3D(Basis(), (Town.spots.get("rocket", Vector3.ZERO) as Vector3) + Vector3(0, h, 0))
			fire = 0.8
			_shake = 0.15
		"settle":
			var r := 1 - k
			var at: Vector3 = Town.spots["rocket"]
			jet.global_transform = Transform3D(Basis(Vector3.RIGHT, r * r * 0.35), at + Vector3(0, 640 * pow(r, 2.2), 240 * r * r))
			fire = 0.7 if k > 0.12 and k < 0.985 else 0.0
			_shake = 0.12 * fire
		"coast":
			var away := (1 - k) if from == "moon" else k
			var e := lerpf(0.0, 1.0, _ease(away))
			var ed := lerpf(6771.0, 230000.0, pow(e, 2.4))
			var md := lerpf(1900.0, 230000.0, pow(1 - e, 2.4))
			jet.global_transform = Transform3D(Basis(Vector3.UP, _all * 0.1) * Basis(Vector3.RIGHT, -1.35), _orbit)
			var c := cam.global_position
			var s := minf(1.0, 9000.0 / ed)
			# what you travel towards fills the window; the other one hangs behind you
			var win := jet.global_basis * Vector3(0.2, 0.02, 1).normalized()
			var back := jet.global_basis * Vector3(-0.75, 0.16, 0.62).normalized()
			ed = minf(ed, 95000.0)
			s = minf(1.0, 9000.0 / ed)
			day.earth(c + (win if from == "moon" else back) * ed * s, 6371 * s, Basis(Vector3.RIGHT, 0.5) * Basis(Vector3.UP, 2.0 + _all * 0.01))
			md = minf(md, 40000.0)
			s = minf(1.0, 8500.0 / md)
			day.moon(c + (back if from == "moon" else win) * md * s, 1737 * s)
			day.sky_mat.set_shader_parameter("air", 0.0)
		"entry":
			var alt := lerpf(170, 14, _ease(k))
			_space(alt, _t)
			jet.global_transform = Transform3D(Basis(Vector3.RIGHT, lerpf(1.1, 0.25, _ease(k))) * Basis(Vector3.UP, 0.4), _orbit)
			day.sky_mat.set_shader_parameter("air", 1 - smoothstep(16.0, 80.0, alt))
			var hot := smoothstep(0.12, 0.4, k) * (1 - smoothstep(0.72, 0.92, k))
			_glow.visible = hot > 0.01
			(_glow.material_override as ShaderMaterial).set_shader_parameter("power", hot * 1.5)
			_shake = hot * 0.55
			fire = 0
			white = smoothstep(0.9, 1.0, k)
		"down":
			_glow.visible = false
			var r := 1 - k
			var h := 1050 * pow(r, 2.1)
			jet.global_transform = Transform3D(Basis(Vector3.RIGHT, -r * r * 0.3), PAD + Vector3(0, h, 200 * r * r))
			white = smoothstep(560.0, 800.0, h)
			fire = 0.9 if k > 0.35 and k < 0.99 else 0.0
			_shake = 0.2 * fire
	_white.set_shader_parameter("thick", white)
	_burn = move_toward(_burn, fire, d * 2.5)
	_flames(both)
	_hum.volume_db = lerpf(-60, -5.0 if not inside else -12.0, sqrt(_burn)) if phase != "entry" else lerpf(-34.0, -13.0, clampf(_shake * 1.8, 0, 1))
	if day or phase in ["dock", "settle", "undock", "rise"]: _hum.volume_db -= 9 if not inside else 4
	_view(dt)
	if k >= 1 and (ready_below or not (_n + 1 < _plan.size() and _plan[_n + 1] in ["dock", "settle", "down"])): _next()

func _space(alt: float, t: float) -> void:
	day.earth(Vector3(cam.global_position.x, _orbit.y - 6371 - alt, cam.global_position.z), 6371, Basis(Vector3.RIGHT, 0.85 + t * 0.0012) * Basis(Vector3.UP, 2.55))
	day.moon(cam.global_position + Vector3(-0.6, 0.35, -0.7).normalized() * 9000, 85)

func _flames(both: bool) -> void:
	var f := _burn * randf_range(0.9, 1.08)
	for i in _fire.size():
		var on := _burn > 0.02 and ((i == 1) == (both and _booster != null))
		_fire[i].visible = on
		_fire[i].scale = Vector3(1, maxf(0.05, f), 1)
	var base := (_booster if both and _booster else jet).global_position
	_light.global_position = base + Vector3(0, -3, 0)
	_light.light_energy = _burn * 5 if low else _burn * 1.5
	var floor_y := PAD.y if Places.ORDER.has(Town.id) else (Town.spots.get("rocket", Vector3(0, -9999, 0)) as Vector3).y
	var near := low and base.y - floor_y < 45 and _burn > 0.3 and phase not in ["dock", "undock"]
	_smoke.emitting = near
	if near:
		_smoke.global_position = Vector3(base.x, floor_y + 1, base.z)
		_smoke.color = Color(0.86, 0.85, 0.83, 0.55) if Town.id != "moon" else Color(0.62, 0.61, 0.58, 0.45)

func _view(_dt: float) -> void:
	if cam == null: return
	_cabin.visible = inside
	_body.visible = not inside
	cam.far = 12000
	var j := Vector3(randf() - 0.5, randf() - 0.5, randf() - 0.5) * _shake
	if inside:
		_look.x = clampf(_look.x, -2.2, 2.2)
		_look.y = clampf(_look.y, -0.8, 0.7)
		cam.fov = 70
		cam.near = 0.04
		var b := Basis(Vector3.UP, _look.x) * Basis(Vector3.RIGHT, 0.08 + _look.y)
		var t := _cabin.global_transform * Transform3D(b, Vector3(-0.46, 1.4, 0.30) + j * 0.06)
		cam.look_at_from_position(t.origin, t.origin + t.basis.z, t.basis.y)
		return
	cam.near = 0.15
	cam.fov = 55
	_look.y = clampf(_look.y, -1.1, 0.8)
	var mid := jet.global_transform * Vector3(0, 9 if not (_booster and phase in ["count", "lift"]) else -4, 0)
	var far: float = {"count": 74.0, "lift": 92.0, "climb": 62.0, "dock": 50.0, "undock": 44.0}.get(phase, 46.0)
	var yaw: float = {"count": 0.75, "lift": 0.75, "climb": 1.9, "dock": 2.3, "undock": 2.2, "rise": 0.9, "settle": -2.4, "down": 0.7}.get(phase, 0.8)
	var down: float = {"count": 0.02, "lift": 0.16, "climb": 0.32, "dock": 0.18, "undock": 0.2, "settle": 0.3, "down": 0.22, "rise": 0.25}.get(phase, 0.2)
	var b := Basis(Vector3.UP, PI + yaw + _look.x + _all * 0.012) * Basis(Vector3.RIGHT, down + _look.y)
	var at := mid - b.z * far
	if phase == "lift" and _t < 6.5 and _look == Vector2.ZERO:        # from the ground, looking up
		at = PAD + Vector3(0, 22, 0) - Basis(Vector3.UP, PI + yaw + _all * 0.012).z * lerpf(74, 90, _t / 6.5)
		at.y = lerpf(20, 32, _t / 6.5)
	if low and phase not in ["dock", "undock"]: at.y = maxf(at.y, Town.height(at.x, at.z) + 2)
	cam.look_at_from_position(at + j, mid + j * 0.5)
