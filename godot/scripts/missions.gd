class_name Missions
## The story: a hundred missions, one after another, told like in the web game. They are kept in data/missions.json.
## do: enter, pickup, drive, reach, take, race, chase, tail, escort, lose, gates, fix, land, rocket, meet, fight, wreck,
##     blow (destroy cars, ships or a convoy), clear (beat everybody who comes after you), waves (hold a place), last (stay alive)

static var ALL: Array = _read()

static func _read() -> Array:
	var l: Array = JSON.parse_string(FileAccess.get_file_as_string("res://data/missions.json"))
	return l.map(func(m: Dictionary) -> Dictionary: return _true(m))

## Three numbers in a row are a place.
static func _true(v: Variant) -> Variant:
	if v is Dictionary:
		for k: String in v: v[k] = _true(v[k])
		return v
	if v is Array:
		if v.size() == 3 and v.all(func(x: Variant) -> bool: return x is float): return Vector3(v[0], v[1], v[2])
		return v.map(func(x: Variant) -> Variant: return _true(x))
	return v

static var _at_corner := {}
## A place at a street corner of the present town, always the same one: number n, so far to so far from where you start.
static func corner(n: int, near: float, far: float) -> Vector3:
	var key := "%s %d %d %d" % [Town.id, n, near, far]
	if _at_corner.has(key): return _at_corner[key]
	var h := Town.home().origin
	var best := Vector3.INF
	var score := INF
	var a := n * 2.399
	for i in Town.grid().get_point_ids():
		if not Town.inner(i): continue
		var c := Town.crossing(i)
		var d := Vector2(c.x - h.x, c.y - h.z)
		if Places.ALL.has(Town.id) and c.x > 420: continue           # the airport is not a corner
		var s := absf(angle_difference(atan2(d.x, d.y), a)) * 60 + maxf(0, near - d.length()) * 1.5 + maxf(0, d.length() - far)
		if s < score:
			score = s
			best = Vector3(c.x, 0, c.y)
	if best == Vector3.INF: best = h
	var out: Vector3 = Town.road_near(best + Vector3(13, 0, 13))[0]
	_at_corner[key] = out
	return out

## Small jobs you can do again and again, in every city.
const SIDE := [
	{"title": "Taxi ride", "about": "Pick somebody up and take them where they want to go.", "pay": 90},
	{"title": "Parcel run", "about": "Three doors, one clock.", "pay": 140},
	{"title": "Street race", "about": "Two others want the same money.", "pay": 220},
	{"title": "Clear the corner", "about": "Four men are bothering the shops.", "pay": 260},
	{"title": "Shake them off", "about": "Somebody wants the police busy for a while.", "pay": 180},
]

static func side(k: int, g: Node) -> Dictionary:
	var j := {"id": "side", "side": k, "title": SIDE[k]["title"], "about": SIDE[k]["about"], "pay": SIDE[k]["pay"], "place": Town.id, "steps": [], "end": [], "rider": "Passenger", "look": Places.look()}
	var a := _corner(g.me(), 90, 260)
	match k:
		0:
			var b := _corner(a, 200, 520)
			j["steps"] = [{"do": "pickup", "sign": "Your passenger", "at": a}, {"do": "drive", "sign": "Take them there", "at": b, "drop": true, "time": 50 + a.distance_to(b) * 0.16, "late": "They got out and walked.", "say": [["Passenger", ["I'm late already. Can you hurry?", "Nice car. Not too fast, please.", "Straight there, no sights."][randi() % 3]]]}]
			j["pay"] = 60 + int(a.distance_to(b) * 0.25)
		1:
			var b := _corner(a, 120, 330)
			var c := _corner(b, 120, 330)
			for p: Vector3 in [a, b, c]: j["steps"].append({"do": "drive", "sign": "Bring the parcel", "at": p, "time": 45 + 0.17 * (g.me() if p == a else (a if p == b else b)).distance_to(p), "late": "The parcel is no good now.", "calm": true})
		2: j["steps"] = [{"do": "enter", "kind": "sports", "sign": "Get in your car"}, {"do": "race", "sign": "Win the race", "way": "10", "rivals": [["sedan", "The grey car"], ["cruiser", "The big car"]], "at_start": {"in": true}}]
		3:
			var l: Array = []
			for i in 4: l.append([a + Vector3(sin(i * 1.6) * 5, 0, cos(i * 1.6) * 5), ["pistol", "fists", "fists", "smg"][i], 80])
			j["steps"] = [{"do": "fight", "sign": "Chase them off", "foes": l}]
			j["arms"] = "pistol"
		4: j["steps"] = [{"do": "lose", "sign": "Get away from the police", "stars": 3, "at_start": {"in": true}}]
	return j

## A road corner between so far and so far away.
static func _corner(from: Vector3, near: float, far: float) -> Vector3:
	var l: Array = []
	for i in Town.grid().get_point_ids():
		if not Town.inner(i): continue
		var c := Town.crossing(i)
		var d := c.distance_to(Vector2(from.x, from.z))
		if d > near and d < far: l.append(c)
	if l.is_empty(): return Town.road_near(from + Vector3(near, 0, 0))[0]
	var c: Vector2 = l[randi() % l.size()]
	return Town.road_near(Vector3(c.x + 14, 0, c.y + 14))[0]
