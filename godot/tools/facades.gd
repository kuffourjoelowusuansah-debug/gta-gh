extends RefCounted
## Buildings in the style of each city (see LOOKS in plans.gd), and the small things on the pavement.

var b: SceneTree              # the builder with its mesh tools
var r := RandomNumberGenerator.new()
var L: Dictionary
var m := "brick"
var props := {}
var size := []                # height of the walls and of the roof of the last house
var shell := {}               # several neighbours are drawn as one
var fine := {}
var boards := {}

func col(h: String) -> Color: return b.col(h)
func shade(c: Color, k: float) -> Color: return b.shade(c, k)
func some(a: Array) -> Variant: return a[r.randi() % a.size()]
func v(x: float, y: float, z: float) -> Vector3: return Vector3(x, y, z)

## A row of houses. x = 0 is the left end as seen from the street, +z looks at the street.
func row(from: Vector3, yaw: float, length: float, deep: float, half: float, right_open: bool, left_open: bool) -> void:
	L = b.look
	r.seed = b.rng.randi()
	var turn := Basis(Vector3.UP, yaw)
	var x := 0.0
	var wide := half > 7
	var since := 0.0
	while x < length - 5:
		var w := r.randf_range(9, 15) if not L.get("narrow", false) else r.randf_range(7, 11.5)
		if b.id == "london" or b.id == "sydney": w = r.randf_range(6.5, 11)
		var tall: bool = r.randf() < L.get("tower", 0.0) * (1.0 if wide else 0.45) and deep > 10
		if tall: w = r.randf_range(16, 24)
		if length - x - w < 7: w = length - x
		if w > 26: tall = false
		var g := Node3D.new()
		g.name = "Building"
		if tall: b.add(b.town, g)
		var o := from + turn * v(x + w * 0.5, 0, 0)
		o.y = b.KERB
		b.xf = Transform3D(turn, o)
		if tall:
			var fl: Array = L["tower_floors"]
			var n := r.randi_range(fl[0], fl[1])
			if b.id == "newyork" and r.randf() < 0.7: stone_tower(g, w, deep, n, [0.62, 0.84])
			else: b.tower(g, w, deep, n)
		else:
			g.free()
			house(w, deep, r.randi_range(L["floors"][0], L["floors"][1]), x + w > length - 0.1 and right_open, x < 0.1 and left_open)
			since += w
			if since > 34: flush(); since = 0.0
		x += w
	flush()
	b.finish_shadows()

func flush() -> void:
	if shell.is_empty(): return
	b.xf = Transform3D.IDENTITY
	var g := Node3D.new()
	g.name = "Houses"
	b.add(b.town, g)
	b.surf = shell; b.finish("Shell", g, 0, false)
	b.surf = fine; b.finish("Detail", g, 110, false)
	b.surf = boards; b.finish("Signs", g, 210, false)
	shell = {}; fine = {}; boards = {}
	b.surf = {}

func q(k: String, x0: float, x1: float, y0: float, y1: float, z: float, c: Color, t: Variant = null) -> void:
	b.quad(k, v(x0, y0, z), v(x1, y0, z), v(x1, y1, z), v(x0, y1, z), c, t)

func house(w: float, deep: float, floors: int, right_open: bool, left_open: bool) -> void:
	m = some(L["walls"])
	var paint := col(some(L["paint"][m]))
	var trim := col(some(L["trim"]))
	var gh: float = L["gh"]
	var fh: float = L["fh"]
	var top := gh + (floors - 1) * fh
	var shops := r.randf() < float(L["shops"])
	var seed_now := r.randi()
	var place: Transform3D = b.xf
	b.surf = shell
	# the shell: all four sides and the roof
	r.seed = seed_now
	face(w, gh, fh, floors, paint, trim, shops, false)
	for side: Array in [[1.0, right_open], [-1.0, left_open]]:
		var s: float = side[0]
		b.xf = place * Transform3D(Basis(Vector3.UP, s * PI / 2), v(s * w * 0.5, 0, -deep * 0.5))
		if side[1]: face(deep, gh, fh, floors, paint, trim, false, false)
		else: q(m, -deep * 0.5, deep * 0.5, 0, top, 0, shade(paint, 0.82), shade(paint, 0.92))
	b.xf = place * Transform3D(Basis(Vector3.UP, PI), v(0, 0, -deep))
	q(m, -w * 0.5, w * 0.5, 0, top, 0, shade(paint, 0.8), shade(paint, 0.9))
	b.xf = place
	var high := roof(w, deep, top, floors, paint, trim)
	b.surf = fine
	b.shade_boxes.append([v(-w * 0.5 + 0.05, 0, -deep + 0.05), v(w * 0.5 - 0.05, top - 0.02, -0.26), place])
	if high > 1.5: b.shade_boxes.append([v(-w * 0.5 + 0.05, top - 0.02, -deep * 0.72), v(w * 0.5 - 0.05, top + high * 0.72, -deep * 0.28), place])
	# frames, balconies, goods: only near you
	r.seed = seed_now
	face(w, gh, fh, floors, paint, trim, shops, true)
	for side: Array in [[1.0, right_open], [-1.0, left_open]]:
		if side[1]:
			b.xf = place * Transform3D(Basis(Vector3.UP, side[0] * PI / 2), v(side[0] * w * 0.5, 0, -deep * 0.5))
			face(deep, gh, fh, floors, paint, trim, false, true)
	b.xf = place
	b.surf = boards
	signs(w, gh, fh, floors, shops)
	b.surf = {}
	size = [top, high]
	b.block_solid(v(w, top + 1, deep), place * Transform3D(Basis(), v(0, (top + 1) * 0.5, -deep * 0.5)), true)

## One side of a house with its windows. `near` draws the fine parts instead of the wall.
func face(w: float, gh: float, fh: float, floors: int, paint: Color, trim: Color, shops: bool, near: bool) -> void:
	var bays := maxi(2, int(round(w / float(L["bay"]))))
	var bw := w / bays
	var win: Array = L["win"]
	var hw := minf(float(win[0]), bw * 0.5 - 0.3)
	var arch: bool = L.get("arch", false)
	var frame := trim if L["panes"] != "slide" else col("4a4f52")
	var shut: Variant = col(some(L["shutters"])) if L.has("shutters") else null
	if shops:
		var n := maxi(1, int(round(w / 5.0)))
		for i in n: shop(-w * 0.5 + w * i / n, -w * 0.5 + w * (i + 1) / n, gh, near)
	else:
		for i in bays:
			var a := -w * 0.5 + i * bw
			var door := i == bays / 2
			if near: detail(a, a + bw, 0.0, hw, 0.12 if door else 1.0, 2.75, trim, frame, null, door, false)
			else: opening(a, a + bw, 0, gh, hw, 0.12 if door else 1.0, 2.75, paint, trim, false)
		if not near and L.get("stoop", false): porch(w, gh, trim)
		if near and L.get("steps", false): b.box("concrete", v(-1.0, 0, 0), v(1.0, 0.14, 0.7), col("b9b4a8"), "bk")
	for f in floors - 1:
		var y := gh + f * fh
		for i in bays:
			var a := -w * 0.5 + i * bw
			if near: detail(a, a + bw, y, hw, win[2], float(win[2]) + float(win[1]), trim, frame, shut, false, arch)
			else: opening(a, a + bw, y, y + fh, hw, win[2], float(win[2]) + float(win[1]), paint, trim, arch)
	var top := gh + (floors - 1) * fh
	if not near:
		if L["cornice"] > 0:
			var c: float = L["cornice"]
			b.box("concrete", v(-w * 0.5, top - 0.35, 0), v(w * 0.5, top - 0.12, c * 0.55), shade(trim, 0.9), "k")
			b.box("concrete", v(-w * 0.5, top - 0.12, 0), v(w * 0.5, top + 0.08, c), shade(trim, 0.96), "k")
			b.box("concrete", v(-w * 0.5, gh - 0.14, 0), v(w * 0.5, gh + 0.06, 0.14), shade(trim, 0.9), "k")
		if L.get("beams", false):              # dark timbers in the upper walls
			var c := col("4a3324")
			for f in floors - 1:
				var y := gh + f * fh
				b.box("paint", v(-w * 0.5, y - 0.12, 0), v(w * 0.5, y + 0.1, 0.06), c, "k")
				b.box("paint", v(-w * 0.5, y + 0.86, 0), v(w * 0.5, y + 0.98, 0.05), c, "k")
				for i in bays + 1:
					var x := -w * 0.5 + i * bw
					b.box("paint", v(maxf(-w * 0.5, x - 0.09), y, 0), v(minf(w * 0.5, x + 0.09), y + fh, 0.055), c, "k")
					if i < bays and (i + f) % 2 == 0:
						var p := v(x + 0.1, y + 0.1, 0.05); var q2 := v(x + bw * 0.5 - hw - 0.05, y + fh - 0.1, 0.05)
						b.quad("paint", p, p + v(0.16, 0, 0), q2 + v(0.0, 0, 0), q2 - v(0.16, 0, 0), c)
			b.box("paint", v(-w * 0.5, top - 0.18, 0), v(w * 0.5, top, 0.06), c, "k")
		if L.get("mud", false):                # buttresses and the ends of beams
			for i in bays + 1:
				var x := clampf(-w * 0.5 + i * bw, -w * 0.5 + 0.25, w * 0.5 - 0.25)
				b.turned("plaster", v(x, 0, 0.02), [[0, 0.34], [top * 0.8, 0.24], [top + 1.1, 0.16], [top + 1.5, 0.0]], paint, 7)
				if i < bays:
					for f in floors: b.rod("paint", v(x + bw * 0.5, gh + f * fh - 0.45, 0), v(x + bw * 0.5, gh + f * fh - 0.45, 0.5), 0.05, col("5a3a24"))
		# balcony slabs are seen from afar
		for f in floors - 1:
			var y := gh + f * fh
			match L.get("balcony", ""):
				"iron": if (f in L["balcony_rows"]) : b.box("concrete", v(-w * 0.5 + 0.1, y - 0.12, 0), v(w * 0.5 - 0.1, y + 0.05, 0.62), shade(trim, 0.9), "k")
				"slab": if (f in L["balcony_rows"]) and w > 8:
					b.box("concrete", v(-w * 0.5 + 0.3, y - 0.12, 0), v(w * 0.5 - 0.3, y + 0.04, 1.15), shade(trim, 0.9), "k")
					b.box("concrete" if f % 2 == 0 or b.id == "tokyo" else "glass", v(-w * 0.5 + 0.3, y + 0.04, 1.07), v(w * 0.5 - 0.3, y + 1.0, 1.15), shade(paint, 0.96) if f % 2 == 0 or b.id == "tokyo" else col("4c6a70"), "b")
				"wood": if (f in L["balcony_rows"]):
					var c := shade(col("6b4226"), r.randf_range(0.8, 1.3))
					b.box("paint", v(-w * 0.5 + 0.2, y - 0.14, 0), v(w * 0.5 - 0.2, y + 0.02, 1.15), c, "k")
					b.box("paint", v(-w * 0.5 + 0.2, y + 0.3, 1.08), v(w * 0.5 - 0.2, y + 0.95, 1.15), shade(c, 1.15), "")
				"box2": if (f in L["balcony_rows"]):
					for i in bays:
						if (i + int(w)) % 2 != 0: continue
						var x := -w * 0.5 + (i + 0.5) * bw
						b.box("concrete", v(x - bw * 0.45, y - 0.12, 0), v(x + bw * 0.45, y + 0.02, 1.0), shade(trim, 0.85), "k")
						b.box("concrete", v(x - bw * 0.45, y + 0.02, 0.92), v(x + bw * 0.45, y + 0.98, 1.0), shade(paint, 0.92), "b")
						for s: float in [-1.0, 1.0]: b.box("concrete", v(x + s * bw * 0.45 - 0.04, y + 0.02, 0), v(x + s * bw * 0.45 + 0.04, y + 0.98, 0.95), shade(paint, 0.85), "bk")
				"lace": if (f in L["balcony_rows"]):
					b.box("concrete", v(-w * 0.5 + 0.05, y - 0.16, 0), v(w * 0.5 - 0.05, y + 0.02, 1.7), shade(trim, 0.95), "k")
					if f == mini(1, floors - 2): b.quad("slate", v(-w * 0.5, y + fh - 0.35, 1.85), v(w * 0.5, y + fh - 0.35, 1.85), v(w * 0.5, y + fh + 0.1, 0.02), v(-w * 0.5, y + fh + 0.1, 0.02), col("5f7a78"))
		return
	for f in floors - 1:
		var y := gh + f * fh
		match L.get("balcony", ""):
			"iron":
				if f in L["balcony_rows"]: rail(-w * 0.5 + 0.12, w * 0.5 - 0.12, y + 0.05, 0.58, 0.95, 0.13, col("16181a"))
				else:
					for i in bays: rail(-w * 0.5 + (i + 0.5) * bw - hw - 0.05, -w * 0.5 + (i + 0.5) * bw + hw + 0.05, y + 0.25, 0.1, 0.7, 0.13, col("16181a"))
			"lace": if f in L["balcony_rows"]:
				var c := trim
				rail(-w * 0.5 + 0.08, w * 0.5 - 0.08, y + 0.02, 1.64, 1.0, 0.11, c)
				var n := maxi(2, int(w / 2.6))
				for i in n + 1:
					var x := lerpf(-w * 0.5 + 0.1, w * 0.5 - 0.1, float(i) / n)
					b.box("paint", v(x - 0.045, y, 1.58), v(x + 0.045, y + fh - 0.35, 1.67), c, "bt")
				var x := -w * 0.5 + 0.1             # the lace along the top
				while x < w * 0.5 - 0.15:
					b.quad("paint", v(x, y + fh - 0.75, 1.63), v(x + 0.05, y + fh - 0.75, 1.63), v(x + 0.2, y + fh - 0.35, 1.63), v(x + 0.13, y + fh - 0.35, 1.63), c)
					b.quad("paint", v(x + 0.2, y + fh - 0.75, 1.63), v(x + 0.25, y + fh - 0.75, 1.63), v(x + 0.12, y + fh - 0.35, 1.63), v(x + 0.05, y + fh - 0.35, 1.63), c)
					x += 0.25
				b.box("paint", v(-w * 0.5 + 0.1, y + fh - 0.8, 1.61), v(w * 0.5 - 0.1, y + fh - 0.74, 1.66), c, "")
			"box":
				for i in bays:
					if r.randf() > 0.42: continue
					var x := -w * 0.5 + (i + 0.5) * bw
					if r.randf() < 0.4:           # a carved wooden bay window
						var c := col(some(["6b4226", "5a3620", "7d5230"]))
						b.box("paint", v(x - 0.95, y + 0.35, 0), v(x + 0.95, y + 2.6, 0.75), c, "k")
						for j in 9: b.box("paint", v(x - 0.88 + j * 0.2, y + 0.95, 0.75), v(x - 0.81 + j * 0.2, y + 2.2, 0.79), shade(c, 1.5), "kbt")
						for j in 6: b.box("paint", v(x - 0.88, y + 0.98 + j * 0.23, 0.75), v(x + 0.86, y + 1.04 + j * 0.23, 0.785), shade(c, 1.4), "k")
						b.box("paint", v(x - 1.05, y + 2.6, 0), v(x + 1.05, y + 2.72, 0.88), shade(c, 0.8), "k")
					else:
						b.box("concrete", v(x - 1.2, y - 0.1, 0), v(x + 1.2, y + 0.06, 1.05), shade(paint, 0.9), "k")
						rail(x - 1.15, x + 1.15, y + 0.06, 1.0, 0.95, 0.14, col(some(["3a3f3c", "7a4a2a", "2f5f58"])))
						if r.randf() < float(L.get("washing", 0)): washing(x - 1.0, y + 0.1, 1.06)
	if L.get("ac", 0.0) > 0:
		for f in floors - 1:
			for i in bays:
				if r.randf() < float(L["ac"]) * 0.45:
					var x := -w * 0.5 + (i + 1) * bw - 0.32
					var y := gh + f * fh + 0.35
					b.box("plastic", v(x - 0.38, y, 0.02), v(x + 0.38, y + 0.55, 0.34), col("d8d6ce"), "k")
					b.box("plastic", v(x - 0.3, y + 0.06, 0.34), v(x + 0.1, y + 0.49, 0.35), col("4a4d4f"), "k")
	if r.randf() < float(L.get("fire", 0)) and shops and floors > 3: fire_escape(w, gh, fh, floors, bw)

func washing(x: float, y: float, z: float) -> void:
	for k in 4:
		var c := col(some(["e9e4d8", "2f5f8c", "a33b2b", "d8a21c", "f4f1e8"]))
		q("inside", x, x + 0.42, y + 0.05, y + 0.85, z, c)
		x += 0.5

func rail(x0: float, x1: float, y: float, z: float, h: float, gap: float, c: Color) -> void:
	b.box("metal", v(x0, y + h - 0.04, z - 0.02), v(x1, y + h, z + 0.03), c, "b")
	b.box("metal", v(x0, y + 0.08, z - 0.01), v(x1, y + 0.11, z + 0.02), c, "")
	var x := x0
	while x < x1:
		q("metal", x, x + 0.022, y, y + h, z + 0.01, c)
		b.quad("metal", v(x + 0.022, y, z - 0.01), v(x, y, z - 0.01), v(x, y + h, z - 0.01), v(x + 0.022, y + h, z - 0.01), c)
		x += gap

## The wall of one bay with a hole in it, the glass set back in the hole.
func opening(x0: float, x1: float, y0: float, y1: float, hw: float, lo: float, hi: float, paint: Color, trim: Color, arch: bool) -> void:
	var cx := (x0 + x1) * 0.5
	var a := cx - hw
	var c := cx + hw
	var w0 := y0 + lo
	var w1 := minf(y0 + hi, y1 - 0.3)
	var d := -0.22
	q(m, x0, a, y0, y1, 0, shade(paint, 0.94), paint)
	q(m, c, x1, y0, y1, 0, shade(paint, 0.94), paint)
	q(m, a, c, y0, w0, 0, shade(paint, 0.92))
	q(m, a, c, w1, y1, 0, paint)
	var s := shade(trim if L.get("surround", false) else paint, 0.72)
	b.quad("paint", v(a, w0, 0), v(a, w0, d), v(a, w1, d), v(a, w1, 0), s)
	b.quad("paint", v(c, w0, d), v(c, w0, 0), v(c, w1, 0), v(c, w1, d), s)
	b.quad("paint", v(a, w1, d), v(c, w1, d), v(c, w1, 0), v(a, w1, 0), shade(s, 0.55))
	b.quad("paint", v(a, w0, 0), v(c, w0, 0), v(c, w0, d), v(a, w0, d), shade(trim, 0.95))
	var g := col(some(["10181d", "16222a", "0d1418", "2b2620", "39424a", "4a4438"]))
	q("glass", a, c, w0, w1, d, shade(g, 1.2), g)
	if arch:           # a pointed head over the window
		for k in 6:
			var t0 := PI * k / 6
			var t1 := PI * (k + 1) / 6
			var p0 := v(cx + cos(t0) * hw, w1 + sin(t0) * hw * 0.95, 0.012)
			var p1 := v(cx + cos(t1) * hw, w1 + sin(t1) * hw * 0.95, 0.012)
			b.quad("glass", v(cx, w1, 0.012), p0, p1, p1, g)
	if L.get("surround", false):
		var t := 0.16
		b.box("concrete", v(a - t, w1, 0), v(c + t, w1 + 0.24, 0.07), shade(trim, 0.92), "k")
		b.box("concrete", v(a - t, w0 - 0.13, 0), v(c + t, w0, 0.12), shade(trim, 0.92), "k")

func detail(x0: float, x1: float, y0: float, hw: float, lo: float, hi: float, trim: Color, frame: Color, shut: Variant, door: bool, arch: bool) -> void:
	var cx := (x0 + x1) * 0.5
	var a := cx - hw
	var c := cx + hw
	var w0 := y0 + lo
	var w1 := y0 + hi
	var z := -0.17
	if door:
		var dc := col(some(L["front"]))
		b.box("paint", v(a, w0, -0.2), v(c, w1 - 0.5, -0.12), dc, "kb")
		for k in 4: b.box("paint", v(a + 0.1 + (k % 2) * hw, w0 + 0.15 + (k / 2) * 1.0, -0.12), v(a + 0.02 + hw * (0.85 + k % 2), w0 + 0.95 + (k / 2) * 1.0, -0.1), shade(dc, 1.35), "k")
		b.box("metal", v(c - 0.18, w0 + 1.0, -0.12), v(c - 0.12, w0 + 1.12, -0.05), col("d6b45c"), "k")
		return
	var t := 0.05
	for x: float in [a, c - t]: b.box("paint", v(x, w0, z - 0.05), v(x + t, w1, z), frame, "kbt")
	for y: float in [w0, w1 - t]: b.box("paint", v(a, y, z - 0.05), v(c, y + t, z), frame, "klr")
	match L["panes"]:
		"sash":
			var mid := lerpf(w0, w1, 0.5)
			b.box("paint", v(a, mid - 0.03, z - 0.05), v(c, mid + 0.03, z + 0.02), frame, "klr")
			for x: float in [cx - 0.015]: b.box("paint", v(x, w0, z - 0.05), v(x + 0.03, w1, z - 0.01), frame, "kbt")
			for y: float in [lerpf(w0, mid, 0.5), lerpf(mid, w1, 0.5)]: b.box("paint", v(a, y, z - 0.05), v(c, y + 0.03, z - 0.01), frame, "klr")
		"french":
			b.box("paint", v(cx - 0.05, w0, z - 0.05), v(cx + 0.05, w1, z + 0.01), frame, "kbt")
			for s: float in [-0.5, 0.5]: b.box("paint", v(cx + s * hw - 0.012, w0, z - 0.05), v(cx + s * hw + 0.012, w1, z - 0.02), frame, "kbt")
			for k in 3: b.box("paint", v(a, lerpf(w0, w1, 0.3 + k * 0.22), z - 0.05), v(c, lerpf(w0, w1, 0.3 + k * 0.22) + 0.025, z - 0.02), frame, "klr")
		"slide": b.box("paint", v(cx - 0.03, w0, z - 0.05), v(cx + 0.03, w1, z + 0.01), frame, "kbt")
		"lattice":
			var wood := col(some(["6b4226", "3f5f58", "7d5230"]))
			for s: float in [-1.0, 1.0]:
				var h := hw * 0.94
				b.box("paint", v(cx + s * (hw + h * 0.5) - h * 0.5, w0, 0.02), v(cx + s * (hw + h * 0.5) + h * 0.5, w1, 0.07), wood, "k")
				for k in 8: b.box("paint", v(cx + s * (hw + h * 0.5) - h * 0.42, w0 + 0.1 + k * (w1 - w0 - 0.15) / 8, 0.07), v(cx + s * (hw + h * 0.5) + h * 0.42, w0 + 0.16 + k * (w1 - w0 - 0.15) / 8, 0.09), shade(wood, 1.4), "k")
	if shut != null:
		for s: float in [-1.0, 1.0]:
			var h := minf(hw * 0.95, (x1 - x0) * 0.5 - hw - 0.04)
			var x := cx + s * (hw + h * 0.5 + 0.02)
			b.box("paint", v(x - h * 0.5, w0, 0.02), v(x + h * 0.5, w1, 0.06), shut, "k")
			for k in 14: q("paint", x - h * 0.42, x + h * 0.42, w0 + 0.08 + k * (w1 - w0) / 14.6, w0 + 0.12 + k * (w1 - w0) / 14.6, 0.064, shade(shut, 0.7))
	if (b.id == "london" or b.id == "paris") and r.randf() < 0.2:      # a box of flowers
		b.box("paint", v(a, w0 - 0.02, 0.02), v(c, w0 + 0.2, 0.24), col("3a2a20"), "k")
		for k in 9:
			var fc := col(some(["c8283c", "e9688a", "f2f0ea", "d8a21c", "3f7a35", "3f7a35"]))
			b.turned("plastic", v(lerpf(a + 0.06, c - 0.06, k / 8.0), w0 + 0.18, 0.13 + (k % 2) * 0.05), [[0, 0.03], [0.08, 0.08], [0.16, 0.0]], fc, 5)

func shop(x0: float, x1: float, h: float, near: bool) -> void:
	var f: Color = col(L["front"][absi(int(x0 * 7.3 + x1 * 3.1 + b.sign_no)) % L["front"].size()]) if false else col(some(L["front"]))
	var wall := col(some(["d8d2c4", "c9b79a", "b9c4c4", "d9c59c"]))
	var p := 0.22
	var a := x0 + p
	var c := x1 - p
	var top := h - 1.35
	var z := -3.3
	if not near:
		b.box("paint", v(x0, 0, -0.25), v(a, h - 0.15, 0.05), f, "kbt")
		b.box("paint", v(c, 0, -0.25), v(x1, h - 0.15, 0.05), f, "kbt")
		b.box("paint", v(a, top, -0.25), v(c, h - 0.15, 0.03), f, "klr")
		b.box("paint", v(x0, h - 0.15, -0.1), v(x1, h, 0.2), shade(f, 1.15), "k")
		q("inside", a, c, 0, top, z, shade(wall, 0.6))
		b.quad("inside", v(a, 0, -0.2), v(a, 0, z), v(a, top, z), v(a, top, -0.2), shade(wall, 0.5))
		b.quad("inside", v(c, 0, z), v(c, 0, -0.2), v(c, top, -0.2), v(c, top, z), shade(wall, 0.5))
		b.quad("inside", v(a, 0.03, -0.2), v(c, 0.03, -0.2), v(c, 0.03, z), v(a, 0.03, z), col("6d5a48"))
		b.quad("inside", v(a, top, z), v(c, top, z), v(c, top, -0.2), v(a, top, -0.2), col("a09a8e"))
		for k in 2: b.box("lamp", v(lerpf(a, c, 0.3 + k * 0.4) - 0.35, top - 0.08, -1.7), v(lerpf(a, c, 0.3 + k * 0.4) + 0.35, top - 0.03, -1.5), col("ffe9c4"), "t")
		return
	b.shop_goods(x0 + p, x1 - p, h)
	var d := lerpf(a, c, 0.5) - 0.5
	for s: Array in [[a, d], [d + 1.0, c]]:
		b.box("paint", v(s[0], 0, -0.2), v(s[1], 0.55, 0.0), f, "k")
		b.box("paint", v(s[0] + 0.12, 0.1, 0.0), v(s[1] - 0.12, 0.45, 0.02), shade(f, 1.35), "k")
		q("pane", s[0], s[1], 0.55, top, -0.08, Color(0.55, 0.65, 0.68, 0.16))
		var n := maxi(1, int((s[1] - s[0]) / 1.3))
		for i in n + 1: b.box("paint", v(lerpf(s[0], s[1], float(i) / n) - 0.03, 0.55, -0.12), v(lerpf(s[0], s[1], float(i) / n) + 0.03, top, -0.04), f, "kbt")
		b.box("paint", v(s[0], top - 0.55, -0.12), v(s[1], top - 0.49, -0.04), f, "klr")
	q("pane", d, d + 1.0, 0.1, 2.15, -0.12, Color(0.55, 0.65, 0.68, 0.2))
	for x: float in [d + 0.02, d + 0.9]: b.box("paint", v(x, 0.03, -0.16), v(x + 0.08, 2.2, -0.08), shade(f, 1.2), "kbt")
	b.box("paint", v(d, 2.12, -0.16), v(d + 1.0, 2.22, -0.08), shade(f, 1.2), "klr")

func signs(w: float, gh: float, fh: float, floors: int, shops: bool) -> void:
	if not shops: return
	var n := maxi(1, int(round(w / 5.0)))
	for i in n:
		var a := -w * 0.5 + w * i / n
		var c := -w * 0.5 + w * (i + 1) / n
		b.sign_board(a, c, gh - 1.25)
		if r.randf() < float(L["awning"]): awning(a + 0.15, c - 0.15, gh - 1.38, 1.5 if b.id != "sydney" else 2.3)
	if r.randf() < float(L.get("upright", 0)):
		var k := r.randi() % 8
		var u := Rect2((k % 4) * 0.25, (k / 4) * 0.5, 0.25, 0.5)
		var x := (w * 0.5 - 0.35) * (1 if r.randf() < 0.5 else -1)
		var y0 := gh + 0.3
		var y1 := y0 + minf(4.6, (floors - 1) * fh - 0.5)
		if y1 - y0 > 2:
			b.box("paint", v(x - 0.12, y0 - 0.05, 0.1), v(x + 0.12, y1 + 0.05, (y1 - y0) * 0.27 + 0.25), col("2a2d30"), "k")
			var d := (y1 - y0) * 0.27
			b.quad("upright", v(x + 0.13, y0, 0.18 + d), v(x + 0.13, y0, 0.18), v(x + 0.13, y1, 0.18), v(x + 0.13, y1, 0.18 + d), Color.WHITE, null, u)
			b.quad("upright", v(x - 0.13, y0, 0.18), v(x - 0.13, y0, 0.18 + d), v(x - 0.13, y1, 0.18 + d), v(x - 0.13, y1, 0.18), Color.WHITE, null, u)
	if L.get("boards", false) and floors > 4 and r.randf() < 0.35 and w > 8:
		var k := r.randi() % 8
		var bw := minf(w - 2, 9.0)
		var y := gh + fh * 1.2
		b.box("paint", v(-bw * 0.5 - 0.1, y - 0.1, 0.02), v(bw * 0.5 + 0.1, y + bw * 0.5 + 0.1, 0.4), col("1b1e21"), "k")
		b.quad("board", v(-bw * 0.5, y, 0.41), v(bw * 0.5, y, 0.41), v(bw * 0.5, y + bw * 0.5, 0.41), v(-bw * 0.5, y + bw * 0.5, 0.41), Color.WHITE, null, Rect2((k % 2) * 0.5, (k / 2) * 0.25, 0.5, 0.25))

func awning(a: float, c: float, y: float, out: float) -> void:
	var k := col(some(["7a1f2b", "1f4f3a", "123a6b", "c8531c", "d8a21c", "e9e4d8"]))
	var n := maxi(3, int((c - a) / 0.45))
	for i in n:
		var x0 := lerpf(a, c, float(i) / n)
		var x1 := lerpf(a, c, float(i + 1) / n)
		var cc := k if i % 2 == 0 or b.id == "paris" else col("ece7da")
		b.quad("paint", v(x0, y - 0.55, out), v(x1, y - 0.55, out), v(x1, y, 0.03), v(x0, y, 0.03), cc)
		b.quad("paint", v(x1, y - 0.56, out), v(x0, y - 0.56, out), v(x0, y - 0.01, 0.03), v(x1, y - 0.01, 0.03), shade(cc, 0.55))
		q("paint", x0, x1, y - 0.78, y - 0.55, out, cc)
	b.shade_boxes.append([v(a, y - 0.45, 0.1), v(c, y - 0.4, out - 0.05), b.xf])

func roof(w: float, deep: float, top: float, floors: int, paint: Color, trim: Color) -> float:
	var kind: String = L["roof"]
	if kind == "gable":
		if L.has("eaves"): return eaved(w, deep, top, paint, trim)
		var rc := shade(col(L["roof_c"]), r.randf_range(0.85, 1.15))
		var h := deep * float(L.get("pitch", 0.3))
		for s: Array in [[0.35, -deep * 0.5, 0.0], [-deep - 0.35, -deep * 0.5, 1.0]]:
			if s[2] == 0.0: b.quad("slate", v(-w * 0.5, top - 0.1, s[0]), v(w * 0.5, top - 0.1, s[0]), v(w * 0.5, top + h, s[1]), v(-w * 0.5, top + h, s[1]), rc)
			else: b.quad("slate", v(w * 0.5, top - 0.1, s[0]), v(-w * 0.5, top - 0.1, s[0]), v(-w * 0.5, top + h, s[1]), v(w * 0.5, top + h, s[1]), rc)
		for s: float in [-1.0, 1.0]:
			var x := s * w * 0.5
			var p0 := v(x, top - 0.02, 0); var p1 := v(x, top - 0.02, -deep); var p2 := v(x, top + h - 0.05, -deep * 0.5)
			if s > 0: b.quad(m, p0, p1, p2, p2, shade(paint, 0.9))
			else: b.quad(m, p1, p0, p2, p2, shade(paint, 0.9))
		if L.has("chimney"):
			for s: float in ([-1.0, 1.0] if w > 8 else [1.0]):
				var x := s * (w * 0.5 - 0.45)
				var z := -deep * 0.5 + (1.6 if s > 0 else -1.4)
				b.box("brick", v(x - 0.4, top, z - 0.75), v(x + 0.4, top + h + 1.1, z + 0.75), col(L["chimney"]), "b")
				b.box("concrete", v(x - 0.47, top + h + 1.1, z - 0.82), v(x + 0.47, top + h + 1.22, z + 0.82), col("b0aa9c"), "")
				for k in 4: b.turned("concrete", v(x, top + h + 1.22, z - 0.55 + k * 0.37), [[0, 0.13], [0.45, 0.1], [0.46, 0.06]], col("b5694a"), 7)
		return h
	if kind == "hip": return eaved(w, deep, top, paint, trim)
	if kind == "mansard":
		var rc := shade(col(L["roof_c"]), r.randf_range(0.9, 1.1))
		var h := 3.1
		var i := 1.15
		b.quad("slate", v(-w * 0.5, top, 0.05), v(w * 0.5, top, 0.05), v(w * 0.5, top + h, -i), v(-w * 0.5, top + h, -i), rc)
		b.quad("slate", v(w * 0.5, top, -deep), v(-w * 0.5, top, -deep), v(-w * 0.5, top + h, -deep + i), v(w * 0.5, top + h, -deep + i), rc)
		b.quad("paint", v(-w * 0.5, top + h, -i), v(w * 0.5, top + h, -i), v(w * 0.5, top + h + 0.9, -deep * 0.5), v(-w * 0.5, top + h + 0.9, -deep * 0.5), shade(rc, 1.25))
		b.quad("paint", v(w * 0.5, top + h, -deep + i), v(-w * 0.5, top + h, -deep + i), v(-w * 0.5, top + h + 0.9, -deep * 0.5), v(w * 0.5, top + h + 0.9, -deep * 0.5), shade(rc, 1.25))
		for s: float in [-1.0, 1.0]:
			var x := s * w * 0.5
			var a := v(x, top, 0.05); var c := v(x, top, -deep); var d := v(x, top + h, -deep + i); var e := v(x, top + h, -i)
			if s > 0: b.quad("stone", a, c, d, e, shade(paint, 0.85))
			else: b.quad("stone", c, a, e, d, shade(paint, 0.85))
			b.box("stone", v(x - 0.35 if s > 0 else x, top, -deep * 0.5 - 1.6), v(x if s > 0 else x + 0.35, top + h + 2.0, -deep * 0.5 + 1.6), shade(paint, 0.9), "b")
			for k in 6: b.turned("concrete", v(x - s * 0.18, top + h + 2.0, -deep * 0.5 - 1.3 + k * 0.52), [[0, 0.12], [0.55, 0.09], [0.56, 0.05]], col("b5694a"), 6)
		var bays := maxi(2, int(round(w / float(L["bay"]))))
		for k in bays:
			var x := -w * 0.5 + (k + 0.5) * w / bays
			b.box("paint", v(x - 0.62, top + 0.35, -1.5), v(x + 0.62, top + 2.35, -0.12), shade(trim, 0.95), "kb")
			q("glass", x - 0.45, x + 0.45, top + 0.5, top + 2.1, -0.115, col("18232a"))
			b.box("paint", v(x - 0.025, top + 0.5, -0.115), v(x + 0.025, top + 2.1, -0.09), trim, "kbt")
			b.quad("paint", v(x - 0.75, top + 2.35, -0.02), v(x + 0.75, top + 2.35, -0.02), v(x + 0.55, top + 2.75, -0.9), v(x - 0.55, top + 2.75, -0.9), shade(rc, 1.2))
		return h
	# flat, with an edge and things standing on it
	var e := 0.9
	b.quad("concrete", v(-w * 0.5, top, 0), v(w * 0.5, top, 0), v(w * 0.5, top, -deep), v(-w * 0.5, top, -deep), col("8f8b82"))
	for s: Array in [[-w * 0.5, w * 0.5, -0.2, 0.0], [-w * 0.5, w * 0.5, -deep, -deep + 0.2], [-w * 0.5, -w * 0.5 + 0.2, -deep, 0.0], [w * 0.5 - 0.2, w * 0.5, -deep, 0.0]]:
		b.box(m, v(s[0], top, s[2]), v(s[1], top + e, s[3]), shade(paint, 0.95), "b")
	if r.randf() < float(L.get("tank", 0.3)):
		var p := v(r.randf_range(-w * 0.25, w * 0.25), top, -deep * 0.6)
		if b.id == "newyork":
			for k in 4: b.rod("metal", p + v([-1, 1, 1, -1][k] * 1.0, 0, [-1, -1, 1, 1][k] * 1.0), p + v([-1, 1, 1, -1][k] * 0.9, 2.6, [-1, -1, 1, 1][k] * 0.9), 0.08, col("4a3a30"))
			b.turned("paint", p + v(0, 2.6, 0), [[0, 1.45], [3.0, 1.4], [3.0, 1.55], [4.1, 0.0]], col("6b4a34"), 14)
		else:
			b.box("concrete", p + v(-1.1, 0, -1.1), p + v(1.1, 1.4, 1.1), col("a7a196"), "b")
			b.turned("plastic", p + v(0, 1.4, 0), [[0, 0.85], [1.4, 0.88], [1.65, 0.5], [1.75, 0.0]], col("2f5f8c" if b.id == "rio" else "d8d4c8"), 14)
	if floors > 3:
		var x := -w * 0.5 + 1.2
		b.box(m, v(x, top, -deep + 0.8), v(x + 2.8, top + 2.5, -deep + 4.2), shade(paint, 0.88), "b")
	if r.randf() < float(L.get("dish", 0.0)):
		for k in 1 + r.randi() % 3:
			var p := v(r.randf_range(-w * 0.4, w * 0.4), top + 0.9, -r.randf_range(1.0, deep * 0.6))
			b.rod("metal", v(p.x, top, p.z), p, 0.04, col("9a9a96"))
			var keep: Transform3D = b.xf
			b.xf = keep * Transform3D(Basis(Vector3.RIGHT, 0.9), p)
			b.turned("metal", Vector3.ZERO, [[0, 0.0], [0.08, 0.35], [0.2, 0.55]], col("d8d6ce"), 12)
			b.turned("metal", Vector3.ZERO, [[0.2, 0.55], [0.08, 0.35], [0, 0.0]], col("c8c6be"), 12)
			b.xf = keep
	return 1.0

## A roof that stands out over the walls. A house on its own may have one that slopes to all four sides.
func eaved(w: float, deep: float, top: float, paint: Color, trim: Color) -> float:
	var free: bool = L.get("free", false)
	var hip: bool = L["roof"] == "hip" and free
	var o: float = L.get("eaves", 0.4)
	var rc := shade(col(L["roof_c"]), r.randf_range(0.85, 1.15))
	var under := shade(trim, 0.55)
	var oz := o
	var ox := o if free else 0.0
	var h: float = (minf(w, deep) if hip else deep) * float(L.get("pitch", 0.3))
	var drop := o * h / (deep * 0.5)
	var y0 := top - drop
	var x0 := -w * 0.5 - ox; var x1 := w * 0.5 + ox
	var z0 := -deep - oz; var z1 := oz
	var along := w >= deep
	var cut := 0.0
	if hip: cut = minf(x1 - x0, z1 - z0) * 0.5 * (0.98 if not L.get("curl", false) else 0.55)
	var r0: Vector3; var r1: Vector3
	if along or not hip:
		r0 = v(x0 + (cut if hip else 0.0), top + h, -deep * 0.5); r1 = v(x1 - (cut if hip else 0.0), top + h, -deep * 0.5)
	else:
		r0 = v(0, top + h, z1 - cut); r1 = v(0, top + h, z0 + cut)
	var a := v(x0, y0, z1); var c := v(x1, y0, z1); var d := v(x1, y0, z0); var e := v(x0, y0, z0)
	if L.get("curl", false):                 # corners that lift
		for q: Array in [[0, a], [1, c], [2, d], [3, e]]: pass
		a.y += 0.35; c.y += 0.35; d.y += 0.35; e.y += 0.35
	var m0 := (a + c) * 0.5; var m1 := (d + e) * 0.5
	if L.get("curl", false): m0.y = y0; m1.y = y0
	if along or not hip:
		var rm := (r0 + r1) * 0.5
		b.quad("slate", a, m0, rm, r0, rc); b.quad("slate", m0, c, r1, rm, rc)
		b.quad("slate", d, m1, rm, r1, rc); b.quad("slate", m1, e, r0, rm, rc)
		if hip:
			b.quad("slate", c, d, r1, r1, shade(rc, 0.94)); b.quad("slate", e, a, r0, r0, shade(rc, 0.94))
	else:
		b.quad("slate", c, d, r1, r0, rc); b.quad("slate", e, a, r0, r1, rc)
		b.quad("slate", a, c, r0, r0, shade(rc, 0.94)); b.quad("slate", d, e, r1, r1, shade(rc, 0.94))
	# the underside and the board along the edge
	b.quad("paint", e, d, c, a, under)
	var t := Vector3(0, 0.16, 0)
	for g: Array in [[a, m0], [m0, c], [d, m1], [m1, e]]: b.quad("paint", g[0] - t, g[1] - t, g[1], g[0], trim)
	if ox > 0:
		if hip:
			b.quad("paint", c - t, d - t, d, c, trim); b.quad("paint", e - t, a - t, a, e, trim)
	if not hip:
		for s: float in [-1.0, 1.0]:
			var x := s * w * 0.5
			var p0 := v(x, top - 0.02, 0); var p1 := v(x, top - 0.02, -deep); var p2 := v(x, top + h - 0.05, -deep * 0.5)
			if s > 0: b.quad(m, p0, p1, p2, p2, shade(paint, 0.95))
			else: b.quad(m, p1, p0, p2, p2, shade(paint, 0.95))
			if ox > 0:
				var xx := s * (w * 0.5 + ox)
				for g: Array in [[v(xx, y0, z1), v(xx, top + h, -deep * 0.5)], [v(xx, top + h, -deep * 0.5), v(xx, y0, z0)]]:
					if s > 0: b.quad("paint", g[0] - t * 1.4, g[1] - t * 1.4, g[1], g[0], trim)
					else: b.quad("paint", g[1] - t * 1.4, g[0] - t * 1.4, g[0], g[1], trim)
	if L.get("curl", false):
		b.box("concrete", v(r0.x - 0.1, top + h - 0.05, r0.z - 0.14), v(r1.x + 0.1, top + h + 0.3, r1.z + 0.14), shade(rc, 0.7), "b")
	if L.has("chimney"):
		var x := w * 0.22 * (1 if r.randf() < 0.5 else -1)
		var z := -deep * 0.5 - 0.7
		b.box("brick", v(x - 0.38, top + h * 0.45, z - 0.38), v(x + 0.38, top + h + 0.9, z + 0.38), col(L["chimney"]), "b")
		b.box("concrete", v(x - 0.45, top + h + 0.9, z - 0.45), v(x + 0.45, top + h + 1.02, z + 0.45), col("b0aa9c"), "")
	return h

## A roof on posts before the door.
func porch(w: float, gh: float, trim: Color) -> void:
	var d := 2.0
	var y := gh - 0.55
	var a := -w * 0.5 + 0.3; var c := w * 0.5 - 0.3
	b.box("concrete", v(a, 0, 0), v(c, 0.22, d), col("b3aca0"), "kb")
	b.box("concrete", v(-0.8, 0, d), v(0.8, 0.11, d + 0.35), col("b3aca0"), "kb")
	b.quad("slate", v(a - 0.2, y, d + 0.25), v(c + 0.2, y, d + 0.25), v(c + 0.2, y + 0.6, 0.02), v(a - 0.2, y + 0.6, 0.02), col(L.get("roof_c", "7f7f7a")))
	b.quad("paint", v(a - 0.2, y - 0.02, 0.02), v(c + 0.2, y - 0.02, 0.02), v(c + 0.2, y - 0.02, d + 0.25), v(a - 0.2, y - 0.02, d + 0.25), shade(trim, 0.6))
	b.box("paint", v(a - 0.2, y - 0.18, d + 0.15), v(c + 0.2, y, d + 0.25), trim, "k")
	var n := maxi(2, int(round((c - a) / 2.6)))
	for i in n + 1:
		var x := lerpf(a + 0.06, c - 0.06, float(i) / n)
		b.box("paint", v(x - 0.06, 0.22, d - 0.08), v(x + 0.06, y - 0.1, d + 0.04), trim, "bt")

func fire_escape(w: float, gh: float, fh: float, floors: int, bw: float) -> void:
	var c := col(some(["1b1d1f", "2c3a34", "5a2a1e"]))
	var x0 := -bw * 1.0
	var x1 := bw * 1.0
	for f in range(0, floors - 1):
		var y := gh + f * fh + 0.35
		for k in 9: b.box("metal", v(x0, y - 0.05, 0.08 + k * 0.12), v(x1, y, 0.14 + k * 0.12), c, "")
		rail(x0, x1, y, 1.15, 0.95, 0.2, c)
		for x: float in [x0, x1]:
			b.rod("metal", v(x, y + 0.93, 0), v(x, y + 0.93, 1.15), 0.02, c)
			b.rod("metal", v(x, y - 0.6, 0), v(x, y, 1.15), 0.03, c)
		if f < floors - 2:
			var s := 1.0 if f % 2 == 0 else -1.0
			for z: float in [0.55, 1.0]: b.rod("metal", v(-s * bw * 0.75, y, z), v(s * bw * 0.6, y + fh, z), 0.03, c)
			for k in 10: b.box("metal", v(lerpf(-s * bw * 0.75, s * bw * 0.6, k / 10.0) - 0.12, y + fh * k / 10.0, 0.55), v(lerpf(-s * bw * 0.75, s * bw * 0.6, k / 10.0) + 0.12, y + fh * k / 10.0 + 0.03, 1.0), c, "")

## An old skyscraper: stone piers, rows of windows, and steps back as it rises.
func stone_tower(g: Node3D, w: float, deep: float, floors: int, steps: Array, own := Color.TRANSPARENT) -> float:
	var place: Transform3D = b.xf
	m = "stone" if r.randf() < 0.65 or own.a > 0 else "brick"
	var paint := own if own.a > 0 else col(some(L["paint"][m]))
	var fh := 3.5
	var y := 0.0
	var ww := w
	var dd := deep
	var z := 0.0
	var cuts := [0.0]
	cuts.append_array(steps)
	cuts.append(1.0)
	for k in cuts.size() - 1:
		var n := maxi(1, int(round(floors * (cuts[k + 1] - cuts[k]))))
		var h := n * fh + (1.6 if k == 0 else 0.0)
		for s in 4:
			var along := ww if s % 2 == 0 else dd
			var to := (dd if s % 2 == 0 else ww) * 0.5
			b.xf = place * Transform3D(Basis(), v(0, y, z - dd * 0.5)) * Transform3D(Basis(Vector3.UP, s * PI / 2), Vector3.ZERO) * Transform3D(Basis(), v(0, 0, to))
			grid_wall(along, h, n, fh, paint, k == 0 and s == 0)
		b.xf = place * Transform3D(Basis(), v(0, y, z))
		b.quad("concrete", v(-ww * 0.5, h, 0), v(ww * 0.5, h, 0), v(ww * 0.5, h, -dd), v(-ww * 0.5, h, -dd), col("8f8b82"))
		b.shade_boxes.append([v(-ww * 0.5 + 0.1, 0, -dd + 0.1), v(ww * 0.5 - 0.1, h, -0.3), b.xf])
		y += h
		var step := minf(ww, dd) * 0.13
		ww -= step * 2; dd -= step * 2; z -= step
	b.xf = place
	b.finish("Shell", g, 0, false)
	if own.a == 0:
		signs(w, 5.2, fh, 3, true)
		if not b.surf.is_empty(): b.finish("Signs", g, 190, false)
	b.block_solid(v(w, y * 0.8, deep), place * Transform3D(Basis(), v(0, y * 0.4, -deep * 0.5)), true)
	return y

func grid_wall(w: float, h: float, n: int, fh: float, paint: Color, front: bool) -> void:
	var bays := maxi(2, int(round(w / 2.7)))
	var bw := w / bays
	var hw := bw * 0.29
	var base := h - n * fh
	var d := -0.3
	q(m, -w * 0.5, -w * 0.5 + bw * 0.5 - hw, 0, h, 0, shade(paint, 0.85), paint)
	q(m, w * 0.5 - bw * 0.5 + hw, w * 0.5, 0, h, 0, shade(paint, 0.85), paint)
	for i in bays:
		var cx := -w * 0.5 + (i + 0.5) * bw
		if i < bays - 1: q(m, cx + hw, cx + bw - hw, 0, h, 0, shade(paint, 0.85), paint)
		for s: float in [-1.0, 1.0]:
			var x := cx + s * hw
			if s < 0: b.quad(m, v(x, 0, 0), v(x, 0, d), v(x, h, d), v(x, h, 0), shade(paint, 0.7))
			else: b.quad(m, v(x, 0, d), v(x, 0, 0), v(x, h, 0), v(x, h, d), shade(paint, 0.7))
		if base > 0.1: q("glass", cx - hw, cx + hw, 0.1, base + 0.9, d, col("131a1f"))
		for f in n:
			var y := base + f * fh
			q(m, cx - hw, cx + hw, y + (0.0 if f > 0 or base < 0.1 else 0.9), y + 1.15, -0.12, shade(paint, 0.8))
			b.quad(m, v(cx - hw, y + 1.15, -0.12), v(cx + hw, y + 1.15, -0.12), v(cx + hw, y + 1.15, d), v(cx - hw, y + 1.15, d), paint)
			var g := col(some(["16222a", "10181d", "2a3740", "3a4650", "8a7a55"] if r.randf() < 0.9 else ["c9b27a"]))
			q("glass", cx - hw, cx + hw, y + 1.15, y + fh, d, shade(g, 1.15), g)
	b.box("concrete", v(-w * 0.5, h - 0.5, 0), v(w * 0.5, h + 0.9, 0.3), shade(paint, 1.0), "k")
	b.quad("concrete", v(w * 0.5, h, -0.15), v(-w * 0.5, h, -0.15), v(-w * 0.5, h + 0.9, -0.15), v(w * 0.5, h + 0.9, -0.15), shade(paint, 0.8))
	if front: b.box("concrete", v(-w * 0.5, base + 0.7, 0), v(w * 0.5, base + 1.05, 0.4), shade(paint, 0.95), "k")


# ---------------------------------------------------------------- on the pavement
const KINDS := {
	"london": ["phone", "bench", "bin", "postbox", "bench", "bollards"], "paris": ["cafe", "cafe", "bench", "column", "kiosk", "bin"], "newyork": ["hydrant", "bin", "news", "cart", "bench", "hydrant"],
	"rio": ["cafe", "bench", "kiosk", "bin", "cafe"], "cairo": ["cart", "jars", "bench", "cafe", "cart", "jars"], "tokyo": ["vending", "bike", "bike", "vending", "bin", "bench"], "sydney": ["bench", "cafe", "bin", "bike", "cafe"], "accra": ["bench"]}
const SOLID := {"phone": Vector3(1, 2.5, 1), "column": Vector3(1.3, 3, 1.3), "kiosk": Vector3(2.6, 2.6, 2), "cart": Vector3(2, 1.4, 1.1), "vending": Vector3(2.1, 1.9, 0.8), "postbox": Vector3(0.6, 1.5, 0.6), "news": Vector3(1.2, 1.1, 0.5), "bench": Vector3(1.8, 0.8, 0.6), "cafe": Vector3(0.7, 0.75, 0.7), "jars": Vector3(1.4, 0.8, 0.7)}

func prop(t: Transform3D, _half: float) -> void:
	var a: Array = KINDS[b.id]
	var k: String = a[b.rng.randi() % a.size()]
	if not props.has(k): props[k] = [] as Array[Transform3D]
	props[k].append(t)
	if SOLID.has(k): b.block_solid(SOLID[k], t * Transform3D(Basis(), v(0, SOLID[k].y * 0.5, 0)))

func finish_props() -> void:
	for k: String in props:
		b.xf = Transform3D.IDENTITY
		call("_" + k)
		var at: Array[Transform3D] = props[k]
		b.many(k.capitalize(), take(), at, 130)
	props = {}

func take() -> Mesh:
	var n: MeshInstance3D = b.finish("Model")
	var me := n.mesh
	b.town.remove_child(n)
	n.free()
	return me

func _phone() -> void:
	var c := col("b5121b")
	for x: float in [-0.45, 0.37]:
		for z: float in [-0.45, 0.37]: b.box("paint", v(x, 0, z), v(x + 0.08, 2.2, z + 0.08), c, "b")
	b.box("paint", v(-0.48, 0, -0.48), v(0.48, 0.3, 0.48), c, "b")
	b.box("paint", v(-0.5, 2.15, -0.5), v(0.5, 2.45, 0.5), c, "")
	b.box("lamp", v(-0.34, 2.24, 0.5), v(0.34, 2.38, 0.505), col("f7f2e0"), "k")
	b.turned("paint", v(0, 2.45, 0), [[0, 0.62], [0.1, 0.45], [0.16, 0.0]], c, 12)
	for s in 4:
		b.xf = Transform3D(Basis(Vector3.UP, s * PI / 2), Vector3.ZERO)
		q("glass", -0.38, 0.38, 0.3, 2.15, 0.41, col("33424a"))
		for k in 7: b.box("paint", v(-0.38, 0.3 + k * 0.27, 0.41), v(0.38, 0.33 + k * 0.27, 0.44), c, "k")
		for x: float in [-0.14, 0.11]: b.box("paint", v(x, 0.3, 0.41), v(x + 0.03, 2.15, 0.44), c, "kbt")
	b.xf = Transform3D.IDENTITY

func _postbox() -> void: b.turned("paint", Vector3.ZERO, [[0, 0.27], [0.18, 0.27], [0.19, 0.23], [1.25, 0.23], [1.26, 0.29], [1.36, 0.27], [1.46, 0.0]], col("b5121b"), 16)

func _bollards() -> void:
	for x: float in [-1.6, 0.0, 1.6]: b.turned("paint", v(x, 0, 0.3), [[0, 0.1], [0.8, 0.07], [0.82, 0.1], [0.95, 0.0]], col("17191b"), 10)

func _bench() -> void:
	var wood := col("7a5232")
	for k in 4: b.box("paint", v(-0.85, 0.42, -0.2 + k * 0.12), v(0.85, 0.46, -0.11 + k * 0.12), wood, "")
	for k in 3: b.box("paint", v(-0.85, 0.58 + k * 0.13, -0.27), v(0.85, 0.67 + k * 0.13, -0.23), wood, "")
	for x: float in [-0.7, 0.7]:
		b.box("metal", v(x - 0.03, 0, -0.22), v(x + 0.03, 0.42, 0.24), col("1d2022"), "")
		b.box("metal", v(x - 0.03, 0.42, -0.3), v(x + 0.03, 0.98, -0.25), col("1d2022"), "")

func _bin() -> void: b.turned("metal", Vector3.ZERO, [[0, 0.24], [0.85, 0.28], [0.86, 0.3], [0.92, 0.3], [0.93, 0.2], [0.7, 0.18]], col("26382f" if b.id != "newyork" else "4a4f4c"), 14)

func _cafe() -> void:
	b.turned("metal", Vector3.ZERO, [[0, 0.22], [0.03, 0.05], [0.72, 0.03]], col("1d2022"), 10)
	b.turned("paint", v(0, 0.72, 0), [[0, 0.36], [0.03, 0.36], [0.031, 0.0]], col("e6e0d2"), 18)
	b.turned("paint", v(0.1, 0.75, 0.05), [[0, 0.03], [0.07, 0.04], [0.071, 0.0]], col("f7f4ec"), 8)
	for s: float in [-1.0, 1.0]:
		var c := col("8a5a2c") if b.id == "paris" else col("2f6f7c")
		b.box("paint", v(s * 0.72 - 0.2, 0.44, -0.2), v(s * 0.72 + 0.2, 0.47, 0.2), c, "")
		b.box("paint", v(s * 0.92 - 0.015, 0.47, -0.2), v(s * 0.92 + 0.015, 0.88, 0.2), c, "")
		for k in 4: b.rod("paint", v(s * 0.72 + [-0.17, 0.17, 0.17, -0.17][k], 0, [-0.17, -0.17, 0.17, 0.17][k]), v(s * 0.72 + [-0.17, 0.17, 0.17, -0.17][k], 0.44, [-0.17, -0.17, 0.17, 0.17][k]), 0.015, shade(c, 0.7))
	if b.id != "paris":
		b.rod("metal", v(0, 0.75, 0), v(0, 2.4, 0), 0.02, col("d8d6ce"))
		for k in 8:
			var p := func(a: int, rr: float, y: float) -> Vector3: return v(sin(TAU * a / 8) * rr, y, cos(TAU * a / 8) * rr)
			var c := col("f0b428") if k % 2 == 0 else col("f4f1e8")
			b.quad("paint", p.call(k, 1.3, 2.0), p.call(k + 1, 1.3, 2.0), v(0, 2.5, 0), v(0, 2.5, 0), c)
			b.quad("paint", p.call(k + 1, 1.3, 1.99), p.call(k, 1.3, 1.99), v(0, 2.49, 0), v(0, 2.49, 0), shade(c, 0.6))

func _column() -> void:
	b.turned("paint", Vector3.ZERO, [[0, 0.65], [0.4, 0.62], [0.41, 0.55], [2.7, 0.55], [2.71, 0.72], [2.95, 0.7], [3.3, 0.35], [3.6, 0.08], [3.9, 0.0]], col("1d3b2f"), 18)
	for k in 5:
		b.xf = Transform3D(Basis(Vector3.UP, k * TAU / 5), Vector3.ZERO)
		var j := (k * 3) % 8
		b.quad("board", v(-0.3, 0.7, 0.56), v(0.3, 0.7, 0.56), v(0.3, 2.4, 0.56), v(-0.3, 2.4, 0.56), Color.WHITE, null, Rect2((j % 2) * 0.5 + 0.12, (j / 2) * 0.25, 0.09, 0.25))
	b.xf = Transform3D.IDENTITY

func _kiosk() -> void:
	var c := col("1d3b2f") if b.id == "paris" else col("0d5f57")
	b.box("paint", v(-1.2, 0, -0.9), v(1.2, 1.0, 0.7), c, "b")
	b.box("inside", v(-1.15, 1.0, -0.9), v(1.15, 2.2, -0.6), col("d8d2c4"), "")
	for x: float in [-1.2, 1.12]: b.box("paint", v(x, 1.0, -0.9), v(x + 0.08, 2.2, 0.7), c, "")
	b.box("paint", v(-1.5, 2.2, -1.1), v(1.5, 2.35, 1.2), c, "")
	b.quad("paint", v(-1.5, 2.35, 1.2), v(1.5, 2.35, 1.2), v(0.9, 2.95, 0), v(-0.9, 2.95, 0), shade(c, 1.2))
	for k in 14: b.box("inside", v(-1.1 + (k % 7) * 0.31, 1.02 + (k / 7) * 0.02, 0.2 + (k / 7) * 0.24), v(-0.84 + (k % 7) * 0.31, 1.05 + (k / 7) * 0.02, 0.42 + (k / 7) * 0.24), col(b.GOODS[k % 10]), "b")

func _hydrant() -> void:
	b.turned("paint", v(0, 0, 0.35), [[0, 0.17], [0.06, 0.17], [0.07, 0.11], [0.5, 0.11], [0.52, 0.15], [0.6, 0.13], [0.7, 0.05], [0.76, 0.0]], col("b3221c"), 12)
	b.box("paint", v(-0.2, 0.34, 0.29), v(0.2, 0.44, 0.41), col("d8d2c4"), "")

func _news() -> void:
	for k in 3:
		var c := col(["1756a9", "c0392b", "e8b52a"][k])
		b.box("paint", v(-0.62 + k * 0.42, 0.12, -0.2), v(-0.24 + k * 0.42, 1.0, 0.2), c, "b")
		q("glass", -0.58 + k * 0.42, -0.28 + k * 0.42, 0.62, 0.92, 0.205, col("d8d2c4"))
		b.box("metal", v(-0.5 + k * 0.42, 0, -0.1), v(-0.36 + k * 0.42, 0.12, 0.1), col("303336"), "b")

func _cart() -> void:
	var c := col("d9dcdc") if b.id == "newyork" else col("8a5a2c")
	b.box("metal", v(-0.95, 0.45, -0.45), v(0.95, 1.05, 0.45), c, "")
	for x: float in [-0.6, 0.6]:
		for z: float in [-0.46, 0.46]:
			b.xf = Transform3D(Basis(Vector3.RIGHT, PI / 2), v(x, 0.3, z))
			b.turned("plastic", Vector3.ZERO, [[-0.03, 0.0], [-0.03, 0.3], [0.03, 0.3], [0.03, 0.0]], col("1b1d1f"), 14)
	b.xf = Transform3D.IDENTITY
	for k in 10: b.turned("plastic", v(-0.8 + (k % 5) * 0.4, 1.05, -0.2 + (k / 5) * 0.4), [[0, 0.1], [0.12, 0.12], [0.2, 0.0]], col(["d9601a", "e9b51d", "b8321f", "6f9a2c", "e2902a"][k % 5]), 8)
	b.rod("metal", v(0, 1.05, 0), v(0, 2.2, 0), 0.025, col("b9bcbc"))
	for k in 8:
		var a0 := TAU * k / 8
		var a1 := TAU * (k + 1) / 8
		var cc := col("1756a9" if b.id == "newyork" else "a33b2b") if k % 2 == 0 else col("f2c230" if b.id == "newyork" else "e9e4d8")
		b.quad("paint", v(sin(a0) * 1.3, 2.0, cos(a0) * 1.3), v(sin(a1) * 1.3, 2.0, cos(a1) * 1.3), v(0, 2.5, 0), v(0, 2.5, 0), cc)
		b.quad("paint", v(sin(a1) * 1.3, 1.99, cos(a1) * 1.3), v(sin(a0) * 1.3, 1.99, cos(a0) * 1.3), v(0, 2.49, 0), v(0, 2.49, 0), shade(cc, 0.6))

func _jars() -> void:
	for k in 5:
		var s := 0.8 + (k % 3) * 0.25
		b.turned("concrete", v(-0.6 + k * 0.3, 0, (k % 2) * 0.4 - 0.2), [[0, 0.12 * s], [0.25 * s, 0.24 * s], [0.5 * s, 0.2 * s], [0.62 * s, 0.1 * s], [0.7 * s, 0.13 * s], [0.66 * s, 0.06]], col(["b5694a", "c98a63", "8a4b38", "d8b98a", "9c5540"][k]), 12)

func _vending() -> void:
	for k in 2:
		var x := -1.0 + k * 1.02
		var c := col(["c8102e", "f4f4f2"][k])
		b.box("paint", v(x, 0.05, -0.75), v(x + 0.96, 1.85, -0.05), c, "b")
		q("lamp", x + 0.08, x + 0.88, 0.95, 1.72, -0.045, col("e8eef0"))
		for i in 15: b.box("inside", v(x + 0.12 + (i % 5) * 0.15, 0.98 + (i / 5) * 0.25, -0.04), v(x + 0.21 + (i % 5) * 0.15, 1.16 + (i / 5) * 0.25, -0.02), col(b.GOODS[(i * 3 + k) % 10]), "k")
		q("paint", x + 0.2, x + 0.76, 0.25, 0.45, -0.045, col("22262a"))

func _bike() -> void:
	for k in 2:
		var x := -0.4 + k * 0.7
		var c := col(["2f6f7c", "c0392b"][k])
		for z: float in [-0.5, 0.5]:
			b.xf = Transform3D(Basis(Vector3.FORWARD, PI / 2), v(x, 0.33, z))
			for j in 18:
				var a0 := TAU * j / 18
				var a1 := TAU * (j + 1) / 18
				b.rod("plastic", v(sin(a0) * 0.32, 0, cos(a0) * 0.32), v(sin(a1) * 0.32, 0, cos(a1) * 0.32), 0.018, col("1b1d1f"))
			for j in 6: b.rod("metal", Vector3.ZERO, v(sin(TAU * j / 6) * 0.31, 0, cos(TAU * j / 6) * 0.31), 0.004, col("b9bcbc"))
		b.xf = Transform3D.IDENTITY
		for e: Array in [[v(x, 0.33, -0.5), v(x, 0.82, -0.22)], [v(x, 0.33, -0.5), v(x, 0.3, -0.05)], [v(x, 0.3, -0.05), v(x, 0.82, -0.22)], [v(x, 0.3, -0.05), v(x, 0.78, 0.34)], [v(x, 0.74, -0.2), v(x, 0.8, 0.34)], [v(x, 0.95, 0.32), v(x, 0.33, 0.5)]]: b.rod("paint", e[0], e[1], 0.018, c)
		b.rod("metal", v(x - 0.25, 0.98, 0.26), v(x + 0.25, 0.98, 0.26), 0.014, col("b9bcbc"))
		b.box("plastic", v(x - 0.07, 0.86, -0.34), v(x + 0.07, 0.92, -0.1), col("1b1d1f"), "")

func lights() -> void:
	b.turned("metal", Vector3.ZERO, [[0, 0.09], [3.6, 0.07]], col("2a2e30" if b.id != "newyork" else "c9a21b"), 10)
	b.box("plastic", v(-0.17, 2.6, 0.08), v(0.17, 3.55, 0.3), col("15181a" if b.id != "newyork" else "c9a21b"), "")
	for k in 3: b.turned_disc("lamp" if k == 0 else "plastic", v(0, 3.38 - k * 0.3, 0.305), 0.1, Color(["ff3b2a", "3a2c0a", "0a2c14"][k]).srgb_to_linear())

func lamp_model(old: bool) -> Mesh:
	b.xf = Transform3D.IDENTITY
	if old:            # an iron lantern
		var c := col("16201c")
		b.turned("metal", Vector3.ZERO, [[0, 0.2], [0.3, 0.18], [0.35, 0.1], [0.9, 0.09], [0.95, 0.12], [1.0, 0.07], [3.9, 0.05], [3.95, 0.1], [4.0, 0.1]], c, 12)
		b.rod("metal", v(-0.35, 3.6, 0), v(0.35, 3.6, 0), 0.02, c)
		b.turned("lamp", v(0, 4.0, 0), [[0, 0.12], [0.5, 0.2]], col("fff0cf"), 6)
		b.turned("metal", v(0, 4.5, 0), [[0, 0.24], [0.18, 0.08], [0.22, 0.1], [0.34, 0.0]], c, 6)
	else:
		var grey := col({"cairo": "8a8c86", "tokyo": "5c6266", "rio": "d8dad8"}.get(b.id, "4a5054"))
		b.turned("metal", Vector3.ZERO, [[0, 0.17], [0.5, 0.15], [0.55, 0.09], [7.2, 0.06]], grey, 10)
		b.rod("metal", v(0, 7.1, 0), v(0, 7.8, 1.0), 0.05, grey)
		b.rod("metal", v(0, 7.8, 1.0), v(0, 8.0, 2.2), 0.045, grey)
		b.box("metal", v(-0.14, 7.93, 2.0), v(0.14, 8.05, 2.8), col("585f61"), "")
		b.quad("lamp", v(-0.1, 7.925, 2.1), v(0.1, 7.925, 2.1), v(0.1, 7.925, 2.7), v(-0.1, 7.925, 2.7), Color.WHITE)
	return take()

## A small house in the country.
func cottage(t: Transform3D) -> void:
	L = b.look
	r.seed = b.rng.randi()
	b.xf = t
	var keep := L
	L = L.duplicate()
	L["shops"] = 0.0
	L["balcony"] = ""
	L["cornice"] = 0.0
	L["roof"] = "flat" if b.id == "cairo" else "gable"
	if not L.has("roof_c"): L["roof_c"] = {"rio": "b5633d", "newyork": "4a4f55", "tokyo": "3f4a52", "paris": "6a5a50"}.get(b.id, "8a5a45")
	if b.id == "paris": L["walls"] = ["stone"]
	if b.id == "newyork": L["walls"] = ["plaster"]; L["paint"] = {"plaster": ["efece2", "c9d3d6", "a8413a", "d8c9a0"]}; L["chimney"] = "8f4433"
	var w := r.randf_range(8, 12)
	var deep := r.randf_range(7, 9)
	b.surf = shell
	b.box("concrete", v(-w * 0.5 - 0.15, -2.2, -deep - 0.15), v(w * 0.5 + 0.15, 0.02, 0.15), col("8f8a7e"), "b")
	house(w, deep, 1 + r.randi() % 2, true, true)
	flush()
	b.finish_shadows()
	L = keep
