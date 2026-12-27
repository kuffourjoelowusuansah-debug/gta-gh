class_name Player
extends CharacterBody3D
## You, on foot.

const WHO := {
	"kwame": ["kwame", "6f4329", "15110f", "8f2f24", "2b3a4d", "dcd7cc", {}],
	"abena": ["abena", "6b4028", "120d0b", "2f6f68", "23262c", "4a3524", {}],
}

var body: Person
var who := ""
var want := Vector3.ZERO      # direction and how far the stick is pushed, 0…1
var running := false
var aim := false              # holding a gun up
var aim_yaw := 0.0
var aim_pitch := 0.0
var active := true
var down := false
var suit := false
var floating := false         # no weight at all
const STEP := 0.46
var _pace := 0.0
var _step := 0.0

var chute: Node3D = null       # open above you
var _chute_t := -1.0

## Opens a moment from now, when you have left the plane behind.
func chute_in(secs: float) -> void: _chute_t = secs

func _drop_chute_quietly() -> void:
	if chute: chute.queue_free()
	chute = null

func _open_chute() -> void:
	chute = canopy()
	add_child(chute)
	chute.scale = Vector3.ONE * 0.05
	create_tween().tween_property(chute, "scale", Vector3.ONE, 0.45).set_trans(Tween.TRANS_BACK)
	body.hands.up = true
	Sound.at("skid", global_position, -16, 0.5)

func _drop_chute() -> void:
	if chute == null: return
	chute.queue_free()
	chute = null
	body.hands.up = false

static var _sheet: ArrayMesh
## A square parachute: nine curved cells in coral and white with a seam between them, and lines down to your shoulders.
static func canopy() -> Node3D:
	var n := Node3D.new()
	if _sheet == null:
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		var cells := 9
		var at := func(u: float, v: float, over: float) -> Vector3:       # u over the width, v front to back
			var a := (u - 0.5) * 1.75
			var cell := absf(sin(u * PI * cells))
			var thick := sin(clampf(v * 1.15, 0, 1) * PI) * 0.34 + 0.05
			return Vector3(sin(a) * 4.1, 5.9 - (1 - cos(a)) * 3.4 + (thick + cell * 0.13 if over > 0 else -thick * 0.25), 1.2 - v * 2.5)
		for over: float in [1.0, 0.0]:
			for i in cells * 4:
				for j in 6:
					var q: Array = [at.call(i / 36.0, j / 6.0, over), at.call((i + 1) / 36.0, j / 6.0, over), at.call((i + 1) / 36.0, (j + 1) / 6.0, over), at.call(i / 36.0, (j + 1) / 6.0, over)]
					st.set_color(Color("f07a5a") if (i / 4) % 2 == 0 else Color("f4f1e8"))
					for k: int in [0, 1, 2, 0, 2, 3]: st.add_vertex(q[k])
		st.generate_normals()
		_sheet = st.commit()
		var m := StandardMaterial3D.new()
		m.vertex_color_use_as_albedo = true
		m.vertex_color_is_srgb = true
		m.cull_mode = BaseMaterial3D.CULL_DISABLED
		m.roughness = 0.75
		_sheet.surface_set_material(0, m)
		var ln := SurfaceTool.new()
		ln.begin(Mesh.PRIMITIVE_LINES)
		for i in 10:
			for v: float in [0.1, 0.75]:
				ln.add_vertex(at.call(i / 9.0, v, 0.0))
				ln.add_vertex(Vector3(0.24 if i > 4 else -0.24, 1.75, 0))
		_sheet = ln.commit(_sheet)
		var lm := StandardMaterial3D.new()
		lm.albedo_color = Color("e6e3da")
		lm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		_sheet.surface_set_material(1, lm)
	var mi := MeshInstance3D.new()
	mi.mesh = _sheet
	n.add_child(mi)
	return n

## Falling fast with room below: slow and steerable under the canopy until your feet touch.
func _glide(dt: float) -> bool:
	if _chute_t > 0: _chute_t -= dt
	var p := global_position
	var ground := maxf(Town.height(p.x, p.z), Town.water(p.x, p.z))
	if chute == null:
		if Town.gravity < 5 or is_on_floor() or p.y - ground < 9: return false
		if _chute_t > 0 or not (_chute_t > -0.5 and _chute_t <= 0 and p.y - ground > 14) and not (velocity.y < -13 and p.y - ground > 16): return false
		_chute_t = -1.0
		_open_chute()
	if is_on_floor() or p.y - ground < 0.6:
		_drop_chute()
		_pace = 0
		return false
	var go := Vector3(want.x, 0, want.z) * 9.0 + global_basis.z * 2.5
	velocity.x = lerpf(velocity.x, go.x, 1 - exp(-1.4 * dt))
	velocity.z = lerpf(velocity.z, go.z, 1 - exp(-1.4 * dt))
	velocity.y = lerpf(velocity.y, -5.2 if p.y - ground < 60 else -9.0, 1 - exp(-2.6 * dt))
	if want.length() > 0.1: rotation.y = lerp_angle(rotation.y, atan2(want.x, want.z), 1 - exp(-1.8 * dt))
	move_and_slide()
	body.position.y = 0
	body.play("idle", 0.4)
	body.anim.speed_scale = 0.5
	var t := Time.get_ticks_msec() * 0.001
	chute.rotation = Vector3(sin(t * 0.9) * 0.05, 0, sin(t * 0.7) * 0.06)
	return true

func _ready() -> void:
	collision_layer = 4
	collision_mask = 1 | 2
	floor_snap_length = 0.3
	var cs := CollisionShape3D.new()
	var c := CapsuleShape3D.new()
	c.radius = 0.27
	c.height = 1.8
	cs.shape = c
	cs.position.y = 0.9
	add_child(cs)
	become(who if who != "" else "kwame")

static func person(w: String) -> Person:
	return Folk.look(WHO[w])

## A fresh body in what you wear right now.
func figure() -> Person:
	if not suit: return person(who)
	var l: Array = WHO[who]
	return Space.dress(l[0], Color(l[1]), Color("2c6fa8") if who == "kwame" else Color("c8553d"))

func become(w: String) -> void:
	who = w
	_drop_chute_quietly()
	var gun := "fists"
	if body:
		gun = body.weapon
		body.queue_free()
	body = figure()
	add_child(body)
	if gun != "" and gun != "fists": body.hold(gun)
	down = false

func _physics_process(dt: float) -> void:
	if not active or down: return
	if floating:
		_drift(dt)
		return
	if _glide(dt): return
	var push := minf(want.length(), 1.0)
	var fighting := body.acting()
	var top: float = body.pace["run"] * 1.2 if running and not aim else (body.pace["walk"] if push < 0.55 or aim and body.weapon != "smg" else body.pace["jog"])
	if aim: top *= 1.15
	var goal := top if push > 0.08 and not fighting else 0.0
	_pace = move_toward(_pace, goal, (9.0 if goal > _pace else 14.0) * dt)
	var dir := global_basis.z
	if aim:
		rotation.y = lerp_angle(rotation.y, aim_yaw, 1.0 - exp(-16.0 * dt))
		if push > 0.08: dir = want.normalized()
	elif push > 0.08 and not fighting:
		rotation.y = lerp_angle(rotation.y, atan2(want.x, want.z), 1.0 - exp(-11.0 * dt))
	velocity.x = dir.x * _pace
	velocity.z = dir.z * _pace
	_dodge = maxf(_dodge - dt, -1)
	if _dodge > 0:
		var side := -global_basis.x * (1.0 if want.length() < 0.1 or want.dot(global_basis.x) <= 0 else -1.0)
		velocity.x = side.x * 9.0
		velocity.z = side.z * 9.0
	var air := not is_on_floor()
	if _up > 0:
		velocity.y = _up
		_up = 0
	else: velocity.y = velocity.y - Town.gravity * dt if air else (-0.5 if velocity.y <= 0 else velocity.y)
	var before := global_position
	_step_up(dt)
	move_and_slide()
	_rise = move_toward(_rise, 0, (1.6 + absf(_rise) * 6) * dt)
	if not floating: body.position.y = _rise
	var real := Vector2(global_position.x - before.x, global_position.z - before.z).length() / dt
	_pace = minf(_pace, real + 1.2)
	body.hands.aiming = aim
	body.hands.pitch = aim_pitch
	if aim and real < 0.2: body.play("aim", 0.3)
	elif body.weapon in ["", "fists"] and body.hands.fist > 0.5 and real < 0.2: body.play("guard", 0.2)
	else:
		body.move_at(minf(_pace, real + 0.3))
		if aim and dir.dot(global_basis.z) < -0.3: body.anim.speed_scale *= -1
	if Town.gravity < 5:                           # long, slow, bouncing steps
		body.anim.speed_scale *= 0.55 if not air else 0.2
		if not air and push > 0.5 and running: velocity.y = 1.5
	_step += real * dt
	if _step > (0.72 if real < 2.2 else 1.15):
		_step = 0
		if Town.wild: return
		Sound.at(Sound.one("step-" + ground(), 5), global_position, -12 if real < 2.2 else -7, randf_range(0.93, 1.07))

## What is under your feet: floorboards, street, sand, snow or grass.
func ground() -> String:
	if indoors: return "wood"
	if Town.on_road(global_position) or Town.in_city(global_position): return "road"
	if Town.land(global_position.x, global_position.z) < Town.sea + 1.6: return "sand"
	return "sand" if Earth.life_at(global_position.x + Earth.ox, global_position.z + Earth.oz) in ["sand", "ice", "rock"] else "grass"
var indoors := false

var _up := 0.0

var _dodge := 0.0

## A quick step to the side, out of the way of a blow or a car.
func dodge() -> void:
	if active and not down and not floating and is_on_floor() and _dodge <= -0.25: _dodge = 0.24

func jump() -> void:
	if active and not down and not floating and is_on_floor(): _up = 3.4 if Town.gravity < 5 else 5.8

var _rise := 0.0               # the body follows a step a little later, so it never jerks

## Kerbs, stairs and low ledges are climbed, not walls to stand in front of.
func _step_up(dt: float) -> void:
	var v := Vector3(velocity.x, 0, velocity.z)
	if v.length() < 0.3 or not is_on_floor() and velocity.y > 1.0: return
	var way := v.normalized()
	if not test_move(global_transform, way * maxf(v.length() * dt, 0.04)): return
	var up := global_transform.translated(Vector3.UP * STEP)
	if test_move(global_transform, Vector3.UP * STEP) or test_move(up, way * 0.2): return
	var hit := KinematicCollision3D.new()
	if not test_move(up.translated(way * 0.2), Vector3.DOWN * STEP, hit) or hit.get_normal().y < 0.6: return
	var high := STEP - hit.get_travel().length()
	if high < 0.03: return
	global_position += Vector3.UP * (high + 0.01) + way * 0.05
	_rise -= high
	if velocity.y < 0: velocity.y = 0

## Weightless: you push off, drift, and slow down by yourself.
func _drift(dt: float) -> void:
	var sp: Space = Folk.game.space
	if not is_instance_valid(sp): return
	velocity = velocity.lerp(want * (4.2 if running else 2.3) * (1.7 if sp.out else 1.0), 1.0 - exp(-2.2 * dt))
	var p := global_position + Vector3.UP * 0.95 + velocity * dt
	var q := Space.clear_of(p, 0.7) if sp.out else Space.hold(p, 0.42)
	if q.distance_to(p) > 0.001: velocity *= 1.0 - 4.0 * dt
	global_position = q - Vector3.UP * 0.95
	var flat := Vector2(velocity.x, velocity.z).length()
	var yaw := atan2(velocity.x, velocity.z) if flat > 0.35 else rotation.y
	rotation.y = lerp_angle(rotation.y, yaw, 1.0 - exp(-3.5 * dt))
	body.play("idle", 0.5)
	body.anim.speed_scale = 0.4
	# leaning into it, head first when fast
	var lean := clampf(flat * 0.32, 0, 1.15)
	body.rotation.x = lerp_angle(body.rotation.x, lean, 1.0 - exp(-3.0 * dt))
	body.rotation.z = sin(Time.get_ticks_msec() * 0.0004) * 0.08
	body.position = Vector3(0, 0.95, 0) + body.basis * Vector3(0, -0.95, 0)
