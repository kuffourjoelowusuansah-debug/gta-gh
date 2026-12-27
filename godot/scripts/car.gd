class_name Car
extends RigidBody3D
## A car on four sprung wheels. It turns at once and does not slide unless you pull the handbrake.
## The nose points along +z.

## What each kind is like: wheelbase, wheel radius, mass, push in newtons, power, top gears, sound, where the driver sits.
const KINDS := {
	"sports": {"base": 2.8, "r": 0.385, "mass": 1350.0, "push": 2900.0, "power": 66000.0, "voice": "v8", "seat": Vector3(0, 0.215, 0.36), "size": Vector3(1.96, 1.1, 4.3), "scale": 0.95},
	"sedan": {"base": 2.8, "r": 0.34, "mass": 1350.0, "push": 2100.0, "power": 41000.0, "voice": "four", "seat": Vector3(0.38, 0.42, 0.02), "size": Vector3(1.9, 1.35, 4.5), "scale": 0.94},
	"vortex": {"base": 2.86, "r": 0.34, "mass": 1280.0, "push": 3300.0, "power": 82000.0, "voice": "v8", "seat": Vector3(0.38, 0.27, 0.0), "size": Vector3(2.04, 1.16, 4.6), "scale": 0.94},
	"taxi": {"base": 2.72, "r": 0.34, "mass": 1300.0, "push": 2100.0, "power": 41000.0, "voice": "four", "seat": Vector3(0.37, 0.41, 0.02), "size": Vector3(1.86, 1.35, 4.4), "scale": 0.94},
	"trotro": {"base": 3.28, "r": 0.38, "mass": 2100.0, "push": 2500.0, "power": 45000.0, "voice": "diesel", "seat": Vector3(0.45, 0.92, 0.95), "size": Vector3(2.08, 2.1, 5.3), "scale": 0.98},
	"cruiser": {"base": 3.0, "r": 0.43, "mass": 1900.0, "push": 3100.0, "power": 62000.0, "voice": "diesel", "seat": Vector3(0.42, 0.66, 0.05), "size": Vector3(2.1, 1.7, 4.85), "scale": 0.96},
	"interceptor": {"base": 2.92, "r": 0.34, "mass": 1500.0, "push": 3000.0, "power": 66000.0, "voice": "v8", "seat": Vector3(0.4, 0.43, 0.02), "size": Vector3(1.98, 1.4, 4.7), "scale": 0.94},
	"rover": {"base": 1.25, "r": 0.36, "mass": 700.0, "push": 900.0, "power": 13000.0, "voice": "electric", "seat": Vector3(0.42, 0.72, 0.1), "size": Vector3(2.4, 1.2, 3.2), "scale": 1.0},
	"okada": {"base": 1.66, "r": 0.30, "mass": 260.0, "push": 480.0, "power": 7800.0, "voice": "single", "seat": Vector3(0, 1.02, -0.36), "size": Vector3(0.6, 0.9, 2.1), "bike": true, "scale": 1.0},
	"superbike": {"base": 1.58, "r": 0.31, "mass": 270.0, "push": 760.0, "power": 19000.0, "voice": "superbike", "seat": Vector3(0, 0.99, -0.34), "size": Vector3(0.6, 0.9, 2.0), "bike": true, "scale": 1.0},
}
const COLOURS := ["ecebe4", "8d9499", "2b3036", "7c1e22", "1d4f7a", "b9b2a0", "35594a", "101418"]

static var all: Array[Car] = []
static var _kept := {}             # the models used so far, so that no car has to wait for the disk
static var eye := Vector3.ZERO     # where the camera is

func _enter_tree() -> void:
	if not all.has(self): all.append(self)

func _exit_tree() -> void:
	all.erase(self)

var kind := "sports"
var spec: Dictionary = KINDS["sports"]
var base := 2.8
var spring := 42000.0
var damper := 4200.0
var bike := false
var hp := 100.0
var driver: Person           # whoever sits at the wheel
var burning := 0.0
var wrecked := false
var beacon := false
var rails := false           # carried along its lane by the traffic

var throttle := 0.0          # -1 brake or reverse … 1 gas
var steer := 0.0             # -1 left … 1 right
var handbrake := false
var driven := false
var sensitivity := 1.0

var speed := 0.0             # forward, metres per second
var slide := 0.0             # how much the tyres are slipping, 0…1
var gear := 1
var revs := 0.0

var _angle := 0.0
var _wheels: Array[Dictionary] = []
var _doors := {}
var _wheel3d: Node3D
var _wheel_rest: Basis
var _engine: Array[AudioStreamPlayer3D] = []
var _skid: AudioStreamPlayer3D
var _over := 0.0
var _last_v := Vector3.ZERO
var _tail: StandardMaterial3D
var _quiet := 0.0

signal crashed(force: float, other: Node)


## Any other car or bike.
static func make_kind(k: String, paint := Color.TRANSPARENT) -> Car:
	var c := Car.new()
	c.kind = k
	c.spec = KINDS[k]
	c.name = k.to_pascal_case()
	if not _kept.has(k): _kept[k] = load("res://vehicles/%s.scn" % k)
	var m: Node3D = _kept[k].instantiate()
	m.name = "Model"
	c.add_child(m)
	if paint.a == 0:
		paint = Color({"taxi": "e8b21c", "trotro": "ecebe4", "interceptor": "eef0f0", "okada": "a51f1f", "superbike": "1f5fa8"}.get(k, COLOURS[randi() % COLOURS.size()]))
	var b: MeshInstance3D = m.get_node("Body")
	c._skin = b.mesh.surface_get_material(0).duplicate()
	c._skin.set_shader_parameter("paint", paint)
	b.set_surface_override_material(0, c._skin)
	# from further off, where nobody sees the wheels turn, body and wheels are drawn as one
	var one := "res://vehicles/far/%s.res" % k
	if not _kept.has(one): _kept[one] = load(one) if ResourceLoader.exists(one) else null
	if _kept[one]:
		for n: Node in m.get_children():
			if n is MeshInstance3D and n.name != "Shade": n.visibility_range_end = 38.0
		var far := MeshInstance3D.new()
		far.name = "Afar"
		far.mesh = _kept[one]
		far.visibility_range_begin = 38.0
		far.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		far.set_surface_override_material(0, c._skin)
		m.add_child(far)
	return c

var _skin: ShaderMaterial
var _beam: MeshInstance3D
var lit := false                     # headlights switched on by hand
var _smoke: CPUParticles3D

static func make(paint: Color, second: Color, seats: Color) -> Car:
	var c := Car.new()
	c.name = "Car"
	if not _kept.has("sports"): _kept["sports"] = load("res://car/car.scn")
	var m: Node3D = _kept["sports"].instantiate()
	m.name = "Model"
	c.add_child(m)
	for mi: MeshInstance3D in m.get_children():
		if mi.name == "Shade": continue
		for s in mi.mesh.get_surface_count():
			var mat: StandardMaterial3D = mi.mesh.surface_get_material(s)
			var tint: Variant = null
			if mat.resource_name.begins_with("Paint 1"): tint = paint
			elif mat.resource_name.begins_with("Paint 2"): tint = second
			elif mat.resource_name.begins_with("Interior 3"): tint = seats
			if tint != null:
				var k: String = "%s %s" % [mat.resource_name, tint]
				if not _painted.has(k):
					var d: StandardMaterial3D = mat.duplicate()
					d.albedo_color = tint
					if mat.resource_name.begins_with("Paint"):
						d.metallic = 0.55
						d.roughness = 0.22
					_painted[k] = d
				mi.set_surface_override_material(s, _painted[k])
			if mat.resource_name == "Brakelight" and mi.name == "Body":
				c._tail = mat.duplicate()
				c._tail.emission_enabled = true
				c._tail.emission = Color("ff1a0a")
				mi.set_surface_override_material(s, c._tail)
	# a joined copy stands in for its two hundred thousand triangles from further off, and throws the shadow close by
	var joined: Mesh = load("res://vehicles/sports_far.res")
	c._skin = joined.surface_get_material(0).duplicate()
	for k: Array in [["paint", paint], ["paint2", second], ["seats", seats]]: c._skin.set_shader_parameter(k[0], k[1])
	for mi: MeshInstance3D in m.get_children():
		if mi.name != "Shade": mi.visibility_range_end = 25.0 if mi.name == "Body" else 27.0
		if mi.name == "Shade": mi.mesh = load("res://vehicles/sports_shade.res")
		else: mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var far := MeshInstance3D.new()
	far.name = "Afar"
	far.mesh = joined
	far.visibility_range_begin = 25.0
	far.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	far.set_surface_override_material(0, c._skin)
	m.add_child(far)
	return c

static var _painted := {}


## Headlights: at night they come on by themselves.
func lamps(on: bool) -> void:
	lit = on
	if _skin: _skin.set_shader_parameter("lamps", 1.0 if on else 0.0)

func _ready() -> void:
	var sh := get_node_or_null("Model/Shade") as MeshInstance3D
	if sh: sh.visibility_range_end = 135            # the sun's shadows end there
	if not (self as Object) is Craft:
		_beam = MeshInstance3D.new()
		_beam.mesh = Glow.beam()
		_beam.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		_beam.position = Vector3(0, 0.0, (spec["size"] as Vector3).z * 0.5 + 8.6)
		_beam.visibility_range_end = 190
		_beam.add_to_group("after_dark")
		_beam.visible = Glow.dark
		add_child(_beam)
	base = spec["base"]
	bike = spec.get("bike", false)
	mass = spec["mass"]
	spring = 42000.0 * mass / 1350.0
	damper = 4200.0 * mass / 1350.0
	freeze_mode = RigidBody3D.FREEZE_MODE_KINEMATIC
	center_of_mass_mode = CENTER_OF_MASS_MODE_CUSTOM
	center_of_mass = Vector3(0, 0.34 if not bike else 0.2, 0.08)
	linear_damp = 0.02
	angular_damp = 0.6
	can_sleep = true
	contact_monitor = true
	max_contacts_reported = 4
	collision_layer = 2
	collision_mask = 1 | 2 | 4 | 16
	var pm := PhysicsMaterial.new()
	pm.friction = 0.08           # brushing a wall slides you along it
	pm.bounce = 0.12
	physics_material_override = pm
	var sz: Vector3 = spec["size"]
	var shapes := [[Vector3(1.96, 0.5, 4.2), Vector3(0, 0.52, 0.22)], [Vector3(1.4, 0.4, 2.0), Vector3(0, 0.94, -0.1)]]
	if bike: shapes = [[Vector3(0.5, 0.6, sz.z), Vector3(0, 0.62, 0)]]
	elif kind == "trotro": shapes = [[Vector3(sz.x, 1.75, sz.z), Vector3(0, 1.18, 0)]]
	elif kind != "sports": shapes = [[Vector3(sz.x, 0.55, sz.z), Vector3(0, 0.58, 0)], [Vector3(sz.x - 0.4, sz.y - 0.85, sz.z * 0.5), Vector3(0, 0.45 + sz.y * 0.5, -0.2)]]
	for b: Array in shapes:
		var cs := CollisionShape3D.new()
		var bs := BoxShape3D.new()
		bs.size = b[0]
		cs.shape = bs
		cs.position = b[1]
		add_child(cs)
	var m := $Model
	for n: String in (["Front", "Rear"] if bike else ["FrontL", "FrontR", "RearL", "RearR"]):
		var w: Node3D = m.get_node("Wheel" + n)
		_wheels.append({"node": w, "brake": m.get_node_or_null("Brake" + n), "hub": w.position, "front": n.begins_with("Front"), "turn": 0.0, "drop": 0.0})
	# a bike stands on two pairs of close wheels, so that it never falls over by itself
	for w in _wheels:
		if bike:
			for x: float in [-0.32, 0.32]: _feet.append({"hub": (w["hub"] as Vector3) + Vector3(x, 0, 0), "front": w["front"], "wheel": w})
		else: _feet.append({"hub": w["hub"], "front": w["front"], "wheel": w})
	if kind == "sports":
		_doors = {"L": m.get_node("DoorL"), "R": m.get_node("DoorR")}
		_wheel3d = m.get_node("SteeringWheel")
		_wheel_rest = _wheel3d.basis
	_siren = AudioStreamPlayer3D.new()
	_siren.bus = Sound.WORLD
	add_child(_siren)
	body_entered.connect(_on_hit)

var _feet: Array[Dictionary] = []
var _siren: AudioStreamPlayer3D

func _tone(n: int) -> String:
	var f := "res://sounds/engine-%s-%d.mp3" % [spec["voice"], n]
	return f if ResourceLoader.exists(f) else "res://sounds/engine-%s-1.mp3" % spec["voice"]

func _voices() -> void:
	for i in 4:
		var a := AudioStreamPlayer3D.new()
		var st: AudioStreamMP3 = load(_tone(i + 1)).duplicate()
		st.loop = true
		a.stream = st
		a.unit_size = 9
		a.max_db = 0
		a.volume_db = -80
		a.bus = Sound.WORLD
		a.position = Vector3(0, 0.6, 1.6)
		add_child(a)
		_engine.append(a)
	_skid = AudioStreamPlayer3D.new()
	var sk: AudioStreamMP3 = load("res://sounds/skid.mp3").duplicate()
	sk.loop = true
	_skid.stream = sk
	_skid.volume_db = -80
	_skid.unit_size = 8
	add_child(_skid)


var care := 1.0               # how much of a knock your own car feels
func _on_hit(b: Node) -> void:
	if b is PhysicalBone3D: return
	var f := (_last_v - linear_velocity).length()
	if f > 90: return                      # something was put here, nothing hit us
	if f > 2.0 and _quiet <= 0:
		_quiet = 0.35
		crashed.emit(f, b)
		if f > 5: damage((f - 4) * (0.9 * care if driven else 2.0))
		if b is Car and f > 3: (b as Car).damage((f - 2) * (1.2 * (b as Car).care if (b as Car).driven else 3.0))
		Sound.at(Sound.one("crash", 2), global_position, clampf(-14 + f * 1.4, -14, 2))


func set_driven(on: bool) -> void:
	if on and _engine.is_empty(): _voices()
	driven = on
	throttle = 0
	steer = 0
	handbrake = false
	var yours: bool = Folk.game != null and Folk.game.get("car") == self       # your own engine is not dulled by sitting inside
	for a in _engine:
		a.bus = &"Master" if yours else Sound.WORLD
		if on: a.play()
		else: a.stop()
	if on: _skid.play()
	elif _skid: _skid.stop()
	sleeping = false


func door(side: String, open: bool, secs := 0.4) -> void:
	if bike: return
	if not _doors.has(side):
		Sound.at("door-open" if open else "door-close", global_position, -4)
		return
	var d: Node3D = _doors[side]
	# the doors swing up and forward, as they were designed to
	var out := 1.0 if side == "L" else -1.0
	var want := Vector3(-0.35, out * 0.95, 0) if open else Vector3.ZERO
	create_tween().set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN_OUT).tween_property(d, "rotation", want, secs)
	Sound.at("door-open" if open else "door-close", d.global_position, -4)


var _down := 4
var _hung := 0.0
var _boxed := 0.0
var _past: Array = []
var _look := randf()
func wheels_down() -> bool: return _down > 0

func _physics_process(dt: float) -> void:
	_quiet -= dt
	if rails: return
	if sleeping and not driven and driver == null and _look > 0:       # parked: only looks round now and then
		_look -= dt
		speed = 0.0
		return
	var t := global_transform
	var fwd := t.basis.z
	speed = linear_velocity.dot(fwd)
	var alive := driven or driver != null
	_look -= dt
	if _look < 0:                       # the ground was made anew while nobody was near, and it sank in: up again
		_look = 0.6
		if not Town.wild and not self is Craft:
			var g := Town.land(global_position.x, global_position.z)
			if g > global_position.y + 0.4 and g < global_position.y + 8 and Town.height(global_position.x, global_position.z) > global_position.y + 0.4:
				global_position.y = g + 0.25
				linear_velocity = Vector3.ZERO
				sleeping = false
				reset_physics_interpolation()
	if not alive and sleeping:
		return
	var v := absf(speed)

	# as much turn as the tyres can hold at this speed, straight away
	var hold := atan(base * (23.0 if driven else 13.0) * sensitivity / maxf(v * v, 1.0))
	var most := minf(0.62, hold) * (1.25 if handbrake else 1.0)
	_angle = lerpf(_angle, steer * most, 1.0 - exp(-22.0 * dt))

	var space := get_world_3d().direct_space_state
	var down := 0
	var slip := 0.0
	var share := 4.0 / _feet.size() * 0.25
	var rest: float = spec["r"] + 0.315
	for w in _feet:
		var hub: Vector3 = t * (w["hub"] as Vector3)
		var top := hub + t.basis.y * 0.32
		var q := PhysicsRayQueryParameters3D.create(top, top - t.basis.y * (rest + 0.22), 1, [get_rid()])
		var hit := space.intersect_ray(q)
		if hit.is_empty():
			w["wheel"]["drop"] = lerpf(w["wheel"]["drop"], -0.12, 0.2)
			continue
		down += 1
		var d := top.distance_to(hit["position"])
		w["wheel"]["drop"] = clampf(rest - d, -0.14, 0.14)
		var at: Vector3 = hit["position"]
		var r := at - global_position
		var pv := linear_velocity + angular_velocity.cross(r - global_basis * center_of_mass)
		var push := maxf(0.0, (rest + 0.079 - d) * spring - pv.dot(t.basis.y) * damper)
		var n: Vector3 = hit["normal"]
		apply_force(n * push, r)

		var dir := fwd.rotated(t.basis.y, -_angle) if w["front"] else fwd
		dir = (dir - n * dir.dot(n)).normalized()
		var side := n.cross(dir)
		var vs := pv.dot(side)
		var grip := push * (2.9 if w["front"] or not handbrake else 0.8)
		var fs := clampf(-vs * mass * share * 22.0, -grip, grip)
		slip = maxf(slip, clampf(absf(vs) / 4.0 - 0.35, 0, 1))
		var fd := 0.0
		if throttle > 0.01:
			if speed < -0.5: fd = 3.1 * mass * throttle
			else: fd = throttle * minf(spec["push"], spec["power"] / maxf(v, 1.0))
		elif throttle < -0.01:
			if speed > 0.6: fd = 3.4 * mass * throttle
			elif speed > -9.0: fd = 1.26 * mass * throttle
		elif alive or v > 0.4:
			fd = -clampf(speed * 0.67, -0.245, 0.245) * mass
		else:
			fd = -speed * 1.1 * mass
		if handbrake and not w["front"]:
			fd = -clampf(speed * 0.67, -0.96, 0.96) * mass
		if not alive:
			fd = -clampf(speed * 1.1, -2.2, 2.2) * mass
		# a little above the road, so that the body leans but never topples
		apply_force(side * fs + dir * fd, r + t.basis.y * 0.2)
	_down = down
	if driven:                          # boxed in on every side for a while: the others let you slip past
		_boxed = clampf(_boxed + (dt if absf(throttle) > 0.2 and absf(speed) < 1.6 else -dt * 0.6), 0, 7)
		if _boxed > 6:
			_boxed = 3
			for o in all:
				if o != self and o.driver != null and o.global_position.distance_squared_to(global_position) < 64 and not o in _past:
					add_collision_exception_with(o)
					_past.append(o)
	if _past.size():
		for o: Variant in _past.duplicate():
			if not is_instance_valid(o) or (o as Car).global_position.distance_squared_to(global_position) > 49:
				if is_instance_valid(o): remove_collision_exception_with(o)
				_past.erase(o)
	if driven and down < 2 and absf(throttle) > 0.3 and linear_velocity.length_squared() < 0.6:      # it hangs on a rock or a wall
		_hung += dt
		if _hung > 0.9:
			_hung = 0
			var back := -global_basis.z * signf(throttle)
			linear_velocity = Vector3(back.x, 0, back.z).normalized() * 3.5 + Vector3.UP * 4.2
	else: _hung = 0
	slide = lerpf(slide, slip if down > 0 and v > 3 else 0.0, 0.3)
	apply_central_force(-linear_velocity * linear_velocity.length() * mass / 1500.0)
	if down > 1:
		var want := speed * tan(_angle) / base
		if handbrake and speed > 2:       # let the tail swing out, but not all the way round
			var lean := absf(atan2(linear_velocity.dot(t.basis.x), speed))
			want *= clampf(1.0 - (lean - 0.35) / 0.3, 0.0, 1.0)
		var yaw := -angular_velocity.dot(t.basis.y)
		apply_torque(-t.basis.y * (want - yaw) * mass * (24.0 if not handbrake else 16.0))
	# on its roof: put it back on its wheels
	_over = _over + dt if t.basis.y.y < 0.35 and linear_velocity.length() < 2 else 0.0
	if _over > 1.6:
		_over = 0
		global_transform = Transform3D(Basis(Vector3.UP, atan2(fwd.x, fwd.z)), global_position + Vector3.UP * 0.8)
		linear_velocity = Vector3.ZERO
		angular_velocity = Vector3.ZERO
	_last_v = linear_velocity
	# an empty car that stands still goes to sleep. A knock wakes it
	if not alive and down > 1 and v < 0.12 and angular_velocity.length_squared() < 0.02 and linear_velocity.length_squared() < 0.03:
		_rest_t += dt
		if _rest_t > 0.7:
			_rest_t = 0
			sleeping = true
	else: _rest_t = 0

var _rest_t := 0.0
var _braked := -1


func _process(dt: float) -> void:
	if not driven and burning <= 0 and (driver == null and absf(speed) < 0.05 and sleeping or global_position.distance_squared_to(eye) > 14400):
		if _hummer and _hummer.playing: _hummer.stop()      # parked or far away: nothing to see or hear
		return
	if driven or global_position.distance_squared_to(eye) < 4900: _roll(dt)
	var braking := (driven or driver != null) and (throttle < -0.01 or handbrake)
	if int(braking) != _braked:
		_braked = int(braking)
		if _tail: _tail.emission_energy_multiplier = 4.0 if braking else 0.5
		if _skin: _skin.set_shader_parameter("brake", 1.0 if braking else 0.0)
	if burning > 0:
		burning -= dt
		if burning <= 0: explode()
	if not driven:
		_hum()
		return
	# gearbox and engine note
	var v := absf(speed)
	var tops := [0.0, 13.0, 21.0, 30.0, 40.0, 52.0, 70.0]
	if spec["voice"] != "v8": tops = [0.0, 8.0, 14.0, 21.0, 29.0, 38.0, 60.0]
	if v > tops[gear] * 0.97 and gear < 6: gear += 1
	elif gear > 1 and v < tops[gear - 1] * 0.72: gear -= 1
	var r := clampf(v / tops[gear], 0.0, 1.0)
	r = maxf(r * 0.9, 0.12 + 0.18 * absf(throttle))
	revs = lerpf(revs, r, 1.0 - exp(-7.0 * dt))
	for i in 4:
		var mid := [0.12, 0.38, 0.65, 0.92][i] as float
		var near := clampf(1.0 - absf(revs - mid) / 0.29, 0, 1)
		_engine[i].volume_db = linear_to_db(maxf(0.0001, sqrt(near) * (0.32 + 0.4 * absf(throttle))))
		_engine[i].pitch_scale = clampf(lerpf(1.0, revs / mid, 0.8), 0.6, 1.6)
	_skid.volume_db = linear_to_db(maxf(0.0001, slide * 0.5))

## The wheels turn and steer, and a bike leans.
func _roll(dt: float) -> void:
	for w in _wheels:
		w["turn"] = wrapf(w["turn"] + speed / float(spec["r"]) * dt * (0.0 if handbrake and not w["front"] else 1.0), -PI, PI)
		var y := (w["hub"] as Vector3) + Vector3.UP * float(w["drop"])
		var b := Basis(Vector3.UP, -_angle if w["front"] else 0.0)
		w["node"].transform = Transform3D(b * Basis(Vector3.RIGHT, w["turn"]), w["node"].position.lerp(y, 1.0 - exp(-25 * dt)))
		if w["brake"]: w["brake"].transform = Transform3D(b, w["node"].position)
	if _wheel3d: _wheel3d.basis = _wheel_rest * Basis(Vector3.BACK, clampf(_angle * 3.2, -1.7, 1.7))
	if bike:
		var side := clampf(atan(speed * speed * tan(_angle) / base / 9.8), -0.75, 0.75)
		$Model.rotation.z = lerpf($Model.rotation.z, side, 1.0 - exp(-8 * dt))

var _hummer: AudioStreamPlayer3D

## Other people's engines, only while they are close enough to hear.
func _hum() -> void:
	var cam := get_viewport().get_camera_3d()
	var near := driver != null and cam != null and cam.global_position.distance_squared_to(global_position) < 1200
	if near and _hummer == null:
		_hummer = AudioStreamPlayer3D.new()
		var st: AudioStreamMP3 = load(_tone(2)).duplicate()
		st.loop = true
		_hummer.stream = st
		_hummer.unit_size = 4.0
		_hummer.volume_db = -9
		add_child(_hummer)
	if _hummer:
		if near != _hummer.playing:
			if near: _hummer.play(randf())
			else: _hummer.stop()
		if near: _hummer.pitch_scale = clampf(0.55 + absf(speed) * 0.045, 0.5, 1.7)

func siren(on: bool) -> void:
	if beacon == on: return
	beacon = on
	if _skin: _skin.set_shader_parameter("beacon", 1.0 if on else 0.0)
	if on:
		var st: AudioStreamMP3 = load("res://sounds/siren-%s.mp3" % Places.siren()).duplicate()
		st.loop = true
		_siren.stream = st
		_siren.unit_size = 11
		_siren.volume_db = -5
		_siren.play(randf() * 2)
	else: _siren.stop()


# ---------------------------------------------------------------- somebody at the wheel
func seat(p: Person, clip := "") -> void:
	driver = p
	if p.get_parent(): p.get_parent().remove_child(p)
	($Model if bike else self).add_child(p)
	p.transform = Transform3D(Basis.from_scale(Vector3.ONE * float(spec["scale"])), spec["seat"])
	p.stop_act()
	p.play(clip if clip != "" else (kind if bike else "drive"), 0)

func unseat() -> Person:
	var p := driver
	driver = null
	if p: p.get_parent().remove_child(p)
	return p

var _stuck := 0.0
var _back := 0.0

## Steers towards a place at a wished speed, and backs out when caught on something.
func head_for(p: Vector3, want: float, dt: float) -> void:
	var l := to_local(p)
	var a := atan2(-l.x, l.z)
	if _back > 0:
		_back -= dt
		throttle = -1
		steer = -signf(a) * 0.9
		return
	steer = clampf(a * 2.0, -1, 1)
	if absf(a) > 0.6: want = minf(want, 8.0)
	throttle = clampf((want - speed) * 0.5, -1, 1)
	_stuck = _stuck + dt if want > 3 and absf(speed) < 0.8 else 0.0
	if _stuck > 1.0:
		_stuck = 0
		_back = 1.2


# ---------------------------------------------------------------- damage
func damage(n: float) -> void:
	n *= float(get_meta("tough", 1.0))
	if wrecked: return
	hp -= n
	if hp < 45 and _smoke == null:
		_smoke = Fx.smoke(self, Vector3(0, 0.8, (spec["size"] as Vector3).z * 0.36))
	if hp <= 0 and burning <= 0:
		burning = 3.5
		if _smoke: _smoke.color = Color("191512")
		Fx.flames(self, Vector3(0, 0.75, (spec["size"] as Vector3).z * 0.34))

signal exploded

func explode() -> void:
	if wrecked: return
	wrecked = true
	rails = false
	freeze = false
	burning = 0
	hp = 0
	siren(false)
	Fx.blast(global_position + Vector3.UP * 0.6)
	apply_central_impulse(Vector3(randf_range(-1, 1), 5.5, randf_range(-1, 1)) * mass)
	apply_torque_impulse(Vector3(randf_range(-1, 1), 0.3, randf_range(-1, 1)) * mass * 1.6)
	var burnt := StandardMaterial3D.new()
	burnt.albedo_color = Color("16130f")
	burnt.roughness = 0.95
	for m: MeshInstance3D in $Model.find_children("*", "MeshInstance3D", true, false):
		if not driver or not driver.is_ancestor_of(m): m.material_override = burnt
	exploded.emit()
