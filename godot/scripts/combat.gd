class_name Combat
## The guns, and what a bullet does.

const GUNS := {
	"fists": {"name": "Fists", "gap": 0.0, "dmg": 0.0, "clip": 0},
	"pistol": {"name": "Pistol", "gap": 0.24, "dmg": 36.0, "foe": 27.0, "clip": 15, "spread": 0.010, "auto": false, "kick": 1.0, "reload": 1.2, "ready": "ready-pistol", "price": 0, "ammo": 40},
	"smg": {"name": "SMG", "gap": 0.082, "dmg": 20.0, "foe": 16.0, "clip": 30, "spread": 0.024, "auto": true, "kick": 0.6, "reload": 1.6, "ready": "ready-rifle", "price": 600, "ammo": 80},
	"shotgun": {"name": "Shotgun", "gap": 0.62, "dmg": 18.0, "foe": 15.0, "clip": 7, "spread": 0.055, "auto": false, "kick": 2.2, "reload": 2.2, "pellets": 8, "ready": "ready-shotgun", "price": 900, "ammo": 60},
	"rifle": {"name": "Rifle", "gap": 0.11, "dmg": 30.0, "foe": 29.0, "clip": 30, "spread": 0.011, "auto": true, "kick": 0.8, "reload": 1.9, "ready": "ready-rifle", "price": 1500, "ammo": 110},
	"bomb": {"name": "Bomb", "gap": 1.1, "dmg": 0.0, "clip": 5, "spread": 0.0, "auto": false, "kick": 0.2, "reload": 0.6, "ready": "ready-pistol", "price": 1200, "ammo": 400},
}
## What you own from the very start, the same as in the web game.
const START := {"fists": 1, "pistol": 96, "smg": 210, "shotgun": 40, "rifle": 180, "bomb": 15}
const ORDER := ["fists", "pistol", "smg", "shotgun", "rifle", "bomb"]

## `by` is the Folk who fired, or null for you. `skip` is the car the shooter sits in.
static func fire(from: Vector3, dir: Vector3, gun: String, by: Folk, skip: Car, extra := 0.0) -> void:
	var g: Dictionary = GUNS[gun]
	Fx.muzzle(from, dir)
	var ear := Folk.game.cam.global_position as Vector3
	Sound.at("%s-%s" % [gun, "far" if ear.distance_to(from) > 45 else str(1 + randi() % 2)], from, 3 if by == null else 0, randf_range(0.96, 1.04), true)
	for i in int(g.get("pellets", 1)):
		var s: float = g["spread"] + extra
		var d := (dir + Vector3(randfn(0, s), randfn(0, s), randfn(0, s)) * 0.6).normalized()
		_one(from, d, g["dmg"] if by == null else g["foe"], by, skip, i < 3)
	Folk.alarm(from, 38, 1, by)

static func _one(from: Vector3, d: Vector3, dmg: float, by: Folk, skip: Car, trace: bool) -> void:
	var far := 118.0 if not (skip is Craft) else 340.0
	var q := PhysicsRayQueryParameters3D.create(from, from + d * far, 1 | 2)
	if skip: q.exclude = [skip.get_rid()]
	if by == null:                    # your own shots go past the van you look after
		for c: Car in Car.all:
			if c.has_meta("tough"): q.exclude = q.exclude + [c.get_rid()]
	var hit := Town.space.intersect_ray(q) if Town.space else {}
	if hit: far = from.distance_to(hit["position"])
	var got: Folk = null
	var head := false
	for w: Folk in Folk.all:
		if w == by or w.dead or (by != null and by.side() == w.side()): continue
		var h := w.hit_by(from, d, far)
		if h.x > 0:
			far = h.x
			got = w
			head = h.y > 0
	var me := false
	if by != null and not Folk.game.in_car:
		var t := _capsule(from, d, Folk.game.player.global_position, 1.75, 0.3)
		if t > 0 and t < far:
			far = t
			me = true
	var beast: Array = []
	if is_instance_valid(Folk.game.wild):
		beast = Folk.game.wild.aim_at(from, d, far)
		if beast.size() and beast[1] and beast[0] > 0 and beast[0] < far:
			far = beast[0]
			got = null
			me = false
		else: beast = []
	var at := from + d * far
	if trace: Fx.tracer(from, at)
	if me: Folk.game.hurt(dmg * 0.34, from)
	elif beast.size(): Folk.game.wild.hurt(beast[1], dmg, d * 1.6, by == null)
	elif got: got.hurt(dmg * (3.5 if head else 1.0), d * 1.6, at, by == null)
	elif hit:
		Fx.sparks(at, hit["normal"])
		if hit["collider"] is Car:
			var c: Car = hit["collider"]
			c.damage(dmg * (0.1 if c == Folk.game.car and Folk.game.in_car else ((0.34 if by == null else 0.2) if not c is Craft else 0.42)))
			if by == null and c.driver and c != Folk.game.car: Folk.game.traffic.scare(c)
			if c == Folk.game.car and Folk.game.in_car: Folk.game.hurt(dmg * 0.11, from)

## Distance along the shot to an upright person, or -1.
static func _capsule(from: Vector3, d: Vector3, feet: Vector3, tall: float, r: float) -> float:
	var f := Vector2(feet.x - from.x, feet.z - from.z)
	var h := Vector2(d.x, d.z)
	var l := h.length()
	if l < 0.01: return -1
	var t := f.dot(h) / (l * l)
	if t < 0: return -1
	if (h * t - f).length() > r: return -1
	var y := from.y + d.y * t - feet.y
	return t - r * 0.7 if y > 0 and y < tall + 0.05 else -1.0
