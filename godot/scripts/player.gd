class_name Player
extends CharacterBody3D
## You, on foot.

var body: Person
var want := Vector3.ZERO      # direction and how far the stick is pushed, 0…1
var running := false
var _pace := 0.0
var _step := 0.0
var active := true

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
	body = Person.make("kwame", Color("6f4329"), Color("15110f"), Color("8f2f24"), Color("2b3a4d"), Color("dcd7cc"))
	add_child(body)

func _physics_process(dt: float) -> void:
	if not active:
		return
	var push := minf(want.length(), 1.0)
	var top: float = body.pace["run"] * 1.2 if running else (body.pace["walk"] if push < 0.55 else body.pace["jog"])
	var goal := top if push > 0.08 else 0.0
	_pace = move_toward(_pace, goal, (9.0 if goal > _pace else 14.0) * dt)
	if push > 0.08:
		rotation.y = lerp_angle(rotation.y, atan2(want.x, want.z), 1.0 - exp(-11.0 * dt))
	var dir := global_basis.z
	velocity.x = dir.x * _pace
	velocity.z = dir.z * _pace
	velocity.y = velocity.y - 20.0 * dt if not is_on_floor() else -0.5
	var before := global_position
	move_and_slide()
	var real := Vector2(global_position.x - before.x, global_position.z - before.z).length() / dt
	_pace = minf(_pace, real + 1.2)
	body.move_at(minf(_pace, real + 0.3))
	_step += real * dt
	if _step > (0.72 if real < 2.2 else 1.15):
		_step = 0
		Sound.at("step-road-%d" % (1 + randi() % 5), global_position, -12 if real < 2.2 else -7, randf_range(0.93, 1.07))
