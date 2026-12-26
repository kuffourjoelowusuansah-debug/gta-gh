class_name Walker
extends Node3D
## Somebody going about their day: walks round the block, stops now and then, jumps clear of cars.

const LOOKS := [
	["m-fade", "4a2c1d", "0b0b0b", "3f5a46", "b8a480", "3a2f27", {"pattern": 1, "pattern_colour": Color("d9d2c2")}],
	["f-braids", "5c3a24", "120d0a", "c9962e", "27364a", "e6e1d6", {}],
	["m-office", "6f4329", "111111", "c9d3da", "2a2f36", "231a15", {}],
	["f-wrap", "4a2c1d", "120d0a", "8c2f45", "2c4a6b", "5b3a22", {"gear": Color("c9962e")}],
	["m-twists", "3b2219", "0b0b0b", "33383e", "4b5b70", "d9d4c8", {"beard": 0.7}],
	["f-curvy", "6f4329", "1a120b", "2f6f68", "3a3230", "8a5a3a", {}],
]
const LINES := ["Good afternoon!", "Nice car, my friend.", "Drive slowly on this street.", "It is hot today, eh?", "Are you looking for the bank? Left at the lights."]

static var danger: Car
var body: Person
var path: PackedVector3Array
var i := 0
var _rest := 0.0
var _flee := 0.0
var _away := Vector3.ZERO
var _to_rest := 0.0

static func make(n: int, loop: PackedVector3Array, start: float) -> Walker:
	var w := Walker.new()
	var l: Array = LOOKS[n % LOOKS.size()]
	w.body = Person.make(l[0], Color(l[1]), Color(l[2]), Color(l[3]), Color(l[4]), Color(l[5]), l[6])
	w.add_child(w.body)
	w.path = loop
	var k := start * loop.size()
	w.i = (int(k) + 1) % loop.size()
	w.position = loop[int(k) % loop.size()].lerp(loop[w.i], fmod(k, 1.0))
	w._to_rest = randf_range(6, 30)
	return w

func _process(dt: float) -> void:
	var cam := get_viewport().get_camera_3d()
	var far := cam.global_position.distance_to(global_position) if cam else 0.0
	body.visible = far < 130
	if danger and _flee <= 0:
		var to := global_position - danger.global_position
		var v := danger.linear_velocity
		to.y = 0
		if to.length() < 3.0 + v.length() * 0.75 and v.length() > 3.0 and v.normalized().dot(to.normalized()) > 0.55:
			# out of its way, to the nearer side
			var side := v.cross(Vector3.UP).normalized()
			_away = side * (1.0 if side.dot(to) >= 0 else -1.0)
			_flee = 1.5
	if _flee > 0:
		_flee -= dt
		_go(_away, 4.6, dt)
		if _flee <= 0:
			_rest = 2.5
		return
	if danger:                    # never stand inside a car
		var l := danger.global_transform.affine_inverse() * global_position
		if absf(l.x) < 1.35 and absf(l.z - 0.2) < 2.6 and l.y > -1:
			global_position += danger.global_basis.x * signf(l.x) * dt * 5
	if _rest > 0:
		_rest -= dt
		body.play("idle", 0.35)
		return
	_to_rest -= dt
	if _to_rest < 0:
		_to_rest = randf_range(12, 40)
		_rest = randf_range(2, 7)
	var g := path[i] - global_position
	g.y = 0
	if g.length() < 0.6:
		i = (i + 1) % path.size()
	_go(g.normalized(), body.pace["walk"] * 0.95, dt)

func _go(d: Vector3, s: float, dt: float) -> void:
	rotation.y = lerp_angle(rotation.y, atan2(d.x, d.z), 1.0 - exp(-7.0 * dt))
	global_position += d * s * dt
	body.move_at(s)

func greet(to: Vector3) -> String:
	_rest = 4
	var d := to - global_position
	rotation.y = atan2(d.x, d.z)
	return LINES[randi() % LINES.size()]
