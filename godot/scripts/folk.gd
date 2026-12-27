class_name Folk
extends Node3D
## Everybody else: people going about their day, police officers, gang members and friends.
## What they do is one word, `doing`: walk, stay, go, flee, cower, phone, talk, fight, hunt, down, dead.

const LOOKS := [
	["m-fade", "4a2c1d", "0b0b0b", "3f5a46", "b8a480", "3a2f27", {"pattern": 1, "pattern_colour": Color("d9d2c2")}],
	["f-braids", "5c3a24", "120d0a", "c9962e", "27364a", "e6e1d6", {}],
	["m-office", "6f4329", "111111", "c9d3da", "2a2f36", "231a15", {}],
	["f-wrap", "4a2c1d", "120d0a", "8c2f45", "2c4a6b", "5b3a22", {"gear": Color("c9962e")}],
	["m-twists", "3b2219", "0b0b0b", "33383e", "4b5b70", "d9d4c8", {"beard": 0.7}],
	["f-curvy", "6f4329", "1a120b", "2f6f68", "3a3230", "8a5a3a", {}],
	["m-bald", "5a3522", "15110f", "d8cdb6", "39424d", "2c241e", {}],
	["f-afro", "7a4b2f", "0d0a08", "d9643a", "e4ddcd", "3b2a20", {}],
	["m-locs", "4a2c1d", "14100d", "2f5d7c", "2b2d30", "c8c1b2", {}],
	["f-crop", "4f2f1f", "0e0b09", "e8dfd0", "7a3b52", "2a211c", {}],
	["m-elder", "5f3b27", "b9b4ab", "f0ece1", "6b5b48", "33291f", {}],
	["f-locs", "5c3a24", "1a120c", "4b4f8a", "2a2d33", "d8d2c4", {}],
	["m-stocky", "6f4329", "111111", "a33b2b", "31425a", "e2ddd2", {}],
]
const GANG := [
	["m-fade", "4a2c1d", "0b0b0b", "1d1f22", "2b2d31", "8d1f1f", {}],
	["m-twists", "3b2219", "0b0b0b", "26282b", "39404a", "c0b8a8", {"beard": 0.8}],
	["m-stocky", "5a3522", "0f0d0c", "3a1416", "202226", "15161a", {"beard": 0.6}],
	["m-bald", "6f4329", "111111", "17191c", "3b3f45", "30241c", {}],
	["m-locs", "4a2c1d", "14100d", "4a1a1c", "1f2125", "c8c1b2", {}],
]
const POLICE := ["m-police", "f-police", "m-police2"]

static var all: Array[Folk] = []
static var game: Node

var body: Person
var role := "civ"             # civ, cop, thug, friend
var hp := 100.0
var dead := false
var doing := "walk"
var weapon := "fists"
var path: PackedVector3Array
var i := 0
var goal := Vector3.ZERO
var pay := 0
var nerve := 0.5
var woman := false
var angry := false            # comes after you
var ride: Car                 # the patrol car this officer came in
var talk_to: Folk

var _t := 0.0                 # how long the present doing lasts
var _wait := 0.0
var _slow := 0.0
var _rest := 30.0
var _shot := 1.0
var _burst := 0
var _away := Vector3.ZERO
var _tick := 0
var _dodge := 0.0
var _aside := Vector3.ZERO
var _next := Vector3.ZERO
var _block := Vector3.ZERO
var _then := ""
var _voice := 1.0
var _old_doing := ""
var _pushed := Vector3.ZERO

## Somebody else's looks: a boss, for one.
func wear(p: Person) -> void:
	if body: body.queue_free()
	body = p
	add_child(p)
	woman = p.id.begins_with("f-") or p.id == "abena"
	arm(weapon)

static func look(l: Array) -> Person:
	return Person.make(l[0], Color(l[1]), Color(l[2]), Color(l[3]), Color(l[4]), Color(l[5]), l[6])

static func officer() -> Person:
	return Places.officer()

## The ground, or the floor of the room when this is indoors.
static func _floor(p: Vector3) -> float:
	if game and is_instance_valid(game.room) and p.y > game.room.global_position.y - 60: return game.room.global_position.y + 0.02
	return Town.height(p.x, p.z)

static func spawn(p: Person, r: String, at: Vector3) -> Folk:
	var w := Folk.new()
	w.role = r
	w.body = p
	w.add_child(p)
	w.woman = p.id.begins_with("f-") or p.id == "abena"
	w.nerve = randf()
	w._voice = randf_range(0.9, 1.1)
	w._rest = randf_range(6, 40)
	w._tick = randi() % 8
	w.position = Vector3(at.x, _floor(at), at.z)
	w.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	return w

func _enter_tree() -> void:
	if not all.has(self): all.append(self)

func _exit_tree() -> void:
	all.erase(self)

func side() -> String: return "you" if role == "friend" else role

func eyes() -> Vector3: return global_position + Vector3.UP * 1.55

## x: how far along the shot, or -1. y: 1 when it is the head.
func hit_by(from: Vector3, d: Vector3, far: float) -> Vector2:
	if doing == "down": return Vector2(-1, 0)
	var tall := 1.05 if doing == "cower" else 1.74
	var t := Combat._capsule(from, d, global_position, tall, 0.27)
	if t < 0 or t > far: return Vector2(-1, 0)
	return Vector2(t, 1 if from.y + d.y * t - global_position.y > tall - 0.24 else 0)


# ---------------------------------------------------------------- what happens to them
## level 1: shots or a fight, 2: a death or an explosion
static func alarm(at: Vector3, r: float, level: int, by: Folk = null, yours := true) -> void:
	for w in all:
		if w == by or w.dead or w.doing == "down": continue
		var d := w.global_position.distance_to(at)
		if d > r: continue
		if w.role == "civ" and w.doing in ["walk", "talk", "stay", "go"]:
			w._wait = randf_range(0.08, 0.65) + d * 0.008
			w._then = "cower" if w.nerve < 0.14 else "flee"
			w._away = at
		elif w.role == "civ" and w.doing == "phone" and d < 9:
			w._then = "flee"; w._wait = 0.1; w._away = at
	if by == null or by.role != "cop":
		game.police.crime(at, level, by == null and yours)

func hurt(n: float, push: Vector3, at: Vector3, by_you: bool, fist := false) -> void:
	if dead: return
	hp -= n
	if fist: Sound.at(Sound.one("body-fall", 3), at, -5, 1.5)
	else:
		Sound.at(Sound.one("shot-body", 6), at, 0)
		Fx.blood(at, (push.normalized() + Vector3.UP * 0.1).normalized())
	if fist and hp < 35: Fx.blood(at, push.normalized())
	if by_you: game.police.crime(global_position, 2 if hp <= 0 else 1, true, role == "thug", role == "cop")
	if hp <= 0:
		die(push, at, by_you)
		return
	Sound.at("pain-%s-%d" % (["woman", 1 + randi() % 4] if woman else ["man", 1 + randi() % 6]), eyes(), -2, _voice)
	if push.length() > 3.0:
		knock(push, at)
	elif role == "civ":
		if fist and nerve > 0.55 and by_you: begin_to("fight", 14); angry = true
		else:
			_away = game.me()
			_then = ""
			begin_to("flee", randf_range(7, 12))
	elif role == "thug" or role == "cop":
		if by_you: angry = true
		_slow = 0.35

func knock(push: Vector3, at: Vector3) -> void:
	if doing == "down" or dead: return
	_old_doing = "fight" if angry else "flee"
	_away = global_position - push
	body.fall(push, at)
	begin_to("down", randf_range(1.8, 2.8))
	Sound.at(Sound.one("body-fall", 3), global_position, -3)

func die(push: Vector3, at: Vector3, by_you: bool) -> void:
	dead = true
	doing = "dead"
	_t = 0
	if body.limp: pass
	else: body.fall(push + Vector3(0, 0.3, 0), at)
	Sound.at("death-%s-%d" % (["woman", 1 + randi() % 3] if woman else ["man", 1 + randi() % 4]), eyes(), -2, _voice)
	game.fell(self, by_you)
	alarm(global_position, 30, 2, null if by_you else self)

func say(s: String) -> void:
	game.ui.say([["Passer-by" if role == "civ" else ("Officer" if role == "cop" else "Stranger"), s]], true)

func greet() -> void:
	if role == "cop": say(["Move along, please.", "Keep it under forty in town.", "Everything all right?"][randi() % 3])
	elif doing in ["flee", "cower"]: say("Please, leave me alone!")
	else: say(Places.here()["hello"][randi() % 6])
	if doing == "walk":
		_away = game.me()
		begin_to("talk", 4)
		talk_to = null

func begin_to(d: String, secs := 0.0) -> void:
	doing = d
	_t = secs
	_next = Vector3.ZERO
	body.hands.up = d == "cower" and nerve > 0.07
	if d != "fight" and d != "hunt": body.hands.aiming = false


# ---------------------------------------------------------------- every frame
## Who stands where, by squares of 3 m, and which cars are near, by squares of 24 m: so that nobody has to look at everybody.
static var _sorted := -1
static var _cells := {}
static var _wheels := {}
static func _sort() -> void:
	var f := Engine.get_process_frames()
	if f == _sorted: return
	if f % 3 == 0 or f - _sorted > 3:
		_wheels.clear()
		for c in Car.all:
			var k := Vector2i(floori(c.global_position.x / 24.0), floori(c.global_position.z / 24.0))
			for x in [-1, 0, 1]:
				for z in [-1, 0, 1]: _wheels.get_or_add(k + Vector2i(x, z), []).append(c)
	elif f - _sorted == 1: return            # every other picture is enough for who stands where
	_sorted = f
	_cells.clear()
	_blocks.clear()
	for w in all:
		if w.dead: continue
		var p := w.global_position
		_cells.get_or_add(Vector2i(floori(p.x / 3.0), floori(p.z / 3.0)), []).append(w)
		_blocks.get_or_add(Vector2i(floori(p.x / 24.0), floori(p.z / 24.0)), []).append(w)

static var _blocks := {}
## Everybody within 24 to 48 metres.
static func around(p: Vector3) -> Array:
	_sort()
	var out := []
	var k := Vector2i(floori(p.x / 24.0), floori(p.z / 24.0))
	for x in [-1, 0, 1]:
		for z in [-1, 0, 1]:
			if _blocks.has(k + Vector2i(x, z)): out.append_array(_blocks[k + Vector2i(x, z)])
	return out
static func cars_around(p: Vector3) -> Array:
	_sort()
	return _wheels.get(Vector2i(floori(p.x / 24.0), floori(p.z / 24.0)), [])

static var _planes: Array[Plane] = []
static var _planes_at := -1
## Whether a round thing so big could be in the picture.
static func in_view(p: Vector3, r: float) -> bool:
	for k in range(2, _planes.size()):
		if _planes[k].distance_to(p) > r: return false
	return true

func _seen(cam: Camera3D) -> bool:
	if cam == null: return true
	var f := Engine.get_process_frames()
	if f != _planes_at:
		_planes_at = f
		_planes = cam.get_frustum()
	var p := global_position + Vector3.UP
	for k in range(2, _planes.size()):           # not the near and far ones
		if _planes[k].distance_to(p) > 2.5: return false
	return true

var _owed := 0.0
var _beat := randi() % 64
var _calmly := false

func _process(dt: float) -> void:
	_sort()
	var cam: Camera3D = game.cam
	var far := cam.global_position.distance_to(global_position) if cam else 0.0
	# far away and at ease: moves in fewer, longer steps, which nobody can see from there
	var hidden := far > 9 and not _seen(cam)          # behind you or beyond the edge of the picture
	var easy := (far > 34 or hidden) and not dead and not angry and not body.limp and doing in ["walk", "talk", "stay"] and role in ["civ", "cop"]
	if easy != _calmly:
		_calmly = easy
		body.anim.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL if easy else AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_IDLE
		body.hands.active = not easy
	if easy:
		_owed += dt
		_beat += 1
		if _beat % ((3 if hidden else 2) if far < 60 else (4 if far < 100 else 8)): return
		dt = _owed
		_owed = 0
		if far < 110 and (not hidden or far < 16): body.anim.advance(dt)
	_tick += 1
	body.visible = far < 140
	if body.anim.active != (far < 110): body.anim.active = far < 110
	if dead:
		_t += dt
		if _t > 2.6 and body._sim:
			var h := body.lies_at()
			body.settle()
			Fx.mark(h, 0.12, 0.62)
		if _t > 45 and far > 25 or _t > 120: queue_free()
		return
	if doing == "down":
		_t -= dt
		if _t < 0:
			if body.limp:
				_t = body.get_up(self) + 0.05
				global_position.y = _floor(global_position)
			else: begin_to(_old_doing, 12)
		return
	_cars(dt)
	if doing == "down": return
	if _wait > 0:
		_wait -= dt
		body.hands.look = _away + Vector3.UP * 1.4
		if _wait <= 0 and _then != "":
			begin_to(_then, randf_range(7, 13) if _then == "flee" else randf_range(6, 11))
			_then = ""
			if randf() < 0.3 and doing == "flee": Sound.at("scream-1" if woman else "pain-man-%d" % (1 + randi() % 6), eyes(), -7, _voice)
		body.move_at(0)
		return
	_t -= dt
	match doing:
		"walk": _walk(dt, far)
		"stay", "ride":
			body.play("idle", 0.35)
			body.hands.look = Vector3.INF
			_ground(dt)
		"talk":
			body.play("talk", 0.35, 1.0)
			var to := talk_to.global_position if is_instance_valid(talk_to) else (game.me() as Vector3)
			body.hands.look = to + Vector3.UP * 1.5
			_face(to - global_position, dt, 5)
			if _t < 0: begin_to("walk")
		"go":
			if _to(goal, body.pace["jog"] if _burst > 0 else body.pace["walk"] * 1.1, dt, 0.35): begin_to("stay")
		"flee":
			body.hands.look = Vector3.INF
			var d := global_position - _away
			d.y = 0
			if d.length() < 0.5: d = Vector3(randf() - 0.5, 0, randf() - 0.5)
			_go(d.normalized(), body.pace["run"] * 1.12, dt, true)
			if _t < 0:
				if role == "civ" and nerve > 0.42 and not angry: begin_to("phone", randf_range(4, 6))
				else: _calm()
		"phone":
			body.play("phone", 0.3)
			if _t < 0:
				game.police.reported(_away)
				_calm()
		"cower":
			body.play("cower" if not body.hands.up else "aim", 0.25)
			_face(_away - global_position, dt, 4)
			if _t < 0: begin_to("flee", 5)
		"fight": _fight(dt)
		"hunt": _hunt(dt)

func _calm() -> void:
	angry = false
	if path.size():
		var best := 0
		for k in path.size():
			if path[k].distance_to(global_position) < path[best].distance_to(global_position): best = k
		i = best
		begin_to("walk")
	else: begin_to("stay")

func _walk(dt: float, far: float) -> void:
	if _tick % 11 == 0:
		var m := game.me() as Vector3
		body.hands.look = m + Vector3.UP * 1.5 if m.distance_to(global_position) < 4.5 and nerve > 0.4 else Vector3.INF
		if far < 60 and _rest < 20 and role == "civ":          # stop for a word with somebody
			for w: Folk in _cells.get(Vector2i(floori(global_position.x / 3.0), floori(global_position.z / 3.0)), []):
				if is_instance_valid(w) and w != self and w.role == "civ" and w.doing == "walk" and w._rest < 20 and w.global_position.distance_to(global_position) < 1.5:
					var s := randf_range(6, 14)
					for p: Array in [[self, w], [w, self]]:
						p[0]._rest = randf_range(35, 70)
						p[0].talk_to = p[1]
						p[0].begin_to("talk", s)
					return
	if _slow > 0:
		_slow -= dt
		body.play("phone" if nerve > 0.75 else "idle", 0.35)
		_ground(dt)
		return
	_rest -= dt
	if _rest < 0:
		_rest = randf_range(22, 50)
		_slow = randf_range(2, 7)
	if path.is_empty(): return
	var g := path[i] - global_position
	g.y = 0
	if g.length() < 0.7: i = (i + 1) % path.size()
	_go(g.normalized(), body.pace["walk"] * (0.9 + nerve * 0.15), dt, _tick % 3 == 0)

## Heads for a place by the streets. True when there.
func _to(p: Vector3, s: float, dt: float, near: float) -> bool:
	var d := p - global_position
	d.y = 0
	if d.length() < near:
		body.move_at(0)
		return true
	if _tick % 20 == 0 or _next == Vector3.ZERO: _next = Town.step(global_position, p)
	var n := _next - global_position
	n.y = 0
	if n.length() < 1.0: _next = Vector3.ZERO
	_go(n.normalized(), s, dt, true)
	return false

func _face(d: Vector3, dt: float, quick := 8.0) -> void:
	if Vector2(d.x, d.z).length() > 0.05: rotation.y = lerp_angle(rotation.y, atan2(d.x, d.z), 1.0 - exp(-quick * dt))

func _ground(dt: float) -> void:
	global_position.y = lerpf(global_position.y, _floor(global_position), 1.0 - exp(-14 * dt))

func _go(d: Vector3, s: float, dt: float, walls: bool, turn := true) -> void:
	if _dodge > 0:
		_dodge -= dt
		d = _aside
	elif walls and Town.space:
		if _tick % 3 == 0:
			var a := global_position + Vector3.UP * 0.7
			var h := Town.space.intersect_ray(PhysicsRayQueryParameters3D.create(a, a + d * 0.75, 1))
			_block = h["normal"] if h else Vector3.ZERO
		if _block != Vector3.ZERO and d.dot(_block) < 0:
			var al := d - _block * d.dot(_block)
			d = al.normalized() if al.length() > 0.35 else (_block.cross(Vector3.UP) * (1.0 if randf() > 0.5 else -1.0) + _block * 0.25).normalized()
			_aside = d
			_dodge = 0.45
	for w: Variant in _cells.get(Vector2i(floori(global_position.x / 3.0), floori(global_position.z / 3.0)), []):
		if is_instance_valid(w) and w != self and not w.dead:
			var o: Vector3 = global_position - w.global_position
			if absf(o.x) < 0.6 and absf(o.z) < 0.6 and o.length() < 0.55 and o.length() > 0.01: d = (d + o.normalized() * 0.8).normalized()
	if turn: _face(d, dt, 8)
	global_position += d * s * dt
	if _tick % 5 == 0 and _floor(global_position) < Town.water(global_position.x, global_position.z) + 0.5:     # not into the water
		global_position -= d * s * dt * 6
		_away = global_position + d * 6
	_ground(dt)
	body.move_at(s)

## Keeps out of cars, jumps away from fast ones and is knocked down by those that hit.
func _cars(dt: float) -> void:
	for e: Variant in _wheels.get(Vector2i(floori(global_position.x / 24.0), floori(global_position.z / 24.0)), []):
		if not is_instance_valid(e): continue
		var c := e as Car
		var to := global_position - c.global_position
		if absf(to.x) > 24 or absf(to.z) > 24: continue
		var v := c.linear_velocity if not c.rails else c.global_basis.z * c.speed
		var sp := v.length()
		var l := c.global_transform.affine_inverse() * global_position
		var sz: Vector3 = c.spec["size"]
		var ox := sz.x * 0.5 + 0.28 - absf(l.x)
		var oz := sz.z * 0.5 + 0.28 - absf(l.z)
		if ox > 0 and oz > 0 and absf(l.y) < 1.5:
			if sp > 4.2:
				var yours: bool = c == game.car and game.in_car
				if yours: game.ran_over(self)
				hurt(minf(sp * sp * 0.62, 180), v * 0.75 + Vector3.UP * minf(sp * 0.16, 2.2) + c.global_basis.x * signf(l.x) * 1.2, global_position + Vector3.UP * 0.7, yours)
				if not dead: knock(v * 0.75 + Vector3.UP * 1.5, global_position + Vector3.UP * 0.7)
				return
			var out := c.global_basis.x * signf(l.x) if ox < oz else c.global_basis.z * signf(l.z)
			global_position += out * minf(minf(ox, oz), dt * 5)
		elif sp > 4 and doing in ["walk", "talk", "stay", "go", "phone"] and to.length() < 3 + sp * 0.8 and not c.rails:
			var n := v / sp
			var across := (to - n * to.dot(n))
			across.y = 0
			if to.dot(n) > 0 and across.length() < 2.3:
				_away = global_position - (across.normalized() if across.length() > 0.05 else n.cross(Vector3.UP)) * 4
				begin_to("flee", 1.2)
				nerve = minf(nerve, 0.4)
				return


# ---------------------------------------------------------------- fighting
func arm(w: String) -> void:
	weapon = w
	body.hold("" if w == "fists" else w)

func _fight(dt: float) -> void:
	var me: Vector3 = game.me()
	var d := me - global_position
	d.y = 0
	var l := d.length()
	body.hands.look = me + Vector3.UP * 1.5
	_slow -= dt
	_shot -= dt
	if game.state != "play":
		body.hands.aiming = false
		body.play("idle")
		return
	if role == "civ" and (_t < 0 or l > 20):
		_calm()
		return
	if weapon == "fists":
		body.hands.fist = 1.0
		if body.acting(): 
			_face(d, dt, 10)
			return
		_astray = 0.0 if l < 3 or role != "thug" or game.in_car or _tick % 9 == 0 and Town.clear(eyes(), me + Vector3.UP * 1.2) else _astray + dt
		if _astray > 16 and l < 90:
			_astray = 0.0
			game.come_round(self)
		if l > 1.25 or game.in_car: _to(me, body.pace["jog"] if l > 2.5 else body.pace["walk"], dt, 1.2)
		else:
			_face(d, dt, 12)
			body.play("guard", 0.2)
			if _shot < 0 and _slow <= 0:
				_shot = randf_range(0.7, 1.5)
				body.act(["jab", "cross", "hook"][randi() % 3], 1.1)
				await get_tree().create_timer(0.25, false).timeout
				if not dead and doing == "fight" and game.me().distance_to(global_position) < 1.6 and _slow <= 0: game.hurt(randf_range(5, 9), global_position, true)
		return
	_gun(me, l, dt)

var _astray := 0.0
## Keeps a distance, steps sideways and fires short bursts. False when it cannot see you.
func _gun(me: Vector3, l: float, dt: float) -> bool:
	var chest := me + Vector3.UP * (1.2 if not game.in_car else 0.9)
	if _tick % 9 == 0: _block = Vector3.ZERO
	var sees := l < 55 and Town.clear(eyes(), chest)
	var best := {"pistol": 13.0, "smg": 11.0, "shotgun": 7.0, "rifle": 19.0}[weapon] as float
	var d := (me - global_position).normalized()
	body.hands.aiming = sees and l < best * 2.6
	_astray = 0.0 if sees or role != "thug" else _astray + dt
	if _astray > 16 and l < 90:                       # caught behind a wall: comes at you another way
		_astray = 0.0
		game.come_round(self)
	if not body.hands.aiming:
		_to(me, body.pace["run"], dt, 1.5)
		return sees
	var dir := chest - (global_position + Vector3.UP * 1.45)
	body.hands.pitch = atan2(dir.y, Vector2(dir.x, dir.z).length())
	_face(d, dt, 9)
	if l > best * 1.3: _go(d, body.pace["jog"], dt, true, false)
	elif l < 3.5: _go(-d, body.pace["walk"], dt, true, false)
	elif fmod(_tick * 0.016 + nerve * 9, 5.0) < 1.6: _go(d.cross(Vector3.UP) * (1.0 if nerve > 0.5 else -1.0), body.pace["walk"], dt, true, false)
	else:
		body.play("aim", 0.3)
		_ground(dt)
	if _shot < 0 and _slow <= 0:
		var g: Dictionary = Combat.GUNS[weapon]
		if _burst <= 0: _burst = 3 if g["auto"] else 1
		_burst -= 1
		_shot = g["gap"] * 1.2 if _burst > 0 else randf_range(0.8, 1.7)
		body.hands.kick = g["kick"]
		var from := body.muzzle()
		Combat.fire(from, (chest - from).normalized(), weapon, self, null, 0.028 + l * 0.0011 + (0.03 if game.moving() else 0.0) + (0.045 if game.in_car else 0.0) + (0.02 if role == "cop" else 0.014) * game.mercy())
	return true

## Police: only chase what they can see, else search the last place.
func _hunt(dt: float) -> void:
	var pol: Police = game.police
	_slow -= dt
	_shot -= dt
	if pol.stars == 0:
		arm("fists")
		body.hands.look = Vector3.INF
		if ride and is_instance_valid(ride) and not ride.wrecked and ride.driver == null and ride != game.car:
			if _to(ride.global_transform * Vector3(1.4, 0, 0.2), body.pace["walk"] * 1.2, dt, 0.6): pol.board(self)
		else: _calm()
		return
	var me: Vector3 = game.me()
	var l := me.distance_to(global_position)
	var sees := pol.sees_from(eyes())
	if sees: pol.spot(me)
	if not pol.seen:
		body.hands.aiming = false
		body.hands.look = Vector3.INF
		if goal == Vector3.ZERO or global_position.distance_to(goal) < 2.5: goal = pol.last + Vector3(randf_range(-22, 22), 0, randf_range(-22, 22))
		if goal.distance_to(pol.last) > 34: goal = pol.last
		_to(goal, body.pace["jog"], dt, 1.2)
		return
	body.hands.look = me + Vector3.UP * 1.5
	goal = Vector3.ZERO
	if pol.stars >= 2 and l > 2.2:
		if weapon == "fists": arm("pistol" if pol.stars < 4 else "rifle")
		_gun(me, l, dt)
		return
	if weapon != "fists": arm("fists")
	if l > 1.5: _to(me, body.pace["run"] * 1.1, dt, 1.3)
	else:
		_face(me - global_position, dt, 10)
		body.play("guard", 0.2)
	if l < 2.4: pol.cuff(dt)
