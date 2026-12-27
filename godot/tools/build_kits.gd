extends "res://tools/build_city.gd"
## Building sets for towns all over the Earth, one per style of scripts/styles.gd: earth/kits/<style>.kit
##   godot --headless --path . -s tools/build_kits.gd -- [style ...]
## A town is put together from these while you play, see scripts/burg.gd.

var cap := {}
var solids: Array = []

func _initialize() -> void:
	DirAccess.make_dir_recursive_absolute("res://earth/kits")
	var a := OS.get_cmdline_user_args()
	for s: String in (a if a.size() else PackedStringArray(Styles.ALL.keys() + ["common"])): make(s)
	quit()

# what the older tools hand over is kept as lists of numbers instead of being hung in a scene
func finish(n: String, parent: Node = null, _far := 0.0, _shadows := true) -> MeshInstance3D:
	if surf.is_empty(): return null
	var to: String = {"Detail": "fine", "Signs": "signs"}.get(n, "shell")
	if not cap.has(to): cap[to] = {}
	for m: String in surf:
		if not cap[to].has(m): cap[to][m] = surf[m]
		else:
			var d: Dictionary = cap[to][m]
			var o: int = d["v"].size()
			for k: String in ["v", "n", "t", "c"]:
				var x: Variant = d[k]
				x.append_array(surf[m][k])
				d[k] = x
			var ix: PackedInt32Array = d["i"]
			for i: int in surf[m]["i"]: ix.append(i + o)
			d["i"] = ix
	surf = {}
	if n != "Model": return null
	var mi := MeshInstance3D.new()
	mi.mesh = ArrayMesh.new()
	town.add_child(mi)
	return mi

func block_solid(size: Vector3, t: Transform3D, _hide := false) -> void: solids.append([size, t])
func post(_a: Vector3, _b: float, _c: float) -> void: pass

func start(s: String) -> void:
	look = Styles.look(s) if s != "common" else Styles.look("british")
	id = look["like"] if look["like"] != "accra" else "rio"
	plan = {}
	surf = {}; mats = {}; sign_no = hash(s) % 16; shade_boxes = []; cap = {}; solids = []
	_start()
	rng.seed = hash(s) & 0xffffff
	more_materials()
	front = Front.new(); front.b = self
	front.L = look
	xf = Transform3D.IDENTITY

## Everything collected since the last call becomes one building.
func bank(kind: String, w: float, deep: float, h: float, floors := 1) -> Dictionary:
	if not surf.is_empty(): finish("Shell")
	for e: Array in [[front.shell, "shell"], [front.fine, "fine"], [front.boards, "signs"]]:
		if not e[0].is_empty():
			surf = e[0]
			finish({"shell": "Shell", "fine": "Detail", "signs": "Signs"}[e[1]])
	front.shell = {}; front.fine = {}; front.boards = {}
	surf = {}
	var o := {"kind": kind, "w": w, "deep": deep, "h": h, "floors": floors, "solids": solids, "shade": shade_boxes}
	for k: String in ["shell", "fine", "signs"]:
		var parts := {}
		for m: String in cap.get(k, {}):
			var d: Dictionary = cap[k][m]
			parts[m] = [d["v"], d["n"], d["t"], d["c"], d["i"]]
		o[k] = parts
	cap = {}; solids = []; shade_boxes = []
	xf = Transform3D.IDENTITY
	return o

func home(kind: String, w: float, deep: float, floors: int, free: bool, more := {}) -> Dictionary:
	var keep: Dictionary = front.L
	var l := look.duplicate()
	l["free"] = free
	if l.has("roof_low") and floors <= 2 and rng.randf() < 0.75:
		l["roof"] = "hip" if free else "gable"
		if not l.has("eaves"): l["eaves"] = 0.5
		if not look.has("roof_c") or look["roof_low"] != look.get("roof_c", ""): l["roof_c"] = look["roof_low"]
	elif not free and l["roof"] == "hip": l["roof"] = "gable"
	if l.has("timber") and rng.randf() < l["timber"]:
		l["beams"] = true
		l["walls"] = ["plaster"]; l["paint"] = {"plaster": ["f3ecd9", "efe3c4", "f6f2e6"]}
	if free and rng.randf() < l.get("porch", 0.0): l["stoop"] = true
	l["steps"] = not l.get("stoop", false)
	l.merge(more, true)
	front.L = l
	front.r.seed = rng.randi()
	xf = Transform3D.IDENTITY
	front.house(w, deep, floors, free, free)
	var high: Array = front.size
	if free: footing(w, deep)
	else: backs(w, deep, floors)
	var o := bank(kind, w, deep, high[0] + high[1], floors)
	o["reach"] = 2.4 if l.get("stoop", false) else 0.0
	front.L = keep
	return o

## Plain windows and a door at the back, which one sees from the fields round a town.
func backs(w: float, deep: float, floors: int) -> void:
	surf = front.shell
	xf = Transform3D(Basis(Vector3.UP, PI), Vector3(0, 0, -deep))
	var gh: float = front.L.get("gh", 3.6)
	var fh: float = front.L.get("fh", 3.2)
	var trim := col(front.L["trim"][0])
	var n := maxi(1, int((w - 1.2) / 2.9))
	for f in floors:
		var y := 1.0 if f == 0 else gh + (f - 1) * fh + 0.9
		for i in n:
			var x := (i + 0.5 - n * 0.5) * (w - 1.0) / n
			if f == 0 and i == n / 2:
				quad("paint", Vector3(x - 0.5, 0.05, 0.03), Vector3(x + 0.5, 0.05, 0.03), Vector3(x + 0.5, 2.15, 0.03), Vector3(x - 0.5, 2.15, 0.03), col(front.L["front"][0]))
				continue
			quad("paint", Vector3(x - 0.6, y - 0.1, 0.02), Vector3(x + 0.6, y - 0.1, 0.02), Vector3(x + 0.6, y + 1.45, 0.02), Vector3(x - 0.6, y + 1.45, 0.02), trim)
			quad("glass", Vector3(x - 0.48, y, 0.04), Vector3(x + 0.48, y, 0.04), Vector3(x + 0.48, y + 1.33, 0.04), Vector3(x - 0.48, y + 1.33, 0.04), col("26323a"))
	xf = Transform3D.IDENTITY
	front.shell = surf
	surf = {}

func footing(w: float, deep: float) -> void:
	surf = front.shell
	box("concrete", Vector3(-w * 0.5 - 0.12, -1.6, -deep - 0.12), Vector3(w * 0.5 + 0.12, 0.03, 0.12), col("8f8a7e"), "b")
	front.shell = surf
	surf = {}

func make(s: String) -> void:
	var t0 := Time.get_ticks_msec()
	start(s)
	var out: Array = []
	var props := {}
	if s == "common": common(out)
	else:
		var fl: Array = look["floors"]
		var narrow: bool = look.get("narrow", false)
		var ws := [6.6, 7.6, 8.6, 9.6, 10.8, 12.4] if narrow else [7.6, 8.8, 9.8, 11.0, 12.6, 14.4]
		for i in 7: out.append(home("row", ws[i % 6], 11.0, fl[0] + i % (fl[1] - fl[0] + 1), false, {"shops": 1.0 if i < 4 else 0.0}))
		for i in 3: out.append(home("corner", 11.0 + i, 11.0 + i, fl[0] + (i + 1) % (fl[1] - fl[0] + 1), true, {"shops": 1.0 if i < 2 else 0.0, "eaves": minf(look.get("eaves", 0.4), 0.6), "porch": 0.0, "stoop": false}))
		for i in 6:
			var n := mini(fl[1], [1, 2, 1, 2, 1, 2][i])
			var w: float = [8.4, 9.6, 11.0, 12.4, 13.6, 10.4][i]
			out.append(home("free", w, [7.4, 8.6, 9.0, 9.6, 8.4, 12.5][i], n, true, {"shops": 0.0, "cornice": 0.0, "balcony_rows": [0] if n > 1 else []}))
		if look.get("tower", 0.0) > 0:
			var tf: Array = look["tower_floors"]
			for i in 4:
				var g := Node3D.new()
				var w: float = [18.0, 22.0, 20.0, 24.0][i]
				var n := int(lerpf(tf[0], tf[1], [0.1, 0.45, 0.75, 1.0][i]))
				xf = Transform3D.IDENTITY
				if i % 2 == 1 or i == 3 and tf[1] > 24: tower(g, w, 18.0, n)
				else:
					front.L = look.duplicate()
					var kinds: Array = look["paint"].keys().filter(func(x: String) -> bool: return x in ["tile", "stone", "plaster"])
					if kinds.is_empty(): tower(g, w, 18.0, n)
					else: front.stone_tower(g, w, 18.0, n, [0.7] if n > 12 else [], col(front.some(look["paint"][kinds[0]])))
				out.append(bank("tower", w, 18.0, n * 3.5 + 6, n))
				g.free()
		xf = Transform3D.IDENTITY
		front.L = look
		front.r.seed = 7
		out.append(call("holy_" + look["holy"]))
		# what stands on the pavements
		for k: String in Front.KINDS[id]:
			if props.has(k): continue
			xf = Transform3D.IDENTITY
			front.call("_" + k)
			props[k] = parts_now()
			props[k + "?"] = Front.SOLID.get(k, Vector3.ZERO)
		front.lamp_model(id in ["london", "paris"])
		props["lamp"] = cap_now()
		xf = Transform3D.IDENTITY
		front.lights()
		props["lights"] = parts_now()
	var f := FileAccess.open_compressed("res://earth/kits/%s.kit" % s, FileAccess.WRITE, FileAccess.COMPRESSION_ZSTD)
	f.store_var({"houses": out, "props": props})
	f.close()
	var many := func(e: Dictionary, k: String) -> int:
		var n := 0
		for m: String in e[k]: n += e[k][m][4].size() / 3
		return n
	print("%s: %d ms, %s, %d kB" % [s, Time.get_ticks_msec() - t0, " ".join(out.map(func(e: Dictionary) -> String: return "%s %d/%d" % [e["kind"], many.call(e, "shell"), many.call(e, "fine")])), FileAccess.get_file_as_bytes("res://earth/kits/%s.kit" % s).size() / 1024])
	town.free()

func parts_now() -> Dictionary:
	var o := {}
	for m: String in surf: o[m] = [surf[m]["v"], surf[m]["n"], surf[m]["t"], surf[m]["c"], surf[m]["i"]]
	surf = {}; cap = {}; solids = []; shade_boxes = []
	return o

func cap_now() -> Dictionary:
	surf = cap.get("shell", {})
	return parts_now()


# ---------------------------------------------------------------- what stands on the square
func v(x: float, y: float, z: float) -> Vector3: return Vector3(x, y, z)

func wall_of(prefer: Array) -> Array:
	for k: String in prefer:
		if look["paint"].has(k): return [k, col(look["paint"][k][0])]
	var k: String = look["paint"].keys()[0]
	return [k, col(look["paint"][k][0])]

## A pointed or round window with its frame, on a wall that looks along +z of `t`.
func lancet(t: Transform3D, w: float, h: float, round_top := false, c := "1d2a33") -> void:
	var keep := xf
	xf = xf * t
	var n := 6
	var pts: Array[Vector3] = [v(-w, 0, 0.03), v(w, 0, 0.03), v(w, h - w, 0.03)]
	for i in range(1, n):
		var a := PI * i / n
		pts.append(v(cos(a) * w, h - w + sin(a) * w * (1.0 if round_top else 1.5 - absf(cos(a)) * 0.4), 0.03))
	pts.append(v(-w, h - w, 0.03))
	for i in range(1, pts.size() - 1): quad("glass", pts[0], pts[i], pts[i + 1], pts[i + 1], col(c))
	for i in pts.size():
		var p := pts[i]; var q := pts[(i + 1) % pts.size()]
		var mid := v(0, h * 0.5, 0.03)
		var po := p + (p - mid).normalized() * 0.16; var qo := q + (q - mid).normalized() * 0.16
		quad("concrete", po + v(0, 0, 0.07), qo + v(0, 0, 0.07), q + v(0, 0, 0.05), p + v(0, 0, 0.05), shade(col("d8d0be"), 0.95))
	xf = keep

func gabled(m: String, x: float, z0: float, z1: float, h: float, up: float, c: Color, rc: Color, out := 0.4) -> void:
	box(m, v(-x, 0, z0), v(x, h, z1), c, "bt")
	for s: Array in [[z1, 1.0], [z0, -1.0]]:
		if s[1] > 0: quad(m, v(-x, h, s[0]), v(x, h, s[0]), v(0, h + up, s[0]), v(0, h + up, s[0]), c)
		else: quad(m, v(x, h, s[0]), v(-x, h, s[0]), v(0, h + up, s[0]), v(0, h + up, s[0]), c)
	var k := out * up / x
	quad("slate", v(x + out, h - k, z1 + out), v(x + out, h - k, z0 - out), v(0, h + up + 0.1, z0 - out), v(0, h + up + 0.1, z1 + out), rc)
	quad("slate", v(-x - out, h - k, z0 - out), v(-x - out, h - k, z1 + out), v(0, h + up + 0.1, z1 + out), v(0, h + up + 0.1, z0 - out), rc)
	quad("paint", v(x + out, h - k - 0.02, z0 - out), v(x + out, h - k - 0.02, z1 + out), v(0, h + up, z1 + out), v(0, h + up, z0 - out), shade(rc, 0.4))
	quad("paint", v(-x - out, h - k - 0.02, z1 + out), v(-x - out, h - k - 0.02, z0 - out), v(0, h + up, z0 - out), v(0, h + up, z1 + out), shade(rc, 0.4))
	shade_boxes.append([v(-x + 0.05, 0, z0 + 0.05), v(x - 0.05, h, z1 - 0.05), Transform3D.IDENTITY])
	shade_boxes.append([v(-x * 0.5, h, z0 + 0.05), v(x * 0.5, h + up * 0.5, z1 - 0.05), Transform3D.IDENTITY])

func door(z: float, w: float, h: float, c := "4a2f1f") -> void:
	lancet(Transform3D(Basis(), v(0, 0.02, z)), w, h, true, c)

func spire(m: String, at: Vector3, r: float, h: float, c: Color, sides := 8) -> void:
	turned(m, at, [[0, r], [h, 0.05]], c, sides)
	rod("metal", at + v(0, h - 0.2, 0), at + v(0, h + 1.6, 0), 0.05, col("c9a23b"))
	rod("metal", at + v(-0.45, h + 1.0, 0), at + v(0.45, h + 1.0, 0), 0.05, col("c9a23b"))

func holy_church() -> Dictionary:
	var a := wall_of(["stone", "brick", "plaster"])
	var m: String = a[0]
	var c: Color = a[1]
	var rc := col(look.get("roof_c", "4d5560"))
	gabled(m, 5.6, -26, -5, 8.5, 5.6, c, rc)
	box(m, v(-2.9, 0, -5.6), v(2.9, 17, 0), c, "b")
	for y: float in [6.0, 12.0, 16.8]: box("concrete", v(-3.05, y, -5.75), v(3.05, y + 0.3, 0.15), shade(c, 1.1), "")
	spire("slate", v(0, 17.1, -2.8), 4.0, 13, shade(rc, 0.8), 4 if look["style"] in ["nordic", "british"] else 8)
	door(0.0, 1.2, 3.6)
	lancet(Transform3D(Basis(), v(0, 7.4, 0)), 0.6, 2.6)
	for s in 4:
		var t := Transform3D(Basis(Vector3.UP, s * PI / 2), v(0, 0, -2.8)) * Transform3D(Basis(), v(0, 12.9, [2.8, 2.9, 2.8, 2.9][s]))
		for x: float in [-1.0, 1.0]: lancet(t * Transform3D(Basis(), v(x, 0, 0)), 0.5, 2.6, false, "14181b")
	for s: float in [-1.0, 1.0]:
		for k in 5:
			lancet(Transform3D(Basis(Vector3.UP, s * PI / 2), v(s * 5.6, 2.4, -7.5 - k * 4)), 0.65, 4.2)
			box(m, v(s * 5.6 - (0.0 if s > 0 else 0.7), 0, -9.8 - k * 4), v(s * 5.6 + (0.7 if s > 0 else 0.0), 6.8, -9.2 - k * 4), shade(c, 0.95), "b")
	block_solid(v(11.2, 14, 21), Transform3D(Basis(), v(0, 7, -15.5)))
	block_solid(v(5.8, 28, 5.6), Transform3D(Basis(), v(0, 14, -2.8)))
	shade_boxes.append([v(-2.9, 0, -5.6), v(2.9, 20, 0), Transform3D.IDENTITY])
	return bank("holy", 14, 27, 31)

func holy_chapel() -> Dictionary:
	var a := wall_of(["wood", "plaster"])
	var c := col("f4f1e6") if a[0] == "wood" or look["style"] in ["greek", "pacific", "caribbean"] else a[1] as Color
	var rc := col(look.get("roof_c", "5c6468")) if look["style"] != "greek" else col("2f6fa3")
	gabled(a[0], 4.2, -17, -3, 5.4, 3.8, c, rc)
	box(a[0], v(-1.7, 0, -3.4), v(1.7, 9.4, 0), c, "b")
	door(0.0, 0.8, 2.7)
	lancet(Transform3D(Basis(), v(0, 5.6, 0)), 0.45, 1.8, true)
	if look["style"] == "greek":
		turned("plaster", v(0, 9.4, -1.7), [[0, 1.75], [0.7, 1.75], [0.75, 1.9]], c, 18)
		turned("slate", v(0, 10.1, -1.7), [[0, 1.85], [0.9, 1.6], [1.6, 0.95], [1.95, 0.0]], rc, 18)
	else: spire("slate", v(0, 9.4, -1.7), 2.5, 5.5, rc, 4)
	for s: float in [-1.0, 1.0]:
		for k in 4: lancet(Transform3D(Basis(Vector3.UP, s * PI / 2), v(s * 4.2, 1.6, -5 - k * 3.3)), 0.45, 2.4, true)
	block_solid(v(8.4, 9, 14), Transform3D(Basis(), v(0, 4.5, -10)))
	block_solid(v(3.4, 14, 3.4), Transform3D(Basis(), v(0, 7, -1.7)))
	shade_boxes.append([v(-1.7, 0, -3.4), v(1.7, 11, 0), Transform3D.IDENTITY])
	return bank("holy", 11, 18, 15)

func onion(at: Vector3, r: float, c: Color) -> void:
	turned("plaster", at, [[0, r * 0.8], [r * 2.2, r * 0.8], [r * 2.25, r * 0.95]], col("f1ede2"), 16)
	turned("metal", at + v(0, r * 2.2, 0), [[0, r * 0.72], [r * 0.35, r * 1.02], [r * 0.8, r * 1.1], [r * 1.3, r * 0.85], [r * 1.8, r * 0.4], [r * 2.3, r * 0.12], [r * 2.6, 0.02]], c, 18)
	rod("metal", at + v(0, r * 4.7, 0), at + v(0, r * 4.7 + 1.6, 0), 0.05, col("e0b84a"))
	rod("metal", at + v(-0.4, r * 4.7 + 1.0, 0), at + v(0.4, r * 4.7 + 1.0, 0), 0.05, col("e0b84a"))
	for k in 6: lancet(Transform3D(Basis(Vector3.UP, TAU * k / 6), at) * Transform3D(Basis(), v(0, r * 0.4, r * 0.79)), r * 0.12, r * 1.3, true)

func holy_onion() -> Dictionary:
	var c := col("f1ede2")
	box("plaster", v(-7, 0, -18), v(7, 9, -4), c, "b")
	box("concrete", v(-7.3, 8.8, -18.3), v(7.3, 9.3, -3.7), shade(c, 0.9), "")
	box("plaster", v(-3, 0, -4), v(3, 6, 0), c, "b")
	gable_cap(3.3, -4, 0.3, 6, 1.8, col("4f7f6a"))
	door(0.0, 1.0, 3.2)
	onion(v(0, 9.2, -11), 2.5, col("e0b84a"))
	for x: float in [-4.8, 4.8]:
		for z: float in [-15.8, -6.2]: onion(v(x, 9.2, z), 1.3, col("2f6f9a"))
	for s: float in [-1.0, 1.0]:
		for k in 3: lancet(Transform3D(Basis(Vector3.UP, s * PI / 2), v(s * 7, 2.6, -7 - k * 4)), 0.55, 4, true)
		lancet(Transform3D(Basis(), v(s * 5, 2.6, -4)), 0.55, 4, true)
	block_solid(v(14, 14, 14), Transform3D(Basis(), v(0, 7, -11)))
	block_solid(v(6, 6, 4), Transform3D(Basis(), v(0, 3, -2)))
	shade_boxes.append([v(-7, 0, -18), v(7, 9, -4), Transform3D.IDENTITY])
	shade_boxes.append([v(-2, 9, -13), v(2, 18, -9), Transform3D.IDENTITY])
	return bank("holy", 16, 19, 22)

func gable_cap(x: float, z0: float, z1: float, h: float, up: float, rc: Color) -> void:
	quad("slate", v(x, h, z1), v(x, h, z0), v(0, h + up, z0), v(0, h + up, z1), rc)
	quad("slate", v(-x, h, z0), v(-x, h, z1), v(0, h + up, z1), v(0, h + up, z0), rc)
	quad("plaster", v(-x, h, z1), v(x, h, z1), v(0, h + up, z1), v(0, h + up, z1), col("efe8d8"))

func dome(at: Vector3, r: float, c: Color, m := "tile") -> void:
	var rings: Array = []
	for k in 9: rings.append([sin(PI / 2 * k / 8) * r * 1.08, maxf(0.02, cos(PI / 2 * k / 8) * r)])
	turned(m, at, rings, c, 24)
	rod("metal", at + v(0, r * 1.05, 0), at + v(0, r * 1.05 + 1.8, 0), 0.06, col("e0b84a"))
	turned("metal", at + v(0, r * 1.05 + 1.2, 0), [[0, 0.02], [0.18, 0.2], [0.36, 0.02]], col("e0b84a"), 8)

func minaret(at: Vector3, h: float, c: Color) -> void:
	match look.get("minaret", "round"):
		"square":
			box("plaster", at + v(-1.6, 0, -1.6), at + v(1.6, h, 1.6), c, "b")
			for k in 3: for s in 4: lancet(Transform3D(Basis(Vector3.UP, s * PI / 2), at + v(0, h * (0.35 + k * 0.2), 0)) * Transform3D(Basis(), v(0, 0, 1.6)), 0.4, 1.7, true, "3f7f8f")
			for x: float in [-1.35, 0, 1.35]:
				for z: float in [-1.35, 0, 1.35]: if x != 0 or z != 0: box("plaster", at + v(x - 0.28, h, z - 0.28), at + v(x + 0.28, h + 0.8, z + 0.28), c, "b")
			box("plaster", at + v(-0.8, h, -0.8), at + v(0.8, h + 3, 0.8), c, "b")
			dome(at + v(0, h + 3, 0), 0.8, col("3f7f6a"))
		"needle":
			turned("stone", at, [[0, 1.5], [3, 1.35], [3.2, 1.0], [h * 0.62, 0.95], [h * 0.64, 1.6], [h * 0.68, 1.6], [h * 0.68, 0.9], [h * 0.92, 0.85]], c, 14)
			turned("slate", at + v(0, h * 0.92, 0), [[0, 1.05], [h * 0.2, 0.03]], col("5c6a70"), 14)
		_:
			box("stone", at + v(-1.5, 0, -1.5), at + v(1.5, h * 0.35, 1.5), c, "b")
			turned("stone", at + v(0, h * 0.35, 0), [[0, 1.3], [h * 0.3, 1.15], [h * 0.31, 1.8], [h * 0.35, 1.8], [h * 0.35, 1.0], [h * 0.55, 0.95], [h * 0.56, 1.35], [h * 0.58, 1.35], [h * 0.58, 0.6], [h * 0.66, 0.6]], c, 16)
			dome(at + v(0, h * 1.01, 0), 0.8, c, "plaster")
	block_solid(v(3, h, 3), Transform3D(Basis(), at + v(0, h * 0.5, 0)))
	shade_boxes.append([at + v(-1, 0, -1), at + v(1, h, 1), Transform3D.IDENTITY])

func holy_mosque() -> Dictionary:
	var a := wall_of(["stone", "plaster", "brick"])
	var m: String = a[0]
	var c: Color = a[1]
	var dc := col(look["dome"]) if look.has("dome") else (col("5c6a70") if look.get("minaret") == "needle" else (col("3f8a6a") if look["style"] in ["sea", "maghreb"] else shade(c, 1.05)))
	box(m, v(-9, 0, -22), v(9, 7.5, -4), c, "b")
	box("concrete", v(-9.2, 7.4, -22.2), v(9.2, 8.0, -3.8), shade(c, 1.1), "")
	for k in 12:
		for z: float in [-3.95, -21.9]: box(m, v(-8.9 + k * 1.55, 8, z - 0.15), v(-8.1 + k * 1.55, 8.8, z + 0.15), c, "b")
		for x: float in [-9, 9]: box(m, v(x - 0.15, 8, -21.8 + k * 1.52), v(x + 0.15, 8.8, -21.0 + k * 1.52), c, "b")
	turned(m, v(0, 7.5, -13), [[0, 5.3], [2.2, 5.3], [2.3, 5.5]], c, 24)
	for k in 12: lancet(Transform3D(Basis(Vector3.UP, TAU * k / 12), v(0, 7.9, -13)) * Transform3D(Basis(), v(0, 0, 5.28)), 0.35, 1.5, true)
	dome(v(0, 9.8, -13), 5.3, dc)
	for x: float in [-6.6, 6.6]: dome(v(x, 8.0, -7), 1.7, dc)
	# porch of arches
	for k in 5:
		var x := -7.2 + k * 3.6
		lancet(Transform3D(Basis(), v(x, 0.3, -4)), 1.25, 5.4, false, "2a221a" if k != 2 else "5a3a22")
		if k < 4: turned("concrete", v(x + 1.8, 0, -1.2), [[0, 0.34], [3.6, 0.28], [3.7, 0.45], [4.0, 0.45]], shade(c, 1.1), 10)
	box(m, v(-9, 4.0, -1.6), v(9, 5.0, -0.8), c, "")
	quad("concrete", v(-9, 5.0, -0.8), v(9, 5.0, -0.8), v(9, 5.3, -4), v(-9, 5.3, -4), shade(c, 0.95))
	quad("concrete", v(-9, 4.98, -4), v(9, 4.98, -4), v(9, 4.98, -0.8), v(-9, 4.98, -0.8), shade(c, 0.5))
	for s: float in [-1.0, 1.0]:
		for k in 4: lancet(Transform3D(Basis(Vector3.UP, s * PI / 2), v(s * 9, 1.8, -7 - k * 4)), 0.7, 3.8)
	block_solid(v(18, 8, 18), Transform3D(Basis(), v(0, 4, -13)))
	block_solid(v(9, 8, 9), Transform3D(Basis(), v(0, 12, -13)))
	shade_boxes.append([v(-9, 0, -22), v(9, 7.5, -4), Transform3D.IDENTITY])
	shade_boxes.append([v(-3.8, 7, -16.8), v(3.8, 13.5, -9.2), Transform3D.IDENTITY])
	minaret(v(-10.6, 0, -5.6), 24, c)
	if look["style"] in ["gulf", "turkish", "persian", "indian"]: minaret(v(10.6, 0, -5.6), 24, c)
	return bank("holy", 25, 23, 26)

func holy_mudmosque() -> Dictionary:
	var c := col("b9835a")
	box("plaster", v(-9, 0, -18), v(9, 6.5, -3), c, "b")
	for k in 10:
		var x := -8.6 + k * 1.91
		for z: float in [-3.0, -18.0]: turned("plaster", v(x, 0, z), [[0, 0.5], [6.5, 0.32], [7.9, 0.2], [8.4, 0.0]], c, 7)
	for t: Array in [[0.0, 12.0], [-5.5, 9.5], [5.5, 9.5]]:
		turned("plaster", v(t[0], 0, -3.4), [[0, 2.0], [t[1], 1.0], [t[1] + 1.6, 0.35], [t[1] + 2.2, 0.0]], c, 9)
		for y in 5:
			for s: float in [-0.7, 0.0, 0.7]: rod("paint", v(t[0] + s, 3.5 + y * (t[1] - 4) / 5.0, -3.4), v(t[0] + s, 3.5 + y * (t[1] - 4) / 5.0, -0.9), 0.06, col("4a3020"))
	lancet(Transform3D(Basis(), v(0, 0.02, -1.35)), 0.7, 2.6, true, "3a2618")
	block_solid(v(18, 8, 15.5), Transform3D(Basis(), v(0, 4, -10.5)))
	shade_boxes.append([v(-9, 0, -18), v(9, 7, -3), Transform3D.IDENTITY])
	return bank("holy", 20, 19, 14)

func holy_shikhara() -> Dictionary:
	var c := col("e9d2a8")
	box("stone", v(-7, 0, -22), v(7, 1.2, -1), shade(c, 0.85), "b")
	for k in 4: box("stone", v(-2, 0, -1 + k * 0.4 - 0.01), v(2, 1.2 - (k + 1) * 0.24, -0.6 + k * 0.4), shade(c, 0.9), "bk")
	box("stone", v(-4.6, 1.2, -11), v(4.6, 5.0, -4.5), c, "b")
	for x: float in [-4.2, -1.6, 1.6, 4.2]: turned("stone", v(x, 1.2, -2.6), [[0, 0.42], [0.4, 0.34], [3.1, 0.28], [3.4, 0.48], [3.8, 0.48]], shade(c, 1.05), 10)
	box("stone", v(-4.9, 5.0, -11.2), v(4.9, 5.6, -2.0), shade(c, 1.05), "")
	for k in 4: box("stone", v(-4.2 + k, 5.6 + k * 0.7, -10.6 + k * 0.7), v(4.2 - k, 6.3 + k * 0.7, -3.0 - k * 0.7), shade(c, 0.9 + 0.05 * k), "b")
	# the curved tower
	for k in 14:
		var u := k / 14.0
		var r := 3.9 * (1 - pow(u, 2.2) * 0.72)
		box("stone", v(-r, 1.2 + k * 1.05, -16.5 - r), v(r, 1.2 + k * 1.05 + 0.78, -16.5 + r), shade(c, 0.92 + 0.12 * (k % 2)), "b")
		box("stone", v(-r * 0.93, 1.98 + k * 1.05, -16.5 - r * 0.93), v(r * 0.93, 2.25 + k * 1.05, -16.5 + r * 0.93), shade(c, 0.6), "bt")
		for s in 4: xf = Transform3D(Basis(Vector3.UP, s * PI / 2), v(0, 0, -16.5)); box("stone", v(-r * 0.35, 1.2 + k * 1.05, r), v(r * 0.35, 2.05 + k * 1.05, r + 0.35), shade(c, 1.06), "bk")
		xf = Transform3D.IDENTITY
	turned("stone", v(0, 15.9, -16.5), [[0, 1.3], [0.3, 1.9], [0.8, 1.9], [1.1, 1.1], [1.6, 0.5]], c, 18)
	turned("metal", v(0, 17.4, -16.5), [[0, 0.3], [0.5, 0.55], [1.0, 0.2], [1.6, 0.02]], col("e0b84a"), 12)
	rod("metal", v(0, 18.6, -16.5), v(0, 21, -16.5), 0.04, col("c9c4b8"))
	quad("paint", v(0, 20.0, -16.5), v(1.6, 20.4, -16.5), v(0, 20.9, -16.5), v(0, 20.9, -16.5), col("e2711d"))
	quad("paint", v(1.6, 20.4, -16.5), v(0, 20.0, -16.5), v(0, 20.9, -16.5), v(0, 20.9, -16.5), col("e2711d"))
	lancet(Transform3D(Basis(), v(0, 1.2, -4.5)), 0.8, 2.9, true, "2a1a12")
	block_solid(v(14, 1.2, 21), Transform3D(Basis(), v(0, 0.6, -11.5)))
	block_solid(v(9.2, 7, 6.5), Transform3D(Basis(), v(0, 3.5, -7.75)))
	block_solid(v(7.4, 16, 7.4), Transform3D(Basis(), v(0, 8, -16.5)))
	shade_boxes.append([v(-4.4, 0, -11), v(4.4, 7, -3), Transform3D.IDENTITY])
	shade_boxes.append([v(-3, 0, -19.5), v(3, 15, -13.5), Transform3D.IDENTITY])
	return bank("holy", 16, 23, 21)

func holy_pagoda() -> Dictionary:
	var rc := col("3f4a4c") if look["style"] != "himalayan" else col("8a4a34")
	var red := col("9a2f24") if look["style"] in ["chinese", "viet", "korean"] else col("5a3a28")
	box("stone", v(-7.5, 0, -17), v(7.5, 1.0, -2), col("bdb6a6"), "b")
	for k in 3: box("stone", v(-1.8, 0, -2 + k * 0.4 - 0.01), v(1.8, 1.0 - (k + 1) * 0.25, -1.6 + k * 0.4), col("c9c2b2"), "bk")
	var tiers := 5 if look["style"] != "himalayan" else 3
	var y := 1.0
	for k in tiers:
		var r := 4.6 - k * 0.62
		var h := 3.2 if k == 0 else 2.0
		box("plaster", v(-r, y, -9.5 - r), v(r, y + h, -9.5 + r), col("efe6d2") if look["style"] in ["japanese", "korean"] else red, "b")
		for s in 4:
			xf = Transform3D(Basis(Vector3.UP, s * PI / 2), v(0, y, -9.5))
			for j in 4: box("paint", v(-r + j * r * 2 / 3 - 0.12, 0, r), v(-r + j * r * 2 / 3 + 0.12, h, r + 0.1), red, "k")
			quad("glass", v(-r * 0.25, 0.1, r + 0.03), v(r * 0.25, 0.1, r + 0.03), v(r * 0.25, h - 0.5, r + 0.03), v(-r * 0.25, h - 0.5, r + 0.03), col("2a1c14"))
			# the roof of this storey, corners lifted
			var o := r + 1.9
			var i := r - 0.7
			var a := v(-o, h + 0.45, o); var c := v(o, h + 0.45, o); var m0 := v(0, h - 0.1, o)
			quad("slate", a, m0, v(0, h + 1.5, i), v(-i, h + 1.5, i), rc)
			quad("slate", m0, c, v(i, h + 1.5, i), v(0, h + 1.5, i), rc)
			quad("paint", m0 - v(0, 0.06, 0), a - v(0, 0.06, 0), v(-r, h - 0.1, r), v(0, h - 0.1, r), shade(red, 0.6))
			quad("paint", c - v(0, 0.06, 0), m0 - v(0, 0.06, 0), v(0, h - 0.1, r), v(r, h - 0.1, r), shade(red, 0.6))
			for g: Array in [[a, m0], [m0, c]]: quad("paint", g[0] - v(0, 0.2, 0), g[1] - v(0, 0.2, 0), g[1], g[0], red)
		xf = Transform3D.IDENTITY
		y += h + 1.1
	turned("metal", v(0, y + 0.3, -9.5), [[0, 0.5], [0.4, 0.7], [0.8, 0.25], [4.2, 0.06]], col("c9a23b"), 12)
	for j in 5: turned("metal", v(0, y + 1.3 + j * 0.5, -9.5), [[0, 0.2], [0.05, 0.55 - j * 0.07], [0.1, 0.2]], col("c9a23b"), 12)
	block_solid(v(15, 1.0, 15), Transform3D(Basis(), v(0, 0.5, -9.5)))
	block_solid(v(9.2, y, 9.2), Transform3D(Basis(), v(0, y * 0.5, -9.5)))
	shade_boxes.append([v(-4, 0, -13.5), v(4, y * 0.6, -5.5), Transform3D.IDENTITY])
	shade_boxes.append([v(-5.4, 4, -14.9), v(5.4, 4.6, -4.1), Transform3D.IDENTITY])
	return bank("holy", 17, 18, y + 5)

func holy_stupa() -> Dictionary:
	var gold := col("d9a83a")
	box("stone", v(-9, 0, -20), v(9, 1.0, -2), col("f1ece0"), "b")
	box("stone", v(-7, 1.0, -18), v(7, 2.0, -4), col("f4f0e4"), "b")
	for k in 3: box("stone", v(-1.8, 0, -2 + k * 0.4 - 0.01), v(1.8, 1.0 - (k + 1) * 0.25, -1.6 + k * 0.4), col("e2dccc"), "bk")
	turned("metal", v(0, 2, -11), [[0, 5.4], [0.8, 5.4], [0.9, 4.7], [1.6, 4.7], [1.7, 4.1], [3.6, 3.7], [5.2, 2.7], [6.2, 1.6], [6.3, 1.9], [7.0, 1.9], [7.1, 1.2], [9.5, 0.75], [12.5, 0.35], [15, 0.05]], gold, 28)
	for x: float in [-7.4, 7.4]:
		for z: float in [-18.4, -3.6]: turned("metal", v(x, 1, z), [[0, 0.9], [0.4, 0.9], [0.5, 0.7], [1.3, 0.45], [1.6, 0.25], [3.2, 0.03]], gold, 12)
	block_solid(v(18, 1, 18), Transform3D(Basis(), v(0, 0.5, -11)))
	block_solid(v(9.5, 12, 9.5), Transform3D(Basis(), v(0, 6, -11)))
	shade_boxes.append([v(-3.4, 0, -14.4), v(3.4, 7, -7.6), Transform3D.IDENTITY])
	return bank("holy", 20, 21, 17)

func holy_mission() -> Dictionary:
	var c := col(look["paint"].get("plaster", ["f3ead2"])[0]) if look["style"] != "mexican" else col("e9c98a")
	var w := col("f6f1e4")
	gabled("plaster", 5.4, -26, -2, 8.6, 2.6, c, col(look.get("roof_low", look.get("roof_c", "b5633d"))), 0.3)
	for s: float in [-1.0, 1.0]:
		var x := s * 6.0
		box("plaster", v(x - 2.1, 0, -4.4), v(x + 2.1, 12, 0), c, "b")
		for y: float in [5.0, 11.7]: box("concrete", v(x - 2.3, y, -4.6), v(x + 2.3, y + 0.35, 0.2), w, "")
		box("plaster", v(x - 1.7, 12, -3.9), v(x + 1.7, 15.6, -0.5), c, "b")
		for k in 4: lancet(Transform3D(Basis(Vector3.UP, k * PI / 2), v(x, 12.5, -2.2)) * Transform3D(Basis(), v(0, 0, 1.7)), 0.6, 2.4, true, "17130f")
		box("concrete", v(x - 1.9, 15.6, -4.1), v(x + 1.9, 15.9, -0.3), w, "")
		dome(v(x, 15.9, -2.2), 1.6, w, "plaster")
		lancet(Transform3D(Basis(), v(x, 6.4, 0)), 0.5, 2.2, true)
		block_solid(v(4.2, 17, 4.4), Transform3D(Basis(), v(x, 8.5, -2.2)))
		shade_boxes.append([v(x - 2, 0, -4.2), v(x + 2, 16, -0.2), Transform3D.IDENTITY])
	box("plaster", v(-3.9, 0, -2.4), v(3.9, 10.6, -0.4), c, "b")
	for k in 4: box("plaster", v(-3.2 + k * 0.8, 10.6 + k * 0.6, -2.2), v(3.2 - k * 0.8, 11.2 + k * 0.6, -0.6), c, "b")
	box("concrete", v(-3.9, 5.0, -0.4), v(3.9, 5.3, -0.15), w, "k")
	lancet(Transform3D(Basis(), v(0, 0.02, -0.4)), 1.2, 4.0, true, "4a2f1f")
	lancet(Transform3D(Basis(), v(0, 6.6, -0.4)), 0.8, 1.8, true)
	for s: float in [-1.0, 1.0]:
		for x: float in [1.9, 3.2]: turned("concrete", v(s * x, 0, -0.1), [[0, 0.32], [0.4, 0.24], [4.6, 0.2], [4.8, 0.32], [5.0, 0.32]], w, 10)
		for k in 5: lancet(Transform3D(Basis(Vector3.UP, s * PI / 2), v(s * 5.4, 4.6, -7 - k * 4)), 0.5, 2.2, true)
	block_solid(v(10.8, 10, 24), Transform3D(Basis(), v(0, 5, -14)))
	return bank("holy", 17, 27, 18)


# ---------------------------------------------------------------- the same everywhere: petrol station, barn, water tower, market
func common(out: Array) -> void:
	# petrol station, the road is at +z
	for x: float in [-6.0, 6.0]:
		for z: float in [-9.0, -3.0]: box("paint", v(x - 0.18, 0, z - 0.18), v(x + 0.18, 5.0, z + 0.18), col("e9e6dc"), "bt")
	box("paint", v(-9, 5.0, -11.5), v(9, 5.9, -0.5), col("f2f0e8"), "")
	box("paint", v(-9.03, 5.2, -11.53), v(9.03, 5.55, -0.47), col("c8322a"), "bt")
	for x: float in [-5.0, 0.0, 5.0]: box("lamp", v(x - 0.7, 4.95, -6.3), v(x + 0.7, 4.99, -5.7), col("fff3dc"), "t")
	for x: float in [-6.0, 0.0, 6.0]:
		box("concrete", v(x - 0.7, 0, -8.4), v(x + 0.7, 0.18, -3.6), col("bdb8ac"), "b")
		for z: float in [-7.2, -4.8]:
			box("paint", v(x - 0.35, 0.18, z - 0.5), v(x + 0.35, 1.75, z + 0.5), col("c8322a"), "b")
			box("glass", v(x - 0.36, 1.1, z - 0.35), v(x + 0.36, 1.55, z + 0.35), col("10181c"), "tb")
			rod("plastic", v(x + 0.3, 1.5, z + 0.55), v(x + 0.5, 0.5, z + 0.7), 0.03, col("15181a"))
	box("plaster", v(-7, 0, -19.5), v(7, 3.8, -14), col("ece8dc"), "b")
	box("paint", v(-7.05, 3.1, -14.0), v(7.05, 3.7, -13.9), col("c8322a"), "k")
	for k in 5: quad("glass", v(-6.2 + k * 2.5, 0.4, -13.97), v(-4.0 + k * 2.5, 0.4, -13.97), v(-4.0 + k * 2.5, 2.8, -13.97), v(-6.2 + k * 2.5, 2.8, -13.97), col("26343a"))
	box("paint", v(9.6, 0, 1.0), v(10.0, 6.5, 1.4), col("5c6266"), "b")
	box("paint", v(8.4, 4.4, 1.05), v(11.2, 7.4, 1.35), col("c8322a"), "")
	box("paint", v(8.6, 4.7, 1.02), v(11.0, 5.6, 1.38), col("f2f0e8"), "tblr")
	solids = [[v(14, 4, 5.5), Transform3D(Basis(), v(0, 2, -16.75))], [v(0.4, 5, 0.4), Transform3D(Basis(), v(-6, 2.5, -9))], [v(0.4, 5, 0.4), Transform3D(Basis(), v(6, 2.5, -9))], [v(0.4, 5, 0.4), Transform3D(Basis(), v(-6, 2.5, -3))], [v(0.4, 5, 0.4), Transform3D(Basis(), v(6, 2.5, -3))]]
	for x: float in [-6.0, 0.0, 6.0]: solids.append([v(0.8, 1.8, 3.6), Transform3D(Basis(), v(x, 0.9, -6))])
	shade_boxes = [[v(-9, 5, -11.5), v(9, 5.9, -0.5), Transform3D.IDENTITY], [v(-7, 0, -19.5), v(7, 3.8, -14), Transform3D.IDENTITY]]
	finish("Shell")
	out.append(bank("fuel", 24, 21, 7))
	# a barn
	look = Styles.look("smalltown")
	gabled("wood", 6, -17, 0, 4.6, 4.2, col("9a3a2c"), col("6f7678"), 0.5)
	box("paint", v(-2.2, 0, 0), v(2.2, 3.8, 0.08), col("7a2c22"), "k")
	for s: float in [-1.0, 1.0]:
		box("paint", v(s * 2.2 - 0.1, 0, 0), v(s * 2.2 + 0.1, 3.9, 0.14), col("f1ede2"), "k")
		quad("paint", v(-2.1 * s - 0.1, 0.1, 0.1), v(-2.1 * s + 0.15, 0.1, 0.1), v(2.1 * s + 0.1, 3.7, 0.1), v(2.1 * s - 0.15, 3.7, 0.1), col("f1ede2"))
	box("paint", v(-2.3, 3.8, 0), v(2.3, 4.0, 0.14), col("f1ede2"), "k")
	block_solid(v(12, 7, 17), Transform3D(Basis(), v(0, 3.5, -8.5)))
	finish("Shell")
	out.append(bank("barn", 13, 18, 9))
	# a silo
	turned("metal", Vector3.ZERO, [[0, 2.4], [9, 2.4], [10.4, 0.3], [10.6, 0.0]], col("b9bfc0"), 20)
	block_solid(v(4.6, 10, 4.6), Transform3D(Basis(), v(0, 5, 0)))
	shade_boxes.append([v(-1.7, 0, -1.7), v(1.7, 9, 1.7), Transform3D.IDENTITY])
	finish("Shell")
	out.append(bank("silo", 5, 5, 10))
	# a water tower
	for k in 4:
		var a := PI / 4 + k * PI / 2
		rod("metal", v(cos(a) * 3.4, 0, sin(a) * 3.4), v(cos(a) * 2.2, 14, sin(a) * 2.2), 0.18, col("a9b0b0"))
		var b2 := a + PI / 2
		for y: float in [4.5, 9.0]: rod("metal", v(cos(a) * (3.4 - y * 0.086), y, sin(a) * (3.4 - y * 0.086)), v(cos(b2) * (3.4 - y * 0.086), y, sin(b2) * (3.4 - y * 0.086)), 0.08, col("a9b0b0"))
	turned("metal", v(0, 14, 0), [[-1.2, 0.3], [0, 2.8], [0.6, 3.2], [3.6, 3.2], [4.9, 0.4], [5.0, 0.0]], col("d9dcd8"), 22)
	block_solid(v(5, 14, 5), Transform3D(Basis(), v(0, 7, 0)))
	shade_boxes.append([v(-2.4, 13.5, -2.4), v(2.4, 18, 2.4), Transform3D.IDENTITY])
	finish("Shell")
	out.append(bank("water", 8, 8, 19))
	# market stalls
	for k in 3:
		var c := col(["c8322a", "2f6fa3", "e0a52a"][k])
		for x: float in [-1.5, 1.5]:
			for z: float in [-2.0, 0.0]: rod("paint", v(x, 0, z), v(x, 2.3 if z < -1 else 2.1, z), 0.04, col("7a5a3a"))
		for i in 6:
			var x0 := -1.8 + i * 0.6
			quad("paint", v(x0, 2.05, 0.5), v(x0 + 0.6, 2.05, 0.5), v(x0 + 0.6, 2.6, -2.2), v(x0, 2.6, -2.2), c if i % 2 == 0 else col("f1ede2"))
			quad("paint", v(x0 + 0.6, 2.04, 0.5), v(x0, 2.04, 0.5), v(x0, 2.59, -2.2), v(x0 + 0.6, 2.59, -2.2), shade(c, 0.5))
			quad("paint", v(x0, 1.85, 0.5), v(x0 + 0.6, 1.85, 0.5), v(x0 + 0.6, 2.05, 0.5), v(x0, 2.05, 0.5), c if i % 2 == 0 else col("f1ede2"))
		box("paint", v(-1.5, 0.75, -1.4), v(1.5, 0.85, -0.2), col("8a6a48"), "")
		for i in 4:
			var g := col(["c0392b", "e8b52a", "2e8b57", "e2711d", "8a5a2b", "6c3483"][(i + k * 2) % 6])
			box("paint", v(-1.42 + i * 0.72, 0.85, -1.3), v(-0.8 + i * 0.72, 1.0, -0.3), col("a07a4a"), "bt")
			for j in 9: turned("plastic", v(-1.3 + i * 0.72 + (j % 3) * 0.19, 0.93, -1.15 + (j / 3) * 0.3), [[0, 0.06], [0.08, 0.1], [0.17, 0.0]], shade(g, 0.8 + 0.1 * (j % 4)), 6)
		block_solid(v(3.2, 1.0, 1.3), Transform3D(Basis(), v(0, 0.5, -0.8)))
		shade_boxes.append([v(-1.8, 2.1, -2.2), v(1.8, 2.3, 0.4), Transform3D.IDENTITY])
		finish("Shell")
		out.append(bank("stall", 4, 3, 2.6))
