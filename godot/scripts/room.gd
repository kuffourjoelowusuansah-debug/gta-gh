class_name Room
extends Node3D
## The inside of a building: the same rooms as in the web game. It hangs high above the town, where nobody sees it.

static var _all := {}
static var robbed := {}                 # door: when, in seconds of play

const HIGH := 1400.0
const NAMES := {"armory": "Gun shop", "safehouse": "Safehouse", "club": "Night club", "bank": "Bank", "chopbar": "Restaurant", "church": "Church", "home": "House", "apartment": "Flat", "office": "Office", "store": "Shop", "depot": "Warehouse", "prayer": "Mosque"}

var kind := ""
var plan: Dictionary
var door := Vector3.ZERO                # outside
var door_yaw := 0.0
var key := ""
var folk: Array[Folk] = []
var clerk: Folk
var guard: Folk
var vault := 0.0                        # how far the drill has got
var opened := false
var loot: Array = []                    # [node, place, value]
var gate: StaticBody3D
var _swing: Node3D
var _t := 0.0

static func plans() -> Dictionary:
	if _all.is_empty(): _all = JSON.parse_string(FileAccess.get_file_as_string("res://data/rooms.json"))
	return _all

## What is behind this door: always the same for the same door.
static func kind_at(p: Vector3, big: bool, hold: String) -> String:
	var h := absi(hash(Vector2i(roundi(p.x + Earth.ox), roundi(p.z + Earth.oz))))
	var n := h % 100
	var muslim := hold in ["cairo", "marrakesh", "dubai", "istanbul"] or Earth.life_at(p.x + Earth.ox, p.z + Earth.oz) == "sand"
	if n < 5: return "armory"
	if n < 9: return "safehouse"
	if n < 13: return "club"
	if n < 18: return "bank"
	if n < 27: return "chopbar"
	if n < 32: return "prayer-%d" % (h / 100 % 2) if muslim else "church"
	if n < 36: return "depot-0"
	if n < 58: return "store-%d" % (h / 100 % 3)
	if big: return ("office-%d" if n < 80 else "apartment-%d") % (h / 100 % 2)
	return "home-%d" % (h / 100 % 5)

static func title(k: String) -> String: return NAMES.get(k.get_slice("-", 0), "Building")

func _init(k: String, at: Vector3, yaw: float) -> void:
	kind = k
	door = at
	door_yaw = yaw
	plan = plans()[k]
	key = "%d %d" % [roundi(at.x + Earth.ox), roundi(at.z + Earth.oz)]

func what() -> String: return kind.get_slice("-", 0)
func way_out() -> Vector3: return to_global(Vector3(plan["exit"][0], 0, plan["exit"][1]))

func _wall(x0: float, x1: float, z0: float, z1: float, h: float, y := 0.0) -> StaticBody3D:
	var b := StaticBody3D.new()
	var cs := CollisionShape3D.new()
	var s := BoxShape3D.new()
	s.size = Vector3(absf(x1 - x0), h, absf(z1 - z0))
	cs.shape = s
	b.add_child(cs)
	b.position = Vector3((x0 + x1) * 0.5, y + h * 0.5, (z0 + z1) * 0.5)
	add_child(b)
	return b

func _ready() -> void:
	var m: Node3D = load("res://rooms/%s.scn" % kind).instantiate()
	add_child(m)
	var land := Earth.land_at(door.x + Earth.ox, door.z + Earth.oz)
	var kente: bool = land >= 0 and Earth.lands[land][1] in ["GHA", "TGO", "BEN", "CIV", "BFA"]
	for n in m.get_children():
		if not kente and n is MeshInstance3D and what() in ["armory", "safehouse", "club", "bank", "chopbar", "church"]:       # that cloth belongs to Ghana and its neighbours
			var f := (n as MeshInstance3D).get_active_material(0) as BaseMaterial3D
			if f and f.albedo_texture and f.albedo_color == Color.WHITE:
				f = f.duplicate()
				f.albedo_texture = null
				f.albedo_color = Color("7a5236") if what() != "club" else Color("3b2a5c")
				(n as MeshInstance3D).set_surface_override_material(0, f)
		(n as GeometryInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var w := String(n.name)
		if w.begins_with("Float_VaultDoor") and _swing == null: _swing = n
	var hw: float = plan["half"][0]
	var hd: float = plan["half"][1]
	var h: float = plan["h"]
	_wall(-hw - 1, hw + 1, -hd - 1, hd + 1, 0.5, -0.5)
	_wall(-hw - 0.4, -hw, -hd, hd, h)
	_wall(hw, hw + 0.4, -hd, hd, h)
	_wall(-hw, hw, -hd - 0.4, -hd, h)
	_wall(-hw, hw, hd, hd + 0.4, h)
	_wall(-hw - 1, hw + 1, -hd - 1, hd + 1, 0.3, h)
	for o: Array in plan["solid"]: _wall(o[0], o[1], o[2], o[3], 1.0 if what() != "depot" else 2.2)
	if plan["solid"].is_empty() and what() != "church":       # the counter
		var c: Array = plan["counter"]
		_wall(c[0] - 2.6, c[0] + 2.6, c[1] - 1.9, c[1] - 0.9, 1.1)
	if what() == "bank":
		_wall(-hw, -1.7, -9.2, -8.6, h)
		_wall(1.7, hw, -9.2, -8.6, h)
		gate = _wall(-1.7, 1.7, -9.2, -8.6, h)
	# the ceiling, with its lamps
	var top := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(hw * 2, hd * 2)
	pm.orientation = PlaneMesh.FACE_Y
	pm.flip_faces = true
	var tm := StandardMaterial3D.new()
	tm.albedo_color = Color({"club": "15121f", "depot": "8d9298"}.get(what(), "ddd8cd"))
	tm.roughness = 0.95
	pm.material = tm
	top.mesh = pm
	var under := 0.34 if plan["solid"].is_empty() and h == 6.2 else 0.06
	top.position.y = h - under
	add_child(top)
	if what() != "club":
		var lm := StandardMaterial3D.new()
		lm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		lm.albedo_color = Color("fff4dc")
		for x in [-0.55, 0.0, 0.55]:
			for z in [-0.5, 0.1, 0.6]:
				var lamp := MeshInstance3D.new()
				var bm := BoxMesh.new()
				bm.size = Vector3(1.5, 0.06, 0.34)
				bm.material = lm
				lamp.mesh = bm
				lamp.position = Vector3(hw * x, h - under - 0.03, hd * z)
				lamp.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
				add_child(lamp)
	# light of its own
	var spots: Array = [[-hw * 0.5, hd * 0.45], [hw * 0.5, -hd * 0.35]] if hw > 9 else [[0, 0.4]]
	for p: Array in spots:
		var l := OmniLight3D.new()
		l.position = Vector3(p[0], h - (0.9 if h < 5 else 1.6), p[1])
		l.omni_range = maxf(hw, hd) * 1.7
		l.omni_attenuation = 0.8
		l.light_color = Color({"club": "c884ff", "church": "ffe6c0", "chopbar": "ffd9a0", "office": "eef4ff", "store": "fbfaf2"}.get(what(), "ffe8cc"))
		l.light_energy = 1.25 if what() != "club" else 1.7
		l.shadow_enabled = p == spots[0] and h < 5
		add_child(l)

func fill() -> void:
	var c: Variant = plan["clerk"]
	if c != null:
		clerk = _one(c, Folk.look(Places.look()), "friend")
	for q: Variant in plan["people"]:
		if q != null: _one(q, Folk.look(Places.look()), "friend")
	if what() in ["club", "chopbar", "church", "prayer"]:
		for e: Array in {"club": [[-3, 1.5, 0.6], [-1.6, 2.2, 3.6], [2.4, 1.0, 5.2], [3.6, 2.4, 2.4]], "chopbar": [[5.4, 3.0, 4.0]], "church": [[-4.4, 2.2, PI], [3.8, 0.4, PI]], "prayer": [[-3, 2, PI]]}[what()]:
			_one([e[0], 0, e[1], e[2]], Folk.look(Places.look()), "friend")
	if plan["guard"] != null and not robbed.has(key):
		guard = _one(plan["guard"], Folk.officer(), "thug")
		guard.hp = 120
		guard.begin_to("stay")
	var n := 0
	for l: Dictionary in plan["loot"]:
		var box := MeshInstance3D.new()
		var i := n
		for m: Node in get_child(0).get_children():
			if String(m.name).begins_with("Float_Loot%d" % i): loot.append([m, to_global(Vector3(l["x"], 0, l["z"])), 1500])
		box.free()
		n += 1

func _one(q: Array, b: Person, role: String) -> Folk:
	var w := Folk.spawn(b, role, to_global(Vector3(q[0], 0.02, q[2])))
	get_parent().add_child(w)
	w.rotation.y = q[3]
	w.begin_to("stay")
	folk.append(w)
	return w

func near(p: Vector3) -> String:
	var q := to_local(p)
	var tight: bool = not plan["solid"].is_empty()
	for e: Array in [["exit", 1.6 if tight else 2.6], ["vault", 2.8], ["eat", 1.3 if tight else 2.8], ["relax", 1.3 if tight else 2.8], ["counter", 1.6 if tight else 3.6]]:
		var s: Variant = plan[e[0]]
		if s != null and Vector2(q.x - s[0], q.z - s[1]).length() < e[1]: return e[0]
	return ""

## The vault swings open.
func open_vault() -> void:
	opened = true
	if is_instance_valid(gate): gate.queue_free()
	if _swing:
		for m: Node in get_child(0).get_children():
			if String(m.name).begins_with("Float_VaultDoor"): create_tween().tween_property(m, "rotation:y", (m as Node3D).rotation.y - 1.9, 1.4).set_trans(Tween.TRANS_SINE)

func _process(dt: float) -> void:
	_t += dt
	for m: Node in get_child(0).get_children():
		if String(m.name).begins_with("Float_Disco"): (m as Node3D).visible = int(_t * 3 + m.get_index()) % 3 != 0
	if what() == "club":
		for c in get_children():
			if c is OmniLight3D: c.light_color = Color.from_hsv(fmod(_t * 0.09 + c.get_index() * 0.31, 1.0), 0.5, 1)

func _exit_tree() -> void:
	for w in folk:
		if is_instance_valid(w): w.queue_free()
