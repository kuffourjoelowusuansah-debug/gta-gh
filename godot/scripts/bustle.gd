class_name Bustle
extends Node3D
## What makes a street busy besides people and traffic: cars left at the kerb, sellers, a garage that repairs and repaints,
## and boxes with bullets, a vest or a first-aid kit.

const WARES := {
	"food": {"sign": "Hot food", "words": "Eat ₵80", "price": 80, "coat": "c8402f"},
	"gear": {"sign": "Bullets", "words": "Bullets ₵150", "price": 150, "coat": "3d4a3c"},
	"vest": {"sign": "Vests", "words": "Vest ₵250", "price": 250, "coat": "2c4a6b"}}
const PAINTS := ["f59e0b", "10b981", "e11d48", "06b6d4", "f8fafc", "8b5cf6"]
const MOST := 22                       # cars at the kerb round you

var game: Node
var slots: Array = []                  # [where, yaw, which kind, car or null, seconds until it is filled again]
var sellers: Array = []                # [who, what]
var finds: Array = []                  # [thing, what, seconds until it is back]
var garage := Vector3.INF              # on the road, where you stop
var _t := 0.0
var _shut := 0.0
var _k := 0

func setup() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = hash(Town.id)
	_find_slots(rng)
	_put_people(rng)
	_put_garage()
	slots.sort_custom(func(a: Array, b: Array) -> bool: return (a[0] as Vector3).distance_squared_to(game.me()) < (b[0] as Vector3).distance_squared_to(game.me()))
	for s: Array in slots: _fill(s, 150.0, game.state != "play")

# ---- cars at the kerb
func _find_slots(rng: RandomNumberGenerator) -> void:
	var home: Vector3 = game.frame.origin
	for l: Dictionary in Town.links:
		if l.has("way") or l["open"] or float(l["long"]) < 34: continue
		var h: float = l["h"]
		var off := h - 1.15 if h > 7 else h - 0.25              # in narrow streets two wheels stand on the pavement
		var only := 0.0 if h > 7 else (1.0 if rng.randf() < 0.5 else -1.0)      # one side only there, or nobody gets through
		var line: PackedVector2Array = l["line"]
		var gone := 0.0
		for i in line.size() - 1:
			var a := line[i]
			var b := line[i + 1]
			var long := a.distance_to(b)
			var d := (b - a) / maxf(long, 0.01)
			var s := 0.0
			while s < long:
				var at := gone + s
				var step := rng.randf_range(6.5, 15.0)
				s += step
				if at < 15 or at > float(l["long"]) - 15: continue
				for side: float in [1.0, -1.0]:
					if rng.randf() > 0.5 or only == -side: continue
					var p := a + d * (s - step) + Vector2(-d.y, d.x) * off * side
					if p.distance_to(Vector2(home.x, home.z)) < 13: continue
					var on := side * (-1.0 if Town.left else 1.0) > 0             # nose the way the traffic goes on that side
					slots.append([Vector3(p.x, 0, p.y), atan2(d.x, d.y) + (0.0 if on else PI), rng.randi(), null, 0.0])
			gone += long

func _fill(s: Array, reach: float, hidden := false) -> bool:
	if _count() >= MOST or kept_clear(): return false
	var at: Vector3 = s[0]
	at.y = Town.height(at.x, at.z)
	var d: float = at.distance_to(game.me())
	if d > reach or d < 9: return false
	if not hidden and d < 105 and (game.cam as Camera3D).is_position_in_frustum(at + Vector3.UP) and Town.clear(game.cam.global_position, at + Vector3.UP * 1.2): return false
	for c in Car.all:
		if Vector2(c.global_position.x - at.x, c.global_position.z - at.z).length_squared() < 42: return false
	var q := PhysicsShapeQueryParameters3D.new()                 # not into a lamp post, a tree or a stall
	var b := BoxShape3D.new()
	b.size = Vector3(1.9, 0.9, 4.5)
	q.shape = b
	q.transform = Transform3D(Basis(Vector3.UP, s[1]), at + Vector3.UP * 0.95)
	q.collision_mask = 1
	if not get_world_3d().direct_space_state.intersect_shape(q, 1).is_empty():
		s[4] = 1e9
		return false
	var k: int = s[2]
	var c: Car
	if k % 17 == 0: c = Car.make(Color(["e8e6df", "1d3f66", "7c1e22", "2b3036"][k / 17 % 4]), Color("202226"), Color("2a2d31"))
	elif k % 13 == 0: c = Car.make_kind("vortex", Color(PAINTS[k / 13 % PAINTS.size()]))
	elif k % 9 == 0: c = Car.make_kind("superbike")
	else:
		var l: Array = Places.here()["kinds"]
		var n: String = l[k % l.size()]
		c = Car.make_kind(n if n != "taxi" else "sedan")
	c.position = at + Vector3.UP * 0.34
	c.rotation.y = s[1]
	game.world.add_child(c)
	c.reset_physics_interpolation()
	s[3] = c
	return true

func _count() -> int:
	var n := 0
	for s: Array in slots:
		if is_instance_valid(s[3]): n += 1
	return n

func mine(c: Car) -> bool:
	for s: Array in slots:
		if is_instance_valid(s[3]) and s[3] == c: return true
	return false

## Races and chases need the whole street.
func kept_clear() -> bool: return game.mission >= 0 and game.now().get("do", "") in ["race", "chase", "wreck", "escort"]

func clear_kerbs() -> void:
	for s: Array in slots:
		if is_instance_valid(s[3]) and s[3] != game.car: s[3].queue_free()
		s[3] = null

func shift(d: Vector3) -> void:
	for s: Array in slots: s[0] += d
	if garage != Vector3.INF: garage += d

# ---- sellers, boxes, the garage
func _pavement(rng: RandomNumberGenerator, near: float, far: float, apart: Array) -> Array:
	for t in 60:
		if Town.walks.is_empty(): break
		var l: PackedVector3Array = Town.walks[rng.randi() % Town.walks.size()]
		if l.size() < 2: continue
		var i := rng.randi() % l.size()
		var a := l[i]
		var b := l[(i + 1) % l.size()]
		if a.distance_to(b) < 9: continue
		var p := a.lerp(b, rng.randf_range(0.25, 0.75))
		var d: float = p.distance_to(game.frame.origin)
		if d < near or d > far or apart.any(func(q: Vector3) -> bool: return q.distance_to(p) < 14): continue
		p.y = Town.floor_at(p + Vector3.UP * 0.5)
		var road: Array = Town.road_near(p)
		var to: Vector3 = road[0] - p
		return [p, atan2(to.x, to.z)]
	return []

func _put_people(rng: RandomNumberGenerator) -> void:
	var taken: Array = [game.SHOP_AT, game.WORK_AT, game.HOME, game._giver()].filter(func(p: Vector3) -> bool: return p != Vector3.INF)
	var big: bool = game._crowd() > 45
	for k: String in (["food", "gear", "vest", "food", "gear"] if big else ["food", "gear", "vest"]):
		var at := _pavement(rng, 14, 60 if sellers.size() < 2 else 170, taken)
		if at.is_empty(): continue
		taken.append(at[0])
		sellers.append([null, k, at[0], at[1]])
		var b := Wide.post(WARES[k]["sign"])
		add_child(b)
		b.global_transform = Transform3D(Basis(Vector3.UP, at[1]), at[0] + Basis(Vector3.UP, at[1]) * Vector3(0.95, 0, 0))
	for n in (10 if big else 5):
		var at := _pavement(rng, 18, 210, taken)
		if at.is_empty(): continue
		taken.append(at[0])
		var k: String = ["ammo", "vest", "aid"][n % 3]
		var m := box(k)
		add_child(m)
		m.global_position = at[0]
		finds.append([m, k, 0.0])

static var _boxes := {}
## A box you can pick up: olive with brass for bullets, blue for a vest, white with a red cross for first aid.
static func box(k: String) -> Node3D:
	var n := Node3D.new()
	var part := func(size: Vector3, at: Vector3, c: String, metal := 0.0) -> void:
		var m := MeshInstance3D.new()
		var key := "%s %s" % [size, c]
		if not _boxes.has(key):
			var b := BoxMesh.new()
			b.size = size
			var t := StandardMaterial3D.new()
			t.albedo_color = Color(c)
			t.metallic = metal
			t.roughness = 0.35 if metal > 0 else 0.55
			b.material = t
			_boxes[key] = b
		m.mesh = _boxes[key]
		m.position = at
		m.visibility_range_end = 120
		n.add_child(m)
	match k:
		"ammo":
			part.call(Vector3(0.62, 0.3, 0.36), Vector3(0, 0.15, 0), "4f5a35")
			part.call(Vector3(0.65, 0.07, 0.39), Vector3(0, 0.335, 0), "3f492a")
			for x: float in [-0.2, 0.2]: part.call(Vector3(0.05, 0.13, 0.41), Vector3(x, 0.28, 0), "b08a3a", 0.8)
			part.call(Vector3(0.2, 0.025, 0.03), Vector3(0, 0.4, 0), "22261a", 0.5)
		"vest":
			part.call(Vector3(0.6, 0.26, 0.42), Vector3(0, 0.13, 0), "24507a")
			part.call(Vector3(0.63, 0.06, 0.45), Vector3(0, 0.29, 0), "1b3c5c")
			part.call(Vector3(0.24, 0.12, 0.44), Vector3(0, 0.15, 0), "e9ebea")
		"aid":
			part.call(Vector3(0.5, 0.32, 0.26), Vector3(0, 0.16, 0), "f1f2ee")
			for z: float in [1.0, -1.0]:
				part.call(Vector3(0.2, 0.065, 0.012), Vector3(0, 0.17, 0.132 * z), "c8202c")
				part.call(Vector3(0.065, 0.2, 0.012), Vector3(0, 0.17, 0.132 * z), "c8202c")
			part.call(Vector3(0.16, 0.03, 0.03), Vector3(0, 0.36, 0), "8d9499", 0.7)
	return n

func _put_garage() -> void:
	var best := INF
	var home: Vector3 = game.frame.origin
	for l: Dictionary in Town.links:
		if l.has("way") or l["open"] or float(l["long"]) < 50: continue
		var line: PackedVector2Array = l["line"]
		var i := line.size() / 2
		var m := line[i - 1].lerp(line[i], 0.5)
		var d := m.distance_to(Vector2(home.x, home.z))
		if d < 55 or d > best: continue
		best = d
		var f := (line[i] - line[i - 1]).normalized()
		var out := Vector2(-f.y, f.x) * (-1.0 if Town.left else 1.0)
		var p := m + out * Town.lane_off(l["h"], true) * (-1.0 if Town.left else 1.0)
		garage = Vector3(p.x, Town.height(p.x, p.y), p.y)
		_board = Transform3D(Basis(Vector3.UP, atan2(f.x, f.y)), Vector3(m.x + out.x * (float(l["h"]) + 0.7), garage.y, m.y + out.y * (float(l["h"]) + 0.7)))
	if garage == Vector3.INF: return
	var b := Wide.post("Garage")
	add_child(b)
	b.global_transform = _board
	Town.spots["garage"] = garage
	slots = slots.filter(func(s: Array) -> bool: return (s[0] as Vector3).distance_to(garage) > 9)

var _board := Transform3D.IDENTITY

## The seller you stand in front of.
func seller() -> String:
	for s: Array in sellers:
		if is_instance_valid(s[0]) and not s[0].dead and s[0].doing in ["stay", "talk"] and s[0].global_position.distance_to(game.player.global_position) < 2.4: return s[1]
	return ""

func trade() -> void:
	var k := seller()
	var w: Dictionary = WARES[k]
	if k == "food" and game.hp >= 100 and game.breath > 95:
		game.ui.note("You are not hungry")
		return
	if k == "vest" and game.armour >= 100:
		game.ui.note("Your vest is as good as new")
		return
	if game.cash < w["price"]:
		game.ui.note("You need ₵%d" % w["price"])
		return
	game.cash -= int(w["price"])
	match k:
		"food":
			game.hp = 100
			game.breath = 100
			game.ui.note("Hot food: health and breath are full")
		"gear":
			bullets(1.0)
			game.ui.note("Bullets for every gun")
		"vest":
			game.armour = 100
			game.ui.note("A new vest")
	Sound.play("ui-go")
	game._save()

func bullets(much: float) -> void:
	for e: Array in [["pistol", 40], ["smg", 90], ["shotgun", 18], ["rifle", 70], ["bomb", 1]]:
		if game.guns.has(e[0]): game.guns[e[0]] = int(game.guns[e[0]]) + maxi(1, int(e[1] * much))

func _process(dt: float) -> void:
	if game.state != "play": return
	_shut -= dt
	for f: Array in finds:
		if f[2] > 0:
			f[2] -= dt
			if f[2] <= 0: f[0].visible = true
			continue
		var n: Node3D = f[0]
		if game.in_car or n.global_position.distance_squared_to(game.player.global_position) > 1.7: continue
		match f[1]:
			"ammo":
				bullets(0.5)
				game.ui.note("Bullets for every gun")
			"vest":
				if game.armour >= 100: continue
				game.armour = minf(100, game.armour + 40)
				game.ui.note("Vest +40")
			"aid":
				if game.hp >= 100: continue
				game.hp = minf(100, game.hp + 42)
				game.ui.note("Health +42")
		n.visible = false
		f[2] = 90.0
		Sound.play("ui-go", -3)
	if game.in_car and garage != Vector3.INF and _shut < 0 and not game.car is Craft and game.car.global_position.distance_to(garage) < 5.5 and absf(game.car.speed) < 3.0: _repair()
	_t -= dt
	if _t > 0: return
	_t = 0.25
	for s: Array in sellers:
		var near: bool = (s[2] as Vector3).distance_to(game.me()) < 125
		if is_instance_valid(s[0]):
			if not near and not s[0].dead: s[0].queue_free()
		elif near:
			var w := Folk.spawn(Folk.look(Places.look()), "civ", s[2])
			w.rotation.y = s[3]
			w.set_meta("seller", true)
			w.begin_to("stay")
			game.world.add_child(w)
			s[0] = w
	if game.mission >= 0 and game.now().get("do", "") in ["race", "chase", "tail", "escort", "gates", "swarm", "wreck"]: return
	if slots.is_empty() or game._up() > 60: return
	for i in mini(14, slots.size()):                # a few at a time, and never while you look
		_k = (_k + 1) % slots.size()
		var s: Array = slots[_k]
		if is_instance_valid(s[3]):
			var c: Car = s[3]
			var d: float = c.global_position.distance_to(game.me())
			if c == game.car or c.driver or c.wrecked or c.global_position.distance_to(s[0]) > 7:       # somebody took it
				s[3] = null
				s[4] = 60.0
			elif d > 200 or d > 125 and not game.cam.is_position_in_frustum(c.global_position):
				c.queue_free()
				s[3] = null
		elif s[4] > 0: s[4] -= 0.25 * slots.size() / 14.0
		elif _fill(s, 130.0): break

func _repair() -> void:
	_shut = 14.0
	var c: Car = game.car
	if c.has_meta("locked") or game.mission >= 0 and game.passenger != null: return
	var fee := mini(game.cash, 350)
	game.cash -= fee
	c.hp = 100
	c.burning = 0
	if c.kind not in ["interceptor", "taxi"]: game._colour(c, Color(PAINTS[randi() % PAINTS.size()]))
	game.police.reset()
	Sound.at("door-close", c.global_position)
	Sound.play("ui-go")
	game.ui.note("Repaired and repainted: ₵%d. The police lost you" % fee)
	game._save()
