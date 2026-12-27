extends RefCounted
## The airport, the same plan in every place: forecourt, hall with the departures desk, apron, runway and tower.

var b: SceneTree
const NAMES := {"accra": "Accra", "london": "London", "paris": "Paris", "newyork": "New York", "rio": "Rio de Janeiro", "cairo": "Cairo", "tokyo": "Tokyo", "sydney": "Sydney"}
const RUN := 655.0
const YELLOW := "f5c518"

func v(x: float, y: float, z: float) -> Vector3: return Vector3(x, y, z)
func col(h: String) -> Color: return b.col(h)

func build() -> void:
	b.xf = Transform3D.IDENTITY
	var K: float = b.KERB
	# apron, taxiways and runway
	var grey := col("b9b6ae")
	for r: Array in [[526.9, 566, -62, 62, "paving", K, "c8c3b8"], [566, 612, -120, 120, "concrete", 0.02, "a7a49b"], [612, 636, -112, -88, "runway", 0.02, "ffffff"], [612, 636, 88, 112, "runway", 0.02, "ffffff"], [RUN - 20, RUN + 20, -470, 470, "runway", 0.03, "ffffff"]]:
		var z: float = r[2]
		while z < r[3]:
			var e: float = minf(z + 30, r[3])
			b.top(r[4], v(r[0], r[5], z), v(r[1], r[5], z), v(r[1], r[5], e), v(r[0], r[5], e), col(r[6]))
			z = e
		b.block_solid(v(r[1] - r[0], 1, r[3] - r[2]), Transform3D(Basis(), v((r[0] + r[1]) * 0.5, r[5] - 0.5, (r[2] + r[3]) * 0.5)))
	b.quad("concrete", v(526.9, -0.4, -62), v(526.9, -0.4, 62), v(526.9, K, 62), v(526.9, K, -62), grey)
	b.finish("Apron", null, 0, false)
	var line := func(p: Vector3, q: Vector3, w: float, c: String, dash := Vector2.ZERO) -> void: b.paint_line(p + Vector3.UP * 0.02, q + Vector3.UP * 0.02, w, c, dash)
	line.call(v(RUN, 0.03, -440), v(RUN, 0.03, 440), 0.9, "e8e6de", Vector2(30, 20))
	for s: float in [-1.0, 1.0]:
		line.call(v(RUN + s * 18.5, 0.03, -465), v(RUN + s * 18.5, 0.03, 465), 0.7, "e8e6de")
		for k in 8: line.call(v(RUN - 14 + k * 4, 0.03, s * 460), v(RUN - 14 + k * 4, 0.03, s * 436), 1.8, "e8e6de")
		for x: float in [-7.0, 7.0]: line.call(v(RUN + x, 0.03, s * 330), v(RUN + x, 0.03, s * 290), 5.0, "e8e6de")
		line.call(v(600, 0.03, s * 100), v(RUN, 0.03, s * 100), 0.25, YELLOW)
	line.call(v(600, 0.03, -108), v(600, 0.03, 108), 0.25, YELLOW)
	for s: float in [-1.0, 1.0]:                          # the way on foot from the gates to the stairs of the planes
		for o: float in [-1.1, 1.1]: line.call(v(566.2, 0.03, s * 8 + o), v(578.6 + o * 0.6, 0.03, s * 63.5 + o), 0.16, "e8e6de")
	for z: float in [-72.0, 0.0, 72.0]: line.call(v(572, 0.03, z), v(600, 0.03, z), 0.25, YELLOW)
	b.finish("AirLines", null, 0, false)
	for s: float in [-1.0, 1.0]:
		for k in 32: b.box("lamp", v(RUN + s * 20.6 - 0.12, -0.1, -465 + k * 30), v(RUN + s * 20.6 + 0.12, 0.35, -464.8 + k * 30), col("fff3cf"), "b")
	b.finish("RunwayLamps", null, 700, false)
	hall()
	tower()
	things()
	for z: float in [-72.0, 72.0]: jet(Transform3D(Basis(Vector3.UP, -PI / 2), v(590, 0.02, z)), -signf(z))
	b.spots["airport"] = v(551, K, 0)
	b.spots["runway"] = RUN
	b.spots["gate_out"] = v(538, K, 0)

func jet(t: Transform3D, side: float) -> void:
	if not ResourceLoader.exists("res://air/jet.scn"): return
	var j: Node3D = (load("res://air/jet.scn") as PackedScene).instantiate()
	j.transform = t
	b.add(b.town, j)
	b.block_solid(v(5.7, 4.6, 34), t * Transform3D(Basis(), v(0, 5.2, 0)))
	b.block_solid(v(32, 0.8, 5), t * Transform3D(Basis(), v(0, 3.6, -1)))
	for p: Vector3 in [v(0, 0, 12), v(-3, 0, -2), v(3, 0, -2)]: b.post(t * p, 0.7, 3)
	# stairs up to the front door, on the side of the hall
	b.xf = t
	var n := 12
	for i in n:
		var top := 3.36 * (i + 1) / n
		var near := 3.75 + (n - 2 - i) * 0.3 if i < n - 1 else 2.3        # the last one is a landing
		var far := 3.75 + (n - 1 - i) * 0.3
		b.box("metal", v(minf(side * near, side * far), 0.0, 10.4), v(maxf(side * near, side * far), top, 11.8), col("c9cdcc"), "b")
		b.block_solid(v(far - near, top, 1.4), t * Transform3D(Basis(), v(side * (near + far) * 0.5, top * 0.5, 11.1)))
	for z: float in [10.36, 11.84]:
		b.rod("metal", v(side * 7.05, 1.15, z), v(side * 3.75, 4.4, z), 0.04, col("f5c518"))
		b.rod("metal", v(side * 3.75, 4.4, z), v(side * 2.95, 4.4, z), 0.04, col("f5c518"))
		for i in 5: b.rod("metal", v(side * (7.05 - i * 0.825), 0.12 + i * 0.8, z), v(side * (7.05 - i * 0.825), 1.15 + i * 0.812, z), 0.03, col("d8d6ce"))
		b.rod("metal", v(side * 7.05, 0.1, z), v(side * 3.75, 3.3, z), 0.09, col("2f5f8c"))
	var skin := [[3.4, 2.43], [3.8, 2.65], [4.2, 2.8], [4.6, 2.88], [5.0, 2.91], [5.3, 2.89]]      # how wide the plane is there
	for i in skin.size() - 1:
		for e: Array in [[10.5, 11.7, 0.03, "8f9a9d"], [10.6, 11.6, 0.045, "17232a"]]:
			var x0: float = side * (skin[i][1] + e[2]); var x1: float = side * (skin[i + 1][1] + e[2])
			var a := v(x0, skin[i][0], e[0]); var c := v(x0, skin[i][0], e[1])
			var d := v(x1, skin[i + 1][0], e[1]); var f := v(x1, skin[i + 1][0], e[0])
			if side < 0: b.quad("paint", a, c, d, f, col(e[3]))
			else: b.quad("paint", c, a, f, d, col(e[3]))
	b.xf = Transform3D.IDENTITY
	b.finish("Stairs%d" % int(t.origin.z), null, 260)

func text(s: String, at: Vector3, yaw: float, size: float, c: String, far := 300.0) -> void:
	var l := Label3D.new()
	l.text = s
	l.font = load("res://ui/sofia.ttf") if ResourceLoader.exists("res://ui/sofia.ttf") else null
	l.font_size = 96
	l.outline_size = 0
	l.pixel_size = size / 96.0
	l.modulate = Color(c)
	l.shaded = false
	l.double_sided = false
	l.visibility_range_end = far
	l.transform = Transform3D(Basis(Vector3.UP, yaw), at)
	b.add(b.town, l)

func hall() -> void:
	var K: float = b.KERB
	var white := col("eceae3")
	var steel := col("5c666b")
	var W := 534.0
	var E := 562.0
	var H := 9.0
	var half := 46.0
	var green: Array[Transform3D] = []
	# floor
	b.top("tile", v(W, K + 0.01, -half), v(E, K + 0.01, -half), v(E, K + 0.01, half), v(W, K + 0.01, half), col("cfccc4"))
	# roof: a wave, higher towards the town, with a deep canopy over the pavement
	var n := 12
	var ry := func(u: float) -> float: return H + 3.4 * sin(u * PI * 0.8 + 0.35) - 0.4
	for i in n:
		var u0 := float(i) / n
		var u1 := float(i + 1) / n
		var x0 := lerpf(W - 6.5, E + 3, u0)
		var x1 := lerpf(W - 6.5, E + 3, u1)
		var y0: float = ry.call(u0)
		var y1: float = ry.call(u1)
		b.quad("paint", v(x0, y0, half + 2), v(x1, y1, half + 2), v(x1, y1, -half - 2), v(x0, y0, -half - 2), white)
		b.quad("paint", v(x0, y0 - 0.5, -half - 2), v(x1, y1 - 0.5, -half - 2), v(x1, y1 - 0.5, half + 2), v(x0, y0 - 0.5, half + 2), b.shade(col("b08a5c"), 0.9))
		for s: float in [-1.0, 1.0]:
			var z := s * (half + 2)
			if s > 0: b.quad("paint", v(x0, y0 - 0.5, z), v(x1, y1 - 0.5, z), v(x1, y1, z), v(x0, y0, z), steel)
			else: b.quad("paint", v(x1, y1 - 0.5, z), v(x0, y0 - 0.5, z), v(x0, y0, z), v(x1, y1, z), steel)
		b.shade_boxes.append([v(x0, minf(y0, y1) - 0.4, -half - 2), v(x1, minf(y0, y1) - 0.1, half + 2), Transform3D.IDENTITY])
	for e: Array in [[W - 6.5, ry.call(0.0), -1], [E + 3, ry.call(1.0), 1]]:
		if e[2] < 0: b.quad("paint", v(e[0], e[1] - 0.5, -half - 2), v(e[0], e[1] - 0.5, half + 2), v(e[0], e[1], half + 2), v(e[0], e[1], -half - 2), steel)
		else: b.quad("paint", v(e[0], e[1] - 0.5, half + 2), v(e[0], e[1] - 0.5, -half - 2), v(e[0], e[1], -half - 2), v(e[0], e[1], half + 2), steel)
	# end walls
	for s: float in [-1.0, 1.0]:
		b.box("paint", v(W, K, s * half - 0.2), v(E, H + 2.2, s * half + 0.2), white, "b")
		b.block_solid(v(E - W, H, 0.5), Transform3D(Basis(), v((W + E) * 0.5, H * 0.5, s * half)))
	b.finish("Hall", null, 0, false)
	# glass fronts with posts; doors stand open in the middle of the town side
	for side: Array in [[W, true], [E, false]]:
		var x: float = side[0]
		var z := -half
		while z < half - 0.1:
			var door: bool = absf(z + 2.0) < 4.5 if side[1] else absf(absf(z + 2.0) - 8.0) < 0.1      # to the town, and out to the planes
			var y0 := 2.9 if door else K
			var top: float = ry.call((x - W + 6.5) / (E - W + 9.5)) - 0.5
			var tint := Color(0.42, 0.55, 0.6, 0.28)
			b.quad("pane", v(x, y0, z), v(x, y0, z + 4), v(x, top, z + 4), v(x, top, z), tint)
			b.quad("pane", v(x, y0, z + 4), v(x, y0, z), v(x, top, z), v(x, top, z + 4), tint)
			b.box("paint", v(x - 0.12, K, z - 0.1), v(x + 0.12, top, z + 0.1), steel, "bt")
			for y: float in [2.9, 6.0]: b.box("paint", v(x - 0.08, y, z), v(x + 0.08, y + 0.12, z + 4), steel, "kf")
			if not door: b.block_solid(v(0.3, H, 4), Transform3D(Basis(), v(x, H * 0.5, z + 2)))
			z += 4
	for z: float in [-36.0, -20.0, 20.0, 36.0]:          # canopy posts
		b.rod("metal", v(W - 5, K, z), v(W - 3, H, z - 3), 0.14, col("d8d6ce"))
		b.rod("metal", v(W - 5, K, z), v(W - 3, H, z + 3), 0.14, col("d8d6ce"))
		b.post(v(W - 5, K, z), 0.2, 3)
	b.finish("HallGlass", null, 420, false)
	# inside: desks, seats, plants, belts
	for s: float in [-1.0, 1.0]:
		for k in 6:
			var z := s * (13.0 + k * 4.6)
			b.box("paint", v(556, K, z - 1.7), v(557.2, K + 1.1, z + 1.7), col("f2efe6"), "b")
			b.box("paint", v(555.95, K + 0.35, z - 1.7), v(556.0, K + 0.75, z + 1.7), col("1c4e80"), "")
			b.box("plastic", v(556.5, K + 1.1, z - 0.4), v(556.6, K + 1.5, z + 0.4), col("16181a"), "b")
			b.box("lamp", v(557.8, K + 2.7, z - 1.4), v(557.85, K + 3.3, z + 1.4), col(YELLOW), "")
			b.block_solid(v(1.4, 1.2, 3.4), Transform3D(Basis(), v(556.6, 0.7, z)))
		for r in 3:
			for k in 7:
				var z := s * (12.0 + k * 0.72 + r * 9)
				b.box("paint", v(542, K + 0.42, z - 0.3), v(542.6, K + 0.5, z + 0.3), col("23262a"), "")
				b.box("paint", v(542.6, K + 0.5, z - 0.3), v(542.68, K + 1.05, z + 0.3), col("23262a"), "")
			var zc := s * (12.0 + 3 * 0.72 + r * 9)
			b.box("metal", v(542.2, K + 0.3, zc - 2.5), v(542.4, K + 0.42, zc + 2.5), col("b9bcbc"), "")
			for e: float in [-1.8, 1.8]: b.box("metal", v(542.1, K, zc + e), v(542.5, K + 0.3, zc + e + 0.08), col("b9bcbc"), "b")
			b.block_solid(v(0.8, 0.9, 5.1), Transform3D(Basis(), v(542.35, 0.6, zc)))
		for z: float in [9.0, 38.0]:
			b.turned("concrete", v(538, K, s * z), [[0, 0.45], [0.6, 0.6], [0.62, 0.5], [0.55, 0.0]], col("d8d2c4"), 14)
			green.append(Transform3D(Basis().scaled(Vector3.ONE * 0.42), v(538, K + 0.5, s * z)))
			b.post(v(538, K, s * z), 0.6, 1.2)
	# the departures board and desk straight ahead
	b.box("plastic", v(558.4, K + 3.0, -6.2), v(558.7, K + 6.4, 6.2), col("101214"), "")
	b.box("lamp", v(558.35, K + 6.4, -6.2), v(558.7, K + 7.3, 6.2), col(YELLOW), "")
	b.box("paint", v(555, K, -3.2), v(556, K + 1.12, 3.2), col("1b1e21"), "b")
	b.box("lamp", v(554.95, K + 0.72, -3.2), v(555.0, K + 0.92, 3.2), col(YELLOW), "")
	b.block_solid(v(1.2, 1.2, 6.4), Transform3D(Basis(), v(555.5, 0.7, 0)))
	for z: float in [-14.0, 14.0]: b.box("lamp", v(544, K + 4.4, z - 3), v(544.15, K + 5.4, z + 3), col(YELLOW), "")
	b.finish("HallInside", null, 150, false)
	b.many("HallPlants", b.wild.tree("round"), green, 150)
	text("Departures", v(558.3, K + 6.86, 0), -PI / 2, 0.75, "17191b", 120)
	var here: String = NAMES.get(b.id, "")
	var k := 0
	for p: String in NAMES:
		if p == b.id: continue
		text(NAMES[p], v(558.33, K + 5.95 - k * 0.41, -3.2 - NAMES[p].length() * 0.0), -PI / 2, 0.34, YELLOW, 60)
		text("Boarding" if k % 3 == 0 else "On time", v(558.33, K + 5.95 - k * 0.41, 3.8), -PI / 2, 0.34, "e9e6da", 60)
		k += 1
	for z: float in [-14.0, 14.0]: text("Check in" if z < 0 else "Gates", v(543.94, K + 4.9, z), -PI / 2, 0.7, "17191b", 120)
	text(here + " Airport" if here != "" else "Airport", v(W - 6.62, ry.call(0.0) + 0.95, 0), -PI / 2, 2.4, "ffffff", 700)

func tower() -> void:
	var w := col("e6e2d8")
	var at := v(596, 0, -190)
	b.block_solid(v(60, 1, 40), Transform3D(Basis(), at + v(0, -0.45, 0)))
	b.turned("concrete", at, [[0, 5.0], [4, 4.2], [30, 3.0], [32, 3.2], [35, 6.2], [36, 6.4]], w, 20)
	b.turned("glass", at, [[36, 6.0], [39.4, 7.0]], col("22343c"), 20)
	b.turned("concrete", at, [[39.4, 7.5], [40.4, 7.3], [40.8, 0.0]], w, 20)
	b.rod("metal", at + v(0, 40, 0), at + v(0, 48, 0), 0.1, col("c23b2e"))
	b.shade_boxes.append([at + v(-3, 0, -3), at + v(3, 36, 3), Transform3D.IDENTITY])
	b.shade_boxes.append([at + v(-5, 35, -5), at + v(5, 40, 5), Transform3D.IDENTITY])
	b.block_solid(v(7, 40, 7), Transform3D(Basis(), at + v(0, 20, 0)))
	# hangars
	for k in 2:
		var z := 170.0 + k * 46
		b.quad("concrete", v(574, 0.03, z + 20.4), v(620, 0.03, z + 20.4), v(620, 0.03, z - 20.4), v(574, 0.03, z - 20.4), col("a7a49b"))
		var ring := func(a: float) -> Vector3: return v(0, sin(a) * 15, cos(a) * 20)
		for i in 12:
			var p: Vector3 = ring.call(PI * i / 12)
			var q: Vector3 = ring.call(PI * (i + 1) / 12)
			var o := v(575, 0, z)
			var c: Color = b.shade(col("a9b3b5"), 0.85 + 0.15 * (i % 2))
			b.quad("metal", o + p + v(36, 0, 0), o + p, o + q, o + q + v(36, 0, 0), c)
			b.quad("metal", o + p, o + p + v(36, 0, 0), o + q + v(36, 0, 0), o + q, b.shade(c, 0.4))
			b.quad("metal", o + p, o + v(0, 0, 0), o + v(0, 0.01, 0), o + q, b.shade(c, 0.7))
		b.block_solid(v(0.6, 14, 38), Transform3D(Basis(), v(575, 7, z)))          # open towards the runway
		b.block_solid(v(36, 1, 26), Transform3D(Basis(), v(593, 14.2, z)))
		for s: float in [-1.0, 1.0]:
			for i in 4: b.block_solid(v(36, 3.4, 0.5), Transform3D(Basis(), v(593, 1.5 + i * 3, z + s * cos(asin(minf(1, (1.5 + i * 3) / 15.0))) * 20)))
		b.shade_boxes.append([v(575, 0, z - 15), v(611, 12, z + 15), Transform3D.IDENTITY])
	b.finish("Tower", null, 0, false)
	b.finish_shadows()

func things() -> void:
	# baggage carts, cones and a windsock
	for k in 5:
		var p := v(570.5, 0.02, 22 + k * 3.4)
		b.box("metal", p + v(-0.8, 0.45, -1.3), p + v(0.8, 0.6, 1.3), col("2f5f8c"), "")
		b.box("paint", p + v(-0.8, 1.75, -1.3), p + v(0.8, 1.82, 1.3), col("2f5f8c"), "")
		for e: Vector3 in [v(-0.76, 0, -1.26), v(0.76, 0, -1.26), v(-0.76, 0, 1.26), v(0.76, 0, 1.26)]:
			b.rod("metal", p + e + v(0, 0.3, 0), p + e + v(0, 1.8, 0), 0.03, col("d8d6ce"))
			b.turned("plastic", p + e, [[0, 0.1], [0.2, 0.24], [0.42, 0.1]], col("17191b"), 8)
		for i in 5: b.box("plastic", p + v(-0.7 + (i % 3) * 0.48, 0.6 + (i / 3) * 0.35, -1.1 + (i % 2) * 1.0), p + v(-0.28 + (i % 3) * 0.48, 0.93 + (i / 3) * 0.35, -0.2 + (i % 2) * 1.0), col(["1b1e21", "7a1f2b", "123a6b", "5c4433", "8a5a2c"][i]), "b")
		b.block_solid(v(1.7, 1.8, 2.7), Transform3D(Basis(), p + v(0, 0.9, 0)))
	b.finish("Baggage", null, 220)
	b.rod("metal", v(625, 0, 60), v(625, 6, 60), 0.07, col("d8d6ce"))
	for k in 5: b.rod("paint", v(625, 6, 60 + k * 0.6), v(625, 6 - k * 0.1, 60.6 + k * 0.6), 0.42 - k * 0.05, col("e2711d" if k % 2 == 0 else "f4f1e8"))
	b.finish("Windsock", null, 300)
