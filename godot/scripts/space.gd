class_name Space
extends Node3D
## Life without weight on board the station, walks outside it, and the people and machines on the Moon.

const Y := 1.35
# the modules: along which axis, the middle on the other one, from, to, half as wide
const ROOMS := [["z", 0.0, 0.9, 7.9, 1.45], ["z", 0.0, -7.6, 0.5, 1.45], ["z", 0.0, -13.1, -8.0, 1.45], ["z", 0.0, -27.5, -15.2, 1.2], ["z", 0.0, -40.0, -27.9, 1.35],
	["x", 4.4, 2.4, 13.3, 1.45], ["x", 4.4, -9.0, -2.4, 1.45], ["x", -10.5, 2.4, 8.9, 1.45], ["x", -10.5, -7.6, -2.4, 1.35],
	["z", 0.0, -28.2, 7.9, 0.95], ["x", 4.4, -2.6, 2.6, 0.95], ["x", -10.5, -2.6, 2.6, 0.95]]
const HATCH := Vector3(-6.7, 1.35, -10.5)          # inside the airlock
const OUTSIDE := Vector3(-10.6, 1.35, -10.5)
const SHIP := Vector3(0, 1.35, 37.0)               # where the ship is docked: its tail, the nose points along -z
const GATE := Vector3(0, 1.35, 7.2)                # the way into the ship
const CREW := [["Commander Sato", "m-swept", "e3b98f", "15110f", Vector3(0.55, 1.2, -4.6), 2.4], ["Ingrid", "f-bob", "f0c8a4", "c79a55", Vector3(7.2, 1.35, 4.9), -1.2], ["Sunil", "m-wavy", "8a5a38", "0f0c0a", Vector3(-0.5, 1.4, -20.0), 0.6]]

var game: Node
var out := false                   # outside, in a suit
var crew: Array = []               # [name, Person, place]
var rover: Car
var saucer: Craft
var ship: Node3D
var _t := 0.0

func setup() -> void:
	if Town.id == "station":
		ship = (load("res://vehicles/rocket.scn") as PackedScene).instantiate()
		add_child(ship)
		ship.global_transform = docked()
		for c: Array in CREW:
			var p := Person.make(c[1], Color(c[2]), Color(c[3]), Color("2c4a6b"), Color("2f353c"), Color("e8e4da"), {})
			add_child(p)
			p.global_position = c[4] - Vector3(0, 0.95, 0)
			p.rotation.y = c[5]
			crew.append([c[0], p, c[4]])
	else:
		ship = (load("res://vehicles/rocket.scn") as PackedScene).instantiate()
		add_child(ship)
		ship.global_position = Town.spots["rocket"]
		Town.spots["launch"] = Town.spots["rocket"] + Vector3(-5.5, 0, 0)
		rover = Car.make_kind("rover")
		game._stand_car(rover, _on(Vector3(27, 0, 22), 0.4), 0.4)
		saucer = Craft.made("ufo")
		game.world.add_child(saucer)
		saucer.place(Transform3D(Basis(Vector3.UP, 2.0), _on(Vector3(296, 0, -238), 0.3)))
		game._scenery.append(saucer)
		for a: Array in [["Professor Lin", "f-silver", Vector3(16, 0, 8), -0.6], ["", "m-flat", Vector3(33, 0, 17), 2.0], ["", "f-crop", Vector3(6, 0, 24), 1.0]]:
			var w := Folk.spawn(dress(a[1], Color("f0c8a4"), Color("b9bcbc")), "friend", a[2])
			w.rotation.y = a[3]
			if a[0] != "": w.set_meta("name", a[0])
			game.world.add_child(w)
			w.begin_to("stay")

static func docked() -> Transform3D: return Transform3D(Basis(Vector3(-1, 0, 0), Vector3(0, 0, -1), Vector3(0, -1, 0)), SHIP)

func _on(p: Vector3, up: float) -> Vector3: return Vector3(p.x, Town.height(p.x, p.z) + up, p.z)

## A person in a white suit with helmet and pack. `trim` colours the stripes.
static func dress(who: String, _skin: Color, trim: Color, dark := false) -> Person:
	var c := Color("e9e7e0") if not dark else Color("2a2d31")
	var p := Person.make(who, c, c, c, c.darkened(0.04), Color("8b8f93") if not dark else Color("15171a"), {"inner": c, "gear": c, "pattern_colour": trim})
	(p.body.material_override as ShaderMaterial).set_shader_parameter("bulk", 0.034)
	for e: Array in [["head", "helmet", Vector3(0, 0.02, 0.02)], ["spine01", "pack", Vector3(0, 0, 0)]]:
		var b := BoneAttachment3D.new()
		p.skeleton.add_child(b)
		b.bone_name = e[0]
		var i := p.skeleton.find_bone(e[0])
		var rest := p.skeleton.get_bone_global_rest(i)
		var m: Node3D = (load("res://space/%s.scn" % e[1]) as PackedScene).instantiate()
		b.add_child(m)
		m.transform = rest.affine_inverse() * Transform3D(Basis(), _fit(p, e[1]) + e[2])
		if dark:
			for x: MeshInstance3D in m.find_children("*", "MeshInstance3D", true, false):
				var mat := StandardMaterial3D.new()
				mat.albedo_color = Color("33373c")
				mat.metallic = 0.4
				mat.roughness = 0.4
				x.material_override = mat
	return p

static func _fit(p: Person, what: String) -> Vector3:
	var head := p.skeleton.get_bone_global_rest(p.skeleton.find_bone("head")).origin
	if what == "helmet": return head + Vector3(0, 0.075, 0.03)
	return p.skeleton.get_bone_global_rest(p.skeleton.find_bone("spine01")).origin + Vector3(0, 0.02, -0.1)

## Keeps the middle of a body, or the camera, inside the modules.
static func hold(p: Vector3, m: float) -> Vector3:
	var best := p
	var near := INF
	for r: Array in ROOMS:
		var w := Vector2(r[4] - m, minf(r[4], 1.35) - m)
		var a: float = r[2] + (m if r[4] > 1 else -0.7)
		var b: float = r[3] - (m if r[4] > 1 else -0.7)
		var q: Vector3
		if r[0] == "z": q = Vector3(clampf(p.x, r[1] - w.x, r[1] + w.x), clampf(p.y, Y - w.y, Y + w.y), clampf(p.z, a, b))
		else: q = Vector3(clampf(p.x, a, b), clampf(p.y, Y - w.y, Y + w.y), clampf(p.z, r[1] - w.x, r[1] + w.x))
		var d := q.distance_squared_to(p)
		if d < near:
			near = d
			best = q
	return best

## Keeps a walker outside the hull, and not too far away.
static func clear_of(p: Vector3, m: float) -> Vector3:
	for r: Array in ROOMS:
		if r[4] < 1: continue
		var a := Vector3(r[1], Y, r[2]) if r[0] == "z" else Vector3(r[2], Y, r[1])
		var b := Vector3(r[1], Y, r[3]) if r[0] == "z" else Vector3(r[3], Y, r[1])
		p = _off(p, a, b, r[4] + 0.75 + m)
	p = _off(p, Vector3(-54, 6.4, -3.6), Vector3(54, 6.4, -3.6), 1.6 + m)
	p = _off(p, SHIP, SHIP + Vector3(0, 0, -18), 2.1 + m)
	var c := Vector3(0, 1, -10)
	return c + (p - c).limit_length(75)

static func _off(p: Vector3, a: Vector3, b: Vector3, r: float) -> Vector3:
	var q := Geometry3D.get_closest_point_to_segment(p, a, b)
	var d := p - q
	return q + (d.normalized() if d.length() > 0.01 else Vector3.UP) * r if d.length() < r else p

func near_crew(p: Vector3) -> Array:
	for c: Array in crew:
		if (c[2] as Vector3).distance_to(p) < 1.7: return c
	return []

func _process(dt: float) -> void:
	_t += dt
	var n := 0
	for c: Array in crew:             # they drift a little
		n += 1
		var p: Person = c[1]
		p.global_position = (c[2] as Vector3) - Vector3(0, 0.95, 0) + Vector3(sin(_t * 0.31 + n * 2), sin(_t * 0.43 + n), cos(_t * 0.27 + n)) * 0.05
		p.rotation.x = sin(_t * 0.23 + n) * 0.07
		p.rotation.z = cos(_t * 0.19 + n * 3) * 0.07
	if Town.id == "station" and game._day and game._day.env:
		var e: Environment = game._day.env
		e.ambient_light_energy = move_toward(e.ambient_light_energy, 0.36 if out or game.state == "fly" else 0.95, dt * 1.5)
