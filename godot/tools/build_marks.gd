extends "res://tools/build_kits.gd"
## The famous buildings of the wide Earth (earth/kits/mark-<kind>.kit).
##   godot --headless --path . -s tools/build_marks.gd -- [kind ...]
## They stand round their own middle and look along +z. Heights are the real ones, cut down where a square could not hold them.

const ALL_OF := ["taj", "burj", "colosseum", "basil", "cntower", "needle", "twins", "heaven", "sagrada", "brandenburg", "gateway", "indiagate", "parthenon", "sands", "sophia", "obelisk", "pearl", "goose", "arun"]

func _initialize() -> void:
	DirAccess.make_dir_recursive_absolute("res://earth/kits")
	var a := OS.get_cmdline_user_args()
	for s: String in (a if a.size() else PackedStringArray(ALL_OF)):
		make_mark(s)
	quit()

func make_mark(s: String) -> void:
	start("levant")
	call("_" + s)
	var h := bank("mark", foot.x, foot.y, foot.z)
	var n := 0
	for m: String in h["shell"]: n += h["shell"][m][4].size() / 3
	var f := FileAccess.open_compressed("res://earth/kits/mark-%s.kit" % s, FileAccess.WRITE, FileAccess.COMPRESSION_ZSTD)
	f.store_var({"houses": [h], "props": {}})
	f.close()
	print("%s: %d triangles, %d kB" % [s, n, FileAccess.get_file_as_bytes("res://earth/kits/mark-%s.kit" % s).size() / 1024])
	town.free()

var foot := Vector3(40, 40, 40)
func hard(size: Vector3, at: Vector3) -> void: block_solid(size, Transform3D(Basis(), at + v(0, size.y * 0.5, 0)))
## A round block, out of eight turned ones.
func hard_round(r: float, h: float, at := Vector3.ZERO) -> void:
	for k in 8: block_solid(v(r * 1.96, h, r * 0.4), Transform3D(Basis(Vector3.UP, k * PI / 8), at + v(0, h * 0.5, 0)))
func dark(a: Vector3, b: Vector3) -> void: shade_boxes.append([a, b, Transform3D.IDENTITY])
func turn(a: float, at := Vector3.ZERO) -> void: xf = Transform3D(Basis(Vector3.UP, a), at)
func flat() -> void: xf = Transform3D.IDENTITY
func slab(m: String, x: float, y0: float, y1: float, z: float, c: Color) -> void: box(m, v(-x, y0, -z), v(x, y1, z), c, "b" if y0 < 0.3 else "")

func steps(x: float, z: float, h: float, n: int, c: Color, wide := 0.5) -> void:
	for k in n: slab("stone", x + (n - k) * wide, h * k / n, h * (k + 1) / n, z + (n - k) * wide, shade(c, 0.94 + 0.06 * (k % 2)))

func column(at: Vector3, r: float, h: float, c: Color) -> void:
	turned("stone", at, [[0, r * 1.25], [r * 0.5, r * 1.2], [r * 0.6, r], [h - r * 1.4, r * 0.84], [h - r * 0.7, r * 1.25], [h, r * 1.3]], c, 14)

## A deep niche with a pointed top in a wall that faces +z.
func niche(t: Transform3D, w: float, h: float, c: Color, inside: Color, round_top := false) -> void:
	var keep := xf
	xf = xf * t
	lancet(Transform3D(Basis(), v(0, 0, 0.02)), w, h, round_top, inside.to_html(false))
	for s: float in [-1.0, 1.0]: box("stone", v(s * (w + 0.45) - 0.22, 0, 0), v(s * (w + 0.45) + 0.22, h + 0.6, 0.35), c, "bk")
	box("stone", v(-w - 0.67, h + 0.6, 0), v(w + 0.67, h + 1.1, 0.35), c, "k")
	xf = keep

func _taj() -> void:
	foot = v(100, 100, 74)
	var c := Color(0.93, 0.92, 0.89)
	var dim := shade(c, 0.86)
	slab("stone", 47, 0, 6, 47, c)
	hard(v(94, 6, 94), Vector3.ZERO)
	for k in 12:
		box("stone", v(-5, 0, 47 + k * 0.6 - 0.01), v(5, 6 - (k + 1) * 0.46, 47.6 + k * 0.6), dim, "bk")
	for k in 6: hard(v(10, 6 - (k + 1) * 0.92, 1.2), v(0, 0, 47.6 + k * 1.2))
	for s in 4:
		turn(s * PI / 2)
		for k in 15: niche(Transform3D(Basis(), v(-43 + k * 6.14, 0.6, 47)), 1.9, 4.0, c, dim)
	# the tomb: a square with cut corners
	var r := 24.0
	var cut := 7.0
	for s in 4:
		turn(s * PI / 2)
		quad("stone", v(-r + cut, 6, r), v(r - cut, 6, r), v(r - cut, 28, r), v(-r + cut, 28, r), c)
		quad("stone", v(r - cut, 6, r), v(r, 6, r - cut), v(r, 28, r - cut), v(r - cut, 28, r), c)
		box("stone", v(-8.5, 6, r), v(8.5, 34, r + 1.6), c, "bk")
		niche(Transform3D(Basis(), v(0, 6, r + 1.6)), 5.4, 21, dim, Color(0.55, 0.54, 0.52))
		lancet(Transform3D(Basis(), v(0, 6, r + 1.68)), 1.6, 6.5, false, "3a3a3c")
		for x: float in [-12.6, 12.6]:
			for y: float in [6.4, 17.2]: niche(Transform3D(Basis(), v(x, y, r)), 2.4, 8.6, dim, Color(0.6, 0.59, 0.57))
		var dg := Transform3D(Basis(Vector3.UP, PI / 4), v(r - cut * 0.5, 0, r - cut * 0.5))
		for y: float in [6.4, 17.2]: niche(dg * Transform3D(Basis(), v(0, y, 0)), 2.6, 8.6, dim, Color(0.6, 0.59, 0.57))
		for x: float in [-8.5, 8.5]:
			turned("stone", v(x, 6, r + 1.2), [[0, 0.7], [30, 0.55], [30.4, 0.9], [31.4, 0.7], [33, 0.05]], c, 8)
		box("stone", v(-r + cut, 28, r - 0.6), v(r - cut, 29.4, r + 0.15), dim, "b")
		quad("stone", v(-r, 28, r - cut), v(-r + cut, 28, r), v(r - cut, 28, r), v(r, 28, r - cut), dim)
		quad("stone", v(-r, 28, r - cut), v(r, 28, r - cut), v(0, 28, 0), v(0, 28, 0), dim)
		flat()
		# the small domes and the towers at the corners
		var a := PI / 4 + s * PI / 2
		var p := v(cos(a) * 19, 28, sin(a) * 19)
		for k in 8: rod("stone", p + v(cos(k * PI / 4) * 3.2, 0, sin(k * PI / 4) * 3.2), p + v(cos(k * PI / 4) * 3.2, 4.4, sin(k * PI / 4) * 3.2), 0.3, c)
		turned("stone", p, [[4.4, 4.4], [4.8, 4.4], [4.9, 3.7], [6.4, 3.9], [8.2, 3.2], [9.6, 1.4], [10.4, 0.2], [12, 0.03]], c, 20)
		var q := v(cos(a) * 60, 6, sin(a) * 60)
		turned("stone", q, [[0, 3.0], [11, 2.75], [11.1, 3.7], [11.8, 3.7], [11.9, 2.7], [22, 2.45], [22.1, 3.4], [22.8, 3.4], [22.9, 2.4], [32, 2.15], [32.1, 3.2], [32.8, 3.2]], c, 20)
		for k in 8: rod("stone", q + v(cos(k * PI / 4) * 1.9, 32.8, sin(k * PI / 4) * 1.9), q + v(cos(k * PI / 4) * 1.9, 36, sin(k * PI / 4) * 1.9), 0.2, c)
		turned("stone", q, [[36, 2.7], [36.3, 2.7], [36.4, 2.1], [37.6, 2.2], [39, 1.3], [39.8, 0.15], [41.2, 0.02]], c, 16)
		hard(v(5, 34, 5), q)
		dark(q + v(-1.8, 0, -1.8), q + v(1.8, 35, 1.8))
	turned("stone", v(0, 28, 0), [[0, 10.2], [9, 9.8], [9.2, 10.6], [10, 10.6], [10.2, 9.8], [12.5, 10.9], [16, 11.5], [20, 10.9], [24, 8.9], [28, 5.6], [30.5, 2.6], [31.5, 0.9], [32, 1.4], [32.6, 0.4], [38, 0.05]], c, 40)
	hard(v(48, 28, 40), v(0, 6, 0)); hard(v(40, 28, 48), v(0, 6, 0)); hard(v(20, 26, 20), v(0, 34, 0))
	dark(v(-46.9, 0, -46.9), v(46.9, 6, 46.9)); dark(v(-23.9, 6, -18), v(23.9, 28, 18)); dark(v(-18, 6, -23.9), v(18, 28, 23.9)); dark(v(-8, 28, -8), v(8, 52, 8))

func _burj() -> void:
	foot = v(76, 76, 420)
	slab("concrete", 36, 0, 0.5, 36, col("cfc8ba"))
	hard(v(72, 0.5, 72), Vector3.ZERO)
	var g := col("9fb4c0")
	# three wings round a core, each set back in its turn as it rises
	var high := 400.0
	for w in 3:
		var a := w * TAU / 3
		for k in 9:
			var out := 30.0 - k * 2.9
			var top := 34.0 + (k * 3 + w) * high * 0.7 / 27.0
			var wide := 5.6 - k * 0.22
			turn(a)
			for s: float in [-1.0, 1.0]:
				quad("tower", v(s * wide, 0.5, out if s > 0 else 0.0), v(s * wide, 0.5, 0.0 if s > 0 else out), v(s * wide, top, 0.0 if s > 0 else out), v(s * wide, top, out if s > 0 else 0.0), shade(g, 0.9 + 0.1 * (k % 2)))
			for j in 6:            # the round nose
				var b0 := PI * j / 6
				var b1 := PI * (j + 1) / 6
				var p := v(cos(b0) * wide, 0, out + sin(b0) * wide); var q := v(cos(b1) * wide, 0, out + sin(b1) * wide)
				quad("tower", q + v(0, 0.5, 0), p + v(0, 0.5, 0), p + v(0, top, 0), q + v(0, top, 0), shade(g, 0.85 + 0.05 * j))
				quad("metal", p + v(0, top, 0), v(0, top, out), q + v(0, top, 0), q + v(0, top, 0), col("c9cfd2"))
				if j > 0: rod("metal", p + v(0, 0.5, 0), p + v(0, top + 0.8, 0), 0.12, col("dfe4e6"))
			quad("metal", v(-wide, top, out), v(wide, top, out), v(wide, top, 0), v(-wide, top, 0), col("c9cfd2"))
			var y := 14.0
			while y < top:
				for s: float in [-1.0, 1.0]: box("metal", v(s * wide - 0.12, y, 0), v(s * wide + 0.12, y + 0.7, out), col("d6dcde"), "")
				y += 26
	flat()
	turned("tower", Vector3.ZERO, [[0.5, 9], [high * 0.62, 8.2], [high * 0.62 + 1, 6.4], [high * 0.78, 6], [high * 0.78 + 1, 4.2], [high * 0.86, 3.6], [high * 0.86 + 1, 2.2], [high * 0.93, 1.6], [high * 1.04, 0.15]], g, 18)
	for w in 3:
		turn(w * TAU / 3)
		block_solid(v(12, 200, 34), xf * Transform3D(Basis(), v(0, 100, 16)))
	flat()
	hard(v(16, 330, 16), Vector3.ZERO)
	dark(v(-7, 0, -7), v(7, 330, 7))
	for w in 3: shade_boxes.append([v(-5, 0, 0), v(5, 190, 26), Transform3D(Basis(Vector3.UP, w * TAU / 3), Vector3.ZERO)])

func _colosseum() -> void:
	foot = v(106, 92, 30)
	var c := col("d8c39a")
	var A := 51.0
	var B := 43.0
	var n := 60
	var at := func(i: float, k: float) -> Vector3: return v(cos(TAU * i / n) * A * k, 0, sin(TAU * i / n) * B * k)
	for i in n:
		var broken := i >= 8 and i < 30
		var levels := 2 if broken else 4
		var p: Vector3 = at.call(i, 1.0); var q: Vector3 = at.call(i + 1, 1.0)
		var o := ((p + q) * 0.5).normalized()
		var x := (q - p).normalized()
		var wd := p.distance_to(q)
		var t := Transform3D(Basis(x * -1, Vector3.UP, o), (p + q) * 0.5)
		xf = t
		for l in levels:
			var y := l * 7.2
			var h := 7.2 if l < 3 else 6.6
			if l < 3:
				var w := wd * 0.29
				for s: float in [-1.0, 1.0]:
					var a := s * wd * 0.5; var b := s * w
					quad("stone", v(minf(a, b), y, 0), v(maxf(a, b), y, 0), v(maxf(a, b), y + h, 0), v(minf(a, b), y + h, 0), c)
					quad("stone", v(b, y, 0) if s < 0 else v(b, y, -3), v(b, y, -3) if s < 0 else v(b, y, 0), v(b, y + 4.4, -3) if s < 0 else v(b, y + 4.4, 0), v(b, y + 4.4, 0) if s < 0 else v(b, y + 4.4, -3), shade(c, 0.7))
				for j in 6:
					var b0 := PI * j / 6; var b1 := PI * (j + 1) / 6
					var e := v(cos(b0) * w, y + 4.4 + sin(b0) * w, 0); var f := v(cos(b1) * w, y + 4.4 + sin(b1) * w, 0)
					quad("stone", f, e, v(e.x, y + h, 0), v(f.x, y + h, 0), c)
					quad("stone", e, f, f - v(0, 0, 3), e - v(0, 0, 3), shade(c, 0.6))
				quad("paint", v(-w, y, -3), v(w, y, -3), v(w, y + 6.6, -3), v(-w, y + 6.6, -3), shade(c, 0.22))
				turned("stone", v(-wd * 0.5, y, 0.1), [[0, 0.62], [0.5, 0.42], [5.8, 0.38], [6.2, 0.6], [6.4, 0.6]], shade(c, 1.05), 8)
			else:
				quad("stone", v(-wd * 0.5, y, 0), v(wd * 0.5, y, 0), v(wd * 0.5, y + h, 0), v(-wd * 0.5, y + h, 0), c)
				if i % 2 == 0: quad("glass", v(-0.5, y + 2.4, 0.03), v(0.5, y + 2.4, 0.03), v(0.5, y + 3.8, 0.03), v(-0.5, y + 3.8, 0.03), Color(0.05, 0.04, 0.03))
				box("stone", v(-wd * 0.5 - 0.3, y, 0), v(-wd * 0.5 + 0.3, y + h, 0.3), shade(c, 1.05), "bk")
			box("stone", v(-wd * 0.5, y + h - 0.7, -0.4), v(wd * 0.5, y + h, 0.55), shade(c, 1.08), "k")
		var top := levels * 7.2 - (0.6 if levels == 4 else 0.0) + (sin(i * 2.3) * 1.2 if broken else 0.0)
		box("stone", v(-wd * 0.5, top - 1.4, -3.2), v(wd * 0.5, top, 0), shade(c, 0.9), "")
		quad("stone", v(wd * 0.48, 0, -3.1), v(-wd * 0.48, 0, -3.1), v(-wd * 0.48, top, -3.1), v(wd * 0.48, top, -3.1), shade(c, 0.75))
		if i % 2 == 0: block_solid(v(wd * 2, top, 3.2), t * Transform3D(Basis(), v(-wd * 0.5, top * 0.5, -1.6)))
		shade_boxes.append([v(-wd * 0.5, 0, -3), v(wd * 0.5, top, -0.1), t])
		flat()
		# rows of seats inside, falling in ruin towards the sand
		for k in 6:
			var u0 := 0.92 - k * 0.075; var u1 := u0 - 0.075
			var y0 := 13.0 - k * 2.1 + sin(i * 1.7 + k) * 0.35
			var a: Vector3 = at.call(i, u0); var b: Vector3 = at.call(i + 1, u0); var d: Vector3 = at.call(i + 1, u1); var e: Vector3 = at.call(i, u1)
			quad("stone", e + Vector3.UP * y0, d + Vector3.UP * y0, b + Vector3.UP * y0, a + Vector3.UP * y0, shade(c, 0.8 + 0.1 * (k % 2)))
			quad("stone", d + Vector3.UP * (y0 - 2.5), e + Vector3.UP * (y0 - 2.5), e + Vector3.UP * y0, d + Vector3.UP * y0, shade(c, 0.62))
	turned("paving", Vector3.ZERO, [[0.18, 22.0], [0.19, 0.0]], col("c9a878"), 30)

func _basil() -> void:
	foot = v(44, 44, 56)
	var br := col("9a3a2c")
	var w := col("efe8da")
	steps(17, 17, 2.4, 5, col("c9c0ae"))
	hard(v(36, 2.4, 36), Vector3.ZERO)
	# the arcade round the foot
	for s in 8:
		turn(s * PI / 4)
		box("brick", v(-6.8, 2.4, 0), v(6.8, 7.4, 16.2), br, "bk")
		for k in 3: niche(Transform3D(Basis(), v(-4.4 + k * 4.4, 2.5, 16.2)), 1.3, 3.6, w, Color(0.12, 0.08, 0.06), true)
		box("stone", v(-6.9, 7.2, 15.6), v(6.9, 7.7, 16.6), w, "")
		quad("slate", v(-7, 7.6, 16.7), v(7, 7.6, 16.7), v(4, 10, 9), v(-4, 10, 9), col("4f7f5f"))
	flat()
	var cols := [["c8322a", "f1ede2"], ["2f6fa3", "f1ede2"], ["3f8a4a", "e8b52a"], ["e0a52a", "3f8a4a"], ["2f8a8a", "c8322a"], ["e2711d", "2f6fa3"], ["6c4a9a", "e8b52a"], ["3f8a4a", "f1ede2"]]
	for s in 8:
		var a := s * PI / 4
		var big := s % 2 == 0
		var at := v(cos(a), 0, sin(a)) * (11.0 if big else 10.2)
		var r := 3.0 if big else 2.2
		var h := 21.0 if big else 15.5
		turned("brick", at, [[7, r], [h * 0.7, r], [h * 0.7 + 0.1, r * 1.15], [h * 0.76, r * 1.15], [h * 0.76, r * 0.8], [h, r * 0.8], [h + 0.1, r]], br, 8)
		for k in 8:
			var b := k * PI / 4
			lancet(Transform3D(Basis(Vector3.UP, b), at + v(0, h * 0.78, 0) + v(sin(b), 0, cos(b)) * r * 0.76), 0.4, h * 0.18, true, "1c1410")
			quad("stone", at + v(sin(b - 0.35) * r * 1.18, h * 0.7, cos(b - 0.35) * r * 1.18), at + v(sin(b + 0.35) * r * 1.18, h * 0.7, cos(b + 0.35) * r * 1.18), at + v(sin(b) * r * 0.95, h * 0.77, cos(b) * r * 0.95), at + v(sin(b) * r * 0.95, h * 0.77, cos(b) * r * 0.95), w)
		swirl(at + v(0, h, 0), r * 1.32, col(cols[s][0]), col(cols[s][1]), s % 3)
		hard(v(r * 1.8, h, r * 1.8), at)
		dark(at + v(-r * 0.7, 0, -r * 0.7), at + v(r * 0.7, h + r * 2, r * 0.7))
	turned("brick", Vector3.ZERO, [[7, 5.4], [22, 5.0], [22.1, 5.6], [23, 5.6], [23, 4.2], [28, 4.0], [28.1, 4.6]], br, 8)
	for k in 8:
		var b := k * PI / 4
		for y: float in [15.0, 23.6]: lancet(Transform3D(Basis(Vector3.UP, b + PI / 8), v(sin(b + PI / 8), 0, cos(b + PI / 8)) * (4.78 if y < 20 else 3.8) + v(0, y, 0)), 0.6, 3.6, true, "1c1410")
	turned("tile", Vector3.ZERO, [[28.1, 4.5], [43, 1.0], [43.1, 1.3], [45, 1.2]], col("b04a36"), 8)
	for k in 8:
		var b := (k + 0.5) * PI / 4
		rod("stone", v(sin(b) * 4.4, 28.2, cos(b) * 4.4), v(sin(b) * 1.0, 43, cos(b) * 1.0), 0.16, w)
	swirl(v(0, 45, 0), 1.8, col("e0b84a"), col("e0b84a"), 0)
	hard(v(28, 10, 28), Vector3.ZERO); hard(v(9, 44, 9), Vector3.ZERO)
	dark(v(-12, 0, -12), v(12, 9, 12)); dark(v(-3.5, 9, -3.5), v(3.5, 36, 3.5))

## An onion dome in two colours: striped, wound or knobbly.
func swirl(at: Vector3, r: float, c: Color, d: Color, kind: int) -> void:
	var rings := [[0.0, 0.62], [0.3, 0.92], [0.65, 1.0], [1.0, 0.92], [1.35, 0.68], [1.7, 0.36], [2.05, 0.14], [2.35, 0.03]]
	var sides := 24
	for k in rings.size() - 1:
		for i in sides:
			var pt := func(kk: int, ii: float) -> Vector3:
				var a: float = TAU * (ii + (kk * 1.5 if kind == 1 else 0.0)) / sides
				var bulge: float = 1.0 + (0.05 if int(ii) % 2 == 0 and kind != 2 else 0.0)
				return at + v(sin(a) * rings[kk][1] * r * bulge, rings[kk][0] * r, cos(a) * rings[kk][1] * r * bulge)
			var cc: Color = (c if (i / 2) % 2 == 0 else d) if kind < 2 else (c if (i / 2 + k) % 2 == 0 else d)
			quad("paint", pt.call(k, i), pt.call(k, i + 1), pt.call(k + 1, i + 1), pt.call(k + 1, i), cc)
	rod("metal", at + v(0, r * 2.3, 0), at + v(0, r * 2.3 + 2.2, 0), 0.07, col("e0b84a"))
	rod("metal", at + v(-0.6, r * 2.3 + 1.4, 0), at + v(0.6, r * 2.3 + 1.4, 0), 0.07, col("e0b84a"))

func _cntower() -> void:
	foot = v(50, 50, 330)
	var c := col("c4beb2")
	var H := 330.0
	for s in 3:
		var a := s * TAU / 3
		var d := v(sin(a), 0, cos(a)); var e := v(cos(a), 0, -sin(a))
		for k in 12:
			var u := pow(1 - k / 12.0, 1.7); var w := pow(1 - (k + 1) / 12.0, 1.7)
			var r0 := 5.0 + 15 * u; var r1 := 5.0 + 15 * w
			var y0 := H * 0.62 * k / 12; var y1 := H * 0.62 * (k + 1) / 12
			var t0 := 1.4 + 1.2 * u; var t1 := 1.4 + 1.2 * w
			quad("concrete", d * r0 - e * t0 + v(0, y0, 0), d * r0 + e * t0 + v(0, y0, 0), d * r1 + e * t1 + v(0, y1, 0), d * r1 - e * t1 + v(0, y1, 0), c)
			for q: float in [-1.0, 1.0]:
				var a0 := d * r0 + e * t0 * q + v(0, y0, 0); var a1 := d * r1 + e * t1 * q + v(0, y1, 0)
				var b0 := e * t0 * q + v(0, y0, 0); var b1 := e * t1 * q + v(0, y1, 0)
				if q > 0: quad("concrete", a0, b0, b1, a1, shade(c, 0.9))
				else: quad("concrete", b0, a0, a1, b1, shade(c, 0.9))
		block_solid(v(4, 60, 16), Transform3D(Basis(Vector3.UP, a), d * 8 + v(0, 30, 0)))
		shade_boxes.append([v(-1.4, 0, 0), v(1.4, 150, 9), Transform3D(Basis(Vector3.UP, a), Vector3.ZERO)])
	turned("concrete", Vector3.ZERO, [[0, 6.2], [H * 0.62, 5.0]], c, 6)
	turned("paint", v(0, H * 0.62, 0), [[-4, 5.0], [0, 12.0], [3, 14.6]], col("e9e7e0"), 36)
	turned("glass", v(0, H * 0.62, 0), [[3, 14.4], [6.4, 15.2]], col("1f2d36"), 36)
	turned("paint", v(0, H * 0.62, 0), [[6.4, 15.6], [7.6, 15.4]], col("c23b2e"), 36)
	turned("glass", v(0, H * 0.62, 0), [[7.6, 14.6], [10.4, 13.8]], col("1f2d36"), 36)
	turned("paint", v(0, H * 0.62, 0), [[10.4, 14.2], [12, 13.2], [15, 5.0], [15.1, 0]], col("e9e7e0"), 36)
	turned("concrete", v(0, H * 0.62, 0), [[14, 4.2], [48, 2.9], [48.1, 4.6], [51, 4.6], [51.1, 2.6]], c, 16)
	turned("metal", v(0, H * 0.62 + 51, 0), [[0, 2.2], [25, 1.3], [25, 0.9], [50, 0.6], [50, 0.3], [74, 0.08]], col("eceae4"), 10)
	turned("concrete", Vector3.ZERO, [[0, 22], [3.4, 21.6], [3.8, 0]], shade(c, 0.95), 24)
	hard_round(21.8, 3.6)
	hard(v(12, 240, 12), Vector3.ZERO)
	dark(v(-4, 0, -4), v(4, 240, 4)); dark(v(-10, H * 0.62, -10), v(10, H * 0.62 + 12, 10))

func _needle() -> void:
	foot = v(40, 40, 184)
	var w := col("f1eee4")
	for s in 3:
		var a := s * TAU / 3
		for q: float in [-1.0, 1.0]:
			var last := Vector3.ZERO
			for k in 19:
				var u := k / 18.0
				var r := 4.0 + 15 * pow(1 - minf(1.0, u / 0.72), 1.9) + (9.0 * pow(maxf(0, (u - 0.72) / 0.28), 1.6))
				var e := v(sin(a) * r, u * 142, cos(a) * r) + v(cos(a), 0, -sin(a)) * q * (1.5 - u * 0.5)
				if k > 0: rod("metal", last, e, 0.75, w)
				last = e
		for k in 12:
			var u := (k + 0.5) / 18.0
			var r := 4.0 + 15 * pow(1 - minf(1.0, u / 0.72), 1.9)
			var e := v(sin(a) * r, u * 142, cos(a) * r)
			rod("metal", e - v(cos(a), 0, -sin(a)) * 1.4, e + v(cos(a), 0, -sin(a)) * 1.4, 0.35, w)
		block_solid(v(4.2, 20, 5), Transform3D(Basis(Vector3.UP, a), v(sin(a) * 16.5, 10, cos(a) * 16.5)))
	turned("glass", Vector3.ZERO, [[0, 2.6], [142, 2.2]], col("26343a"), 6)
	turned("paint", Vector3.ZERO, [[0, 14], [4.5, 14], [5, 15], [5.5, 14.6], [5.6, 0]], w, 30)
	turned("glass", Vector3.ZERO, [[0.6, 14.1], [4.0, 14.1]], col("26343a"), 30)
	turned("paint", v(0, 138, 0), [[0, 3], [4, 12], [6.4, 20.5], [7.2, 20.5], [7.6, 16]], w, 40)
	turned("glass", v(0, 138, 0), [[7.4, 15.6], [10.6, 16.6]], col("26343a"), 40)
	turned("paint", v(0, 138, 0), [[10.6, 18], [11.2, 18], [13.5, 11], [15, 9], [15.1, 6]], col("e9a03a"), 40)
	turned("paint", v(0, 138, 0), [[15, 6], [20, 3.2], [20.1, 2.2], [24, 1.2]], w, 20)
	rod("metal", v(0, 160, 0), v(0, 184, 0), 0.22, w)
	hard_round(14.4, 5.5); hard(v(6, 140, 6), Vector3.ZERO)
	dark(v(-2, 0, -2), v(2, 140, 2)); dark(v(-13, 143, -13), v(13, 149, 13))

func _twins() -> void:
	foot = v(104, 54, 330)
	var g := col("9fb0b8")
	slab("stone", 50, 0, 5.5, 25, col("cfc7b8"))
	hard(v(100, 5.5, 50), Vector3.ZERO)
	for s in 2:
		turn(s * PI)
		for k in 14: quad("glass", v(-46 + k * 6.6, 0.4, 25.03), v(-41 + k * 6.6, 0.4, 25.03), v(-41 + k * 6.6, 4.6, 25.03), v(-46 + k * 6.6, 4.6, 25.03), col("22323a"))
	flat()
	for s: float in [-1.0, 1.0]:
		var at := v(s * 25, 5.5, 0)
		var parts := [[0.0, 190.0, 17.0], [190.0, 226.0, 14.6], [226.0, 250.0, 11.8], [250.0, 268.0, 8.8], [268.0, 280.0, 5.6]]
		for p: Array in parts:
			var y: float = p[0]
			while y < p[1] - 0.1:                    # every floor: a dark band of glass under a steel sunshade
				var h: float = minf(6.0, p[1] - y)
				star8("tower", at, p[2], y, y + h * 0.72, g)
				star8("metal", at, p[2] + 0.35, y + h * 0.72, y + h, col("d3d9da"))
				y += h
			star8("metal", at, p[2], p[1] - 0.05, p[1], col("b9c0c2"), true)
		turned("metal", at, [[280, 4.4], [286, 3.0], [286.1, 1.6], [296, 1.2], [296.2, 2.2], [298.4, 2.2], [298.5, 0.6], [324, 0.06]], col("dfe3e4"), 16)
		hard(v(30, 280, 30), at)
		dark(at + v(-13, 0, -13), at + v(13, 226, 13)); dark(at + v(-6, 226, -6), at + v(6, 290, 6))
	box("metal", v(-10, 118, -2.4), v(10, 124.5, 2.4), col("c4ccce"), "")
	box("glass", v(-10, 119.6, -2.46), v(10, 123.4, 2.46), col("1f2d36"), "tb")
	for s: float in [-1.0, 1.0]: rod("metal", v(0, 118, 0), v(s * 9.5, 84, 0), 0.7, col("c4ccce"))

func star8(m: String, at: Vector3, r: float, y0: float, y1: float, c: Color, cap_only := false) -> void:
	var n := 32
	for i in n:
		var ra := func(k: int) -> float: return r * (1.0 if k % 4 in [0, 1] else 0.88)
		var a := TAU * i / n; var b := TAU * (i + 1) / n
		var p := at + v(sin(a), 0, cos(a)) * float(ra.call(i)); var q := at + v(sin(b), 0, cos(b)) * float(ra.call(i + 1))
		if not cap_only: quad(m, p + v(0, y0, 0), q + v(0, y0, 0), q + v(0, y1, 0), p + v(0, y1, 0), c)
		else: quad(m, p + v(0, y1, 0), q + v(0, y1, 0), at + v(0, y1, 0), at + v(0, y1, 0), c)

func _heaven() -> void:
	foot = v(84, 84, 40)
	var w := col("e9e5da")
	for k in 3:
		var r := 40.0 - k * 6.5
		turned("stone", v(0, k * 2.0, 0), [[0, r], [1.7, r - 0.2], [1.75, r + 0.3], [2.0, r + 0.3], [2.01, 0]], w, 56)
		for i in 56:
			var a := TAU * i / 56
			if absf(sin(a)) < 0.12 or absf(cos(a)) < 0.12: continue
			box("stone", v(sin(a) * r - 0.14, k * 2.0 + 2, cos(a) * r - 0.14), v(sin(a) * r + 0.14, k * 2.0 + 3.2, cos(a) * r + 0.14), w, "b")
			var b := a + TAU / 56
			rod("stone", v(sin(a) * r, k * 2.0 + 2.9, cos(a) * r), v(sin(b) * r, k * 2.0 + 2.9, cos(b) * r), 0.12, w)
		hard_round(r, 2, v(0, k * 2.0, 0))
		for s in 4:
			turn(s * PI / 2)
			for j in 5: box("stone", v(-3.5, k * 2.0, r + j * 0.6 - 0.2), v(3.5, k * 2.0 + 2 - (j + 1) * 0.33, r + 0.6 + j * 0.6), w, "bk")
			for j in 5: block_solid(v(7, 2 - (j + 1) * 0.33, 0.8), xf * Transform3D(Basis(), v(0, k * 2.0 + 1 - (j + 1) * 0.165, r + j * 0.6 + 0.2)))
		flat()
	var red := col("8f2a20")
	var blue := col("1f3f7a")
	var y := 6.0
	for e: Array in [[12.0, 5.2, 16.0, 11.0], [10.0, 3.4, 13.6, 8.6], [7.8, 3.4, 11.4, 0.6]]:
		turned("paint", v(0, y, 0), [[0, e[0]], [e[1], e[0]]], red, 36)
		for i in 24:
			var a := TAU * i / 24
			turned("paint", v(sin(a) * (e[0] + 0.2), y, cos(a) * (e[0] + 0.2)), [[0, 0.32], [e[1], 0.32]], col("a8342a"), 8)
			if i % 2 == 0: lancet(Transform3D(Basis(Vector3.UP, a + TAU / 48), v(sin(a + TAU / 48), 0, cos(a + TAU / 48)) * (e[0] + 0.02) + v(0, y + 0.3, 0)), 0.8, e[1] - 1.0, false, "b8862a")
		turned("paint", v(0, y + e[1] - 0.9, 0), [[0, e[0] + 0.3], [0.9, e[0] + 1.1]], col("2f7f6a"), 36)
		var rise: float = 2.7 if e[3] > 1 else 7.0
		turned("paint", v(0, y + e[1], 0), [[0, e[0]], [0.1, e[2] - 0.3], [0.35, e[2]]], col("5c2018"), 48)
		turned("tile", v(0, y + e[1], 0), [[0.35, e[2]], [0.35 + rise * 0.35, lerpf(e[2], e[3], 0.5)], [0.35 + rise, e[3]]], blue, 48)
		y += e[1] + rise + 0.2
	turned("metal", v(0, y - 0.6, 0), [[0, 1.2], [0.6, 1.5], [1.4, 0.8], [2.2, 1.1], [3.0, 0.9], [3.8, 0.0]], col("e0b84a"), 16)
	hard(v(20, 14, 20), v(0, 6, 0))
	dark(v(-9, 6, -9), v(9, 24, 9)); dark(v(-14, 0, -30), v(14, 6, 30)); dark(v(-30, 0, -14), v(30, 6, 14))

func _sagrada() -> void:
	foot = v(66, 90, 150)
	var c := col("cdb48c")
	gabled("stone", 14, -36, 30, 36, 9, c, col("8f7a5c"), 0.2)
	xf = Transform3D(Basis(Vector3.UP, PI / 2), Vector3.ZERO)
	gabled("stone", 9, -26, 26, 32, 8, c, col("8f7a5c"), 0.2)
	flat()
	for s: float in [-1.0, 1.0]:
		for k in 7:
			lancet(Transform3D(Basis(Vector3.UP, s * PI / 2), v(s * 14, 5, 25 - k * 8.4)), 1.7, 15, false, ["2f5f7a", "7a3a2f", "3f7a4a"][k % 3])
			lancet(Transform3D(Basis(Vector3.UP, s * PI / 2), v(s * 14, 23, 25 - k * 8.4)), 1.4, 9, false, ["7a5a2f", "2f5f7a", "6a2f4a"][k % 3])
			turned("stone", v(s * 14.6, 0, 20.8 - k * 8.4), [[0, 1.5], [22, 1.0], [38, 0.7], [44, 0.05]], shade(c, 0.95), 8)
	var spire4 := func(at: Vector3, h: float, r: float, tip: String) -> void:
		turned("stone", at, [[0, r], [h * 0.4, r * 0.95], [h * 0.65, r * 0.78], [h * 0.82, r * 0.52], [h * 0.93, r * 0.26], [h * 0.94, r * 0.34], [h, r * 0.1]], c, 16)
		for k in 12:
			for i in 8:
				var a := TAU * i / 8
				var u := 0.42 + k * 0.038
				var rr := r * (0.95 if u < 0.5 else lerpf(0.93, 0.5, (u - 0.5) / 0.32)) + 0.02
				box("glass", at + v(sin(a) * rr - 0.25, h * u, cos(a) * rr - 0.25), at + v(sin(a) * rr + 0.25, h * u + h * 0.022, cos(a) * rr + 0.25), Color(0.1, 0.08, 0.06), "tb")
		turned("tile", at + v(0, h, 0), [[0, 0.3], [0.8, 1.2], [1.8, 1.3], [2.6, 0.7], [3.6, 0.9], [4.2, 0.0]], col(tip), 10)
		hard(v(r * 1.8, h * 0.8, r * 1.8), at)
		dark(at + v(-r * 0.65, 0, -r * 0.65), at + v(r * 0.65, h * 0.85, r * 0.65))
	for z: float in [1.0, -1.0]:
		for k in 4: spire4.call(v(-12.6 + k * 8.4, 0, 33 if z > 0 else -39), 78.0 + (12 if k in [1, 2] else 0), 3.2, ["e8b52a", "c8322a", "f1ede2", "e8b52a"][k])
	for p: Array in [[v(0, 30, -6), 104.0, 6.0], [v(-9, 30, 2), 74.0, 3.8], [v(9, 30, 2), 74.0, 3.8], [v(-9, 30, -14), 74.0, 3.8], [v(9, 30, -14), 74.0, 3.8], [v(0, 30, -26), 82.0, 4.4]]:
		spire4.call(p[0], p[1], p[2], "f1ede2")
	for x: float in [-8.4, 0.0, 8.4]:
		niche(Transform3D(Basis(), v(x, 0, 36.3)), 2.6 if x != 0 else 3.2, 13 if x != 0 else 18, shade(c, 1.05), Color(0.13, 0.1, 0.07))
		box("stone", v(x - 4, 0, 30), v(x + 4, 20, 36.3), c, "bk")
		quad("stone", v(x - 4, 20, 36.3), v(x + 4, 20, 36.3), v(x, 30, 36.3), v(x, 30, 36.3), c)
	hard(v(28, 38, 66), v(0, 0, -3)); hard(v(52, 34, 18), Vector3.ZERO)
	dark(v(-13.8, 0, -35.8), v(13.8, 36, 29.8)); dark(v(-25.8, 0, -8.8), v(25.8, 32, 8.8))

func _brandenburg() -> void:
	foot = v(66, 16, 28)
	var c := col("d3c4a0")
	steps(32, 6, 0.6, 2, c)
	for k in 6:
		var x := -16.5 + k * 6.6
		for z: float in [-4.6, 4.6]: column(v(x, 0.6, z), 0.9, 13.5, c)
		box("stone", v(x - 0.6, 0.6, -3.6), v(x + 0.6, 14, 3.6), shade(c, 0.95), "b")
		hard(v(1.8, 14, 11), v(x, 0, 0))
	box("stone", v(-18.6, 14, -6), v(18.6, 16.4, 6), c, "")
	box("stone", v(-19.2, 16.4, -6.6), v(19.2, 17.1, 6.6), shade(c, 1.06), "")
	box("stone", v(-15.5, 17.1, -4.8), v(15.5, 21, 4.8), c, "b")
	box("stone", v(-16, 20.4, -5.2), v(16, 21, 5.2), shade(c, 1.06), "")
	for k in 12: box("stone", v(-18 + k * 3.27 - 0.35, 14.8, -6.1), v(-18 + k * 3.27 + 0.35, 16.0, 6.1), shade(c, 0.85), "tb")
	for s: float in [-1.0, 1.0]:
		box("stone", v(s * 26 - 5, 0.6, -5), v(s * 26 + 5, 9.4, 5), shade(c, 0.98), "b")
		xf = Transform3D(Basis(), v(s * 26, 0, 0))
		quad("slate", v(5.6, 9.4, 5.6), v(5.6, 9.4, -5.6), v(0, 12, -5.6), v(0, 12, 5.6), col("7f8f86"))
		quad("slate", v(-5.6, 9.4, -5.6), v(-5.6, 9.4, 5.6), v(0, 12, 5.6), v(0, 12, -5.6), col("7f8f86"))
		for q in 2:
			xf = Transform3D(Basis(Vector3.UP, q * PI), v(s * 26, 0, 0))
			quad("stone", v(-5.4, 9.4, 5.5), v(5.4, 9.4, 5.5), v(0, 11.9, 5.5), v(0, 11.9, 5.5), c)
			for k in 4: column(v(-3.9 + k * 2.6, 0.6, 5.9), 0.42, 8.0, c)
			box("stone", v(-5.2, 8.6, 5), v(5.2, 9.4, 6.5), c, "k")
		flat()
		hard(v(10, 12, 13), v(s * 26, 0, 0))
		dark(v(s * 26 - 5, 0, -5), v(s * 26 + 5, 10, 5))
	# the chariot with its four horses
	var b := col("4f7a68")
	for k in 4:
		var x := -2.7 + k * 1.8
		turned("paint", v(x, 22.6, 2.4), [[0, 0.35], [0.5, 0.62], [1.1, 0.55], [1.4, 0.2]], b, 8)
		rod("paint", v(x, 23.2, 0.8), v(x, 23.4, 3.0), 0.5, b)
		rod("paint", v(x, 23.4, 2.8), v(x, 25.0, 3.8), 0.26, b)
		rod("paint", v(x, 25.0, 3.6), v(x, 24.7, 4.5), 0.2, b)
		for e: Vector3 in [v(-0.3, 0, 0.9), v(0.3, 0, 0.9), v(-0.3, 0, 2.9), v(0.3, 0, 3.3)]: rod("paint", v(x, 23.1, e.z) + v(e.x, 0, 0), v(x + e.x, 21, e.z), 0.13, b)
	for s: float in [-1.0, 1.0]: rod("paint", v(s * 1.1, 22.1, -1.4), v(s * 1.25, 22.1, -1.4), 1.1, b)
	box("paint", v(-0.9, 22, -2.4), v(0.9, 23.6, -0.4), b, "")
	turned("paint", v(0, 23.4, -1.4), [[0, 0.6], [1.4, 0.36], [2.2, 0.42], [2.5, 0.16], [2.6, 0.25], [3.0, 0.24], [3.2, 0]], b, 10)
	for s: float in [-1.0, 1.0]: quad("paint", v(0, 25.2, -1.5), v(s * 1.9, 26.6, -2.1), v(s * 1.6, 24.4, -2.0), v(0, 24.4, -1.5), b); quad("paint", v(0, 24.4, -1.52), v(s * 1.6, 24.4, -2.02), v(s * 1.9, 26.6, -2.12), v(0, 25.2, -1.52), b)
	rod("metal", v(0.7, 23.6, -1.0), v(0.7, 28, -1.0), 0.06, b)
	dark(v(-18, 14, -5.9), v(18, 21, 5.9))

func arched(w: float, h: float, z: float, open_w: float, spring: float, c: Color, m := "stone") -> void:
	## A wall slab across x, from -z to z, with one round-topped opening.
	for s: float in [-1.0, 1.0]:
		box(m, v(minf(s * w, s * open_w), 0, -z), v(maxf(s * w, s * open_w), spring, z), c, "b")
		hard(v(w - open_w, h, z * 2), v(s * (w + open_w) * 0.5, 0, 0))
		dark(v(minf(s * w, s * open_w), 0, -z), v(maxf(s * w, s * open_w), h, z))
	for j in 12:
		var a := PI * j / 12; var b := PI * (j + 1) / 12
		var p := v(cos(a) * open_w, spring + sin(a) * open_w, 0); var q := v(cos(b) * open_w, spring + sin(b) * open_w, 0)
		for e: float in [z, -z]:
			var o := v(0, 0, e)
			if e > 0: quad(m, q + o, p + o, v(p.x, h, e), v(q.x, h, e), c)
			else: quad(m, p + o, q + o, v(q.x, h, e), v(p.x, h, e), c)
		quad(m, p + v(0, 0, z), q + v(0, 0, z), q - v(0, 0, z), p - v(0, 0, z), shade(c, 0.7))
	for s: float in [-1.0, 1.0]:
		var x0 := minf(s * w, s * open_w); var x1 := maxf(s * w, s * open_w)
		quad(m, v(x0, spring, z), v(x1, spring, z), v(x1, h, z), v(x0, h, z), c)
		quad(m, v(x1, spring, -z), v(x0, spring, -z), v(x0, h, -z), v(x1, h, -z), c)
		if s > 0: quad(m, v(w, spring, z), v(w, spring, -z), v(w, h, -z), v(w, h, z), c)
		else: quad(m, v(-w, spring, -z), v(-w, spring, z), v(-w, h, z), v(-w, h, -z), c)
	quad(m, v(-w, h, z), v(w, h, z), v(w, h, -z), v(-w, h, -z), c)

func _gateway() -> void:
	foot = v(44, 20, 30)
	var c := col("d0a878")
	steps(20, 8, 0.8, 3, c)
	arched(19, 19, 6.5, 4.4, 8.5, c)
	for s: float in [-1.0, 1.0]:
		for q in 2:
			turn(q * PI)
			niche(Transform3D(Basis(), v(s * 11.8, 0.8, 6.5)), 2.6, 9, shade(c, 1.05), Color(0.16, 0.11, 0.07))
			for x: float in [4.9, 8.4, 15.2, 18.6]: box("stone", v(s * x - 0.4, 0.8, 6.5), v(s * x + 0.4, 18, 7.0), shade(c, 1.08), "bk")
		flat()
		for z: float in [-5.0, 5.0]:
			var p := v(s * 8.0, 19, z)
			turned("stone", p, [[0, 1.8], [4.6, 1.6], [4.7, 2.3], [5.2, 2.3], [5.3, 1.6], [6.4, 1.7], [7.6, 1.0], [8.2, 0.0]], c, 8)
			for k in 8: lancet(Transform3D(Basis(Vector3.UP, (k + 0.5) * PI / 4), p + v(0, 1.2, 0) + v(sin((k + 0.5) * PI / 4), 0, cos((k + 0.5) * PI / 4)) * 1.62), 0.4, 2.6, false, "2a1c12")
	for y: float in [16.4, 18.6]: box("stone", v(-19.4, y, -6.9), v(19.4, y + 0.6, 6.9), shade(c, 1.1), "")
	turned("stone", v(0, 19.2, 0), [[0, 6.4], [1.6, 6.4], [1.7, 7.0], [2.1, 7.0], [2.2, 5.9], [4.5, 5.2], [6.4, 3.4], [7.6, 0.6], [8.6, 0.04]], c, 28)

func _indiagate() -> void:
	foot = v(32, 18, 44)
	var c := col("d6b483")
	steps(15, 8, 1.0, 3, c)
	arched(13.5, 31, 6.4, 4.8, 17.5, c)
	xf = Transform3D(Basis(), v(0, 0, 0))
	for y: float in [19.0, 27.0, 30.4]: box("stone", v(-14, y, -6.9), v(14, y + 0.7, 6.9), shade(c, 1.1), "")
	for q in 2:
		turn(q * PI + PI / 2)
		niche(Transform3D(Basis(), v(0, 1, 13.5)), 2.6, 13, shade(c, 1.06), Color(0.2, 0.14, 0.08), true)
		turn(q * PI)
		for s: float in [-1.0, 1.0]:
			for x: float in [6.0, 12.6]: box("stone", v(s * x - 0.7, 1, 6.4), v(s * x + 0.7, 19, 6.8), shade(c, 1.06), "bk")
	flat()
	box("stone", v(-11, 31, -5), v(11, 34.5, 5), c, "b")
	box("stone", v(-8, 34.5, -4), v(8, 37, 4), c, "b")
	turned("stone", v(0, 37, 0), [[0, 5], [0.8, 5], [1.2, 3.8], [2.6, 3.4], [3.0, 0]], c, 24)

func _parthenon() -> void:
	foot = v(44, 82, 20)
	var c := col("dfcfa8")
	turned("ground" if false else "stone", Vector3.ZERO, [[0, 56], [2.4, 50], [2.5, 0]], col("a89878"), 28)
	hard_round(55, 0.45)
	for k in 5: hard_round(54.4 - k * 1.1, 0.88 + k * 0.38)          # the slope can be walked up
	for k in 3: box("stone", v(-17.4 + k * 0.7, 2.4 + k * 0.5, -36.7 + k * 0.7), v(17.4 - k * 0.7, 2.9 + k * 0.5, 36.7 - k * 0.7), shade(c, 0.95 + 0.05 * (k % 2)), "b")
	hard(v(33, 1.5, 72), v(0, 2.4, 0))
	var y := 3.9
	for k in 8:
		for z: float in [-34.2, 34.2]: column(v(-14.7 + k * 4.2, y, z), 0.95, 10.4, shade(c, 0.93 + 0.1 * (k % 3) * 0.5))
	for k in range(1, 16):
		for s: float in [-1.0, 1.0]:
			if s > 0 and k in [7, 8]: 
				turned("stone", v(s * 14.7, y, -34.2 + k * 4.275), [[0, 1.2], [0.5, 0.95], [2.2 + (k % 2) * 2, 0.92], [2.3 + (k % 2) * 2, 0]], c, 14)
				continue
			column(v(s * 14.7, y, -34.2 + k * 4.275), 0.95, 10.4, shade(c, 0.93 + 0.05 * (k % 3)))
	for s: float in [-1.0, 1.0]:
		hard(v(2, 11, 70), v(s * 14.7, y, 0)); hard(v(12, 11, 2), v(s * 9.5, y, 34.2)); hard(v(12, 11, 2), v(s * 9.5, y, -34.2))
		for z: Array in ([[-35.4, 35.4]] if s < 0 else [[-35.4, -6], [6, 35.4]]):
			box("stone", v(s * 14.7 - 1.0, y + 10.4, z[0]), v(s * 14.7 + 1.0, y + 13.6, z[1]), c, "")
			dark(v(s * 14.7 - 0.9, y + 10.4, z[0]), v(s * 14.7 + 0.9, y + 13.6, z[1]))
	for q in 2:
		turn(q * PI)
		box("stone", v(-15.7, y + 10.4, 33.2), v(15.7, y + 13.6, 35.4), c, "")
		for k in 15: box("stone", v(-14.9 + k * 2.13 - 0.35, y + 12.0, 35.4), v(-14.9 + k * 2.13 + 0.35, y + 13.4, 35.6), shade(c, 0.85), "k")
		box("stone", v(-16.4, y + 13.6, 32.6), v(16.4, y + 14.1, 36.2), shade(c, 1.05), "")
		quad("stone", v(-16.2, y + 14.1, 35.2), v(16.2, y + 14.1, 35.2), v(0, y + 18.4, 35.2), v(0, y + 18.4, 35.2), c)
		quad("stone", v(16.2, y + 14.1, 33), v(-16.2, y + 14.1, 33), v(0, y + 18.4, 33), v(0, y + 18.4, 33), c)
		quad("stone", v(16.4, y + 14.1, 36), v(16.4, y + 14.1, 32.8), v(0, y + 18.8, 32.8), v(0, y + 18.8, 36), shade(c, 1.05))
		quad("stone", v(-16.4, y + 14.1, 32.8), v(-16.4, y + 14.1, 36), v(0, y + 18.8, 36), v(0, y + 18.8, 32.8), shade(c, 1.05))
	flat()
	for s: float in [-1.0, 1.0]:                 # what is left of the inner walls
		for z: Array in [[-24, -8, 9.0], [-8, 2, 5.0], [10, 24, 7.5]]:
			box("stone", v(s * 9 - 0.6, y, z[0]), v(s * 9 + 0.6, y + z[2], z[1]), shade(c, 0.95), "b")
			hard(v(1.2, z[2], z[1] - z[0]), v(s * 9, y, (z[0] + z[1]) * 0.5))

func _sands() -> void:
	foot = v(112, 54, 120)
	var g := col("7f98a6")
	slab("stone", 52, 0, 8, 22, col("d9d3c6"))
	hard(v(104, 8, 44), Vector3.ZERO)
	for s in 2:
		turn(s * PI)
		for k in 16: quad("glass", v(-50 + k * 6.3, 0.4, 22.03), v(-44.6 + k * 6.3, 0.4, 22.03), v(-44.6 + k * 6.3, 7, 22.03), v(-50 + k * 6.3, 7, 22.03), col("22323a"))
	flat()
	var H := 100.0
	for t in 3:
		var x := -34.0 + t * 34
		var n := 25
		for leg: float in [-1.0, 1.0]:
			var at := func(u: float) -> float: return leg * (4.6 + 9.0 * pow(1 - minf(1, u * 1.15), 2.0) * (1.0 if leg > 0 else 0.55))
			for k in n:
				var u0 := float(k) / n; var u1 := float(k + 1) / n
				var y0 := 8 + u0 * (H - 8); var y1 := 8 + u1 * (H - 8)
				var z0: float = at.call(u0); var z1: float = at.call(u1)
				var a := v(x - 10.5, y0, z0 + leg * 4.0); var b := v(x + 10.5, y0, z0 + leg * 4.0)
				var c := v(x + 10.5, y1, z1 + leg * 4.0); var d := v(x - 10.5, y1, z1 + leg * 4.0)
				var hm := (y1 - y0) * 0.3
				if leg > 0:
					quad("tower", a, b, c, d, g)
					box("paint", v(x - 10.7, y1 - hm, z1 + 3.2), v(x + 10.7, y1, z1 + 4.8), col("eceae3"), "k")
				else:
					quad("tower", b, a, d, c, g)
					box("paint", v(x - 10.7, y1 - hm, z1 - 4.8), v(x + 10.7, y1, z1 - 3.2), col("eceae3"), "f")
				quad("concrete", v(x + 10.5, y0, z0 + 4), v(x + 10.5, y0, z0 - 4), v(x + 10.5, y1, z1 - 4), v(x + 10.5, y1, z1 + 4), col("e4e0d6"))
				quad("concrete", v(x - 10.5, y0, z0 - 4), v(x - 10.5, y0, z0 + 4), v(x - 10.5, y1, z1 + 4), v(x - 10.5, y1, z1 - 4), col("e4e0d6"))
				if leg > 0: quad("glass", v(x + 10.5, y0, z0 - 4), v(x - 10.5, y0, z0 - 4), v(x - 10.5, y1, z1 - 4), v(x + 10.5, y1, z1 - 4), col("1f2d36"))
				else: quad("glass", v(x - 10.5, y0, z0 + 4), v(x + 10.5, y0, z0 + 4), v(x + 10.5, y1, z1 + 4), v(x - 10.5, y1, z1 + 4), col("1f2d36"))
		hard(v(21, H, 18), v(x, 0, 0))
		dark(v(x - 10, 8, -8), v(x + 10, H, 8))
	# the long ship on top
	var n := 26
	for k in n:
		var x0 := lerpf(-54, 60, float(k) / n); var x1 := lerpf(-54, 60, float(k + 1) / n)
		var w0 := 10.5 * pow(maxf(0.02, 1 - pow(absf(x0 - 3) / 57.5, 2.6)), 0.6); var w1 := 10.5 * pow(maxf(0.02, 1 - pow(absf(x1 - 3) / 57.5, 2.6)), 0.6)
		for s: float in [-1.0, 1.0]:
			var a := v(x0, H + 6, s * w0); var b := v(x1, H + 6, s * w1)
			var c := v(x1, H + 1, s * w1 * 0.45); var d := v(x0, H + 1, s * w0 * 0.45)
			if s > 0: quad("paint", d, c, b, a, col("eceae3"))
			else: quad("paint", c, d, a, b, col("eceae3"))
		quad("paint", v(x0, H + 1, -w0 * 0.45), v(x1, H + 1, -w1 * 0.45), v(x1, H + 1, w1 * 0.45), v(x0, H + 1, w0 * 0.45), col("b9b6ac"))
		quad("grass", v(x0, H + 5.9, w0), v(x1, H + 5.9, w1), v(x1, H + 5.9, -w1), v(x0, H + 5.9, -w0), Color(0.5, 0.6, 0.4))
	quad("glass", v(-30, H + 6.1, 9), v(44, H + 6.1, 9), v(44, H + 6.1, 4), v(-30, H + 6.1, 4), col("3fa3b8"))
	hard(v(110, 6, 18), v(3, H, 0))
	dark(v(-48, H + 1, -7), v(54, H + 6, 7))

func _sophia() -> void:
	foot = v(84, 84, 56)
	var c := col("c98f78")
	var lead := col("7c8b92")
	slab("stone", 34, 0, 13, 36, c)
	slab("stone", 34.4, 12.6, 13.4, 36.4, shade(c, 1.12))
	box("stone", v(-19, 13, -26), v(19, 25, 26), c, "b")
	for s: float in [-1.0, 1.0]:
		for z: float in [-13.0, 13.0]: box("stone", v(minf(s * 19, s * 27), 13, z - 4.6), v(maxf(s * 19, s * 27), 30, z + 4.6), shade(c, 1.04), "b")
		var half: Array = []
		for k in 9: half.append([sin(PI / 2 * k / 8) * 11.5, maxf(0.02, cos(PI / 2 * k / 8) * 16.4)])
		turned("stone", v(0, 13, s * 17), [[0, 16.6], [10, 16.6], [10.2, 17.2], [10.8, 17.2]], c, 32)
		turned("slate", v(0, 23.6, s * 17), half, lead, 32)
		for k in 8: lancet(Transform3D(Basis(Vector3.UP, (0 if s > 0 else PI) - 1.2 + k * 0.34), v(0, 17, s * 17) + Basis(Vector3.UP, (0 if s > 0 else PI) - 1.2 + k * 0.34) * v(0, 0, 16.62)), 0.8, 4.6, true)
		for y: float in [3.0, 8.2]:
			for k in 11:
				lancet(Transform3D(Basis(Vector3.UP, s * PI / 2), v(s * 34, y, -30 + k * 6)), 0.9, 3.6, true)
				if absf(-27.5 + k * 5.5) > 4 or y > 5: lancet(Transform3D(Basis(Vector3.UP, 0.0 if s > 0 else PI), v(-27.5 + k * 5.5, y, s * 36)), 0.9, 3.6, true)
		for x: float in [-28.0, 28.0]: dome(v(x, 13.4, s * 29), 4.6, lead, "slate")
	niche(Transform3D(Basis(), v(0, 0.1, 36)), 2.4, 7.5, shade(c, 1.1), Color(0.12, 0.08, 0.06), true)
	turned("stone", v(0, 25, 0), [[0, 17.6], [6, 17.4], [6.1, 18.4], [6.8, 18.4]], c, 40)
	for k in 32: lancet(Transform3D(Basis(Vector3.UP, TAU * k / 32), v(sin(TAU * k / 32), 0, cos(TAU * k / 32)) * 17.5 + v(0, 26.4, 0)), 0.7, 3.8, true)
	var big: Array = []
	for k in 11: big.append([sin(PI / 2 * k / 10) * 13.6, maxf(0.02, cos(PI / 2 * k / 10) * 17.8)])
	turned("slate", v(0, 31.8, 0), big, lead, 44)
	rod("metal", v(0, 45, 0), v(0, 49.5, 0), 0.16, col("e0b84a"))
	look["minaret"] = "needle"
	for x: float in [-38.0, 38.0]:
		for z: float in [-38.0, 38.0]: minaret(v(x, 0, z), 52, shade(c, 1.1) if x < 0 else col("d8cdb8"))
	hard(v(68, 13, 72), Vector3.ZERO); hard(v(38, 20, 60), v(0, 13, 0)); hard(v(30, 12, 30), v(0, 31, 0))
	dark(v(-33.8, 0, -35.8), v(33.8, 13, 35.8)); dark(v(-18.8, 13, -28), v(18.8, 28, 28)); dark(v(-12.5, 28, -12.5), v(12.5, 41, 12.5))

func _obelisk() -> void:
	foot = v(20, 20, 122)
	var c := col("e3dccb")
	turned("paving", Vector3.ZERO, [[0, 26], [0.4, 25.6], [0.41, 0]], col("cbbfa8"), 40)
	for s in 4:
		turn(s * PI / 2)
		quad("stone", v(-6, 0, 6), v(6, 0, 6), v(4.1, 110, 4.1), v(-4.1, 110, 4.1), c)
		quad("stone", v(-4.1, 110, 4.1), v(4.1, 110, 4.1), v(0, 121, 0), v(0, 121, 0), shade(c, 1.05))
		for x: float in [-1.2, 1.2]: quad("glass", v(x - 0.4, 107, 4.2), v(x + 0.4, 107, 4.2), v(x + 0.4, 108.4, 4.18), v(x - 0.4, 108.4, 4.18), col("15191c"))
		flat()
	for k in 24:
		var a := TAU * k / 24
		rod("metal", v(sin(a) * 23, 0.4, cos(a) * 23), v(sin(a) * 23, 9, cos(a) * 23), 0.07, col("d8d6ce"))
	hard(v(12, 110, 12), Vector3.ZERO)
	dark(v(-4.6, 0, -4.6), v(4.6, 112, 4.6))

func _pearl() -> void:
	foot = v(64, 64, 260)
	var p := col("b84a6a")
	var c := col("cfd3d4")
	turned("concrete", Vector3.ZERO, [[0, 30], [2.2, 29], [2.6, 0]], col("d4cfc4"), 32)
	hard_round(29.6, 2.3)
	for s in 3:
		var a := s * TAU / 3 + 0.4
		var d := v(sin(a), 0, cos(a))
		turned("concrete", d * 7.5, [[2, 2.6], [178, 2.3]], c, 14)
		rod("concrete", d * 26 + v(0, 2, 0), d * 8 + v(0, 52, 0), 2.0, c)
		hard(v(5, 60, 5), d * 7.5); block_solid(v(5, 20, 5), Transform3D(Basis(), d * 23 + v(0, 10, 0)))
		sphere(d * 13.5 + v(0, 34, 0), 3.6, p)
		for k in 5: sphere(d * 0.0 + v(0, 84 + k * 14, 0), 4.0, p) if s == 0 else null
		shade_boxes.append([d * 7.5 + v(-1.8, 0, -1.8), d * 7.5 + v(1.8, 176, 1.8), Transform3D.IDENTITY])
	sphere(v(0, 56, 0), 18, p)
	sphere(v(0, 168, 0), 14.5, p)
	turned("concrete", v(0, 180, 0), [[0, 4], [26, 3.4]], c, 14)
	sphere(v(0, 210, 0), 5.6, p)
	turned("metal", v(0, 214, 0), [[0, 2.2], [14, 1.5], [14, 0.9], [44, 0.1]], col("e6e8e8"), 10)
	dark(v(-12, 45, -12), v(12, 68, 12)); dark(v(-9.5, 159, -9.5), v(9.5, 178, 9.5))

func sphere(at: Vector3, r: float, c: Color) -> void:
	var rings: Array = []
	for k in 15: rings.append([-cos(PI * k / 14) * r, maxf(0.01, sin(PI * k / 14) * r)])
	turned("tile", at, rings, c, 28)
	turned("glass", at, [[-r * 0.16, r * 0.995], [r * 0.16, r * 0.995]], col("1f2d36"), 28)

func _goose() -> void:
	foot = v(56, 56, 66)
	var c := col("b98f63")
	slab("stone", 24, 0, 4.2, 24, col("a8957a"))
	hard(v(48, 4.2, 48), Vector3.ZERO)
	for k in 8: box("stone", v(-3, 0, 24 + k * 0.5 - 0.01), v(3, 4.2 - (k + 1) * 0.47, 24.5 + k * 0.5), col("b8a88c"), "bk")
	for k in 4: hard(v(6, 4.2 - (k + 1) * 0.94, 1.0), v(0, 0, 24.5 + k))
	var y := 4.2
	for t in 7:
		var r := 12.6 - t * 1.25
		var h := 9.0 - t * 0.55
		for s in 4:
			turn(s * PI / 2)
			quad("brick", v(-r, y, r), v(r, y, r), v(r - 0.4, y + h, r - 0.4), v(-r + 0.4, y + h, r - 0.4), c)
			var n: int = [9, 9, 7, 7, 5, 5, 5][t]
			for k in n + 1:
				var x := lerpf(-r + 0.4, r - 0.4, float(k) / n)
				box("brick", v(x - 0.22, y, r - 0.5), v(x + 0.22, y + h, r + 0.12), shade(c, 1.08), "bk")
			lancet(Transform3D(Basis(), v(0, y + h * 0.22, r - 0.15)), 0.8, h * 0.45, true, "1c140e")
		flat()
		for k in 4: box("brick", v(-r - 0.1 - k * 0.22, y + h + k * 0.28, -r - 0.1 - k * 0.22), v(r + 0.1 + k * 0.22, y + h + (k + 1) * 0.28, r + 0.1 + k * 0.22), shade(c, 0.9 + 0.08 * (k % 2)), "")
		dark(v(-r + 0.5, y, -r + 0.5), v(r - 0.5, y + h, r - 0.5))
		if t == 0: hard(v(r * 2, 50, r * 2), v(0, y, 0))
		y += h + 1.1
	var r := 5.4
	for s in 4:
		turn(s * PI / 2)
		quad("slate", v(-r, y, r), v(r, y, r), v(0, y + 4, 0), v(0, y + 4, 0), col("6f6a5c"))
	flat()
	turned("tile", v(0, y + 3.4, 0), [[0, 1.0], [0.8, 1.4], [2.0, 0.6], [2.6, 0.9], [4.0, 0.04]], col("4f7a68"), 14)

func _arun() -> void:
	foot = v(74, 74, 76)
	var c := col("dcd6c6")
	var tint := ["7fa39a", "c98f6a", "b9b27a", "8f9fb8"]
	var prang := func(at: Vector3, s: float) -> void:
		var y := 0.0
		for k in 13:                      # steep terraces, each covered with bits of china
			var u := k / 13.0
			var r := (15.0 * pow(1 - u, 1.35) + 3.2) * s
			var h := (2.2 + 1.2 * u) * s
			for q in 2:
				xf = Transform3D(Basis(Vector3.UP, q * PI / 4), at)
				var e := r * (1.0 if q == 0 else 0.86)
				box("stone", v(-e, y, -e), v(e, y + h, e), c.lerp(col(tint[k % 4]), 0.28), "b")
				if k < 6: block_solid(v(e * 2, h, e * 2), xf * Transform3D(Basis(), v(0, y + h * 0.5, 0)))
				box("stone", v(-e - 0.25 * s, y + h * 0.8, -e - 0.25 * s), v(e + 0.25 * s, y + h, e + 0.25 * s), shade(c, 1.1), "")
			y += h
		xf = Transform3D.IDENTITY
		turned("stone", at + v(0, y, 0), [[0, 4.0 * s], [6 * s, 3.7 * s], [13 * s, 2.9 * s], [18 * s, 1.6 * s], [20 * s, 0.5 * s], [27 * s, 0.05]], c.lerp(col("7fa39a"), 0.2), 16)
		for k in 8:
			var a := TAU * k / 8
			for j in 5: turned("stone", at + v(sin(a) * 3.9 * s * (1 - j * 0.1), y + j * 2.8 * s, cos(a) * 3.9 * s * (1 - j * 0.1)), [[0, 0.35 * s], [1.5 * s, 0.3 * s], [2.4 * s, 0.02]], col(tint[j % 4]).lerp(c, 0.4), 6)
		rod("metal", at + v(0, y + 24 * s, 0), at + v(0, y + 30 * s, 0), 0.12, col("e0b84a"))
	prang.call(Vector3.ZERO, 1.0)
	for x: float in [-26.0, 26.0]:
		for z: float in [-26.0, 26.0]:
			prang.call(v(x, 0, z), 0.4)
			hard(v(5, 26, 5), v(x, 0, z)); dark(v(x - 4, 0, z - 4), v(x + 4, 18, z + 4))
	for s in 4:
		turn(s * PI / 2)
		for k in 22: box("stone", v(-1.8, 0, 15 + k * 0.34), v(1.8, 11 - k * 0.5, 15.34 + k * 0.34), shade(c, 1.05), "bk")
		block_solid(v(3.6, 11, 4), xf * Transform3D(Basis(), v(0, 3, 17)))
	flat()
	hard(v(12, 60, 12), Vector3.ZERO)
	dark(v(-14, 0, -14), v(14, 6, 14)); dark(v(-8, 6, -8), v(8, 26, 8)); dark(v(-3, 26, -3), v(3, 52, 3))
