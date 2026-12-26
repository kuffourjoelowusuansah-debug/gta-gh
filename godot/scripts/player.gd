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
var _pace := 0.0
var _step := 0.0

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

func become(w: String) -> void:
	who = w
	var gun := "fists"
	if body:
		gun = body.weapon
		body.queue_free()
	body = person(w)
	add_child(body)
	if gun != "" and gun != "fists": body.hold(gun)
	down = false

func _physics_process(dt: float) -> void:
	if not active or down: return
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
	velocity.y = velocity.y - 20.0 * dt if not is_on_floor() else -0.5
	var before := global_position
	move_and_slide()
	var real := Vector2(global_position.x - before.x, global_position.z - before.z).length() / dt
	_pace = minf(_pace, real + 1.2)
	body.hands.aiming = aim
	body.hands.pitch = aim_pitch
	if aim and real < 0.2: body.play("aim", 0.3)
	elif body.weapon in ["", "fists"] and body.hands.fist > 0.5 and real < 0.2: body.play("guard", 0.2)
	else:
		body.move_at(minf(_pace, real + 0.3))
		if aim and dir.dot(global_basis.z) < -0.3: body.anim.speed_scale *= -1
	_step += real * dt
	if _step > (0.72 if real < 2.2 else 1.15):
		_step = 0
		Sound.at("step-road-%d" % (1 + randi() % 5), global_position, -12 if real < 2.2 else -7, randf_range(0.93, 1.07))
