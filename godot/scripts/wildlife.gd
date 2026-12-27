class_name Wildlife
extends Node3D
## Animals out in the country, pets in town, birds overhead and whatever swims in the sea.
## Every kind is one MultiMesh; the shader moves the legs.

# walk and run in metres a second, metres in one stride, how near you may come, life, voice, height of the middle
const KINDS := {
	"cow": {"walk": 0.9, "run": 5.0, "stride": 1.5, "shy": 0.0, "hp": 120.0, "voice": ["cow-1"], "coat": 3, "r": 0.8, "h": 1.0},
	"sheep": {"walk": 0.8, "run": 5.0, "stride": 0.9, "shy": 7.0, "hp": 50.0, "voice": ["sheep-1", "sheep-2", "sheep-3"], "r": 0.5, "h": 0.7},
	"goat": {"walk": 0.9, "run": 6.0, "stride": 0.9, "shy": 5.0, "hp": 50.0, "voice": ["sheep-1", "sheep-2", "sheep-3"], "deep": 1.16, "coat": 4, "r": 0.45, "h": 0.7},
	"horse": {"walk": 1.4, "run": 12.0, "stride": 2.2, "shy": 0.0, "hp": 110.0, "voice": ["horse-1"], "ride": true, "r": 0.7, "h": 1.2},
	"camel": {"walk": 1.2, "run": 9.0, "stride": 2.5, "shy": 0.0, "hp": 140.0, "voice": ["camel-1", "camel-2"], "ride": true, "r": 0.8, "h": 1.6},
	"elephant": {"walk": 1.1, "run": 7.0, "stride": 2.8, "shy": 0.0, "hp": 700.0, "voice": ["lion-1", "lion-2"], "deep": 0.62, "ride": true, "temper": true, "bite": 45.0, "r": 1.4, "h": 1.9},
	"pig": {"walk": 0.6, "run": 4.0, "stride": 0.7, "shy": 4.0, "hp": 60.0, "voice": ["pig-1", "pig-2", "pig-3", "pig-4"], "r": 0.5, "h": 0.5},
	"chicken": {"walk": 0.5, "run": 3.0, "stride": 0.25, "shy": 3.0, "hp": 12.0, "voice": ["chicken-1", "chicken-2", "chicken-3"], "r": 0.25, "h": 0.25},
	"deer": {"walk": 1.1, "run": 12.0, "stride": 1.7, "shy": 24.0, "hp": 70.0, "voice": [], "r": 0.6, "h": 1.0},
	"antelope": {"walk": 1.1, "run": 14.0, "stride": 1.8, "shy": 24.0, "hp": 60.0, "voice": [], "r": 0.5, "h": 0.9},
	"zebra": {"walk": 1.2, "run": 13.0, "stride": 2.0, "shy": 18.0, "hp": 100.0, "voice": ["horse-1"], "deep": 1.3, "coat": 1, "r": 0.7, "h": 1.1},
	"giraffe": {"walk": 1.2, "run": 10.0, "stride": 3.0, "shy": 14.0, "hp": 190.0, "voice": [], "coat": 2, "r": 1.0, "h": 2.2},
	"lion": {"walk": 1.0, "run": 11.0, "stride": 1.7, "shy": 0.0, "hp": 150.0, "voice": ["lion-1", "lion-2"], "hunts": 26.0, "bite": 24.0, "r": 0.7, "h": 0.8},
	"bear": {"walk": 0.9, "run": 8.5, "stride": 1.5, "shy": 0.0, "hp": 220.0, "voice": ["bear-1", "bear-2"], "hunts": 18.0, "bite": 28.0, "r": 0.8, "h": 0.9},
	"wolf": {"walk": 1.2, "run": 10.0, "stride": 1.2, "shy": 0.0, "hp": 65.0, "voice": ["wolf-1", "wolf-2"], "hunts": 20.0, "bite": 13.0, "r": 0.5, "h": 0.6},
	"fox": {"walk": 1.0, "run": 9.0, "stride": 0.8, "shy": 18.0, "hp": 30.0, "voice": [], "r": 0.35, "h": 0.4},
	"rabbit": {"walk": 0.7, "run": 8.0, "stride": 0.7, "shy": 13.0, "hp": 12.0, "voice": [], "gait": 1, "r": 0.2, "h": 0.2},
	"monkey": {"walk": 0.9, "run": 7.0, "stride": 0.7, "shy": 8.0, "hp": 35.0, "voice": ["monkey-1"], "r": 0.35, "h": 0.4},
	"kangaroo": {"walk": 1.4, "run": 12.0, "stride": 2.8, "shy": 19.0, "hp": 80.0, "voice": [], "gait": 1, "r": 0.6, "h": 0.9},
	"ostrich": {"walk": 1.3, "run": 14.0, "stride": 2.4, "shy": 20.0, "hp": 80.0, "voice": [], "r": 0.6, "h": 1.2},
	"penguin": {"walk": 0.4, "run": 1.0, "stride": 0.2, "shy": 3.0, "hp": 25.0, "voice": [], "r": 0.25, "h": 0.4},
	"dog": {"walk": 1.3, "run": 8.0, "stride": 0.95, "shy": 0.0, "hp": 60.0, "voice": ["dog-1", "dog-2", "dog-3", "dog-4", "dog-5"], "deep": 0.95, "pet": "dog", "r": 0.4, "h": 0.5},
	"husky": {"walk": 1.4, "run": 9.0, "stride": 1.0, "shy": 0.0, "hp": 70.0, "voice": ["dog-3", "dog-4", "dog-5", "dog-1"], "deep": 0.84, "pet": "husky", "r": 0.4, "h": 0.5},
	"blackLab": {"walk": 1.3, "run": 8.5, "stride": 1.0, "shy": 0.0, "hp": 70.0, "voice": ["dog-1", "dog-3", "dog-5"], "deep": 0.88, "pet": "labrador", "r": 0.4, "h": 0.5},
	"terrier": {"walk": 1.1, "run": 7.0, "stride": 0.55, "shy": 0.0, "hp": 45.0, "voice": ["dog-2", "dog-4", "dog-5"], "deep": 1.32, "pet": "terrier", "r": 0.3, "h": 0.3},
	"dalmatian": {"walk": 1.4, "run": 9.0, "stride": 1.05, "shy": 0.0, "hp": 65.0, "voice": ["dog-3", "dog-1"], "coat": 6, "pet": "dalmatian", "r": 0.4, "h": 0.5},
	"cat": {"walk": 0.7, "run": 6.0, "stride": 0.45, "shy": 0.0, "hp": 25.0, "voice": ["cat-1", "cat-2", "cat-3"], "coat": 5, "pet": "cat", "r": 0.25, "h": 0.25},
	"gingerCat": {"walk": 0.7, "run": 6.0, "stride": 0.45, "shy": 0.0, "hp": 25.0, "voice": ["cat-1", "cat-2", "cat-3"], "coat": 5, "pet": "ginger cat", "r": 0.25, "h": 0.25},
	"blackCat": {"walk": 0.7, "run": 6.0, "stride": 0.45, "shy": 0.0, "hp": 25.0, "voice": ["cat-1", "cat-2", "cat-3"], "deep": 1.08, "pet": "black cat", "r": 0.25, "h": 0.25},
}
# what lives round each place: herds [kind, how many], pets in the streets, birds, what swims
const HOMES := {
	"accra": [[["goat", 6], ["cow", 7], ["chicken", 7], ["antelope", 6], ["elephant", 4], ["lion", 3], ["monkey", 6], ["horse", 3]], ["dog", "terrier", "gingerCat"], ["vulture", "songbird"], []],
	"london": [[["sheep", 9], ["cow", 7], ["horse", 4], ["deer", 6], ["fox", 2], ["rabbit", 6], ["pig", 5]], ["blackLab", "terrier", "cat"], ["pigeon", "goose", "gull"], []],
	"paris": [[["cow", 8], ["horse", 5], ["sheep", 7], ["deer", 5], ["rabbit", 6], ["wolf", 3]], ["dalmatian", "blackCat", "terrier"], ["pigeon", "songbird", "goose"], []],
	"newyork": [[["deer", 7], ["bear", 2], ["wolf", 4], ["horse", 4], ["cow", 6], ["fox", 2]], ["blackLab", "husky", "blackCat"], ["pigeon", "gull", "goose"], ["dolphin", "whale"]],
	"rio": [[["monkey", 7], ["horse", 4], ["cow", 7], ["goat", 5], ["pig", 5]], ["dog", "gingerCat", "cat"], ["parrot", "gull", "vulture"], ["dolphin", "turtle", "shark"]],
	"cairo": [[["camel", 5], ["camel", 4], ["goat", 7], ["horse", 4], ["ostrich", 4]], ["cat", "dog", "gingerCat"], ["vulture", "pigeon"], []],
	"tokyo": [[["deer", 8], ["monkey", 6], ["fox", 2], ["horse", 3], ["bear", 2]], ["husky", "blackCat", "terrier"], ["songbird", "pigeon"], []],
	"sydney": [[["kangaroo", 8], ["kangaroo", 6], ["sheep", 9], ["horse", 4], ["cow", 6]], ["blackLab", "dog", "cat"], ["parrot", "gull"], ["dolphin", "shark", "turtle", "whale"]],
}
const BIRDS := {"gull": [9.0, 0.55, 16.0, 11.0], "vulture": [4.0, 0.85, 55.0, 9.0], "songbird": [20.0, 0.1, 9.0, 8.0], "pigeon": [14.0, 0.25, 17.0, 11.0], "goose": [6.0, 0.2, 60.0, 15.0], "parrot": [15.0, 0.2, 14.0, 10.0], "flamingo": [6.0, 0.3, 24.0, 11.0]}

class Beast:
	var owed := 0.0
	var beat := randi() % 6
	var kind := ""
	var at := Vector3.ZERO
	var yaw := 0.0
	var home := Vector3.ZERO
	var goal := Vector3.ZERO
	var doing := "graze"        # graze, walk, flee, hunt, follow, dead
	var t := 0.0
	var v := 0.0
	var phase := 0.0
	var swing := 0.0
	var head := 0.0
	var size := 1.0
	var hp := 100.0
	var roll := 0.0
	var bite := 0.0
	var yours := false
	var tame := false           # a pet of the streets
	var angry := false

var game: Node
var herd: Array[Beast] = []
var pet: Beast
var _mesh := {}                 # kind: MultiMeshInstance3D
var _lite := {}                 # the same with fewer points, for those further off
var _by := {}                   # kind: [Beast]
var _birds: Array = []
var _sea: Array = []
var _tick := 0
var _bed := 4.0
var _gull := 6.0

static func coat(k: String, single := false, gait := -1) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = load("res://shaders/animal.gdshader")
	m.set_shader_parameter("single", single)
	m.set_shader_parameter("gait", gait if gait >= 0 else int(KINDS.get(k, {}).get("gait", 0)))
	m.set_shader_parameter("pattern", int(KINDS.get(k, {}).get("coat", 0)))
	m.set_shader_parameter("fur", load("res://textures/noise.png"))
	return m

func _batch(k: String, mesh: Mesh, n: int, gait := -1) -> MultiMeshInstance3D:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_custom_data = true
	mm.use_colors = true             # without it some devices take the custom data for a colour
	mm.mesh = mesh
	mm.instance_count = n
	for i in n: mm.set_instance_color(i, Color.WHITE)
	mm.visible_instance_count = 0
	var mi := MultiMeshInstance3D.new()
	mi.multimesh = mm
	mi.material_override = coat(k, false, gait)
	mi.custom_aabb = AABB(Vector3(-900, -20, -900), Vector3(1900, 300, 1800))
	mi.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	add_child(mi)
	return mi

## Who lives round a town that is not one of the eight, by climate and part of the world.
static func homes() -> Array:
	if HOMES.has(Town.id): return HOMES[Town.id]
	var x := Earth.ox
	var z := Earth.oz
	var life := Earth.life_at(x, z)
	var n := Earth.land_at(x, z)
	var part: String = Earth.lands[n][2] if n >= 0 else ""
	var south := z > 0
	var l: Array
	match life:
		"ice": l = [["penguin", 12], ["penguin", 9]] if south else [["fox", 2], ["bear", 1]]
		"tundra": l = [["deer", 8], ["wolf", 4], ["fox", 2], ["rabbit", 5], ["deer", 6]]
		"taiga": l = [["deer", 7], ["bear", 2], ["wolf", 4], ["fox", 2], ["horse", 3]]
		"med": l = [["goat", 7], ["sheep", 9], ["horse", 4], ["rabbit", 6], ["pig", 5]]
		"steppe": l = [["horse", 6], ["sheep", 9], ["cow", 6], ["wolf", 3], ["goat", 7]]
		"sand": l = [["camel", 5], ["goat", 7], ["camel", 4], ["horse", 3]] if part != "North America" else [["horse", 5], ["rabbit", 5], ["cow", 5]]
		"rock": l = [["goat", 7], ["horse", 5], ["camel", 4], ["sheep", 6]] if part in ["Asia", "Africa"] else [["horse", 6], ["rabbit", 6], ["cow", 6], ["wolf", 3]]
		"savanna": l = [["elephant", 4], ["zebra", 7], ["giraffe", 3], ["lion", 3], ["antelope", 8], ["ostrich", 4], ["cow", 7], ["goat", 6]] if part == "Africa" else [["cow", 8], ["horse", 5], ["goat", 6], ["deer", 6]]
		"jungle", "tropic": l = [["monkey", 7], ["pig", 5], ["goat", 6], ["cow", 6], ["chicken", 7], ["horse", 3]] + ([["elephant", 3]] if part in ["Asia", "Africa"] else [])
		_: l = [["cow", 8], ["sheep", 9], ["horse", 4], ["deer", 6], ["fox", 2], ["rabbit", 6], ["pig", 5]]
	if part == "Oceania" and life != "ice": l = [["kangaroo", 8], ["sheep", 9], ["kangaroo", 6], ["horse", 4], ["cow", 6]]
	l.shuffle()
	var pets: Array = ["dog", "husky", "blackLab", "terrier", "dalmatian", "cat", "gingerCat", "blackCat"]
	pets.shuffle()
	var coast := Earth.raw(x, z).y < 500
	var birds: Array = {"ice": ["gull"], "tundra": ["goose"], "sand": ["vulture"], "rock": ["vulture"], "savanna": ["vulture", "songbird"], "jungle": ["parrot", "songbird"], "tropic": ["parrot", "songbird"]}.get(life, ["songbird", "pigeon", "goose"]).duplicate()
	if coast and not "gull" in birds: birds.append("gull")
	var sea: Array = ["dolphin", "shark", "turtle"] if absf(z) < 32 * Earth.M else ["dolphin", "whale"]
	return [l.slice(0, 5), pets.slice(0, 3), birds, sea]

func _ready() -> void:
	if Town.wild: return
	var h: Array = homes()
	_kinds = h[0]
	var rng := RandomNumberGenerator.new()
	rng.seed = hash(Town.id) + 5
	var spots: Array[Vector3] = []
	for e: Array in h[0]:
		var c := _field(rng, spots)
		if c == Vector3.INF: continue
		spots.append(c)
		_settle(e, c, rng)
		if not Town._boxed:
			await get_tree().process_frame
			if not is_inside_tree(): return
	# cats and dogs without a home
	if Town.walks.size():
		for n in 5:
			var w: PackedVector3Array = Town.walks[(n * 3 + 1) % Town.walks.size()]
			var k: String = h[1][n % h[1].size()]
			var b := _add(k, w[(n * 2) % w.size()].lerp(w[(n * 2 + 1) % w.size()], 0.4), rng.randf() * TAU, Vector3.INF)
			b.home = b.at
			b.tame = true
	for k: String in h[2]:
		if not BIRDS.has(k): continue
		var n := {"vulture": 4, "goose": 9}.get(k, 11) as int
		var c := Vector3(rng.randf_range(-120, 120), 0, rng.randf_range(-120, 120))
		var l: Array = []
		for i in n: l.append([rng.randf() * TAU, rng.randf_range(0.5, 1.3), rng.randf_range(-4, 4), rng.randf() * TAU])
		_birds.append({"far": load("res://animals/far/bird_%s.res" % k), "fine": load("res://animals/bird_%s.res" % k), "kind": k, "mesh": _batch(k, load("res://animals/bird_%s.res" % k), n, 2), "c": c, "l": l, "t": rng.randf() * 50})
	if Town.sea > -50 and (Town._boxed or Earth.raw(Earth.ox, Earth.oz).y < 700):
		for k: String in h[3]:
			if not Town._boxed:
				await get_tree().process_frame
				if not is_inside_tree(): return
			var c := _deep(rng)
			if c == Vector3.INF: continue
			var n := {"dolphin": 5, "whale": 1, "shark": 2, "turtle": 3}[k] as int
			var m := StandardMaterial3D.new()
			m.vertex_color_use_as_albedo = true
			m.roughness = 0.35
			var l: Array = []
			for i in n:
				var mi := MeshInstance3D.new()
				mi.mesh = load("res://animals/sea_%s.res" % k)
				mi.material_override = m
				mi.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
				add_child(mi)
				l.append([mi, rng.randf() * TAU, rng.randf_range(-6, 6)])
			_sea.append({"kind": k, "c": c, "l": l, "t": rng.randf() * 50})

var _kinds: Array = []
var _roam := 6.0

func _settle(e: Array, c: Vector3, rng: RandomNumberGenerator) -> void:
	for n in e[1]:
		var a := rng.randf() * TAU
		var p: Vector3 = c + Vector3(sin(a), 0, cos(a)) * sqrt(rng.randf()) * (4.0 + e[1] * 1.5)
		if _dry(p): _add(e[0], p, rng.randf() * TAU, c)

## Out in the country a herd you have left behind makes room for one that is near.
func _wander(eye: Vector3) -> void:
	if _kinds.is_empty() or Town.in_city(eye) or herd.size() > 90: return
	if eye.y - Town.land(eye.x, eye.z) > 90: return
	for b in herd:
		if not b.tame and not b.yours and b.at.distance_to(eye) < 330: return
	for b: Beast in herd.duplicate():
		if not b.tame and not b.yours and b.at.distance_to(eye) > 420 and herd.size() > 26: _drop(b)
	var rng := RandomNumberGenerator.new()
	rng.randomize()
	for k in 14:
		var a := rng.randf() * TAU
		var p := eye + Vector3(sin(a), 0, cos(a)) * rng.randf_range(110, 260)
		if not _dry(p) or not _dry(p + Vector3(14, 0, 0)) or not _dry(p - Vector3(14, 0, 0)): continue
		p.y = Town.land(p.x, p.z)
		if absf(Town.land(p.x + 10, p.z) - p.y) > 3.5 or absf(Town.land(p.x, p.z + 10) - p.y) > 3.5: continue
		if game.cam.is_position_in_frustum(p) and p.distance_to(eye) < 200: continue
		_settle(_kinds[rng.randi() % _kinds.size()], p, rng)
		return

func _dry(p: Vector3) -> bool:
	return Town.land(p.x, p.z) > Town.water(p.x, p.z) + 0.8 and not Town.in_city(p) and not (Town.spots.has("airport") and p.x > 505 and p.x < 700 and absf(p.z) < 490) and not Town.on_road(p)

## A flat piece of open land, not too far from a road so that you see them.
func _field(rng: RandomNumberGenerator, taken: Array[Vector3]) -> Vector3:
	for k in (300 if Town._boxed else 60):
		var p := Vector3(rng.randf_range(-430, 480), 0, rng.randf_range(-420, 420))
		if not _dry(p) or not _dry(p + Vector3(14, 0, 0)) or not _dry(p - Vector3(14, 0, 0)): continue
		var s := Town._part(Vector2(p.x, p.z), true)
		if s.is_empty() or s[3] < 26 or s[3] > (150 if k < 200 else 260): continue
		if absf(Town.land(p.x + 10, p.z) - Town.land(p.x - 10, p.z)) > 4 or absf(Town.land(p.x, p.z + 10) - Town.land(p.x, p.z - 10)) > 4: continue
		if taken.any(func(o: Vector3) -> bool: return o.distance_to(p) < 85): continue
		p.y = Town.land(p.x, p.z)
		return p
	return Vector3.INF

func _deep(rng: RandomNumberGenerator) -> Vector3:
	for k in (500 if Town._boxed else 40):
		var p := Vector3(rng.randf_range(-640, 300 if Town._boxed else 640), Town.sea, rng.randf_range(-420, 420) * (1.0 if Town._boxed else 1.5))
		var ok := true
		for q: Vector3 in [Vector3.ZERO, Vector3(28, 0, 0), Vector3(-28, 0, 0), Vector3(0, 0, 28), Vector3(0, 0, -28)]:
			if Town.land(p.x + q.x, p.z + q.z) > Town.sea - 1.2 or not Town._boxed and not is_equal_approx(Town.water(p.x + q.x, p.z + q.z), Town.sea): ok = false
		if ok: return p
	return Vector3.INF

func _add(k: String, p: Vector3, yaw: float, home: Vector3) -> Beast:
	var b := Beast.new()
	b.kind = k
	b.at = Vector3(p.x, Town.height(p.x, p.z), p.z)
	b.yaw = yaw
	b.home = home if home != Vector3.INF else p
	b.hp = KINDS[k]["hp"]
	b.size = randf_range(0.88, 1.08)
	b.t = randf_range(0, 8)
	b.phase = randf() * TAU
	herd.append(b)
	if not _by.has(k): _by[k] = []
	_by[k].append(b)
	if not _mesh.has(k):
		_mesh[k] = _batch(k, load("res://animals/%s.res" % k), 24)
		_lite[k] = _batch(k, load("res://animals/far/%s.res" % k), 24)
	return b

func _drop(b: Beast) -> void:
	herd.erase(b)
	_by[b.kind].erase(b)
	if pet == b: pet = null

func _in_view(p: Vector3) -> bool:
	for q in _planes:
		if q.distance_to(p) > 5.0: return false
	return true
var _planes: Array[Plane] = []

func _process(dt: float) -> void:
	if game == null or game.cam == null: return
	_tick += 1
	var eye: Vector3 = game.cam.global_position
	var me: Vector3 = game.me()
	_planes = game.cam.get_frustum()
	for k: String in _by:
		var fine: MultiMesh = _mesh[k].multimesh
		var lite: MultiMesh = _lite[k].multimesh
		var n := 0
		var n2 := 0
		for b: Beast in _by[k]:
			var d := b.at.distance_to(me)
			if d > 240 and b.at.distance_to(eye) > 240: continue
			# behind you nobody sees them, and further off nobody can tell the two bodies apart
			var away := b.at.distance_to(eye)
			if away > 30 and d > 30 and not _in_view(b.at) and not (b.doing in ["hunt", "flee", "follow"]):
				b.owed += dt                          # fewer, longer steps
				if (_tick + b.beat) % 6 == 0:
					_live(b, d, me, b.owed)
					b.owed = 0
				continue
			_live(b, d, me, dt + b.owed)
			b.owed = 0
			if away > 30 and not _in_view(b.at): continue
			var near := away < 24.0
			var mm := fine if near else lite
			var at := n if near else n2
			if at >= mm.instance_count: continue
			var lie := Basis(Vector3.BACK, b.roll)
			var up := Vector3.UP * (float(KINDS[k]["r"]) * 0.45 * absf(sin(b.roll)))
			var hop := absf(sin(b.phase)) * b.swing * 0.5 if int(KINDS[k].get("gait", 0)) == 1 else 0.0
			mm.set_instance_transform(at, Transform3D((Basis(Vector3.UP, b.yaw) * lie).scaled(Vector3.ONE * b.size), b.at + up + Vector3.UP * hop))
			mm.set_instance_custom_data(at, Color(b.phase, b.swing, b.head, _tick * 0.05 + b.size * 40))
			if near: n += 1
			else: n2 += 1
		fine.visible_instance_count = n
		lite.visible_instance_count = n2
		_mesh[k].visible = n > 0            # an empty batch would still be drawn once
		_lite[k].visible = n2 > 0
	_roam -= dt
	if _roam < 0:
		_roam = 5.0
		if game.state == "play" and game.mission < 0: _wander(me)
	_fly(dt, eye)
	_swim(dt, eye)

func _live(b: Beast, d: float, me: Vector3, dt: float) -> void:
	var k: Dictionary = KINDS[b.kind]
	if b.doing == "dead":
		b.roll = move_toward(b.roll, PI / 2 * 0.96, 3.2 * dt)
		b.swing = move_toward(b.swing, 0.12, dt)
		return
	b.t -= dt
	b.bite -= dt
	var want := 0.0
	var to := b.goal - b.at
	to.y = 0
	var on_foot: bool = not game.in_car
	match b.doing:
		"graze":
			b.head = lerpf(b.head, (0.75 if k["shy"] > 0 or k.has("ride") or b.kind == "cow" else 0.1) if int(b.t * 0.3) % 3 != 0 else 0.0, 1 - exp(-2 * dt))
			if b.t < 0:
				b.doing = "walk"
				var a := randf() * TAU
				b.goal = b.home + Vector3(sin(a), 0, cos(a)) * randf_range(3, 16 if not b.tame else 8)
				if not _dry(b.goal) and not b.tame: b.goal = b.home
				b.t = 14
		"walk":
			b.head = lerpf(b.head, 0.0, 1 - exp(-3 * dt))
			want = k["walk"]
			if to.length() < 0.8 or b.t < 0:
				b.doing = "graze"
				b.t = randf_range(4, 13)
		"flee":
			b.head = lerpf(b.head, -0.1, 1 - exp(-4 * dt))
			want = k["run"]
			if to.length() < 2 or b.t < 0:
				b.doing = "graze"
				b.home = b.at if not Town.in_city(b.at) else b.home
				b.t = randf_range(2, 6)
		"hunt":
			b.goal = me
			b.head = lerpf(b.head, 0.0, 1 - exp(-4 * dt))
			want = k["run"] if d > 2.2 else 0.0
			if d < 2.3 + float(k["r"]) and b.bite < 0:
				b.bite = 1.1
				game.hurt(float(k["bite"]) * (1.0 if on_foot else 0.25), b.at, true)
				_say(b, 2)
			if d > 70 or b.t < 0 or game.hp <= 0:
				b.doing = "walk"
				b.angry = false
				b.goal = b.home
				b.t = 20
		"follow": want = _follow(b, d, me)
	# frightened, or hungry
	if (_tick + int(b.size * 1000)) % 9 == 0 and b.doing in ["graze", "walk"] and not b.yours:
		var shy: float = k["shy"]
		var loud: float = 1.8 if game.in_car else (1.0 if game.moving() else 0.55)
		if shy > 0 and d < shy * loud: scare(b, me)
		elif k.has("hunts") and on_foot and d < float(k["hunts"]) and game.state == "play" and game.hp > 0:
			b.doing = "hunt"
			b.t = 16
			_say(b, 4)
	if want > 0:
		to = b.goal - b.at
		to.y = 0
		var l := to.length()
		if l > 0.1:
			b.yaw = lerp_angle(b.yaw, atan2(to.x, to.z), 1 - exp(-(4.0 if want > 3 else 2.2) * dt))
	b.v = move_toward(b.v, want, (8.0 if want > 3 or b.v > 3 else 2.5) * dt)
	if b.v > 0.02:
		var f := Vector3(sin(b.yaw), 0, cos(b.yaw))
		var p := b.at + f * b.v * dt
		if Town.height(p.x + f.x, p.z + f.z) < Town.water(p.x + f.x, p.z + f.z) + 0.3:
			b.yaw += PI * 0.7
			b.goal = b.home
		else: b.at = p
		b.at.y = lerpf(b.at.y, Town.height(b.at.x, b.at.z), 1 - exp(-14 * dt))
	b.phase = fmod(b.phase + b.v / (float(k["stride"]) * b.size) * TAU * dt, TAU)
	b.swing = lerpf(b.swing, clampf(b.v / 1.2, 0, 1) * 0.36 + 0.34 * clampf(b.v / float(k["run"]), 0, 1) if b.v > 0.05 else 0.0, 1 - exp(-7 * dt))
	_hit_by_car(b)
	if d < 45 and randf() < dt * 0.035: _say(b, -5)

func _say(b: Beast, db: float) -> void:
	var v: Array = KINDS[b.kind]["voice"]
	if v.is_empty(): return
	# a dog hardly ever barks once
	for k in (1 + randi() % 3 if KINDS[b.kind].has("pet") and v[0].begins_with("dog") else 1):
		if k:
			await get_tree().create_timer(randf_range(0.3, 0.42), false).timeout
			if b.doing == "dead": return
		Sound.at(v[randi() % v.size()], b.at + Vector3.UP * 0.6, db, float(KINDS[b.kind].get("deep", 1.0)) * randf_range(0.94, 1.06))

func _follow(b: Beast, d: float, me: Vector3) -> float:
	b.head = lerpf(b.head, 0.0, 0.1)
	if game.in_car:
		b.goal = me
		return KINDS[b.kind]["run"] if d < 60 and d > 4 else 0.0
	if d > 45:
		var back := -Basis(Vector3.UP, game.player.rotation.y).z * 3.0
		b.at = me + back
		b.at.y = Town.height(b.at.x, b.at.z)
		return 0.0
	# whoever attacks you gets bitten
	if String(KINDS[b.kind]["pet"]).find("cat") < 0:
		for w in Folk.all:
			if w.dead or w.doing == "down" or not (w.role == "thug" and w.doing == "fight" or w.angry): continue
			var l := w.global_position.distance_to(b.at)
			if l < 14:
				b.goal = w.global_position
				if l < 1.3 and b.bite < 0:
					b.bite = 1.2
					_say(b, 2)
					w.hurt(14, (w.global_position - b.at).normalized(), w.global_position + Vector3.UP * 0.6, false, true)
				return KINDS[b.kind]["run"] if l > 1.1 else 0.0
	b.goal = me - Basis(Vector3.UP, game.player.rotation.y) * Vector3(0.9, 0, 0.7)
	var g := b.goal.distance_to(b.at)
	return 0.0 if g < 1.3 else (minf(KINDS[b.kind]["run"], 0.8 + g * 0.9))

func scare(b: Beast, from: Vector3) -> void:
	if b.doing in ["dead", "follow", "hunt"]: return
	var k: Dictionary = KINDS[b.kind]
	if k.get("temper", false) and b.hp < float(k["hp"]):
		b.doing = "hunt"
		b.t = 14
		return
	b.doing = "flee"
	var d := b.at - from
	d.y = 0
	d = d.normalized().rotated(Vector3.UP, randf_range(-0.5, 0.5))
	b.goal = b.at + d * randf_range(35, 60)
	b.t = randf_range(5, 9)

## Shots and explosions.
func alarm(at: Vector3, r: float) -> void:
	for b in herd:
		if not b.yours and b.at.distance_to(at) < r * 1.6: scare(b, at)

## The animal in the way of a shot: [how far, animal], or empty.
func aim_at(from: Vector3, d: Vector3, far: float) -> Array:
	var best: Array = []
	for b in herd:
		if b.doing == "dead" or b.yours or b.at.distance_squared_to(from) > far * far + 400: continue
		var k: Dictionary = KINDS[b.kind]
		var c := b.at + Vector3.UP * float(k["h"]) * b.size
		var t := (c - from).dot(d)
		if t < 0 or t > far: continue
		if (from + d * t - c).length() < float(k["r"]) * b.size:
			far = t
			best = [t, b]
	return best

func hurt(b: Beast, n: float, dir: Vector3, by_you: bool) -> void:
	if b.doing == "dead": return
	b.hp -= n
	var at := b.at + Vector3.UP * float(KINDS[b.kind]["h"])
	Fx.blood(at, dir)
	Sound.at(Sound.one("shot-body", 6), at, -1)
	_say(b, 4)
	if b.hp <= 0:
		b.doing = "dead"
		b.v = 0
		Fx.mark(b.at, 0.3, float(KINDS[b.kind]["r"]) * 1.3)
		if by_you: game.felled(b.kind, b.tame)
		return
	b.angry = true
	if KINDS[b.kind].has("bite") and by_you:
		b.doing = "hunt"
		b.t = 18
	else: scare(b, game.me())

func _hit_by_car(b: Beast) -> void:
	for c in Car.all:
		var to := b.at - c.global_position
		if absf(to.x) > 8 or absf(to.z) > 8 or absf(c.speed) < 4: continue
		var l := c.global_transform.affine_inverse() * b.at
		var z: Vector3 = c.spec["size"]
		if absf(l.x) < z.x * 0.5 + 0.2 and absf(l.z) < z.z * 0.5 + 0.3 and absf(l.y) < 1.6 and b.bite < 0:
			b.bite = 0.8
			if b.yours:
				b.at += c.global_basis.x * signf(l.x) * 1.4
				continue
			hurt(b, c.speed * c.speed * 0.7, c.global_basis.z, c == game.car and game.in_car)
			c.damage(float(KINDS[b.kind]["r"]) * 9)
			if c == game.car and not c.rails: c.linear_velocity *= 0.75

## Something with a saddle within reach, or a stray to take home.
func near(p: Vector3, far := 2.8) -> Beast:
	var best: Beast = null
	for b in herd:
		if b.doing == "dead" or b.yours or b.doing == "hunt": continue
		if not KINDS[b.kind].has("ride") and not b.tame: continue
		var d := b.at.distance_to(p) - float(KINDS[b.kind]["r"])
		if d < far:
			far = d
			best = b
	return best

func words(b: Beast) -> String: return "Adopt" if b.tame else "Ride"

func adopt(b: Beast) -> void:
	if pet: _let_go(pet)
	b.yours = true
	b.tame = false
	b.doing = "follow"
	pet = b
	_say(b, 3)

func _let_go(b: Beast) -> void:
	b.yours = false
	b.tame = true
	b.home = b.at
	b.doing = "graze"
	b.t = 3
	pet = null

## Your own pet, brought along to a new place.
func bring(kind: String, at: Vector3) -> void:
	if not KINDS.has(kind): return
	var b := _add(kind, at, 0, at)
	b.yours = true
	b.doing = "follow"
	pet = b

## Turns a wild one into something you sit on.
func saddle(b: Beast) -> Craft:
	var c := Craft.made(b.kind)
	game.world.add_child(c)
	c.place(Transform3D(Basis(Vector3.UP, b.yaw), b.at))
	c.hp = 100
	_drop(b)
	return c

func fallen(kind: String, t: Transform3D) -> void:
	var b := _add(kind, t.origin, t.basis.get_euler().y, t.origin)
	b.doing = "dead"
	b.hp = 0

func _fly(dt: float, eye: Vector3) -> void:
	for f: Dictionary in _birds:
		f["t"] += dt
		var s: Array = BIRDS[f["kind"]]
		var c: Vector3 = f["c"]
		if Vector2(c.x - eye.x, c.z - eye.z).length() > 190:       # another flock, somewhere ahead of you
			var a := randf() * TAU
			c = Vector3(eye.x + sin(a) * 130, 0, eye.z + cos(a) * 130)
			f["c"] = c
		var mm: MultiMesh = f["mesh"].multimesh
		var goose: bool = f["kind"] == "goose"
		var body: Mesh = f["far"] if eye.distance_to(Vector3(c.x, Town.land(c.x, c.z) + s[2], c.z)) > 55 else f["fine"]
		if mm.mesh != body:
			mm.mesh = body
			f["mesh"].cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF if body == f["far"] else GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		if goose:
			f["c"] = c + Vector3(0.6, 0, 0.8) * s[3] * dt
			if Vector2(c.x - eye.x, c.z - eye.z).length() > 185: f["c"] = eye + Vector3(-0.6, 0, -0.8) * 150
		var base := maxf(Town.land(c.x, c.z), Town.water(c.x, c.z))
		for i in (f["l"] as Array).size():
			var l: Array = f["l"][i]
			var p: Vector3
			var yaw: float
			var bank := 0.0
			if goose:
				var side := float((i + 1) / 2) * (1.0 if i % 2 else -1.0)
				var d := Vector3(0.6, 0, 0.8)
				p = f["c"] - d * absf(side) * 2.0 + Vector3(0.8, 0, -0.6) * side * 1.7
				p.y = base + s[2] + sin(f["t"] * 0.7 + i) * 0.3
				yaw = atan2(d.x, d.z)
			else:
				var r: float = 26.0 * l[1]
				var w: float = f["t"] * s[3] / r + l[0] * (0.35 if f["kind"] != "vulture" else 1.0)
				p = c + Vector3(sin(w) * r, 0, cos(w * (1.0 if f["kind"] == "vulture" else 1.21)) * r)
				p.y = base + s[2] + l[2] + sin(f["t"] * 0.5 + l[3]) * 2
				var q := c + Vector3(sin(w + 0.02) * r, 0, cos((w + 0.02) * (1.0 if f["kind"] == "vulture" else 1.21)) * r)
				yaw = atan2(q.x - p.x, q.z - p.z)
				bank = -0.35
			var beat: float = 0.62 if fmod(f["t"] * 0.31 + l[3], 1.0) > s[1] else 0.06
			mm.set_instance_transform(i, Transform3D(Basis(Vector3.UP, yaw) * Basis(Vector3.BACK, bank), p))
			mm.set_instance_custom_data(i, Color(0, beat, 0, fmod(f["t"] * s[0] + l[3], TAU * 20)))
		mm.visible_instance_count = (f["l"] as Array).size()
	_gull -= dt
	if _gull < 0 and _birds.size():
		_gull = randf_range(7, 20)
		var f: Dictionary = _birds[randi() % _birds.size()]
		var p: Vector3 = (f["mesh"].multimesh as MultiMesh).get_instance_transform(0).origin
		var cry: Array = {"gull": [Sound.one("gull", 3), 1.0], "vulture": ["crow-1", 0.75], "goose": ["duck-1", 0.72], "flamingo": ["duck-1", 0.85]}.get(f["kind"], [])
		if p.distance_to(eye) < 90 and cry.size(): Sound.at(cry[0], p, 4, cry[1])

func _swim(dt: float, eye: Vector3) -> void:
	for f: Dictionary in _sea:
		f["t"] += dt
		var k: String = f["kind"]
		var c: Vector3 = f["c"]
		for l: Array in f["l"]:
			var mi: MeshInstance3D = l[0]
			mi.visible = c.distance_to(eye) < 420
			if not mi.visible: continue
			var sp := {"dolphin": 6.5, "whale": 2.2, "shark": 2.6, "turtle": 0.8}[k] as float
			var r: float = 20.0 + l[2]
			var w: float = f["t"] * sp / r + l[1] * (0.35 if k == "dolphin" else 1.0)
			var y := Town.sea - 0.35
			var nose := 0.0
			var u: float = fmod(f["t"] * (0.32 if k == "dolphin" else 0.07) + l[1], 1.0)
			if k == "dolphin":
				var a := u / 0.45
				if a < 1:
					y = Town.sea - 0.6 + sin(a * PI) * 1.9
					nose = cos(a * PI) * 0.75
				else: y = Town.sea - 1.1
			elif k == "whale":
				var a := u / 0.4
				y = Town.sea - 3.4 + (sin(a * PI) * 2.6 if a < 1 else 0.0)
				nose = cos(a * PI) * 0.12 if a < 1 else 0.0
				if a > 0.42 and a < 0.44 and randf() < 0.5: Fx.spout(mi.global_transform * Vector3(0, 2.4, 4.5))
			elif k == "shark": y = Town.sea - 0.42
			else: y = Town.sea - 0.16 + sin(f["t"]) * 0.04
			var was := mi.position.y
			mi.transform = Transform3D(Basis(Vector3.UP, w + PI / 2) * Basis(Vector3.RIGHT, -nose), Vector3(c.x + sin(w) * r, y, c.z + cos(w) * r))
			if k == "dolphin" and (was - Town.sea) * (y - Town.sea) < 0 and mi.position.distance_to(eye) < 70:
				Fx.splash(Vector3(mi.position.x, Town.sea, mi.position.z), 0.7)
				Sound.at("splash-2", mi.position, -10, 1.4)
