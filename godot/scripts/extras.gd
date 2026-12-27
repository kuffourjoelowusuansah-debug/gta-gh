class_name Extras
extends Node3D
## What a place has besides its streets: a light plane at the airport, a jetty with a speedboat, the launch pad.

const PLANE := Vector3(588, 0.1, 140)
const PAD := Vector3(590, 0, -330)

var game: Node
var plane: Craft
var boat: Craft
var jetty := Transform3D.IDENTITY      # starts at the shore, +z goes out over the water
var reach := 14.5                              # how far out the boat is tied up
var has_jetty := false
var rocket: Node3D                     # the one that stands ready
var _t := 5.0

func setup() -> void:
	if Town.wild: return
	plane = _craft("airplane", Transform3D(Basis(Vector3.UP, PI / 2), PLANE))
	if Town.sea > -50: _find_shore()
	if has_jetty:
		var j: Node3D = (load("res://space/jetty%s.scn" % ("_low" if reach > 15 else "")) as PackedScene).instantiate()
		add_child(j)
		j.global_transform = jetty
		Town.spots["jetty"] = landing()
		boat = _craft("boat", mooring())
	if Town.id == "newyork":
		var p: Node3D = (load("res://space/pad.scn") as PackedScene).instantiate()
		add_child(p)
		p.global_position = PAD
		rocket = stack()
		add_child(rocket)
		rocket.global_position = PAD + Vector3(0, 1.2, 0)
		Town.spots["launch"] = door()

## The whole rocket: the ship on its big lower stage.
static func stack() -> Node3D:
	var n := Node3D.new()
	var b: Node3D = (load("res://space/booster.scn") as PackedScene).instantiate()
	n.add_child(b)
	var s: Node3D = (load("res://vehicles/rocket.scn") as PackedScene).instantiate()
	s.position.y = 26
	n.add_child(s)
	return n

static func door() -> Vector3: return PAD + Vector3(0, 0, 22)
func landing() -> Vector3: return jetty * Vector3(0, 0.1, reach + 0.5)
func mooring() -> Transform3D:
	var p := jetty * Vector3(3.0, 0, reach)
	return Transform3D(jetty.basis, Vector3(p.x, Town.sea, p.z))

func _craft(k: String, t: Transform3D) -> Craft:
	var c := Craft.made(k)
	game.world.add_child(c)
	c.place(t)
	game._scenery.append(c)
	return c

## A shore as high as the jetty, with deep water in front, not far from a road.
func _find_shore() -> void:
	var best := INF
	for i in 130:
		for j in 105:
			var p := Vector3(-640 + i * 8, 0, -420 + j * 8)
			var h := Town.land(p.x, p.z)
			var flat := h > Town.sea + 0.85 and h < Town.sea + 1.75
			if not flat and (h < Town.sea + 2.05 or h > Town.sea + 3.3): continue
			var up := 0.6 if flat else 2.0
			var far := 28.5 if flat else 14.5
			for k in 8:
				var d := Vector3(sin(k * PI / 4), 0, cos(k * PI / 4))
				var s := Vector3(d.z, 0, -d.x)
				if Town.land(p.x + d.x * 9.5, p.z + d.z * 9.5) > h - up - 0.02: continue
				var ok := true
				for q: Vector2 in [Vector2(3, far), Vector2(3, far - 3), Vector2(3, far + 5), Vector2(3, far + 18), Vector2(3, far + 40), Vector2(-12, far + 25), Vector2(18, far + 25)]:
					if Town.land(p.x + d.x * q.y + s.x * q.x, p.z + d.z * q.y + s.z * q.x) > Town.sea - (0.5 if q.y < far + 1 else 0.9): ok = false
				if not ok: continue
				var r := Town._part(Vector2(p.x, p.z), true)
				if r.is_empty() or r[3] > 210: continue
				var score: float = r[3] * 1.4 + p.distance_to(Town.home().origin) * 0.25
				if score < best and not Town.on_road(p) and _open(p, d):
					best = score
					jetty = Transform3D(Basis(Vector3.UP, atan2(d.x, d.z)), Vector3(p.x, h - up + 0.02, p.z))
					reach = far
					has_jetty = true

func _open(p: Vector3, d: Vector3) -> bool:
	var a := Vector3(p.x, Town.land(p.x, p.z) + 1.2, p.z)
	return Town.clear(a - d * 3, a + d * 24) and Town.clear(a + Vector3.UP * 14, a + Vector3.UP * 0.2)

## Whatever was taken far away or blown up is there again after a while.
func _process(dt: float) -> void:
	_t -= dt
	if _t > 0 or Town.wild or game.state != "play": return
	_t = 4.0
	plane = _again(plane, "airplane", Transform3D(Basis(Vector3.UP, PI / 2), PLANE))
	if has_jetty: boat = _again(boat, "boat", mooring())

func _again(c: Craft, k: String, t: Transform3D) -> Craft:
	if is_instance_valid(c) and not c.wrecked and (c == game.car or c.driver or c.global_position.distance_to(t.origin) < 40): return c
	if game.me().distance_to(t.origin) < 90 or is_instance_valid(c) and (game.me() as Vector3).distance_to(c.global_position) < 90 and not c.wrecked: return c
	if is_instance_valid(c):
		game._scenery.erase(c)
		if c != game.car: c.queue_free()
	return _craft(k, t)

## Dry ground beside a boat, or nothing.
func ashore(p: Vector3) -> Vector3:
	if has_jetty:
		var l := jetty.affine_inverse() * p
		if absf(l.x) < 6.5 and l.z > 5 and l.z < reach + 10: return jetty * Vector3(0, 0.1, clampf(l.z, 10, reach + 4.5))
	for r: float in [3.0, 5.0, 7.5, 10.0]:
		for k in 16:
			var q := p + Vector3(sin(k * PI / 8), 0, cos(k * PI / 8)) * r
			q.y = Town.height(q.x, q.z)
			if q.y > Town.sea + 0.25 and q.y < Town.sea + 3.4: return q
	return Vector3.INF
