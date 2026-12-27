class_name Craft
extends Car
## Everything you ride that is not on wheels: a light plane, a speedboat, a flying saucer, and animals with a saddle.
## The stick turns and climbs; it settles level when you let go.

const MORE := {
	"airplane": {"way": "air", "size": Vector3(10.6, 2.6, 7.4), "seat": Vector3(0.3, 1.02, 0.42), "mass": 1100.0, "scale": 0.97, "model": 1.12, "voice": "prop", "name": "Light plane"},
	"jetliner": {"way": "air", "size": Vector3(4.4, 6.0, 35.0), "seat": Vector3(0.6, 3.3, 14.4), "mass": 40000.0, "scale": 0.97, "model": 1.0, "voice": "jet", "name": "Airliner", "slow": 27.0, "off": 38.0, "fast": 105.0, "cruise": 78.0, "turn": 0.62, "top": 1400.0},
	"ufo": {"way": "hover", "size": Vector3(5.9, 2.4, 5.9), "seat": Vector3(0, 0.93, 0.0), "mass": 1500.0, "scale": 0.92, "model": 1.0, "voice": "electric", "name": "Saucer"},
	"boat": {"way": "water", "size": Vector3(2.3, 1.3, 5.9), "seat": Vector3(0.0, 0.62, -0.2), "mass": 1100.0, "scale": 1.0, "model": 1.15, "voice": "outboard", "name": "Speedboat"},
	"ship": {"way": "water", "size": Vector3(6.2, 5.0, 19.0), "seat": Vector3(0, 4.6, 3.4), "mass": 60000.0, "scale": 1.0, "model": 1.85, "voice": "diesel", "name": "Ship"},
	"horse": {"way": "beast", "size": Vector3(0.7, 1.7, 2.4), "seat": Vector3(0, 1.72, -0.12), "mass": 480.0, "scale": 1.0, "animal": "horse", "walk": 2.0, "run": 12.5, "stride": 2.5, "name": "Horse"},
	"camel": {"way": "beast", "size": Vector3(0.9, 2.2, 2.7), "seat": Vector3(0, 2.5, -0.3), "mass": 600.0, "scale": 1.0, "animal": "camel", "walk": 1.8, "run": 9.5, "stride": 2.9, "name": "Camel"},
	"elephant": {"way": "beast", "size": Vector3(1.9, 3.0, 4.0), "seat": Vector3(0, 3.3, 0.5), "mass": 4000.0, "scale": 1.0, "animal": "elephant", "walk": 1.6, "run": 7.0, "stride": 3.2, "name": "Elephant"},
}

var way := "air"
var lift := 0.0              # stick up and down, -1…1
var flying := false
var pitch := 0.0
var bank := 0.0
var heading := 0.0
var air_speed := 0.0
var guns := false            # built-in guns
var _prop: Node3D
var _voice_on: Array[AudioStreamPlayer3D] = []
var _beast: ShaderMaterial
var _phase := 0.0
var _swing := 0.0
var _wake: CPUParticles3D
var _low := 0.0
var _spin := 0.0

static func made(k: String) -> Craft:
	var c := Craft.new()
	c.kind = k
	c.spec = MORE[k]
	c.way = c.spec["way"]
	c.name = k.to_pascal_case()
	c.guns = c.way in ["air", "hover"]
	var m := Node3D.new()
	m.name = "Model"
	if c.way == "beast":
		var mi := MeshInstance3D.new()
		mi.name = "Body"
		mi.mesh = load("res://animals/%s.res" % c.spec["animal"])
		c._beast = Wildlife.coat(c.spec["animal"], true)
		mi.material_override = c._beast
		mi.extra_cull_margin = 1
		m.add_child(mi)
	else:
		if k == "jetliner":
			var j: MeshInstance3D = load("res://air/jet.scn").instantiate()
			j.name = "Craft"
			m.add_child(j)
			c.add_child(m)
			return c
		var s: Node3D = load("res://vehicles/%s.scn" % k).instantiate()
		s.name = "Craft"
		s.scale = Vector3.ONE * float(c.spec["model"])
		m.add_child(s)
		var b: MeshInstance3D = s.get_node("Body")
		c._skin = b.mesh.surface_get_material(0).duplicate()
		c._skin.set_shader_parameter("paint", Color({"airplane": "f2f3f0", "boat": "f4f4f1", "ship": "3f4a3c", "ufo": "9aa7ad"}[k]))
		b.set_surface_override_material(0, c._skin)
		c._prop = s.get_node_or_null("Prop")
	c.add_child(m)
	return c

func _ready() -> void:
	mass = spec["mass"]
	gravity_scale = 0
	linear_damp = 0
	angular_damp = 0
	can_sleep = false
	contact_monitor = true
	max_contacts_reported = 4
	collision_layer = 2
	collision_mask = 1 | 2 if way != "beast" else 1
	center_of_mass_mode = CENTER_OF_MASS_MODE_CUSTOM
	center_of_mass = Vector3(0, 0.6, 0)
	var pm := PhysicsMaterial.new()
	pm.friction = 0.0
	pm.bounce = 0.1
	physics_material_override = pm
	var z: Vector3 = spec["size"]
	var shapes: Array = [[z * Vector3(1, 0.7, 1), Vector3(0, z.y * 0.62, 0)]]
	if kind == "jetliner": shapes = [[Vector3(4.0, 3.6, 31), Vector3(0, 4.1, 0.5)], [Vector3(33, 0.6, 5.5), Vector3(0, 3.2, -1)], [Vector3(1.2, 6, 5), Vector3(0, 9, -15)]]
	elif way == "air": shapes = [[Vector3(1.1, 1.2, z.z * 0.9), Vector3(0, 1.45, 0)], [Vector3(z.x, 0.25, 1.4), Vector3(0, 2.35, 0.4)]]
	elif way == "beast": shapes = [[z * Vector3(1, 0.5, 0.9), Vector3(0, z.y * 0.72, 0)]]
	for e: Array in shapes:
		var cs := CollisionShape3D.new()
		var bs := BoxShape3D.new()
		bs.size = e[0]
		cs.shape = bs
		cs.position = e[1]
		add_child(cs)
	_siren = AudioStreamPlayer3D.new()
	add_child(_siren)
	heading = global_rotation.y
	body_entered.connect(_bump)
	if way == "water":
		_wake = Fx.wake(self, Vector3(0, 0.05, -3.0))
	freeze_mode = RigidBody3D.FREEZE_MODE_KINEMATIC

## Put somewhere: also forgets where it was heading.
func place(t: Transform3D, going := 0.0) -> void:
	global_transform = t
	heading = t.basis.get_euler().y
	pitch = 0
	bank = 0
	air_speed = going
	flying = going > 5 and way != "beast" and way != "water"
	linear_velocity = t.basis.z * going
	angular_velocity = Vector3.ZERO
	reset_physics_interpolation()

func _bump(b: Node) -> void:
	if way == "beast": return
	var f := (linear_velocity - _last_v).length()
	f = maxf(f, absf(speed) * 0.5 if b is StaticBody3D and way == "air" and flying else 0.0)
	if f > 6 and _quiet <= 0:
		_quiet = 0.5
		crashed.emit(f, b)
		damage(f * (3.2 if way == "air" else 1.1))
		air_speed *= 0.45
		Sound.at("crash-%d" % (1 + randi() % 2), global_position, clampf(-14 + f * 1.4, -14, 2))

## How far below the wheels the ground, a roof or the water is.
func below() -> float:
	var p := global_position + Vector3.UP * 1.0
	var h := get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(p, p + Vector3.DOWN * 400, 1, [get_rid()]))
	var y: float = h["position"].y if h else Town.height(p.x, p.z)
	y = maxf(y, Town.water(p.x, p.z))
	return global_position.y - y

func _physics_process(dt: float) -> void:
	_quiet -= dt
	var used := driven or driver != null
	if wrecked:
		linear_velocity.y -= 9.8 * dt
		if below() < 0.4: linear_velocity *= 0.9; linear_velocity.y = minf(linear_velocity.y, 0)
		return
	match way:
		"air": _air(dt, used)
		"hover": _hover(dt, used)
		"water": _water(dt, used)
		"beast": _ride(dt, used)
	speed = linear_velocity.dot(global_basis.z) if way != "air" else air_speed
	_last_v = linear_velocity

## Turns the body towards how it should lie, without fighting the walls.
func _lie(b: Basis, dt: float, quick := 9.0) -> void:
	var d := (b * global_basis.orthonormalized().inverse()).get_rotation_quaternion()
	var a := d.get_angle()
	if a > PI: a -= TAU
	angular_velocity = d.get_axis() * a * quick if absf(a) > 0.0005 else Vector3.ZERO

func _air(dt: float, used: bool) -> void:
	var slow: float = spec.get("slow", 15.0)            # as slow as it can fly, take-off speed, top speed
	var off: float = spec.get("off", 24.0)
	var fast: float = spec.get("fast", 62.0)
	var agile: float = spec.get("turn", 1.0)
	var low := below()
	_low = low
	if not used:
		if low < 0.6 and linear_velocity.y < -13: damage(300)         # it fell out of the sky
		throttle = 0
		steer = 0
		lift = 0
		if low > 0.3: linear_velocity.y -= 9.8 * dt
		else: linear_velocity = Vector3(0, -low * 6, 0)
		linear_velocity.x *= 0.99; linear_velocity.z *= 0.99
		air_speed = maxf(0, air_speed - 6 * dt)
		_lie(Basis(Vector3.UP, heading), dt, 4)
		return
	if not flying:
		air_speed = move_toward(air_speed, (off + 14.0) if throttle > 0 else 0.0, (6.4 if throttle > 0 else (13.0 if throttle < 0 or handbrake else 2.0)) * absf(throttle if throttle != 0 else 1.0) * dt)
		if throttle < 0 and air_speed < 0.4: air_speed = 0
		heading -= steer * clampf(air_speed / 5.0, 0, 1) * 1.1 / (1.0 + air_speed * 0.035) * dt * sensitivity
		pitch = lerpf(pitch, 0.13 if air_speed > off - 3 and lift > 0.1 else 0.0, 1 - exp(-3 * dt))
		bank = lerpf(bank, 0.0, 1 - exp(-6 * dt))
		linear_velocity = Basis(Vector3.UP, heading).z * air_speed + Vector3.UP * clampf(-low * 9, -5, 5)
		if air_speed > off and lift > 0.1 or air_speed > off + 11 or low > 1.6 and air_speed > slow:
			flying = true
			pitch = maxf(pitch, 0.06)
	else:
		air_speed = clampf(air_speed + (throttle * (9.0 if throttle < 0 else 7.0) - sin(pitch) * 5.0) * dt, slow, fast)
		if throttle == 0 and air_speed < off + 8: air_speed += 3 * dt * float(low > 14)
		var up := lift * 0.62 if lift > 0 else lift * 0.55
		if lift == 0 and low < 9: up = -0.045 if low > 2.4 else 0.02      # near the runway it lands itself
		pitch = lerpf(pitch, up, 1 - exp(-2.6 * dt))
		if kind == "jetliner": pitch = minf(pitch, 0.1 + low * 0.05)            # the tail is a long way back
		bank = lerpf(bank, steer * 0.95, 1 - exp(-4.5 * dt))
		if low < 3: bank = clampf(bank, -0.12, 0.12)
		heading -= bank * agile * (0.95 + 12.0 / air_speed) * dt * sensitivity
		var sink := clampf((off - 1.0 - air_speed) * 0.7, 0, 9)
		var vy := sin(pitch) * air_speed - sink
		if low < 12 and vy < -2.4 - low * 0.8 and lift > -0.5: vy = -2.4 - low * 0.8
		if low < 2.0 and lift <= 0.05: vy = maxf(vy, -1.8)
		if low < 3.5 and lift <= 0.05 and throttle <= 0 and Town.land(global_position.x, global_position.z) > Town.water(global_position.x, global_position.z): vy = minf(vy, -0.9)
		linear_velocity = Basis(Vector3.UP, heading).z * air_speed * cos(pitch) + Vector3.UP * vy
		if low < 0.22 and vy < 0.5:
			if vy < -8.5:
				crashed.emit(14, null)
				damage(75)
			elif Town.land(global_position.x, global_position.z) < Town.water(global_position.x, global_position.z): damage(100)
			flying = false
			Sound.at("skid", global_position, -14, 1.3)
		var top := maxf(spec.get("top", 640.0), global_position.y - low + 420) if low < 420 else float(spec.get("top", 640.0))
		if global_position.y > top: linear_velocity.y = minf(linear_velocity.y, (top + 40 - global_position.y) * 0.2)
	_lie(Basis(Vector3.UP, heading) * Basis(Vector3.RIGHT, -pitch) * Basis(Vector3.BACK, bank), dt)

func _hover(dt: float, used: bool) -> void:
	var low := below()
	_low = low
	flying = used
	if not used:
		linear_velocity = linear_velocity.move_toward(Vector3(0, clampf(-low * 2, -4, 4), 0), 14 * dt)
		_lie(Basis(Vector3.UP, heading), dt, 4)
		return
	air_speed = move_toward(air_speed, 66.0 * throttle if throttle > 0 else (24.0 * throttle if throttle < 0 else 0.0), (22.0 if throttle != 0 else 10.0) * dt)
	bank = lerpf(bank, steer * 0.42, 1 - exp(-6 * dt))
	heading -= steer * 1.6 * dt * sensitivity
	pitch = lerpf(pitch, -air_speed * 0.0042 + lift * 0.1, 1 - exp(-5 * dt))
	var vy := lift * 24.0
	if low < 2.2: vy = maxf(vy, (2.2 - low) * 4)
	linear_velocity = linear_velocity.lerp(Basis(Vector3.UP, heading).z * air_speed + Vector3.UP * vy, 1 - exp(-6 * dt))
	if global_position.y > 520: linear_velocity.y = minf(linear_velocity.y, (560 - global_position.y) * 0.2)
	_lie(Basis(Vector3.UP, heading) * Basis(Vector3.RIGHT, -pitch) * Basis(Vector3.BACK, bank), dt)

var _level := 0.0                      # how high the water stands here
func _water(dt: float, used: bool) -> void:
	var t := Time.get_ticks_msec() * 0.001
	var p := global_position
	var fwd := Basis(Vector3.UP, heading).z
	var v := absf(air_speed)
	var lvl := Town.water(p.x, p.z)
	if lvl > -900: _level = lvl
	if used and throttle != 0: air_speed = move_toward(air_speed, 24.0 * throttle if throttle > 0 else (6.0 * throttle), (7.0 if signf(throttle) == signf(air_speed) or v < 1 else 13.0) * dt)
	else: air_speed = move_toward(air_speed, 0, (2.2 + v * 0.12) * dt)
	bank = lerpf(bank, steer * clampf(v / 14.0, 0, 1) * 0.3, 1 - exp(-5 * dt))
	heading -= steer * clampf(v / 5.0, 0, 1) * (1.25 + (0.5 if handbrake else 0.0)) * signf(air_speed) * dt * sensitivity
	pitch = lerpf(pitch, clampf(air_speed / 24.0, 0, 1) * 0.085, 1 - exp(-3 * dt))
	# shallow water ahead or beside: it slides along the shore
	var go := linear_velocity.lerp(fwd * air_speed, 1 - exp(-3.4 * dt))
	go.y = 0
	if v > 0.3:
		var n := (go if go.length() > 0.3 else fwd * signf(air_speed)).normalized()
		var tip := p + n * 3.4
		if Town.land(tip.x, tip.z) > _level - 0.55:
			var g := Vector3(Town.land(p.x + 6, p.z) - Town.land(p.x - 6, p.z), 0, Town.land(p.x, p.z + 6) - Town.land(p.x, p.z - 6)).normalized()
			if go.dot(g) > 0:
				if go.dot(g) > 9 and _quiet <= 0:
					_quiet = 0.6
					damage(go.dot(g) * 0.7)
					Sound.at("crash-1", p, -8)
				go -= g * go.dot(g) * 1.12
				air_speed = move_toward(air_speed, 0, 26 * dt)
	var y := _level + 0.02 + sin(t * 1.3 + p.x * 0.05) * 0.05 + sin(t * 2.1 + p.z * 0.09) * 0.03 + clampf(v / 24, 0, 1) * 0.16
	go.y = (y - p.y) * 7
	linear_velocity = go
	_lie(Basis(Vector3.UP, heading) * Basis(Vector3.RIGHT, -pitch - sin(t * 1.7) * 0.012 - sin(t * 7.0) * 0.012 * clampf(v / 20, 0, 1)) * Basis(Vector3.BACK, bank + sin(t * 1.1) * 0.02), dt)
	if _wake:
		_wake.emitting = v > 4
		_wake.scale_amount_max = clampf(v / 12.0, 0.4, 1.8)

func _ride(dt: float, used: bool) -> void:
	var top: float = spec["run"]
	var want := 0.0
	if used: want = top * throttle if throttle > 0 else (float(spec["walk"]) * throttle if absf(air_speed) < 0.6 else 0.0)
	air_speed = move_toward(air_speed, want, (5.0 if want > air_speed else 9.0) * dt)
	heading -= steer * (2.3 - clampf(absf(air_speed) / top, 0, 1) * 0.9) * dt * sensitivity
	var fwd := Basis(Vector3.UP, heading).z
	var p := global_position
	var y := Town.floor_at(p)
	var ahead := Town.height(p.x + fwd.x * 1.6, p.z + fwd.z * 1.6)
	if air_speed > 0 and ahead < Town.water(p.x + fwd.x * 1.6, p.z + fwd.z * 1.6) - 0.4 or ahead - y > 1.5 and air_speed > 0: air_speed = move_toward(air_speed, 0, 40 * dt)
	linear_velocity = fwd * air_speed
	linear_velocity.y = clampf((y - p.y) * 14, -12, 12)
	pitch = lerpf(pitch, clampf(atan2(ahead - y, 1.6), -0.4, 0.4), 1 - exp(-5 * dt))
	_lie(Basis(Vector3.UP, heading) * Basis(Vector3.RIGHT, -pitch), dt, 12)

func _process(dt: float) -> void:
	if burning > 0:
		burning -= dt
		if burning <= 0: explode()
	if way == "beast":
		var k: float = spec["stride"]
		var v := absf(air_speed)
		_phase = fmod(_phase + air_speed / k * TAU * dt, TAU)
		_swing = lerpf(_swing, clampf(v / 5.0, 0, 1) * (0.42 + 0.3 * clampf(v / float(spec["run"]), 0, 1)), 1 - exp(-6 * dt))
		_beast.set_shader_parameter("solo", Vector4(_phase, _swing, 0.1 * sin(Time.get_ticks_msec() * 0.0004), Time.get_ticks_msec() * 0.0022))
		var bob := absf(sin(_phase)) * _swing * 0.12
		$Model.position.y = bob
		if driver: driver.position.y = (spec["seat"] as Vector3).y + bob
		if v > 1 and int(_spin / PI) != int((_spin + v / k * TAU * dt) / PI): Sound.at("step-%s-%d" % ["road" if Town.on_road(global_position) else "grass", 1 + randi() % 3], global_position, -7, randf_range(0.7, 0.85))
		_spin = fmod(_spin + v / k * TAU * dt, TAU * 50)
		return
	if _prop:
		_spin = lerpf(_spin, (26.0 if way == "air" else 40.0) if driven or driver else 0.0, 1 - exp(-0.8 * dt))
		_prop.rotate_object_local(Vector3.BACK, _spin * dt)
	if _wheels.is_empty() and way == "air" and has_node("Model/Craft/WheelFrontL"): pass
	if kind == "jetliner":
		var gear: Node3D = $Model/Craft/Gear
		gear.visible = not flying or _low < 45
	_sing()

func _sing() -> void:
	var cam := get_viewport().get_camera_3d()
	var on := not wrecked and (driven or driver != null and cam != null and cam.global_position.distance_squared_to(global_position) < 40000)
	if on and _voice_on.is_empty():
		for i in (1 if way == "hover" or spec["voice"] == "jet" else 3):
			var a := AudioStreamPlayer3D.new()
			var st: AudioStreamMP3 = load("res://sounds/engine-%s-%d.mp3" % [spec["voice"], i + 1]).duplicate()
			st.loop = true
			a.stream = st
			a.unit_size = 14
			a.volume_db = -80
			add_child(a)
			a.play()
			_voice_on.append(a)
	if _voice_on.is_empty(): return
	var r := clampf(absf(air_speed) / {"air": 60.0, "hover": 66.0, "water": 24.0}[way] * 0.75 + 0.25 * absf(throttle), 0.05, 1.0)
	revs = lerpf(revs, r, 0.08)
	for i in _voice_on.size():
		var mid: float = [0.15, 0.5, 0.88][i]
		var near := clampf(1.0 - absf(revs - mid) / 0.4, 0, 1) if way != "hover" else 0.4 + revs * 0.6
		_voice_on[i].volume_db = linear_to_db(maxf(0.0001, sqrt(near) * 0.5)) if on else -80.0
		_voice_on[i].pitch_scale = clampf(0.8 + (revs - mid) * 0.7, 0.6, 1.5)

func set_driven(on: bool) -> void:
	driven = on
	throttle = 0
	steer = 0
	lift = 0
	handbrake = false

func siren(_on: bool) -> void: pass
func door(_side: String, _open: bool, _secs := 0.4) -> void: pass

func seat(p: Person, clip := "") -> void:
	driver = p
	if p.get_parent(): p.get_parent().remove_child(p)
	add_child(p)
	p.transform = Transform3D(Basis.from_scale(Vector3.ONE * float(spec["scale"])), spec["seat"])
	p.stop_act()
	p.play(clip if clip != "" else ("okada" if way == "beast" else ("idle" if way == "water" else "drive")), 0)

func damage(n: float) -> void:
	if way == "beast":
		hp -= n * 0.6
		if hp <= 0 and not wrecked: explode()
		return
	super(n)

func explode() -> void:
	if way != "beast":
		super()
		return
	wrecked = true
	hp = 0
	var g: Node = Folk.game
	if g.car == self and g.in_car: g.thrown()
	g.wild.fallen(spec["animal"], global_transform)
	queue_free()

func head_for(p: Vector3, want: float, dt: float) -> void:
	var l := to_local(p)
	var a := atan2(-l.x, l.z)
	if way in ["air", "hover"]:
		steer = clampf(a * 1.6, -1, 1)
		var d := Vector2(l.x, l.z).length()
		lift = clampf(atan2(p.y - global_position.y, maxf(d, 20)) * 2.2, -1, 1)
		if _low < 30 and way == "air" and flying: lift = maxf(lift, 0.3)
		throttle = clampf((want - air_speed) * 0.3, -1, 1)
		return
	steer = clampf(a * 1.8, -1, 1)
	throttle = clampf((want * (0.4 if absf(a) > 0.9 else 1.0) - air_speed) * 0.5, -1, 1)
