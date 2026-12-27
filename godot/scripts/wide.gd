class_name Wide
extends Node3D
## The Earth as it is played: the land, every town and great city near you, and what stands beside the highways.
## One town at a time is "here": the drawn world stands round it and its streets are the ones traffic and guides use.

const NEAR := 3000.0
const AWAY := 4300.0

var land: Land
var here: Earth.Town1                   # null out in the open, far from any town
var towns := {}                          # number: Burg
var thorps := {}                        # number: Thorp, the villages round you
var heroes := {}                        # number: {job, node, plan}
var mark: Node3D                         # where you are about to arrive
var held := false                          # nothing changes place while this is on
var _tick := 0.0
var _side := 0.0

func _init() -> void:
	name = "Wide"
	Earth.load_all()

func _ready() -> void:
	land = Land.new()
	add_child(land)
	mark = Node3D.new()
	add_child(mark)

func _exit_tree() -> void:
	for n: int in heroes:
		if heroes[n]["job"] >= 0: WorkerThreadPool.wait_for_task_completion(heroes[n]["job"])
		if heroes[n]["node"] == null and heroes[n].has("got"): heroes[n]["got"].free()
	heroes.clear()

# ---------------------------------------------------------------- where "here" is
func _plan(t: Earth.Town1) -> Dictionary:
	if t == null: return _open_plan()
	if not t.great: return (towns[t.n] as Burg).streets.plan()
	return heroes[t.n]["plan"]

## The streets of a great city with the highways that leave it.
func _join_ways(t: Earth.Town1, p: Dictionary) -> Dictionary:
	p = p.duplicate()
	var nodes: PackedVector2Array = p["nodes"].duplicate()
	var links: Array = p["links"].duplicate()
	for g: Array in t.gates:
		var w := Earth.way(g[1])
		var m := w.x.size()
		var pts := PackedVector2Array()
		var ys := PackedFloat32Array()
		for i in m:
			var k := i if w.a == t.n else m - 1 - i
			pts.append(Vector2(Earth.dx(w.x[k] * 0.1 - t.x), w.z[k] * 0.1 - t.z))
			ys.append(w.y[k] - t.y)
		var a := 0
		for i in nodes.size():
			if nodes[i].distance_squared_to(pts[0]) < nodes[a].distance_squared_to(pts[0]): a = i
		nodes.append(pts[-1])
		links.append({"a": a, "b": nodes.size() - 1, "h": 4.4, "bend": pts.slice(1, -1), "ys": ys, "open": true, "gap_a": 4.0, "gap_b": 6.0, "way": int(g[1])})
	p["nodes"] = nodes
	p["links"] = links
	return p

## Far from any town: only the highways that pass here.
func _open_plan() -> Dictionary:
	var nodes := PackedVector2Array()
	var links: Array = []
	for n: int in Earth.roads_near(Earth.ox, Earth.oz, 9000):
		var w := Earth.way(n)
		var pts := PackedVector2Array()
		var ys := PackedFloat32Array()
		for i in w.x.size() + 1:
			var p := Vector2(Earth.dx(w.x[i] * 0.1 - Earth.ox), w.z[i] * 0.1 - Earth.oz) if i < w.x.size() else Vector2.INF
			if i < w.x.size() and absf(p.x) < 9000 and absf(p.y) < 9000:
				pts.append(p)
				ys.append(w.y[i] - Earth.oy)
			else:
				if pts.size() > 3:
					nodes.append(pts[0]); nodes.append(pts[-1])
					links.append({"a": nodes.size() - 2, "b": nodes.size() - 1, "h": 4.4, "bend": pts.slice(1, -1), "ys": ys, "open": true, "gap_a": 6.0, "gap_b": 6.0, "way": n})
				pts = PackedVector2Array(); ys = PackedFloat32Array()
	var l := Earth.land_at(Earth.ox, Earth.oz)
	return {"id": "open", "nodes": nodes, "links": links, "hull": PackedVector2Array(), "walks": [], "spots": {}, "left": l >= 0 and Styles.drives_left(l), "medians": false,
		"heights": PackedFloat32Array(), "grid": Vector2i.ZERO, "cell": 8.0, "corner": Vector2.ZERO, "sea": -Earth.oy}

## Makes a town (or, without one, an open place) the middle of the drawn world. Returns how far everything has to move.
func settle(t: Earth.Town1, x := 0.0, z := 0.0) -> Vector3:
	var ox := Earth.ox
	var oy := Earth.oy
	var oz := Earth.oz
	here = t
	Earth.ox = t.x if t else Earth.dx(x)
	Earth.oz = t.z if t else z
	Earth.oy = t.y if t else 0.0
	Town.use(_plan(t))
	if t: Town._root = heroes[t.n]["node"] if t.great else towns[t.n]
	Traffic.curves.clear()
	land.settle()
	_home_at()
	for n: int in towns: _put(towns[n], Earth.towns[n])
	for n: int in thorps: _put(thorps[n], thorps[n].t)
	for n: int in heroes:
		if heroes[n]["node"]: _put(heroes[n]["node"], Earth.towns[n])
	for k: Vector2i in _things:
		if is_instance_valid(_things[k]): _things[k].position = Earth.local(_things[k].get_meta("x"), _things[k].get_meta("z"), _things[k].get_meta("y"))
	return Vector3(Earth.dx(ox - Earth.ox), oy - Earth.oy, oz - Earth.oz)

func _put(n: Node3D, t: Earth.Town1) -> void:
	n.position = Earth.local(t.x, t.z, t.y)
	n.reset_physics_interpolation()

## The land round a great city takes over the look of the ground that city brought along.
var _home_n := -1
func _home(n: int) -> void:
	_home_n = n
	for mi: MeshInstance3D in heroes[n]["node"].find_children("*", "MeshInstance3D", true, false):
		if mi.mesh == null or mi.mesh.get_surface_count() == 0: continue
		var m := mi.mesh.surface_get_material(0) as ShaderMaterial
		if m == null or m.resource_name != "land": continue
		var to: ShaderMaterial = land.mats["land"]
		for k: Array in [["home_low", "low"], ["home_wood", "wood"], ["home_tint", "low_tint"], ["home_wood_tint", "wood_tint"], ["home_gain", "gain"], ["home_green", "green"]]:
			var v: Variant = m.get_shader_parameter(k[1])
			if v != null: to.set_shader_parameter(k[0], v)
			elif k[1] == "green": to.set_shader_parameter(k[0], 1.0)
		_home_at()
		return
	print("no ground found in ", Earth.towns[n].id)

func _home_at() -> void:
	var v := Vector3(0, 0, -1)
	if _home_n >= 0 and heroes.has(_home_n):
		var p := Earth.local(Earth.towns[_home_n].x, Earth.towns[_home_n].z, 0)
		v = Vector3(p.x, p.z, 1)
	(land.mats["land"] as ShaderMaterial).set_shader_parameter("home_at", v)

func has(t: Earth.Town1) -> bool:
	if t.great: return heroes.has(t.n) and heroes[t.n]["node"] != null
	return towns.has(t.n) and towns[t.n].made

## A better town to be "here", or [] while nothing has to change. [null] stands for the open.
func better(p: Vector3) -> Array:
	var x := Earth.dx(p.x + Earth.ox)
	var z := p.z + Earth.oz
	var now := _far(here, x, z) if here else 1e9
	var best: Earth.Town1 = null
	var far := now - 300.0
	for t in Earth.towns_near(x, z, NEAR + 700):
		if t == here or not has(t): continue
		var d := _far(t, x, z)
		if d < far:
			far = d
			best = t
	if best: return [best]
	if here and now > 28000 or here == null and Vector2(p.x, p.z).length() > 6500: return [null]
	return []

## How far it is to the edge of a town.
static func _far(t: Earth.Town1, x: float, z: float) -> float:
	var d := Vector2(Earth.dx(x - t.x), z - t.z)
	if t.great: return maxf(0, maxf(maxf(-700 - d.x, d.x - 900), absf(d.y) - 704))
	return maxf(0, d.length() - t.r * 1.2)

# ---------------------------------------------------------------- the net of highways
static var _net: AStar2D

static func apart(a: Earth.Town1, b: Earth.Town1) -> float: return Vector2(Earth.dx(a.x - b.x), a.z - b.z).length()

## The towns on the road from one to another, or nothing when only a flight leads there.
static func road(a: Earth.Town1, b: Earth.Town1) -> PackedInt64Array:
	if _net == null:
		_net = AStar2D.new()
		_net.reserve_space(Earth.towns.size())
		for t in Earth.towns: _net.add_point(t.n, Vector2(t.x, t.z))
		for i in Earth._ri.size() / 8:
			var e := Earth.road_ends(i)
			if e.x != e.y: _net.connect_points(e.x, e.y)
	return _net.get_id_path(a.n, b.n)

static func along(l: PackedInt64Array) -> float:
	var s := 0.0
	for i in l.size() - 1: s += apart(Earth.towns[l[i]], Earth.towns[l[i + 1]])
	return s

static func fare(a: Earth.Town1, b: Earth.Town1) -> int: return 10 + int(along(road(a, b)) / 1000.0 * 2.0)

## The airport that is nearest by road, or as the crow flies.
static func airport(from: Earth.Town1) -> Earth.Town1:
	if from.port: return from
	var l: Array = []
	var r := 20000.0
	while l.is_empty():
		for t in Earth.towns_near(from.x, from.z, r):
			if t.port: l.append([apart(from, t), t])
		r *= 2
	l.sort_custom(func(p: Array, q: Array) -> bool: return p[0] < q[0])
	var best: Earth.Town1 = null
	var far := INF
	for e: Array in l.slice(0, 8):
		var way := road(from, e[1])
		if way.size() > 1 and along(way) < far:
			far = along(way)
			best = e[1]
	return best if best else l[0][1]

# ---------------------------------------------------------------- what is near is built, what is far goes
var _turn := 0
func _process(dt: float) -> void:
	var e := land.eye()
	_turn += 1                             # each place gets its turn every eighth frame
	var i := 0
	for n: int in towns:
		i += 1
		if (i + _turn) % 8 == 0: (towns[n] as Burg).near(e, dt * 8)
	for n: int in thorps:
		i += 1
		if (i + _turn) % 8 == 0: (thorps[n] as Thorp).near(e, dt * 8)
	_tick -= dt
	if _tick > 0: return
	_tick = 0.3
	tend(Earth.dx(e.x + Earth.ox), e.z + Earth.oz)
	_side -= 0.3
	if _side < 0:
		_side = 0.9
		_beside(e)

func tend(x: float, z: float) -> void:
	_villages(x, z)
	for n: int in heroes.keys():
		var h: Dictionary = heroes[n]
		if h["job"] >= 0 and WorkerThreadPool.is_task_completed(h["job"]):
			WorkerThreadPool.wait_for_task_completion(h["job"])
			h["job"] = -1
			if Web.on: _load_it(Earth.towns[n], h)
			h["node"] = h["got"]
			h.erase("got")
			Web.used(Earth.towns[n].id)
			_put(h["node"], Earth.towns[n])
			var wet: MeshInstance3D = h["node"].find_child("Water", true, false)
			if wet and wet.mesh is PlaneMesh:            # up to the edge, where the water of the wide Earth begins
				wet.mesh.size = Vector2(1600.5, 1408.5)
				wet.position.y -= 0.03
			add_child(h["node"])
			_home(n)
			return
		if h["job"] < 0 and Earth.towns[n] != here and _far(Earth.towns[n], x, z) > AWAY:
			if h["node"]: h["node"].queue_free()
			heroes.erase(n)
	for n: int in towns.keys():
		var b: Burg = towns[n]
		if not b.made:
			if b.collect(): return
		elif Earth.towns[n] != here and _far(Earth.towns[n], x, z) > AWAY:
			b.queue_free()
			towns.erase(n)
	var next: Earth.Town1 = null
	var far := NEAR
	for t in Earth.towns_near(x, z, NEAR + 900):
		if t.great and heroes.has(t.n) or towns.has(t.n): continue
		if t.great and not Web.ready(t.id): continue
		var d := _far(t, x, z)
		if d < far:
			far = d
			next = t
	if next: call_in(next)

## Villages: one after the other, the nearest first.
func _villages(x: float, z: float) -> void:
	var busy := false
	for n: int in thorps.keys():
		var b: Thorp = thorps[n]
		var p := Earth.v_at(n)
		var d := Vector2(Earth.dx(p.x - x), p.y - z).length()
		if not b.made:
			if b.collect(): b.boards(self)
			busy = true
		elif d > 1250:
			b.people(Vector3(1e6, 0, 0))
			b.queue_free()
			thorps.erase(n)
		else: b.people(land.eye())
	if busy: return
	var next := -1
	var far := 850.0
	for n in Earth.villages_near(x, z, 850):
		if Earth.v_kind[n] == 0 or thorps.has(n): continue
		var p := Earth.v_at(n)
		var d := Vector2(Earth.dx(p.x - x), p.y - z).length()
		if d < far:
			far = d
			next = n
	if next < 0: return
	var b := Thorp.new()
	thorps[next] = b
	b.start_at(next)
	_put(b, b.t)
	add_child(b)

func call_in(t: Earth.Town1) -> void:
	if t.great:
		if heroes.has(t.n): return
		var h := {"job": -1, "node": null}
		heroes[t.n] = h
		h["job"] = WorkerThreadPool.add_task(_fetch.bind(t, h), false, "city")
	elif not towns.has(t.n):
		for n: int in towns:                    # one after the other
			if not towns[n].made: return
		_raise(t)

func _raise(t: Earth.Town1) -> void:
	var b := Burg.new()
	_put(b, t)
	add_child(b)
	towns[t.n] = b
	b.start(t)

func _fetch(t: Earth.Town1, h: Dictionary) -> void:
	h["file"] = Places.unpack(t.id)
	if not Web.on: _load_it(t, h)               # a browser loads scenes on its main thread only

func _load_it(t: Earth.Town1, h: Dictionary) -> void:
	var file: String = h["file"]
	var town: Node3D = (ResourceLoader.load(file, "", ResourceLoader.CACHE_MODE_REPLACE) as PackedScene).instantiate()
	DirAccess.remove_absolute(file)
	h["plan"] = _join_ways(t, town.get_meta("plan"))
	Glow.windows(town)
	h["got"] = town

## To another town at once, behind a picture or above the clouds. `fine`: also wait for the ground under your feet.
func arrive(t: Earth.Town1, fine := true) -> void:
	if here and here != t:                              # two great cities are never held at the same time
		for n: int in heroes.keys():
			if n == t.n: continue
			while heroes[n]["job"] >= 0 and not WorkerThreadPool.is_task_completed(heroes[n]["job"]): await get_tree().process_frame
			if heroes[n]["job"] >= 0:
				WorkerThreadPool.wait_for_task_completion(heroes[n]["job"])
				if heroes[n].has("got"): heroes[n]["got"].free()
			elif heroes[n]["node"]: heroes[n]["node"].queue_free()
			heroes.erase(n)
		for n: int in towns.keys():
			if n != t.n and _far(Earth.towns[n], t.x, t.z) > AWAY:
				towns[n].queue_free()
				towns.erase(n)
		here = null
	set_process(false)
	await get_tree().process_frame
	if t.great:
		if not heroes.has(t.n): await Web.fetch(t.id)
		call_in(t)
	elif not towns.has(t.n): _raise(t)
	while not has(t):
		await get_tree().process_frame
		if t.great:
			if heroes[t.n]["job"] >= 0 and WorkerThreadPool.is_task_completed(heroes[t.n]["job"]): tend(t.x, t.z)
		else: (towns[t.n] as Burg).collect()
	settle(t)
	var was := land.focus
	var at := Town.home().origin
	mark.position = at + Vector3.UP * 2
	land.focus = mark
	land.look()
	var t0 := Time.get_ticks_msec()
	while fine and Time.get_ticks_msec() - t0 < 15000 and not land.fine_at(at.x, at.z): await get_tree().process_frame
	if is_instance_valid(was): land.focus = was
	set_process(true)


# ---------------------------------------------------------------- beside the highways
## Signs before towns, borders between countries, petrol stations, farms and water towers.
var _things := {}                          # [way, number]: node
static var _along := {}                    # way: places beside it
static var _built := {}                    # what: mesh, solids

static func spots_of(n: int) -> Array:
	if _along.has(n): return _along[n]
	if _along.size() > 90: _along.clear()
	var out: Array = []
	var w := Earth.way(n)
	var m := w.x.size()
	var ta := Earth.towns[w.a]
	var tb := Earth.towns[w.b]
	var run := PackedFloat32Array([0.0])
	for i in range(1, m): run.append(run[-1] + Vector2(Earth.dx((w.x[i] - w.x[i - 1]) * 0.1), (w.z[i] - w.z[i - 1]) * 0.1).length())
	var long := run[-1]
	var left := Styles.drives_left(ta.land)
	var put := func(s: float, side: float, off: float, what: String, more := {}) -> void:
		var i := clampi(run.bsearch(s), 1, m - 1)
		if w.over[i] or w.over[i - 1]: return
		var f := (s - run[i - 1]) / maxf(run[i] - run[i - 1], 0.1)
		var d := Vector2(Earth.dx((w.x[i] - w.x[i - 1]) * 0.1), (w.z[i] - w.z[i - 1]) * 0.1).normalized()
		var x := lerpf(w.x[i - 1] * 0.1, w.x[i - 1] * 0.1 + Earth.dx((w.x[i] - w.x[i - 1]) * 0.1), f) - d.y * side * off
		var z := lerpf(w.z[i - 1] * 0.1, w.z[i] * 0.1, f) + d.x * side * off
		var e := {"x": x, "z": z, "y": lerpf(w.y[i - 1], w.y[i], f), "d": d, "side": side, "what": what}
		e.merge(more)
		out.append(e)
	var r := -1.0 if left else 1.0                 # which side you drive on, seen from a to b
	if long > 260:
		var km := func(t: Earth.Town1) -> String: return "%s\n%d km" % [t.name, maxi(1, roundi(long / 1000))]
		put.call(45.0, -r, 7.2, "sign", {"text": ta.name, "on": -1.0})
		put.call(60.0, r, 7.2, "way", {"text": km.call(tb), "on": 1.0})
		put.call(long - 45.0, r, 7.2, "sign", {"text": tb.name, "on": 1.0})
		put.call(long - 60.0, -r, 7.2, "way", {"text": km.call(ta), "on": -1.0})
	if ta.land != tb.land:
		var was := ta.land
		var from := -3000.0
		for i in m:
			var l := Earth.land_at(w.x[i] * 0.1, w.z[i] * 0.1)
			if l >= 0 and l != was and run[i] > 80 and run[i] < long - 80 and run[i] - from > 1500:              # a road that runs along a border has one post, not ten
				from = run[i]
				put.call(run[i], r, 7.6, "border", {"text": Earth.lands[l][0], "on": 1.0})
				put.call(run[i], -r, 7.6, "border", {"text": Earth.lands[was][0], "on": -1.0})
				was = l
	var rng := RandomNumberGenerator.new()
	rng.seed = n * 7 + 3
	var s := rng.randf_range(500, 1500)
	while s < long - 420:
		var i := clampi(run.bsearch(s), 1, m - 1)
		var life := Earth.life_at(w.x[i] * 0.1, w.z[i] * 0.1)
		var what := "fuel"
		if rng.randf() < 0.55:
			if life in ["farm", "steppe", "med", "woods", "savanna"]: what = ["barn", "silo", "water"][rng.randi() % 3]
			elif life in ["ice", "jungle"]: what = ""
		if what: put.call(s, 1.0 if rng.randf() < 0.5 else -1.0, {"fuel": 9.0, "barn": 26.0, "silo": 24.0, "water": 22.0}[what], what)
		s += rng.randf_range(1500, 3200)
	var close := PackedVector2Array()          # nothing else stands where a village is
	for q in range(0, m, 40):
		for v in Earth.villages_near(w.x[q] * 0.1, w.z[q] * 0.1, 2200):
			if Earth.v_kind[v] == 1 and Earth.v_ref[v] == n: close.append(Earth.v_at(v))
	out = out.filter(func(e: Dictionary) -> bool:
		for c in close:
			if not e.has("on") and Vector2(e["x"], e["z"]).distance_to(c) < 150: return false
		return true)
	_along[n] = out
	return out

func _beside(e: Vector3) -> void:
	var x := Earth.dx(e.x + Earth.ox)
	var z := e.z + Earth.oz
	var near := {}
	if e.y + Earth.oy < 700:
		for n: int in Earth.roads_near(x, z, 800):
			var l := spots_of(n)
			for i in l.size():
				var d := Vector2(Earth.dx(l[i]["x"] - x), l[i]["z"] - z).length()
				var k := Vector2i(n, i)
				if d < 1100: near[k] = true
				if d < 780 and not _things.has(k):
					_things[k] = _make(l[i])
					return                                        # one at a time
	for k: Vector2i in _things.keys():
		if near.has(k): continue
		if is_instance_valid(_things[k]): _things[k].queue_free()
		_things.erase(k)

func _make(e: Dictionary) -> Node3D:
	var d: Vector2 = e["d"]
	var face := Vector2(-d.y, d.x) * -float(e["side"]) if not e.has("on") else -d * float(e["on"])
	var at := Earth.local(e["x"], e["z"], e["y"])
	var n := Node3D.new()
	n.rotation.y = atan2(face.x, face.y)
	var b := Basis(Vector3.UP, n.rotation.y)
	var y := at.y
	if not e.has("on"):                          # only where the ground is level enough for a building
		var h := {"fuel": Vector2(11, 20), "barn": Vector2(7, 17), "silo": Vector2(3, 5), "water": Vector2(4, 8)}[e["what"]] as Vector2
		var lo := 1e9
		var hi := -1e9
		for q: Vector3 in [Vector3(-h.x, 0, 0), Vector3(h.x, 0, 0), Vector3(-h.x, 0, -h.y), Vector3(h.x, 0, -h.y), Vector3(0, 0, -h.y * 0.5)]:
			var p := at + b * q
			var g := land.height(p.x, p.z)
			if land.water(p.x, p.z) > g - 0.5:
				n.free()
				return null
			lo = minf(lo, g)
			hi = maxf(hi, g)
		if hi - lo > 1.7 or absf(hi - at.y) > 1.6: 
			n.free()
			return null
		y = maxf(hi, at.y - 0.3) + 0.04
		_stand(n, e["what"])
	else:
		y = land.height(at.x, at.z)
		_board(n, e)
	n.position = Vector3(at.x, y, at.z)
	add_child(n)
	n.set_meta("x", e["x"]); n.set_meta("z", e["z"]); n.set_meta("y", y + Earth.oy)
	n.reset_physics_interpolation()
	return n

func _stand(n: Node3D, what: String) -> void:
	if not _built.has(what):
		Burg.ready_mats()
		var b := Burg.new()
		b.style = "smalltown"
		Burg.mat("sign", Styles.look(b.style)["signs"])
		var parts := {}
		for h: Dictionary in Burg.kit("common")["houses"]:
			if h["kind"] != what: continue
			for k: String in ["shell", "fine", "signs"]: Burg._join(parts, h[k], Transform3D.IDENTITY)
			_built[what] = [b._mesh(parts), h["solids"], h]
			break
		b.free()
	var mi := MeshInstance3D.new()
	mi.mesh = _built[what][0]
	n.add_child(mi)
	var foot := MeshInstance3D.new()               # it stands on a base that reaches into the slope
	var bm := BoxMesh.new()
	var h: Dictionary = _built[what][2]
	bm.size = Vector3(float(h["w"]) + 1.0, 2.4, float(h["deep"]) + 1.0)
	bm.material = Burg._mats["concrete"]
	foot.mesh = bm
	foot.position = Vector3(0, -1.21, -float(h["deep"]) * 0.5)
	n.add_child(foot)
	var body := StaticBody3D.new()
	n.add_child(body)
	for q: Array in _built[what][1] + [[bm.size, Transform3D(Basis(), foot.position)]]:
		var c := CollisionShape3D.new()
		var s := BoxShape3D.new()
		s.size = q[0]
		c.shape = s
		c.transform = q[1]
		body.add_child(c)

static func _flat(c: Color, metal := 0.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.roughness = 0.5
	m.metallic = metal
	return m

static func _bar(n: Node3D, size: Vector3, at: Vector3, m: Material) -> void:
	var mi := MeshInstance3D.new()
	var b := BoxMesh.new()
	b.size = size
	b.material = m
	mi.mesh = b
	mi.position = at
	mi.visibility_range_end = 420
	n.add_child(mi)

func _board(n: Node3D, e: Dictionary) -> void:
	var border: bool = e["what"] == "border"
	var name_only: bool = e["what"] == "sign"
	var c := Color("0b4f8a") if border else (Color("f3f1e8") if name_only else Color("0b6b47"))
	var size := 120
	var f := Look.title()
	var w := 0.0
	for l: String in String(e["text"]).split("\n"): w = maxf(w, f.get_string_size(l, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x)
	var px := 0.0052 if not border else 0.0064
	w = clampf(w * px + 0.6, 1.8, 6.0)
	var h := 1.0 if name_only else (1.7 if not border else 1.3)
	var grey := _flat(Color("8a9092"), 0.6)
	for x: float in [-w * 0.36, w * 0.36]: _bar(n, Vector3(0.1, 2.1 + h, 0.1), Vector3(x, (2.1 + h) * 0.5 - 0.3, -0.08), grey)
	_bar(n, Vector3(w + 0.12, h + 0.12, 0.05), Vector3(0, 2.0 + h * 0.5, -0.01), _flat(Color("15181d") if name_only else Color.WHITE))
	_bar(n, Vector3(w, h, 0.05), Vector3(0, 2.0 + h * 0.5, 0.01), _flat(c))
	var t := Label3D.new()
	t.text = e["text"]
	t.font = f
	t.font_size = size
	t.pixel_size = minf(px, (w - 0.3) / maxf(1, (w - 0.6) / px))
	t.modulate = Look.INK if name_only else Color.WHITE
	t.outline_size = 0
	t.line_spacing = -18
	t.position = Vector3(0, 2.0 + h * 0.5, 0.045)
	t.visibility_range_end = 260
	t.double_sided = false
	n.add_child(t)
	if border:                                            # a booth and an open barrier
		var pale := _flat(Color("e6e4da"))
		_bar(n, Vector3(2.2, 2.5, 2.2), Vector3(0, 1.25, -9), pale)
		_bar(n, Vector3(2.7, 0.16, 2.7), Vector3(0, 2.58, -9), _flat(Color("0b4f8a")))
		_bar(n, Vector3(2.24, 0.8, 1.6), Vector3(0, 1.7, -9), _flat(Color("26323a"), 0.5))
		_bar(n, Vector3(0.3, 1.1, 0.3), Vector3(-1.7, 0.55, -7.2), _flat(Color("d2b13a")))
		for i in 6: _bar(n, Vector3(0.09, 0.75, 0.09), Vector3(-1.7, 1.3 + i * 0.75, -7.2), _flat(Color("c2272d") if i % 2 == 0 else Color("f1efe8")))

## A small sign on a post at the kerb.
static func post(words: String) -> Node3D:
	var n := Node3D.new()
	_bar(n, Vector3(0.08, 2.5, 0.08), Vector3(0, 1.25, 0), _flat(Color("4a5054"), 0.6))
	for k: float in [1.0, -1.0]:
		var t := Label3D.new()
		t.text = words
		t.font = Look.title()
		t.font_size = 96
		t.pixel_size = 0.0034
		t.outline_size = 0
		t.position = Vector3(0, 2.62, 0.032 * k)
		t.rotation.y = 0.0 if k > 0 else PI
		t.visibility_range_end = 60
		n.add_child(t)
	_bar(n, Vector3(1.0, 0.46, 0.05), Vector3(0, 2.62, 0), _flat(Color("2c6fa8")))
	_bar(n, Vector3(1.08, 0.54, 0.035), Vector3(0, 2.62, 0), _flat(Color.WHITE))
	return n
