class_name Car
extends RigidBody3D
## A car on four sprung wheels. It turns at once and does not slide unless you pull the handbrake.
## The nose points along +z.

const BASE := 2.8            # metres between the axles
const REST := 0.70           # wheel ray length when the car stands still
const SPRING := 42000.0
const DAMPER := 4200.0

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

signal crashed(force: float)


static func make(paint: Color, second: Color, seats: Color) -> Car:
	var c := Car.new()
	c.name = "Car"
	var m: Node3D = load("res://car/car.scn").instantiate()
	m.name = "Model"
	c.add_child(m)
	for mi: MeshInstance3D in m.get_children():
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
	return c

static var _painted := {}


func _ready() -> void:
	mass = 1350
	center_of_mass_mode = CENTER_OF_MASS_MODE_CUSTOM
	center_of_mass = Vector3(0, 0.34, 0.08)
	linear_damp = 0.02
	angular_damp = 0.6
	can_sleep = true
	contact_monitor = true
	max_contacts_reported = 4
	collision_layer = 2
	collision_mask = 1 | 2 | 4
	var pm := PhysicsMaterial.new()
	pm.friction = 0.08           # brushing a wall slides you along it
	pm.bounce = 0.12
	physics_material_override = pm
	for b: Array in [[Vector3(1.96, 0.5, 4.2), Vector3(0, 0.52, 0.22)], [Vector3(1.4, 0.4, 2.0), Vector3(0, 0.94, -0.1)]]:
		var cs := CollisionShape3D.new()
		var bs := BoxShape3D.new()
		bs.size = b[0]
		cs.shape = bs
		cs.position = b[1]
		add_child(cs)
	var m := $Model
	for n in ["FrontL", "FrontR", "RearL", "RearR"]:
		var w: Node3D = m.get_node("Wheel" + n)
		_wheels.append({"node": w, "brake": m.get_node("Brake" + n), "hub": w.position, "front": n.begins_with("Front"), "turn": 0.0, "drop": 0.0})
	_doors = {"L": m.get_node("DoorL"), "R": m.get_node("DoorR")}
	_wheel3d = m.get_node("SteeringWheel")
	_wheel_rest = _wheel3d.basis
	for i in 4:
		var a := AudioStreamPlayer3D.new()
		var st: AudioStreamMP3 = load("res://sounds/engine-v8-%d.mp3" % (i + 1)).duplicate()
		st.loop = true
		a.stream = st
		a.unit_size = 9
		a.max_db = 0
		a.volume_db = -80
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
	body_entered.connect(_on_hit)


func _on_hit(_b: Node) -> void:
	var f := (_last_v - linear_velocity).length()
	if f > 2.0 and _quiet <= 0:
		_quiet = 0.35
		crashed.emit(f)
		Sound.at("crash-%d" % (1 + randi() % 2), global_position, clampf(-14 + f * 1.4, -14, 2))


func set_driven(on: bool) -> void:
	driven = on
	throttle = 0
	steer = 0
	handbrake = false
	for a in _engine:
		if on: a.play()
		else: a.stop()
	if on: _skid.play()
	else: _skid.stop()
	sleeping = false


func door(side: String, open: bool, secs := 0.4) -> void:
	var d: Node3D = _doors[side]
	# the doors swing up and forward, as they were designed to
	var out := 1.0 if side == "L" else -1.0
	var want := Vector3(-0.35, out * 0.95, 0) if open else Vector3.ZERO
	create_tween().set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN_OUT).tween_property(d, "rotation", want, secs)
	Sound.at("door-open" if open else "door-close", d.global_position, -4)


func _physics_process(dt: float) -> void:
	_quiet -= dt
	var t := global_transform
	var fwd := t.basis.z
	speed = linear_velocity.dot(fwd)
	if not driven and sleeping:
		return
	var v := absf(speed)

	# as much turn as the tyres can hold at this speed, straight away
	var hold := atan(BASE * 23.0 * sensitivity / maxf(v * v, 1.0))
	var most := minf(0.62, hold) * (1.25 if handbrake else 1.0)
	_angle = lerpf(_angle, steer * most, 1.0 - exp(-22.0 * dt))

	var space := get_world_3d().direct_space_state
	var down := 0
	var slip := 0.0
	for w in _wheels:
		var hub: Vector3 = t * (w["hub"] as Vector3)
		var top := hub + t.basis.y * 0.32
		var q := PhysicsRayQueryParameters3D.create(top, top - t.basis.y * (REST + 0.22), 1, [get_rid()])
		var hit := space.intersect_ray(q)
		if hit.is_empty():
			w["drop"] = lerpf(w["drop"], -0.12, 0.2)
			continue
		down += 1
		var d := top.distance_to(hit["position"])
		w["drop"] = clampf(REST - d, -0.14, 0.14)
		var at: Vector3 = hit["position"]
		var r := at - global_position
		var pv := linear_velocity + angular_velocity.cross(r - global_basis * center_of_mass)
		var push := maxf(0.0, (REST + 0.079 - d) * SPRING - pv.dot(t.basis.y) * DAMPER)
		var n: Vector3 = hit["normal"]
		apply_force(n * push, r)

		var dir := fwd.rotated(t.basis.y, -_angle) if w["front"] else fwd
		dir = (dir - n * dir.dot(n)).normalized()
		var side := n.cross(dir)
		var vs := pv.dot(side)
		var grip := push * (2.9 if w["front"] or not handbrake else 0.8)
		var fs := clampf(-vs * mass * 0.25 * 22.0, -grip, grip)
		slip = maxf(slip, clampf(absf(vs) / 4.0 - 0.35, 0, 1))
		var fd := 0.0
		if throttle > 0.01:
			if speed < -0.5: fd = 4200.0 * throttle
			else: fd = throttle * minf(2900.0, 66000.0 / maxf(v, 1.0))
		elif throttle < -0.01:
			if speed > 0.6: fd = 4600.0 * throttle
			elif speed > -9.0: fd = 1700.0 * throttle
		elif driven or v > 0.4:
			fd = -clampf(speed * 900.0, -330.0, 330.0)
		else:
			fd = -speed * 1500.0
		if handbrake and not w["front"]:
			fd = -clampf(speed * 900.0, -1300.0, 1300.0)
		if not driven:
			fd = -clampf(speed * 1500.0, -3000.0, 3000.0)
		# a little above the road, so that the body leans but never topples
		apply_force(side * fs + dir * fd, r + t.basis.y * 0.2)
	slide = lerpf(slide, slip if down > 0 and v > 3 else 0.0, 0.3)
	apply_central_force(-linear_velocity * linear_velocity.length() * 0.9)
	if down > 1:
		var want := speed * tan(_angle) / BASE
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


func _process(dt: float) -> void:
	for w in _wheels:
		w["turn"] = wrapf(w["turn"] + speed / 0.385 * dt * (0.0 if handbrake and not w["front"] else 1.0), -PI, PI)
		var y := (w["hub"] as Vector3) + Vector3.UP * float(w["drop"])
		var b := Basis(Vector3.UP, -_angle if w["front"] else 0.0)
		w["node"].transform = Transform3D(b * Basis(Vector3.RIGHT, w["turn"]), w["node"].position.lerp(y, 1.0 - exp(-25 * dt)))
		w["brake"].transform = Transform3D(b, w["node"].position)
	_wheel3d.basis = _wheel_rest * Basis(Vector3.BACK, clampf(_angle * 3.2, -1.7, 1.7))
	if _tail:
		_tail.emission_energy_multiplier = 4.0 if driven and (throttle < -0.01 or handbrake) else 0.5
	if not driven:
		return
	# gearbox and engine note
	var v := absf(speed)
	var tops := [0.0, 13.0, 21.0, 30.0, 40.0, 52.0, 70.0]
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
