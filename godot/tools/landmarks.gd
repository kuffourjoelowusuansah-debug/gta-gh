extends RefCounted
## The famous sights: what every city is known by.

var b: SceneTree

func v(x: float, y: float, z: float) -> Vector3: return Vector3(x, y, z)
func col(h: String) -> Color: return b.col(h)
func shade(c: Color, k: float) -> Color: return b.shade(c, k)
func at(x: float, y: float, z: float, yaw := 0.0, s := 1.0) -> void: b.xf = Transform3D(Basis(Vector3.UP, yaw).scaled(Vector3.ONE * s), v(x, y, z))

## Ground that has to lie level: [middle, height, how far].
func level() -> Array:
	return {"accra": [[Vector2(196, 34), 0.0, 34.0]],
		"paris": [[Vector2(-178, 110), 0.0, 44.0], [Vector2(-245, 160), 0.0, 76.0]],
		"cairo": [[Vector2(-310, -62), 0.0, 84.0], [Vector2(-372, 34), 0.0, 62.0], [Vector2(-318, 72), 0.0, 36.0], [Vector2(-226, -60), 0.0, 30.0]],
		"newyork": [], "tokyo": [], "rio": [], "sydney": [], "london": []}[b.id]

func sight(name: String, p: Vector3, r: float) -> void:
	if not b.spots.has("sights"): b.spots["sights"] = []
	b.spots["sights"].append([name, p, r])

func build() -> void:
	call("_" + b.id)
	b.xf = Transform3D.IDENTITY
	b.finish_shadows()

func done(n: String, far := 0.0) -> void:
	b.finish(n, null, far, false)
	b.xf = Transform3D.IDENTITY

## A square instead of houses.
func square(kind: String, sides: Array, middle: Vector2) -> void:
	var K: float = b.KERB
	if kind in ["park", "parliament", "shrine", "tower"]:
		b.fan("grass" if kind != "shrine" else "pavers", b.inside_of(sides, 4.4), K + 0.03, col("9fb070") if kind != "shrine" else col("d8d2c4"))
		b.make_hard_from(["grass", "pavers"], "Lawn")
		b.finish("Lawn", null, 0, false)
	var poly: PackedVector2Array = b.inside_of(sides, 7.0)
	match kind:
		"park": park(poly, middle)
		"parliament": parliament(middle)
		"arch": arch(middle)
		"empire": empire(sides, middle)
		"mosque": mosque(middle)
		"shrine": shrine(middle, poly)
		"tower": tokyo_tower(middle)

func park(poly: PackedVector2Array, m: Vector2) -> void:
	var K: float = b.KERB
	var r := RandomNumberGenerator.new()
	r.seed = 3
	var c := col("c9b896")
	# paths from the corners to a fountain in the middle
	for i in poly.size():
		var p := poly[i]
		var o := (m - p).normalized().orthogonal() * 1.3
		b.top("concrete", b.at3(p - o, K + 0.05), b.at3(m - o, K + 0.05), b.at3(m + o, K + 0.05), b.at3(p + o, K + 0.05), c)
	b.turned("concrete", b.at3(m, K), [[0.06, 0], [0.061, 7.0], [0.0, 7.05]], c, 28)
	b.turned("concrete", b.at3(m, K), [[0, 7.0], [0.06, 7.0], [0.061, 3.7]], c, 28)
	b.turned("stone", b.at3(m, K), [[0, 3.8], [0.55, 3.7], [0.6, 3.9], [0.66, 3.9], [0.67, 3.4], [0.3, 3.35]], col("d3cbb9"), 28)
	b.turned("glass", b.at3(m, K), [[0.45, 3.4], [0.451, 0.0]], col("3f6f74"), 28)
	b.turned("stone", b.at3(m, K), [[0, 0.7], [0.8, 0.4], [1.4, 0.35], [1.5, 1.5], [1.65, 1.6], [1.66, 1.3], [1.55, 0.3], [2.3, 0.22], [2.4, 0.7], [2.5, 0.72], [2.51, 0.0]], col("d3cbb9"), 20)
	b.post(b.at3(m, K), 3.8, 1.0)
	for k in 26:
		var p := m + Vector2.from_angle(r.randf() * TAU) * r.randf_range(9.5, 60)
		if not Geometry2D.is_point_in_polygon(p, poly): continue
		var clear := true
		for q in poly: clear = clear and Geometry2D.get_closest_point_to_segment(p, q, m).distance_to(p) > 2.6
		if not clear: continue
		b.trees.append(Transform3D(Basis(Vector3.UP, r.randf() * TAU).scaled(Vector3.ONE * r.randf_range(0.9, 1.4)), b.at3(p, K)))
		b.post(b.at3(p, K), 0.3, 4)
	b.xf = Transform3D.IDENTITY
	b.finish("Fountain", null, 260, false)
	sight({"london": "Hyde Park", "newyork": "Central Park", "rio": "Copacabana square", "sydney": "Botanic Garden"}[b.id], b.at3(m, K), 14)

func gothic(w: float, h: float, bays: int, c: Color, base := 0.0) -> void:          # one bay-windowed wall facing +z, x -w/2..w/2
	var bw := w / bays
	b.quad("stone", v(-w * 0.5, base, 0), v(w * 0.5, base, 0), v(w * 0.5, h, 0), v(-w * 0.5, h, 0), shade(c, 0.88), c)
	for i in bays:
		var x := -w * 0.5 + (i + 0.5) * bw
		b.box("stone", v(x - bw * 0.5 - 0.25, base, 0), v(x - bw * 0.5 + 0.25, h + 0.6, 0.5), shade(c, 1.05), "kb")
		b.turned("stone", v(x - bw * 0.5, h + 0.6, 0.25), [[0, 0.3], [1.5, 0.0]], c, 4)
		var y := base + 1.2
		while y + 3.4 < h:
			for s: float in [-0.5, 0.5]:
				var cx := x + s * bw * 0.36
				b.quad("glass", v(cx - bw * 0.13, y, 0.03), v(cx + bw * 0.13, y, 0.03), v(cx + bw * 0.13, y + 2.4, 0.03), v(cx - bw * 0.13, y + 2.4, 0.03), col("1b2529"))
				b.quad("glass", v(cx - bw * 0.13, y + 2.4, 0.03), v(cx + bw * 0.13, y + 2.4, 0.03), v(cx, y + 2.95, 0.03), v(cx, y + 2.95, 0.03), col("1b2529"))
			b.box("stone", v(x - bw * 0.5, y + 3.2, 0), v(x + bw * 0.5, y + 3.45, 0.22), shade(c, 1.05), "k")
			y += 4.4

func gothic_block(w: float, d: float, h: float, c: Color, roof := true) -> void:
	var here: Transform3D = b.xf
	for s in 4:
		var l := w if s % 2 == 0 else d
		b.xf = here * Transform3D(Basis(Vector3.UP, s * PI / 2), Basis(Vector3.UP, s * PI / 2) * v(0, 0, (d if s % 2 == 0 else w) * 0.5))
		gothic(l, h, maxi(2, int(l / 3.4)), c)
	b.xf = here
	if roof:
		var y := h
		var t := h + d * 0.42
		b.quad("slate", v(-w * 0.5, y, d * 0.5), v(w * 0.5, y, d * 0.5), v(w * 0.5, t, 0), v(-w * 0.5, t, 0), col("5a6268"))
		b.quad("slate", v(w * 0.5, y, -d * 0.5), v(-w * 0.5, y, -d * 0.5), v(-w * 0.5, t, 0), v(w * 0.5, t, 0), col("5a6268"))
		b.quad("stone", v(w * 0.5, y, d * 0.5), v(w * 0.5, y, -d * 0.5), v(w * 0.5, t, 0), v(w * 0.5, t, 0), c)
		b.quad("stone", v(-w * 0.5, y, -d * 0.5), v(-w * 0.5, y, d * 0.5), v(-w * 0.5, t, 0), v(-w * 0.5, t, 0), c)
	else: b.quad("concrete", v(-w * 0.5, h, d * 0.5), v(w * 0.5, h, d * 0.5), v(w * 0.5, h, -d * 0.5), v(-w * 0.5, h, -d * 0.5), shade(c, 0.7))
	b.block_solid(v(w, h, d), here * Transform3D(Basis(), v(0, h * 0.5, 0)), w > 12)
	b.shade_boxes.append([v(-w * 0.5, 0, -d * 0.5), v(w * 0.5, h, d * 0.5), here])

func parliament(m: Vector2) -> void:
	var K: float = b.KERB
	var c := col("c9ad78")
	# the long palace along the river, its two towers, and the clock
	at(m.x - 12, K, m.y + 4, PI / 2)
	gothic_block(58, 15, 19, c)
	for x: float in [-29.0, -10.0, 10.0, 29.0]:
		at(m.x - 12, K, m.y + 4 - x)
		if absf(x) > 20 : gothic_block(9, 17.5, 25, c)
		else: gothic_block(7, 16.5, 23, c)
		for e: Vector2 in [Vector2(-1, -1), Vector2(1, -1), Vector2(1, 1), Vector2(-1, 1)]: b.turned("stone", v(e.x * 4, 23, e.y * 8), [[0, 0.8], [5, 0.7], [8, 0.0]], c, 6)
	at(m.x - 6, K, m.y + 27)                         # Victoria Tower
	gothic_block(14, 14, 62, c, false)
	for e: Vector2 in [Vector2(-1, -1), Vector2(1, -1), Vector2(1, 1), Vector2(-1, 1)]: b.turned("stone", v(e.x * 6.7, 0, e.y * 6.7), [[0, 1.3], [66, 1.2], [67, 1.5], [75, 0.0]], c, 8)
	b.rod("metal", v(0, 62, 0), v(0, 84, 0), 0.15, col("2a2e30"))
	at(m.x - 2, K, m.y - 32)                       # the clock tower
	var here: Transform3D = b.xf
	gothic_block(9.4, 9.4, 52, c, false)
	for s in 4:
		b.xf = here * Transform3D(Basis(Vector3.UP, s * PI / 2), Vector3.ZERO)
		b.box("stone", v(-5.6, 52, -5.6), v(5.6, 64, 5.6), shade(c, 1.05), "krl")
		b.turned_disc("lamp", v(0, 58, 5.68), 4.1, col("20242a"))
		b.turned_disc("lamp", v(0, 58, 5.72), 3.7, col("f3ecd2"))
		for k in 12:
			var a := TAU * k / 12
			b.quad("lamp", v(sin(a) * 3.0 - 0.12, 58 + cos(a) * 3.0 - 0.3, 5.75), v(sin(a) * 3.0 + 0.12, 58 + cos(a) * 3.0 - 0.3, 5.75), v(sin(a) * 3.0 + 0.12, 58 + cos(a) * 3.0 + 0.3, 5.75), v(sin(a) * 3.0 - 0.12, 58 + cos(a) * 3.0 + 0.3, 5.75), col("20242a"))
		b.rod("lamp", v(0, 58, 5.8), v(1.5, 59.3, 5.8), 0.16, col("16181a"))
		b.rod("lamp", v(0, 58, 5.8), v(-0.6, 61.2, 5.8), 0.11, col("16181a"))
		for k in 5: b.quad("glass", v(-4.4 + k * 1.85, 65.2, 5.0), v(-3.2 + k * 1.85, 65.2, 5.0), v(-3.2 + k * 1.85, 69.0, 5.0), v(-4.4 + k * 1.85, 69.0, 5.0), col("22282a"))
		b.quad("slate", v(-5.9, 64, 5.9), v(5.9, 64, 5.9), v(4.8, 65, 4.8), v(-4.8, 65, 4.8), col("4d5560"))
		b.quad("stone", v(-4.9, 65, 4.9), v(4.9, 65, 4.9), v(4.9, 70, 4.9), v(-4.9, 70, 4.9), c)
		b.quad("slate", v(-5.6, 70, 5.6), v(5.6, 70, 5.6), v(2.2, 79, 2.2), v(-2.2, 79, 2.2), col("4d5560"))
		b.quad("paint", v(-2.2, 79, 2.2), v(2.2, 79, 2.2), v(2.2, 81.5, 2.2), v(-2.2, 81.5, 2.2), col("c9a24a"))
		b.quad("slate", v(-2.6, 81.5, 2.6), v(2.6, 81.5, 2.6), v(0, 94, 0), v(0, 94, 0), col("4d5560"))
	b.xf = here
	b.rod("metal", v(0, 93, 0), v(0, 97, 0), 0.12, col("d6b45c"))
	b.shade_boxes.append([v(-5, 52, -5), v(5, 78, 5), here])
	b.xf = Transform3D.IDENTITY
	b.finish("Parliament", null, 0, false)
	sight("Big Ben", v(m.x + 10, K, m.y - 22), 14)

func arch(m: Vector2) -> void:
	var K: float = b.KERB
	var c := col("e0d2b4")
	b.turned("pavers", v(m.x, K, m.y), [[0.03, 0], [0.031, 24]], col("cfc6b4"), 40)
	at(m.x, K, m.y, PI / 2)
	var here: Transform3D = b.xf
	# four legs 13 deep, a great vault along z, a smaller one across
	for sx: float in [-1.0, 1.0]:
		for sz: float in [-1.0, 1.0]:
			var p := v(minf(sx * 5.2, sx * 15.5), 0, minf(sz * 2.6, sz * 7.8))
			var q := v(maxf(sx * 5.2, sx * 15.5), 20.5, maxf(sz * 2.6, sz * 7.8))
			b.box("stone", p, q, c, "b")
			b.box("stone", v(p.x - 0.4, 0, p.z - 0.4), v(q.x + 0.4, 2.4, q.z + 0.4), shade(c, 0.95), "b")
			b.block_solid(q - p, here * Transform3D(Basis(), (p + q) * 0.5))
			b.shade_boxes.append([p, q, here])
			var g := v(sx * 10.4, 0, sz * 8.2)            # a carved group on every leg
			for k in 7: b.turned("stone", g + v((k % 3 - 1) * 1.6, 5.5 + (k / 3) * 2.2 - 0.6 * absf(k % 3 - 1), 0), [[0, 0.5], [1.2, 0.75], [2.1, 0.55], [2.5, 0.25], [2.8, 0.42], [3.2, 0.36], [3.45, 0]], shade(c, 1.05), 8)
			b.box("stone", g + v(-3.2, 4.6, -0.7), g + v(3.2, 5.5, 0.7), c, "")
	var top := 32.0
	for s: float in [-1.0, 1.0]:                       # fronts above the vault, with the round head cut out
		var n := 14
		for i in n:
			var a0 := PI * i / n
			var a1 := PI * (i + 1) / n
			var x0 := cos(a0) * 5.2; var x1 := cos(a1) * 5.2
			var y0 := 20.5 + sin(a0) * 5.2; var y1 := 20.5 + sin(a1) * 5.2
			if s > 0: b.quad("stone", v(x1, y1, 7.8), v(x0, y0, 7.8), v(x0, top, 7.8), v(x1, top, 7.8), c)
			else: b.quad("stone", v(x0, y0, -7.8), v(x1, y1, -7.8), v(x1, top, -7.8), v(x0, top, -7.8), c)
			if s > 0: b.quad("stone", v(x0, y0, -7.8), v(x0, y0, 7.8), v(x1, y1, 7.8), v(x1, y1, -7.8), shade(c, 0.7))
		for x: float in [-15.5, 5.2]: b.box("stone", v(x, 20.5, -7.8), v(x + 10.3, top, 7.8), c, "b")
	b.box("stone", v(-16.4, 30.5, -8.7), v(16.4, 32.2, 8.7), shade(c, 1.04), "")
	b.box("stone", v(-15.6, 32.2, -7.9), v(15.6, 36.6, 7.9), c, "b")
	b.box("stone", v(-16.2, 36.6, -8.5), v(16.2, 37.6, 8.5), shade(c, 1.04), "")
	b.box("stone", v(-15.8, 25.8, -8.1), v(15.8, 28.4, -7.8), shade(c, 1.03), "")
	b.box("stone", v(-15.8, 25.8, 7.8), v(15.8, 28.4, 8.1), shade(c, 1.03), "")
	b.shade_boxes.append([v(-15.5, 26, -7.8), v(15.5, 36, 7.8), here])
	b.turned("lamp", v(0, 0.03, 0), [[0, 0.7], [0.25, 0.5], [0.9, 0.0]], col("ffb35c"), 9)
	b.xf = Transform3D.IDENTITY
	b.finish("Arch", null, 0, false)
	sight("Arc de Triomphe", v(m.x, K, m.y), 16)

func lattice(p: Vector3, q: Vector3, pp: Vector3, qq: Vector3, r: float, c: Color) -> void:       # a braced panel p-q below, pp-qq above
	b.rod("metal", p, qq, r, c)
	b.rod("metal", q, pp, r, c)
	b.rod("metal", pp, qq, r * 1.2, c)

func _paris() -> void:
	var K: float = b.KERB
	# lawns and paths to the tower
	b.xf = Transform3D.IDENTITY
	var d := (Vector2(-245, 160) - Vector2(-150, 88)).normalized()
	var o := d.orthogonal()
	var P := func(l: float, s: float, y: float) -> Vector3: return b.at3(Vector2(-150, 88) + d * l + o * s, y)
	for s: float in [-1.0, 1.0]: b.top("concrete", P.call(-8, s * 13, 0.12), P.call(190, s * 13, 0.12), P.call(190, s * 8, 0.12), P.call(-8, s * 8, 0.12), col("d8c8a4"))
	b.top("concrete", P.call(-8, -8, 0.10), P.call(6, -8, 0.10), P.call(6, 8, 0.10), P.call(-8, 8, 0.10), col("d8c8a4"))
	b.make_hard("Paths")
	b.finish("Paths", null, 0, false)
	var rows: Array[Transform3D] = []
	for k in 16:
		for s: float in [-1.0, 1.0]:
			if absf(k * 11 - 119) < 42: continue
			var p: Vector3 = P.call(k * 11.0, s * 18, 0)
			rows.append(Transform3D(Basis(Vector3.UP, k).scaled(Vector3.ONE * 0.9), p))
			b.post(p, 0.3, 4)
	b.many("GardenTrees", b.wild.tree("oak"), rows, 500)
	# the tower: four curved lattice legs that meet high up
	at(-245, 0, 160, atan2(d.x, d.y))
	var here: Transform3D = b.xf
	var c := col("6e5646")
	var half := func(y: float) -> float: return 4.0 + 46.0 * pow(1.0 - clampf(y / 265.0, 0, 1), 2.9)
	var leg := func(y: float) -> float: return maxf(0.0, (12.5 - y * 0.055)) if y < 112 else 0.0
	var ys: Array[float] = [0, 9, 18, 27, 36, 45, 54, 62, 72, 82, 92, 102, 112, 124, 136, 148, 160, 172, 184, 196, 208, 220, 232, 244, 256]
	for i in ys.size() - 1:
		var y0 := ys[i]; var y1 := ys[i + 1]
		var a0: float = half.call(y0); var a1: float = half.call(y1)
		var l0: float = leg.call(y0) * 1.55; var l1: float = leg.call(y1) * 1.55
		for s in 4:
			b.xf = here * Transform3D(Basis(Vector3.UP, s * PI / 2), Vector3.ZERO)
			b.rod("metal", v(a0, y0, a0), v(a1, y1, a1), 0.62, c)
			if l0 > 0.5 and y0 < 112:
				for m: float in [-1.0, 1.0]:
					lattice(v(m * a0, y0, a0), v(m * (a0 - l0), y0, a0), v(m * a1, y1, a1), v(m * (a1 - l1), y1, a1), 0.24, c)
					b.rod("metal", v(m * (a0 - l0), y0, a0), v(m * (a1 - l1), y1, a1), 0.5, c)
					lattice(v(m * a0, y0, a0 - l0), v(m * (a0 - l0), y0, a0 - l0), v(m * a1, y1, a1 - l1), v(m * (a1 - l1), y1, a1 - l1), 0.18, c)
				b.rod("metal", v(a0 - l0, y0, a0 - l0), v(a1 - l1, y1, a1 - l1), 0.5, c)
			else: lattice(v(-a0, y0, a0), v(a0, y0, a0), v(-a1, y1, a1), v(a1, y1, a1), 0.22, c)
	for s in 4:
		b.xf = here * Transform3D(Basis(Vector3.UP, s * PI / 2), Vector3.ZERO)
		var a: float = half.call(0.0)
		b.box("stone", v(a - 21, -1, a - 21), v(a + 2, 1.6, a + 2), col("cdbd9a"), "b")
		b.block_solid(v(23, 2.6, 23), b.xf * Transform3D(Basis(), v(a - 9.5, 0.3, a - 9.5)))
		b.block_solid(v(17, 14, 17), b.xf * Transform3D(Basis(), v(a - 10.5, 7, a - 10.5)))
		b.shade_boxes.append([v(a - 14, 1, a - 14), v(a - 4, 30, a - 4), b.xf])
		var n := 18                       # the round arch between the legs
		for i in n:
			var t0 := PI * i / n; var t1 := PI * (i + 1) / n
			var w: float = half.call(30.0) - 5.5
			b.rod("metal", v(cos(t0) * w, 12 + sin(t0) * 36, half.call(12 + sin(t0) * 36)), v(cos(t1) * w, 12 + sin(t1) * 36, half.call(12 + sin(t1) * 36)), 0.5, c)
	b.xf = here
	for e: Array in [[57.0, 4.5, 3.5], [114.0, 3.5, 3.0], [262.0, 6.0, 2.2]]:
		var a: float = half.call(e[0]) + e[2]
		b.box("metal", v(-a, e[0], -a), v(a, e[0] + 1.2, a), shade(c, 0.9), "")
		b.box("glass", v(-a + 1.5, e[0] + 1.2, -a + 1.5), v(a - 1.5, e[0] + e[1], a - 1.5), col("3a3630"), "b")
		b.box("metal", v(-a, e[0] + e[1], -a), v(a, e[0] + e[1] + 0.5, a), shade(c, 1.1), "")
	b.shade_boxes.append([v(-30, 57, -30), v(30, 62, 30), here])
	b.shade_boxes.append([v(-7, 114, -7), v(7, 260, 7), here])
	b.turned("metal", v(0, 268, 0), [[0, 3.2], [6, 2.4], [10, 0.8], [30, 0.3], [34, 0.0]], c, 10)
	done("EiffelTower")
	sight("Eiffel Tower", v(-245, 0, 160), 30)

func empire(sides: Array, m: Vector2) -> void:
	var K: float = b.KERB
	var g := Node3D.new()
	g.name = "Building"
	b.add(b.town, g)
	at(m.x, K, m.y + 15, 0)
	var here: Transform3D = b.xf
	b.front.L = b.look
	b.front.r.seed = 4
	var top: float = b.front.stone_tower(g, 42, 30, 66, [0.09, 0.3, 0.72, 0.86], col("d3c8b2"))
	b.xf = here
	b.box("stone", v(-6, top, -21), v(6, top + 12, -9), col("d3c8b2"), "b")
	b.turned("metal", v(0, top + 12, -15), [[0, 5.0], [3, 4.6], [16, 3.4], [20, 3.0], [22, 1.6], [24, 0.7], [46, 0.35], [62, 0.0]], col("b9bfc2"), 16)
	for s in 4: b.rod("lamp", v(0, top + 13, -15) + Basis(Vector3.UP, s * PI / 2 + 0.78) * v(0, 0, 4.7), v(0, top + 28, -15) + Basis(Vector3.UP, s * PI / 2 + 0.78) * v(0, 0, 3.6), 0.25, col("ffe9c4"))
	b.shade_boxes.append([v(-4, top, -19), v(4, top + 30, -11), here])
	b.xf = Transform3D.IDENTITY
	b.finish("Spire", null, 0, false)
	sight("Empire State Building", v(m.x, K, m.y + 19), 14)

func _newyork() -> void:
	# the Statue of Liberty on her island, and a bridge of stone towers and cables
	var c := col("6fa492")
	at(-262, -7, 268)
	b.turned("concrete", Vector3.ZERO, [[0, 52], [8.5, 48], [8.6, 0]], col("9aa67c"), 26)
	b.turned("stone", v(0, 8.5, 0), [[0, 30], [6, 29], [6.1, 0]], col("bcae90"), 8)
	for s in 4:
		at(-262, 7.5, 268, s * PI / 2)
		b.quad("stone", v(-10, 0, 10), v(10, 0, 10), v(7, 24, 7), v(-7, 24, 7), col("cbb893"))
		b.box("stone", v(-7.8, 24, -7.8), v(7.8, 26, 7.8), col("cbb893"), "krl")
	at(-262, 33.5, 268, 2.1)
	b.turned("paint", Vector3.ZERO, [[0, 5.2], [3, 4.9], [12, 4.3], [20, 3.6], [24, 3.9], [28, 3.6], [30.5, 1.6], [32, 1.2]], c, 14)
	for k in 14:                    # folds of the robe
		var a := TAU * k / 14
		b.rod("paint", v(sin(a) * 5.1, 0, cos(a) * 5.1), v(sin(a + 0.25) * 3.7, 24, cos(a + 0.25) * 3.7), 0.42, shade(c, 0.85 + 0.25 * (k % 2)))
	b.turned("paint", v(0, 31.5, 0), [[0, 1.1], [1.2, 1.9], [3, 2.0], [4.6, 1.5], [5.4, 0]], c, 14)
	for k in 7: b.rod("paint", v(sin(-1.2 + k * 0.4) * 1.8, 35.4, cos(-1.2 + k * 0.4) * 0.6), v(sin(-1.2 + k * 0.4) * 5.0, 38.4 + cos(-1.2 + k * 0.4) * 1.6, cos(-1.2 + k * 0.4) * 1.4), 0.16, c)
	b.rod("paint", v(-2.6, 28, 0), v(-5.2, 36, 1.0), 1.1, c)
	b.rod("paint", v(-5.2, 36, 1.0), v(-5.6, 43, 1.2), 0.8, c)
	b.turned("paint", v(-5.6, 43, 1.2), [[0, 0.5], [1.5, 0.9], [1.6, 1.6], [2.1, 1.6], [2.2, 0.7]], c, 10)
	b.turned("lamp", v(-5.6, 45.2, 1.2), [[0, 0.7], [1.2, 1.1], [3.2, 0]], col("f2c230"), 9)
	b.rod("paint", v(3, 28, 0.6), v(4.4, 23, 3.2), 1.0, c)
	b.box("paint", v(2.6, 20, 2.6), v(5.0, 26, 3.6), c, "")
	done("Liberty")
	bridge(v(-128, 26, -226), v(-420, 26, -226), [0.2, 0.76], col("a08c72"), 60)
	sight("Statue of Liberty view", v(-128, b.KERB, 150), 18)

## A hanging bridge from p to q with towers at the given parts of the way.
func bridge(p: Vector3, q: Vector3, posts: Array, c: Color, high: float) -> void:
	b.xf = Transform3D.IDENTITY
	var d := (q - p).normalized()
	var o := d.cross(Vector3.UP)
	b.box("metal", v(minf(p.x, q.x), p.y - 1.6, p.z - 6), v(maxf(p.x, q.x), p.y, p.z + 6), col("5c5148"), "")
	var l := p.distance_to(q)
	for t: float in posts:
		var m := p.lerp(q, t)
		for s: float in [-1.0, 0.0, 1.0]: b.box("stone", v(m.x - 3, -12, m.z + s * 6 - 1.3), v(m.x + 3, high * 0.82, m.z + s * 6 + 1.3), c, "b")
		b.box("stone", v(m.x - 3.4, high * 0.82, m.z - 8), v(m.x + 3.4, high, m.z + 8), c, "")
		b.box("stone", v(m.x - 3, -12, m.z - 7.3), v(m.x + 3, p.y - 1.6, m.z + 7.3), c, "b")
	var line := func(t: float) -> float:
		var a: float = posts[0]; var e: float = posts[1]
		if t < a: return lerpf(p.y, high - 2, t / a)
		if t > e: return lerpf(high - 2, p.y, (t - e) / (1 - e))
		var u := (t - a) / (e - a) * 2 - 1
		return lerpf(p.y + 3, high - 2, u * u)
	var n := 48
	for s: float in [-6.0, 6.0]:
		for i in n:
			var a := p.lerp(q, float(i) / n) + o * s; var e := p.lerp(q, float(i + 1) / n) + o * s
			a.y = line.call(float(i) / n); e.y = line.call(float(i + 1) / n)
			b.rod("metal", a, e, 0.3, col("3a3f3c"))
			b.rod("metal", v(a.x, p.y, a.z), a, 0.08, col("5a605c"))
	b.finish("Bridge", null, 0, false)

func _london() -> void:
	# the great wheel at the river and a column in the park
	at(-153, 0, 96, PI / 2)
	var white := col("e6e9ea")
	var y := 38.0
	for k in 40:
		var a := TAU * k / 40; var e := TAU * (k + 1) / 40
		for z: float in [-1.4, 1.4]: b.rod("metal", v(cos(a) * 34, y + sin(a) * 34, z), v(cos(e) * 34, y + sin(e) * 34, z), 0.28, white)
		b.rod("metal", v(cos(a) * 34, y + sin(a) * 34, -1.4), v(cos(e) * 34, y + sin(e) * 34, 1.4), 0.16, white)
		b.rod("metal", v(0, y, 0), v(cos(a) * 33.8, y + sin(a) * 33.8, 0), 0.05, col("9aa2a6"))
		if k % 2 == 0: b.turned("glass", v(cos(a) * 36, y + sin(a) * 36 - 1.1, 0), [[0, 0.5], [0.4, 1.2], [1.8, 1.2], [2.2, 0.5], [2.21, 0]], col("5a7480"), 9)
	b.turned("metal", v(0, y - 1.5, 0), [[0, 0.0], [0.01, 1.5], [3, 1.5], [3.01, 0]], white, 12)
	for s: float in [-1.0, 1.0]: b.rod("metal", v(s * 14, -6, 13), v(0, y, 1.5), 0.9, white)
	done("Wheel")
	bridge(v(-128, 12, -206), v(-330, 12, -206), [0.3, 0.7], col("c2b59a"), 44)
	sight("London Eye", v(-134, b.KERB, 92), 14)

func _rio() -> void:
	# Christ over the city, on the highest peak
	var top: float = b.wild.height(Vector2(-40, -470))
	at(-40, top - 3, -470, 0.1)
	var c := col("dcd8cc")
	b.box("stone", v(-4.5, 0, -4.5), v(4.5, 11, 4.5), col("8f8a7e"), "b")
	b.turned("concrete", v(0, 11, 0), [[0, 3.6], [6, 3.2], [16, 2.8], [21, 3.0], [24, 2.9], [26, 1.5], [26.8, 0.9]], c, 14)
	for k in 10: b.rod("concrete", v(sin(TAU * k / 10) * 3.5, 11, cos(TAU * k / 10) * 3.5), v(sin(TAU * k / 10) * 2.8, 31, cos(TAU * k / 10) * 2.6), 0.4, shade(c, 0.85 + 0.2 * (k % 2)))
	b.turned("concrete", v(0, 37, 0.3), [[0, 0.8], [0.9, 1.35], [2.4, 1.5], [3.6, 1.1], [4.2, 0]], c, 12)
	for s: float in [-1.0, 1.0]:
		b.quad("concrete", v(s * 2.2, 29.0, 1.1), v(s * 13.6, 32.6, 0.7), v(s * 13.6, 34.6, 0.7), v(s * 2.2, 35.0, 1.1), c) if s > 0 else b.quad("concrete", v(-13.6, 32.6, 0.7), v(-2.2, 29.0, 1.1), v(-2.2, 35.0, 1.1), v(-13.6, 34.6, 0.7), c)
		b.quad("concrete", v(13.6, 32.6, -0.7), v(2.2, 29.0, -1.1), v(2.2, 35.0, -1.1), v(13.6, 34.6, -0.7), c) if s > 0 else b.quad("concrete", v(-2.2, 29.0, -1.1), v(-13.6, 32.6, -0.7), v(-13.6, 34.6, -0.7), v(-2.2, 35.0, -1.1), c)
		b.rod("concrete", v(s * 2.0, 34.6, 0), v(s * 14.5, 34.0, 0), 1.0, c)
		b.box("concrete", v(minf(s * 14.2, s * 16.2), 33.3, -0.5), v(maxf(s * 14.2, s * 16.2), 34.6, 0.4), c, "")
		b.rod("concrete", v(s * 2.4, 29.2, 0), v(s * 13.4, 32.6, 0), 0.7, shade(c, 0.8))
	done("Christ")
	# parasols and towels on the beach
	var r := RandomNumberGenerator.new()
	r.seed = 9
	var n := 0
	for k in 160:
		var p := Vector2(r.randf_range(-196, -160), r.randf_range(-150, 150))
		if b.wild.off(p) < 3 or b.wild.height(p) < b.wild.sea_level + 0.7: continue
		var h: float = b.wild.height(p)
		var cc := col(["e23b2e", "f0b428", "1f6fb2", "2e8b57", "f4f1e8"][n % 5])
		at(p.x, h, p.y, r.randf() * TAU)
		b.rod("metal", v(0, -0.2, 0), v(0.12, 2.1, 0), 0.025, col("d8d6ce"))
		for i in 8:
			var a := TAU * i / 8; var e := TAU * (i + 1) / 8
			var kk := cc if i % 2 == 0 else col("f4f1e8")
			b.quad("paint", v(sin(a) * 1.25, 1.85, cos(a) * 1.25), v(sin(e) * 1.25, 1.85, cos(e) * 1.25), v(0.12, 2.3, 0), v(0.12, 2.3, 0), kk)
			b.quad("paint", v(sin(e) * 1.25, 1.84, cos(e) * 1.25), v(sin(a) * 1.25, 1.84, cos(a) * 1.25), v(0.12, 2.29, 0), v(0.12, 2.29, 0), shade(kk, 0.6))
		b.box("paint", v(0.7, -0.05, -0.9), v(1.5, 0.05, 0.9), col(["1f6fb2", "e2711d", "f4f1e8", "2f6f7c"][n % 4]), "b")
		n += 1
	done("Parasols", 330)
	sight("Copacabana beach", v(-166, b.wild.height(Vector2(-166, 0)), 0), 18)

func pyramid(x: float, z: float, half: float, high: float, c: Color, cap: bool) -> void:
	at(x, -0.5, z)
	var here: Transform3D = b.xf
	var n := int(high / 1.9)
	var r := RandomNumberGenerator.new()
	r.seed = int(x)
	for k in n:
		var a := half * (1.0 - float(k) / n)
		var y := high * k / n
		var y1 := high * (k + 1) / n
		var e := half * (1.0 - float(k + 1) / n)
		var m := "stone" if not (cap and k > n * 0.8) else "plaster"
		for s in 4:
			b.xf = here * Transform3D(Basis(Vector3.UP, s * PI / 2), Vector3.ZERO)
			var cc := shade(c, r.randf_range(0.86, 1.08))
			b.quad(m, v(-a, y, a), v(a, y, a), v(a, y1, a), v(-a, y1, a), shade(cc, 0.86), cc)
			b.quad(m, v(-a, y1, a), v(a, y1, a), v(e, y1, e), v(-e, y1, e), shade(cc, 1.05))
	b.xf = here
	for k in 6:
		var a := half * (1.0 - k / 6.0)
		b.block_solid(v(a * 2, high / 6, a * 2), here * Transform3D(Basis(), v(0, high * (k + 0.5) / 6, 0)), k < 4)
	for k in 22:            # the shadow lies inside the steps, so that they stay clean
		var a := maxf(0.2, half * (1.0 - (k + 1.0) / 22.0) - 1.2)
		b.shade_boxes.append([v(-a, 0, -a), v(a, high * (k + 1) / 22.0 - 1.5, a), here])

func _cairo() -> void:
	var c := col("d8b27c")
	pyramid(-310, -62, 58, 74, c, false)
	pyramid(-372, 34, 46, 60, c, true)
	pyramid(-318, 72, 20, 25, c, false)
	b.xf = Transform3D.IDENTITY
	b.finish("Pyramids", null, 0, false)
	# the Sphinx, looking east to the city
	at(-228, 0, -62, PI / 2, 1.25)
	var s := col("cfa56c")
	b.box("stone", v(-4.2, 0, -26), v(4.2, 3.4, 8), shade(s, 0.95), "b")
	b.box("stone", v(-3.4, 3.4, -25), v(3.4, 7.0, 3), s, "b")
	b.rod("stone", v(0, 5.4, -24), v(0, 6.8, 2), 3.6, s)
	for x: float in [-1.0, 1.0]:
		b.box("stone", v(x * 3.2 - 1.2, 0, 2), v(x * 3.2 + 1.2, 2.4, 19), s, "b")
		b.turned("stone", v(x * 3.2, 0, 19), [[0, 1.4], [1.6, 1.3], [2.4, 0.4], [2.41, 0]], s, 10)
		b.turned("stone", v(x * 3.9, 0, -20), [[0, 3.4], [4, 3.0], [6, 1.2], [6.4, 0]], shade(s, 0.95), 12)
	b.turned("stone", v(0, 5, 3), [[0, 3.0], [4, 2.4], [5, 2.0]], s, 14)
	b.turned("stone", v(0, 9.6, 3.4), [[0, 1.6], [1.0, 2.2], [3.4, 2.35], [5.0, 2.0], [5.8, 1.1], [6.1, 0]], shade(s, 1.05), 16)
	for x: float in [-1.0, 1.0]:                # the striped headcloth
		for k in 7: b.quad("stone", v(x * (2.0 + k * 0.05), 9.2 + k * 0.85, 3.6), v(x * (3.9 - k * 0.24), 9.2 + k * 0.85, 2.4), v(x * (3.7 - k * 0.24), 10.0 + k * 0.85, 2.4), v(x * (2.0 + k * 0.05), 10.0 + k * 0.85, 3.6), shade(s, 0.8 + 0.3 * (k % 2))) if x > 0 else b.quad("stone", v(-(3.9 - k * 0.24), 9.2 + k * 0.85, 2.4), v(-(2.0 + k * 0.05), 9.2 + k * 0.85, 3.6), v(-(2.0 + k * 0.05), 10.0 + k * 0.85, 3.6), v(-(3.7 - k * 0.24), 10.0 + k * 0.85, 2.4), shade(s, 0.8 + 0.3 * (k % 2)))
		b.box("stone", v(x * 0.85 - 0.42, 13.0, 5.45), v(x * 0.85 + 0.42, 13.3, 5.7), shade(s, 0.45), "k")
	b.box("stone", v(-0.35, 11.8, 5.5), v(0.35, 12.9, 6.0), s, "k")
	b.box("stone", v(-0.8, 11.1, 5.35), v(0.8, 11.3, 5.75), shade(s, 0.55), "k")
	b.block_solid(v(10.5, 9, 42), b.xf * Transform3D(Basis(), v(0, 4.5, -8)))
	b.block_solid(v(9, 4, 22), b.xf * Transform3D(Basis(), v(0, 1.5, 9)))
	b.shade_boxes.append([v(-3.4, 0, -25), v(3.4, 8, 3), b.xf])
	b.shade_boxes.append([v(-2.6, 8, 1), v(2.6, 15, 5), b.xf])
	done("Sphinx")
	sight("The Pyramids", v(-226, 0, -20), 26)

func mosque(m: Vector2) -> void:
	var K: float = b.KERB
	var c := col("dcc296")
	at(m.x, K, m.y, 0)
	var here: Transform3D = b.xf
	b.top("pavers", b.xf.affine_inverse() * v(m.x, 0, m.y), v(0, 0, 0), v(0, 0, 0), v(0, 0, 0), c)
	b.surf = {}
	for s in 4:
		b.xf = here * Transform3D(Basis(Vector3.UP, s * PI / 2), Basis(Vector3.UP, s * PI / 2) * v(0, 0, 21 if s % 2 == 0 else 24))
		var w := 48.0 if s % 2 == 0 else 42.0
		for k in 9:                         # bands of two stones
			b.quad("stone", v(-w * 0.5, k * 1.5, 0), v(w * 0.5, k * 1.5, 0), v(w * 0.5, k * 1.5 + 1.5, 0), v(-w * 0.5, k * 1.5 + 1.5, 0), c if k % 2 == 0 else col("b9774e"))
		var n := int(w / 5.2)
		for i in n:
			var x := -w * 0.5 + (i + 0.5) * w / n
			var door := s == 0 and i == n / 2
			var hh := 7.6 if door else 6.0
			var ww := 1.9 if door else 1.0
			var y := 0.1 if door else 3.2
			b.quad("glass", v(x - ww, y, 0.04), v(x + ww, y, 0.04), v(x + ww, y + hh * 0.6, 0.04), v(x - ww, y + hh * 0.6, 0.04), col("2a221a"))
			for j in 8:
				var a0 := PI * j / 8; var a1 := PI * (j + 1) / 8
				var p := v(x + cos(a0) * ww, y + hh * 0.6 + pow(sin(a0), 0.8) * ww * 1.35, 0.04)
				var q := v(x + cos(a1) * ww, y + hh * 0.6 + pow(sin(a1), 0.8) * ww * 1.35, 0.04)
				b.quad("glass", v(x, y + hh * 0.6, 0.04), p, q, q, col("2a221a"))
				b.rod("stone", p * 1.0 + v(0, 0, 0.1), q + v(0, 0, 0.1), 0.16, col("f0e2c4"))
		for i in int(w / 1.5): b.box("stone", v(-w * 0.5 + i * 1.5 + 0.2, 13.5, -0.4), v(-w * 0.5 + i * 1.5 + 1.1, 14.7, 0), c, "b")
	b.xf = here
	b.top("concrete", v(-24, 13.5, 21), v(24, 13.5, 21), v(24, 13.5, -21), v(-24, 13.5, -21), shade(c, 0.9))
	b.turned("stone", v(0, 13.5, -4), [[0, 11.5], [5, 11.2], [5.2, 11.8], [6, 11.8]], c, 24)
	b.turned("paint", v(0, 19.5, -4), [[0, 11.0], [3, 11.2], [6, 10.2], [9, 8.0], [11.5, 4.8], [13, 1.8], [14, 0.0]], col("c9b27c"), 28)
	for k in 28: b.rod("paint", v(sin(TAU * k / 28) * 11.1, 20.5, cos(TAU * k / 28) * 11.1 - 4), v(sin(TAU * k / 28) * 7.8, 28.7, cos(TAU * k / 28) * 7.8 - 4), 0.14, col("e6d6a8"))
	b.rod("metal", v(0, 33, -4), v(0, 37, -4), 0.12, col("d6b45c"))
	for x: float in [-20.0, 20.0]:
		b.box("stone", v(x - 2.6, 0, 16), v(x + 2.6, 21, 21.2), c, "b")
		b.turned("stone", v(x, 21, 18.6), [[0, 2.2], [11, 2.0], [11.6, 3.1], [12.4, 3.1], [12.5, 1.7], [21, 1.5], [21.6, 2.4], [22.3, 2.4], [22.4, 1.1], [27, 1.0], [28, 1.5], [30, 1.1], [32, 0.2], [34, 0.0]], c, 12)
		b.shade_boxes.append([v(x - 2, 0, 16.6), v(x + 2, 48, 20.6), here])
	b.block_solid(v(48, 14, 42), here * Transform3D(Basis(), v(0, 7, 0)), true)
	b.shade_boxes.append([v(-24, 0, -21), v(24, 13.4, 20.9), here])
	b.shade_boxes.append([v(-9, 13, -13), v(9, 27, 5), here])
	b.xf = Transform3D.IDENTITY
	b.finish("Mosque", null, 0, false)
	sight("The great mosque", v(m.x, K, m.y + 27), 14)

func torii(s: float) -> void:
	var c := col("c8341c")
	for x: float in [-1.0, 1.0]:
		b.turned("paint", v(x * 2.6 * s, 0, 0), [[0, 0.42 * s], [0.4 * s, 0.4 * s], [0.41 * s, 0.3 * s], [5.6 * s, 0.24 * s]], c, 14)
		b.turned("paint", v(x * 2.6 * s, 0, 0), [[0, 0.44 * s], [0.35 * s, 0.43 * s]], col("1a1c1e"), 14)
		b.block_solid(v(0.7, 6, 0.7), b.xf * Transform3D(Basis(), v(x * 2.6 * s, 3, 0)))
		for k in 5: b.box("paint", v(minf(x * k * 0.85 * s, x * (k + 1) * 0.85 * s), (5.6 + 0.02 * k * k) * s, -0.4 * s), v(maxf(x * k * 0.85 * s, x * (k + 1) * 0.85 * s), (6.2 + 0.025 * k * k) * s, 0.4 * s), c if k < 9 else c, "")
		for k in 5: b.box("paint", v(minf(x * k * 0.9 * s, x * (k + 1) * 0.9 * s), (6.2 + 0.025 * k * k) * s, -0.5 * s), v(maxf(x * k * 0.9 * s, x * (k + 1) * 0.9 * s), (6.4 + 0.03 * k * k) * s, 0.5 * s), col("1a1c1e"), "")
	b.box("paint", v(-3.4 * s, 4.4 * s, -0.16 * s), v(3.4 * s, 4.85 * s, 0.16 * s), c, "")
	b.box("paint", v(-0.4 * s, 4.85 * s, -0.12 * s), v(0.4 * s, 5.6 * s, 0.12 * s), col("d6b45c"), "")

func shrine(m: Vector2, poly: PackedVector2Array) -> void:
	var K: float = b.KERB
	at(m.x + 4, K, m.y + 16)
	torii(1.25)
	at(m.x, K, m.y - 9)
	var here: Transform3D = b.xf
	var red := col("b8321f")
	b.box("stone", v(-10, 0, -7), v(10, 1.1, 7), col("b5b0a4"), "b")
	for k in 3: b.box("stone", v(-2.6, 0, 7), v(2.6, 0.9 - k * 0.3, 7.5 + k * 0.45), col("b5b0a4"), "b")
	b.box("paint", v(-7, 1.1, -4.6), v(7, 5, 3.2), col("efe8d6"), "b")
	for k in 7:
		var x := -8.4 + k * 2.8
		b.turned("paint", v(x, 1.1, 5.4), [[0, 0.24], [4.4, 0.22]], red, 10)
		b.box("paint", v(x - 0.14, 1.1, 3.2), v(x + 0.14, 5, 3.3), red, "kb") if absf(x) < 7 else null
	for k in 5: b.box("paint", v(-6.6 + k * 2.75, 1.6, 3.2), v(-4.5 + k * 2.75, 4.4, 3.24), col("7a4a2a") if k != 2 else col("241a14"), "k")
	b.box("paint", v(-9, 5, -6.2), v(9, 5.5, 6.2), red, "")
	for s: float in [-1.0, 1.0]:                  # the curved roof
		var prev := Vector2(9.4, 5.2)
		for k in 6:
			var u := (k + 1) / 6.0
			var p := Vector2(9.4 * (1 - u) + 0.4 * u, 5.2 + 6.0 * pow(u, 1.55))
			var a := 12.0 - k * 0.5; var e := 12.0 - (k + 1) * 0.5
			if s > 0: b.quad("slate", v(-a, prev.y, prev.x), v(a, prev.y, prev.x), v(e, p.y, p.x), v(-e, p.y, p.x), col("4a5a55"))
			else: b.quad("slate", v(a, prev.y, -prev.x), v(-a, prev.y, -prev.x), v(-e, p.y, -p.x), v(e, p.y, -p.x), col("4a5a55"))
			if s > 0: b.quad("paint", v(a, prev.y - 0.15, prev.x), v(-a, prev.y - 0.15, prev.x), v(-e, p.y - 0.15, p.x), v(e, p.y - 0.15, p.x), red)
			else: b.quad("paint", v(-a, prev.y - 0.15, -prev.x), v(a, prev.y - 0.15, -prev.x), v(e, p.y - 0.15, -p.x), v(-e, p.y - 0.15, -p.x), red)
			prev = p
	b.box("paint", v(-9.4, 11.1, -0.5), v(9.4, 11.7, 0.5), col("2a2e2c"), "")
	for k in 5: b.turned("lamp", v(-5.6 + k * 2.8, 3.6, 5.9), [[0, 0.2], [0.15, 0.34], [0.75, 0.34], [0.9, 0.2]], col("f6d9a0"), 10)
	b.block_solid(v(20, 1.1, 14), here * Transform3D(Basis(), v(0, 0.55, 0)))
	b.block_solid(v(14, 5, 8), here * Transform3D(Basis(), v(0, 3, -0.7)))
	b.block_solid(v(5.2, 0.1, 2.4), here * Transform3D(Basis(Vector3.RIGHT, 0.55), v(0, 0.5, 7.9)))
	b.shade_boxes.append([v(-9, 0, -6), v(9, 6, 5), here])
	b.shade_boxes.append([v(-10, 6, -4), v(10, 9, 4), here])
	b.xf = Transform3D.IDENTITY
	for s: float in [-1.0, 1.0]:
		for k in 3:              # stone lanterns
			var p := v(m.x + 4 + s * 4.2, K, m.y + 13 - k * 5)
			b.turned("stone", p, [[0, 0.4], [0.2, 0.36], [0.25, 0.16], [1.1, 0.16], [1.2, 0.4], [1.3, 0.3], [1.7, 0.3], [1.75, 0.55], [1.9, 0.5], [2.2, 0.0]], col("a7a396"), 6)
			b.post(p, 0.3, 2)
	b.finish("Shrine", null, 0, false)
	for i in poly.size():
		var p := poly[i].lerp(m, 0.18)
		b.trees.append(Transform3D(Basis(Vector3.UP, i).scaled(Vector3.ONE * 1.15), b.at3(p, K)))
		b.post(b.at3(p, K), 0.3, 3)
	sight("The shrine", v(m.x + 4, K, m.y + 12), 12)

func tokyo_tower(m: Vector2) -> void:
	var K: float = b.KERB
	at(m.x, K, m.y, 0.3)
	var here: Transform3D = b.xf
	var red := col("d8401f")
	var white := col("f0eee8")
	var half := func(y: float) -> float: return 1.6 + 16.0 * pow(1.0 - clampf(y / 175.0, 0, 1), 2.1)
	var y := 0.0
	var i := 0
	while y < 172:
		var y1 := y + lerpf(9.0, 6.0, y / 172)
		var c := red if int(y / 26) % 2 == 0 else white
		var a: float = half.call(y); var e: float = half.call(y1)
		for s in 4:
			b.xf = here * Transform3D(Basis(Vector3.UP, s * PI / 2), Vector3.ZERO)
			b.rod("metal", v(a, y, a), v(e, y1, e), 0.45 if y < 90 else 0.28, c)
			lattice(v(-a, y, a), v(a, y, a), v(-e, y1, e), v(e, y1, e), 0.16, c)
		y = y1
		i += 1
	for s in 4:
		b.xf = here * Transform3D(Basis(Vector3.UP, s * PI / 2), Vector3.ZERO)
		var a: float = half.call(0.0)
		b.box("concrete", v(a - 1.6, 0, a - 1.6), v(a + 1.6, 1.2, a + 1.6), col("a7a196"), "b")
		b.block_solid(v(3, 5, 3), b.xf * Transform3D(Basis(), v(a, 2.5, a)))
	b.xf = here
	b.box("concrete", v(-10, 0, -10), v(10, 11, 10), col("e2ded4"), "b")
	for s in 4:
		b.xf = here * Transform3D(Basis(Vector3.UP, s * PI / 2), Vector3.ZERO)
		for k in 3: b.quad("glass", v(-9, 1 + k * 3.4, 10.03), v(9, 1 + k * 3.4, 10.03), v(9, 3.4 + k * 3.4, 10.03), v(-9, 3.4 + k * 3.4, 10.03), col("2a3a44"))
	b.xf = here
	b.block_solid(v(20, 11, 20), here * Transform3D(Basis(), v(0, 5.5, 0)))
	b.shade_boxes.append([v(-10, 0, -10), v(10, 11, 10), here])
	for e: Array in [[78.0, 8.0, 7.0], [140.0, 3.6, 4.0]]:
		b.box("paint", v(-e[1], e[0], -e[1]), v(e[1], e[0] + e[2], e[1]), white, "")
		b.box("glass", v(-e[1] - 0.05, e[0] + 1.4, -e[1] - 0.05), v(e[1] + 0.05, e[0] + e[2] - 1.4, e[1] + 0.05), col("22343c"), "tb")
		b.shade_boxes.append([v(-e[1], e[0], -e[1]), v(e[1], e[0] + e[2], e[1]), here])
	b.rod("metal", v(0, 172, 0), v(0, 205, 0), 0.5, white)
	b.rod("metal", v(0, 185, 0), v(0, 195, 0), 0.55, red)
	b.xf = Transform3D.IDENTITY
	b.finish("TokyoTower", null, 0, false)
	sight("Tokyo Tower", v(m.x, K, m.y - 17), 14)

func _tokyo() -> void:
	sight("The great crossing", v(0, 0.02, 0), 10)

func _sydney() -> void:
	var K: float = b.KERB
	# the Opera House on its own point of land
	b.xf = Transform3D.IDENTITY
	var stone := col("c9a98a")
	b.box("stone", v(-252, -9, -84), v(-150, K - 0.02, 4), stone, "b")
	b.box("stone", v(-246, K - 0.02, -76), v(-182, 4.6, -4), stone, "b")
	for k in 12: b.box("stone", v(-182, K - 0.02, -66), v(-181.2 + k * 0.55, 4.6 - k * 0.38, -14), shade(stone, 1.0 + 0.04 * (k % 2)), "b")
	b.block_solid(v(102, 9.1, 88), Transform3D(Basis(), v(-201, -4.42, -40)))
	b.block_solid(v(64, 4.6, 72), Transform3D(Basis(), v(-214, 2.3, -40)))
	b.block_solid(v(9.0, 0.4, 52), Transform3D(Basis(Vector3.BACK, -0.62), v(-178.6, 2.2, -40)))
	b.finish("OperaBase", null, 0, false)
	for hall: Array in [[-60.0, 1.0], [-22.0, 0.86], [-42.0, 0.42]]:
		var s: float = hall[1]
		var n := 0
		for e: Array in ([[-190, 0.7, 1], [-206, 1.0, -1], [-219, 0.92, -1], [-231, 0.66, -1]] if s > 0.5 else [[-187, 0.8, 1], [-193, 0.7, -1]]):
			at(e[0], 4.6, hall[0], PI / 2 * (1.0 if e[2] > 0 else -1.0))
			shell(33 * s * float(e[1]), 13.5 * s * float(e[1]), 20 * s * float(e[1]))
			n += 1
		b.shade_boxes.append([v(-232, 4, hall[0] - 9 * s), v(-190, 4 + 15 * s, hall[0] + 9 * s), Transform3D.IDENTITY])
		b.block_solid(v(44 * s, 24 * s, 20 * s), Transform3D(Basis(), v(-210 if s > 0.5 else -190, 4.6 + 12 * s, hall[0])))
	done("OperaHouse")
	# the great arch over the harbour
	b.xf = Transform3D.IDENTITY
	var g := col("5a6468")
	var x0 := -178.0
	var x1 := -580.0
	var z := 214.0
	var deck := 26.0
	b.box("metal", v(x1 - 60, deck - 1.5, z - 9), v(x0 + 60, deck, z + 9), shade(g, 0.8), "")
	for x: float in [x0, x1]:
		for s: float in [-11.0, 11.0]: b.box("stone", v(x - 6, -10, z + s - 3.4), v(x + 6, 58, z + s + 3.4), col("c9b48c"), "b")
	for k in 4: b.box("stone", v(x0 + 10 + k * 13, -4, z - 8), v(x0 + 13 + k * 13, deck - 1.5, z + 8), col("c9b48c"), "b")
	var n := 26
	var lo := func(u: float) -> float: return 8 + 82 * (1 - pow(u * 2 - 1, 2))
	var hi := func(u: float) -> float: return 34 + 68 * (1 - pow(u * 2 - 1, 2))
	for s: float in [-9.0, 9.0]:
		for i in n:
			var u0 := float(i) / n; var u1 := float(i + 1) / n
			var a := v(lerpf(x0, x1, u0), lo.call(u0), z + s); var c := v(lerpf(x0, x1, u1), lo.call(u1), z + s)
			var d := v(a.x, hi.call(u0), z + s); var e := v(c.x, hi.call(u1), z + s)
			b.rod("metal", a, c, 0.9, g); b.rod("metal", d, e, 0.8, g)
			b.rod("metal", a, d, 0.4, g); b.rod("metal", a if i % 2 == 0 else d, e if i % 2 == 0 else c, 0.35, g)
			if a.y > deck: b.rod("metal", v(a.x, deck, a.z), a, 0.22, g)
			if s > 0: b.rod("metal", d, v(d.x, d.y, z - s), 0.3, g)
	b.finish("HarbourBridge", null, 0, false)
	sight("Sydney Opera House", v(-168, K, -40), 16)

## One sail of the Opera House: two curved halves that meet in a ridge; its open mouth looks along +z.
func shell(high: float, wide: float, long: float) -> void:
	var n := 9
	var m := 7
	var c := col("f2efe6")
	var P := func(i: int, j: int, s: float) -> Vector3:        # i along the ridge from the back foot to the mouth, j from ridge to foot
		var u := float(i) / n
		var w := float(j) / m
		var ridge := v(0, high * sin(u * PI * 0.5), -long * 0.75 + long * 1.35 * pow(u, 1.25))
		var foot := v(s * wide * sin(minf(1.0, u * 1.15) * PI * 0.5) * 0.8, 0, -long * 0.75 + long * 0.85 * u)
		var p := ridge.lerp(foot, w)
		p.x += s * sin(w * PI) * wide * 0.32 * u
		p.y += sin(w * PI) * high * 0.10 * u
		return p
	for s: float in [-1.0, 1.0]:
		for i in n:
			for j in m:
				var a: Vector3 = P.call(i, j + 1, s); var e: Vector3 = P.call(i + 1, j + 1, s); var d: Vector3 = P.call(i + 1, j, s); var f: Vector3 = P.call(i, j, s)
				var k := shade(c, 0.93 + 0.07 * ((i + j) % 2))
				if s > 0:
					b.quad("tile", e, a, f, d, k); b.quad("concrete", a, e, d, f, shade(c, 0.6))
				else:
					b.quad("tile", a, e, d, f, k); b.quad("concrete", e, a, f, d, shade(c, 0.6))
		for j in m:           # glass in the mouth
			var a: Vector3 = P.call(n, j, s); var e: Vector3 = P.call(n, j + 1, s)
			var back := v(0, 0, -long * 0.12)
			if s > 0: b.quad("glass", v(0, a.y * 0.0, a.z) + back, v(e.x * 0.97, e.y * 0.97, e.z) + back, v(a.x * 0.97, a.y * 0.97, a.z) + back, v(a.x * 0.97, a.y * 0.97, a.z) + back, col("5a3f2c"))
			else: b.quad("glass", v(e.x * 0.97, e.y * 0.97, e.z) + back, v(0, 0, a.z) + back, v(a.x * 0.97, a.y * 0.97, a.z) + back, v(a.x * 0.97, a.y * 0.97, a.z) + back, col("5a3f2c"))

func _accra() -> void:
	# Black Star Gate on its square by the airport road
	var c := col("ded0ae")
	at(196, 0, 34)
	b.box("pavers", v(-28, -1, -24), v(28, 0.12, 24), col("c8b79a"), "b")
	b.block_solid(v(56, 1.12, 48), b.xf * Transform3D(Basis(), v(0, -0.44, 0)))
	for s: float in [-1.0, 1.0]:
		for z: float in [-3.6, 3.6]:
			b.box("stone", v(s * 6.4 - 2.4, 0.12, z - 1.6), v(s * 6.4 + 2.4, 16, z + 1.6), c, "b")
			b.block_solid(v(4.8, 16, 3.2), b.xf * Transform3D(Basis(), v(s * 6.4, 8, z)))
			b.shade_boxes.append([v(s * 6.4 - 2.4, 0, z - 1.6), v(s * 6.4 + 2.4, 16, z + 1.6), b.xf])
	b.box("stone", v(-10.4, 16, -6.4), v(10.4, 19, 6.4), c, "")
	b.box("stone", v(-9.2, 19, -5.4), v(9.2, 23, 5.4), shade(c, 1.04), "b")
	b.box("stone", v(-10, 23, -6), v(10, 24, 6), c, "")
	b.shade_boxes.append([v(-9.5, 16, -5.6), v(9.5, 23.5, 5.6), b.xf])
	var here: Transform3D = b.xf
	for t in 2:
		b.xf = here * Transform3D(Basis(Vector3.UP, t * PI), Vector3.ZERO)
		star(v(0, 21, 5.46), 1.6, 0.12)
	b.xf = here
	for t in 2:
		b.xf = here * Transform3D(Basis(Vector3.UP, t * PI), v(0, 26.6, 0))
		star(v(0, 0, 0.0), 2.6, 0.5)
	b.xf = here
	b.box("paint", v(-0.4, 24, -0.4), v(0.4, 25, 0.4), col("16181a"), "")
	for k in 5:                      # flags
		var p := v(-20 + k * 10.0, 0.12, 18)
		b.rod("metal", p, p + v(0, 9, 0), 0.05, col("d8d6ce"))
		for j in 3:
			for w in 2:
				var y := 8.9 - j * 0.55
				if w == 0: b.quad("paint", p + v(0.05, y - 0.55, 0.02), p + v(2.4, y - 0.55, 0.2), p + v(2.4, y, 0.2), p + v(0.05, y, 0.02), col(["c8102e", "f2c230", "0f7a3f"][j]))
				else: b.quad("paint", p + v(2.4, y - 0.55, 0.19), p + v(0.05, y - 0.55, 0.01), p + v(0.05, y, 0.01), p + v(2.4, y, 0.19), col(["c8102e", "f2c230", "0f7a3f"][j]))
		b.post(b.xf * p, 0.1, 4)
	done("BlackStarGate")
	sight("Black Star Gate", v(196, 0.12, 48), 16)

func star(p: Vector3, r: float, deep: float) -> void:
	var c := col("121416")
	for k in 10:
		var a := TAU * k / 10; var e := TAU * (k + 1) / 10
		var r0 := r if k % 2 == 0 else r * 0.4
		var r1 := r if k % 2 == 1 else r * 0.4
		b.quad("paint", p + v(sin(e) * r1, cos(e) * r1, 0), p + v(sin(a) * r0, cos(a) * r0, 0), p + v(0, 0, deep), p + v(0, 0, deep), c)
