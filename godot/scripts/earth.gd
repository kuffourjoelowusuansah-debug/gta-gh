class_name Earth
## The whole Earth, 3 km to a degree: how high the ground is, where the water lies, which country and town, which roads and rivers are near.
## East is +x, north is -z. World places are kept as two 64-bit numbers; what is drawn stands round `origin`, the town you are at.

const M := 3000.0
const CELL := 150.0
const WIDE := 7200
const HIGH := 3600
const ROUND := 1080000.0                 # once round the Equator
const GRID := 3000.0
const LIFE := ["ice", "tundra", "taiga", "woods", "farm", "med", "steppe", "sand", "rock", "savanna", "jungle", "tropic"]
const BOX := Rect2(-700, -704, 1600, 1408)       # the ground a great city brings along

class Town1:
	var n := 0
	var id := ""
	var name := ""
	var land := 0
	var x := 0.0
	var z := 0.0
	var y := 0.0
	var k := 0                 # 0 a village ... 4 one of the largest cities
	var r := 100.0
	var port := false
	var cap := false
	var region := ""
	var people := 0
	var great := false
	var gates: Array = []      # [angle, road]

class Way1:                     # a road or a river, read when you come near
	var n := 0
	var a := -1
	var b := -1
	var half := 0.0
	var x := PackedInt32Array()       # tenths of a metre
	var z := PackedInt32Array()
	var y := PackedFloat32Array()
	var over := PackedByteArray()

static var ready := false
static var towns: Array[Town1] = []
static var by_id := {}
static var lands: Array = []               # [name, three letters, continent, part of it]
static var ox := 0.0                        # where the origin of the drawn world lies
static var oz := 0.0
static var oy := 0.0
static var _near := {}                      # square: towns
static var _roads := {}                     # square: road numbers
static var _rivers := {}
static var _ri := PackedInt32Array()
static var _vi := PackedInt32Array()
static var _r_at := 0
static var _v_at := 0
static var river_names: Array = []
static var _offs := PackedInt32Array()
static var _tiles := {}
static var _ways := {}
static var _lock := Mutex.new()
static var _file: FileAccess
static var _lines: FileAccess
static var life: Image
static var tint: Image
static var great := {}                       # id: heights of the ground a great city brings along
static var n1 := FastNoiseLite.new()
static var n2 := FastNoiseLite.new()
static var n3 := FastNoiseLite.new()

static func _blob(f: FileAccess) -> PackedByteArray:
	var n := f.get_32()
	var c := f.get_32()
	return f.get_buffer(c).decompress(n, FileAccess.COMPRESSION_ZSTD)

static func load_all() -> void:
	if ready: return
	var d: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://earth/world.json"))
	lands = d["countries"]
	for e: Array in d["towns"]:
		var t := Town1.new()
		t.n = towns.size()
		t.id = e[0]; t.name = e[1]; t.land = int(e[2]); t.x = e[3]; t.z = e[4]; t.y = e[5]; t.k = int(e[6]); t.r = e[7]
		t.port = e[8] > 0; t.cap = e[9] > 0; t.region = e[10]; t.people = int(e[11])
		t.great = t.n < 8
		t.gates = d["gates"][t.n]
		towns.append(t)
		by_id[t.id] = t
		_put(_near, t.x, t.z, t.x, t.z, t.n)
	for r: Array in d["rivers"]: river_names.append(r[0])
	_lines = FileAccess.open("res://earth/lines.dat", FileAccess.READ)
	_lines.get_32(); _lines.get_32()
	_ri = _blob(_lines).to_int32_array()
	var long := _lines.get_32()
	_r_at = _lines.get_position()
	_lines.seek(_r_at + long)
	_vi = _blob(_lines).to_int32_array()
	_lines.get_32()
	_v_at = _lines.get_position()
	for i in _ri.size() / 8: _put(_roads, _ri[i * 8 + 2], _ri[i * 8 + 3], _ri[i * 8 + 4], _ri[i * 8 + 5], i)
	for i in _ri.size() / 8:                      # the great cities: where their own roads meet the highways
		for e in 2:
			var t: Town1 = towns[_ri[i * 8 + e]]
			if not t.great: continue
			var w := way(i)
			var k := 0 if e == 0 else w.x.size() - 1
			t.gates.append([Vector2(dx(w.x[k] * 0.1 - t.x), w.z[k] * 0.1 - t.z).angle(), i, e])
	for i in _vi.size() / 8: _put(_rivers, _vi[i * 8 + 2], _vi[i * 8 + 3], _vi[i * 8 + 4], _vi[i * 8 + 5], i)
	_load_villages()
	_file = FileAccess.open("res://earth/ground.dat", FileAccess.READ)
	_file.get_32()
	_offs = _file.get_buffer(4 * (_file.get_32() + 1)).to_int32_array()
	life = (load("res://earth/life.png") as Texture2D).get_image()
	tint = (load("res://earth/tint.png") as Texture2D).get_image()
	if life.is_compressed(): life.decompress()
	if tint.is_compressed(): tint.decompress()
	if FileAccess.file_exists("res://earth/great.dat"):
		var g := FileAccess.open("res://earth/great.dat", FileAccess.READ)
		while g.get_position() < g.get_length():
			var id := g.get_pascal_string()
			great[id] = _blob(g).to_float32_array()
	n1.seed = 11; n1.frequency = 0.0031; n1.fractal_octaves = 4; n1.fractal_type = FastNoiseLite.FRACTAL_RIDGED
	n2.seed = 5; n2.frequency = 0.0085; n2.fractal_octaves = 3
	n3.seed = 9; n3.frequency = 0.0019; n3.fractal_octaves = 2
	ready = true

static func _put(to: Dictionary, x0: float, z0: float, x1: float, z1: float, n: int) -> void:
	for i in range(int(floorf((x0 - 60) / GRID)), int(floorf((x1 + 60) / GRID)) + 1):
		for j in range(int(floorf((z0 - 60) / GRID)), int(floorf((z1 + 60) / GRID)) + 1):
			var k := Vector2i(i, j)
			if not to.has(k): to[k] = []
			to[k].append(n)

static func _list(of: Dictionary, x: float, z: float, r: float) -> Array:
	var out := {}
	for i in range(int(floorf((x - r) / GRID)), int(floorf((x + r) / GRID)) + 1):
		for j in range(int(floorf((z - r) / GRID)), int(floorf((z + r) / GRID)) + 1):
			for n: int in of.get(Vector2i(posmod(i + 180, 360) - 180, j), []): out[n] = true
	return out.keys()

## How far it is from one x to another the short way round.
static func dx(x: float) -> float: return wrapf(x, -ROUND * 0.5, ROUND * 0.5)

static func towns_near(x: float, z: float, r: float) -> Array[Town1]:
	var out: Array[Town1] = []
	for n: int in _list(_near, x, z, r):
		var t := towns[n]
		if absf(dx(t.x - x)) <= r and absf(t.z - z) <= r: out.append(t)
	return out

static func nearest(x: float, z: float) -> Town1:
	var r := 4000.0
	while r < 400000:
		var best: Town1 = null
		var far := r
		for t in towns_near(x, z, r):
			var d := Vector2(dx(t.x - x), t.z - z).length() - (0.0 if not t.great else 500.0)
			if d < far:
				far = d
				best = t
		if best: return best
		r *= 2.5
	return towns[0]

# ---- the 228,000 villages and suburbs, in squares of 3 km; kept packed, a name is read when it is wanted
static var _vs := PackedInt32Array()
static var v_x := PackedInt32Array()         # x and then z, tenths of a metre
static var v_kind := PackedByteArray()       # 0 part of a town, 1 by a highway, 2 on a lane of its own; then how many houses
static var v_many := PackedByteArray()
static var v_ref := PackedInt32Array()
static var v_more := PackedInt32Array()
static var _vo := PackedInt32Array()
static var _vn := PackedByteArray()
static var v_plain := ""
static var _vl: Array = []                 # where in that text each name begins, made for the first search

static func _load_villages() -> void:
	var f := FileAccess.open("res://earth/villages.dat", FileAccess.READ)
	_vs = _blob(f).to_int32_array()
	v_x = _blob(f).to_int32_array()
	var b := _blob(f)
	v_kind = b.slice(0, b.size() / 2)
	v_many = b.slice(b.size() / 2)
	v_ref = _blob(f).to_int32_array()
	v_more = _blob(f).to_int32_array()
	_vo = _blob(f).to_int32_array()
	_vn = _blob(f)
	_v_text = f.get_position()
static var _v_text := 0

static func v_name(n: int) -> String: return _vn.slice(_vo[n], _vo[n + 1]).get_string_from_utf8()
static func v_at(n: int) -> Vector2: return Vector2(v_x[n] * 0.1, v_x[n + v_kind.size()] * 0.1)

## The numbers of those round a place.
static func villages_near(x: float, z: float, r: float) -> PackedInt32Array:
	var out := PackedInt32Array()
	var many := v_kind.size()
	for j in range(maxi(0, int((z - r + 270000) / 3000)), mini(179, int((z + r + 270000) / 3000)) + 1):
		for i in range(int(floorf((x - r + 540000) / 3000)), int(floorf((x + r + 540000) / 3000)) + 1):
			var c := j * 360 + posmod(i, 360)
			for n in range(_vs[c], _vs[c + 1]):
				if absf(v_x[n + many] * 0.1 - z) <= r and absf(dx(v_x[n] * 0.1 - x)) <= r: out.append(n)
	return out

## One of them as if it were a town.
static func village(n: int) -> Town1:
	var t := Town1.new()
	var p := v_at(n)
	t.n = -1 - n
	t.id = "v%d" % n
	t.name = v_name(n)
	t.x = p.x
	t.z = p.y
	t.k = -1
	t.r = 60
	t.land = maxi(0, land_at(p.x, p.y))
	if v_kind[n] == 0: t.land = towns[v_ref[n]].land
	elif v_kind[n] == 1: t.y = way(v_ref[n]).y[v_more[n]]
	else: t.y = v_more[n] * 0.05
	return t

## Half of the lane of a village, from its middle to one end.
static func lane(n: int) -> Vector2:
	var a := v_ref[n] / 255.0 * PI
	return Vector2(cos(a), sin(a)) * (24.0 + v_many[n] * 5.2)

## Their numbers for the beginning, or a part, of a name.
static func find_villages(q: String, most: int) -> Array:
	if v_plain == "":
		var f := FileAccess.open("res://earth/villages.dat", FileAccess.READ)
		f.seek(_v_text)
		v_plain = _blob(f).get_string_from_ascii()
		var at := PackedInt32Array()
		at.resize(v_kind.size() + 1)
		var k := 0
		for i in at.size():
			at[i] = k
			k = v_plain.find("\n", k + 1)
			if k < 0: k = v_plain.length()
		_vl = [at]
	var out: Array = []
	for w: String in ["\n" + q + "\n", "\n" + q, " " + q]:
		var k := 0
		while out.size() < most:
			k = v_plain.find(w, k)
			if k < 0: break
			var n: int = (_vl[0] as PackedInt32Array).bsearch(k, false) - 1 if w[0] == "\n" else (_vl[0] as PackedInt32Array).bsearch(k) - 1
			if not out.has(n): out.append(n)
			k += w.length()
	return out

## The part of a town, or the village, you are in.
static func suburb(x: float, z: float) -> String:
	var best := ""
	var far := 230.0
	for n in villages_near(x, z, 230):
		var p := v_at(n)
		var d := Vector2(dx(p.x - x), p.y - z).length()
		if d < far:
			far = d
			best = v_name(n)
	return best

static func roads_near(x: float, z: float, r: float) -> Array: return _list(_roads, x, z, r)
static func rivers_near(x: float, z: float, r: float) -> Array: return _list(_rivers, x, z, r)

static func road_ends(n: int) -> Vector2i: return Vector2i(_ri[n * 8], _ri[n * 8 + 1])

static func way(n: int, river := false) -> Way1:
	var key := n if not river else -1 - n
	_lock.lock()
	if _ways.has(key):
		var had: Way1 = _ways[key]
		_lock.unlock()
		return had
	var ix := _vi if river else _ri
	var at := ix[n * 8 + 7]
	var many := ix[n * 8 + 6]
	var next: int = ix[n * 8 + 15] if n * 8 + 15 < ix.size() else at + many * 12 + 200
	_lines.seek((_v_at if river else _r_at) + at)
	var raw := _lines.get_buffer(next - at).decompress(many * (10 if river else 11), FileAccess.COMPRESSION_ZSTD)
	var w := Way1.new()
	w.n = n
	if river: w.half = ix[n * 8]
	else:
		w.half = 4.4
		w.a = ix[n * 8]
		w.b = ix[n * 8 + 1]
	w.x = raw.slice(0, many * 4).to_int32_array()
	w.z = raw.slice(many * 4, many * 8).to_int32_array()
	w.y.resize(many)
	for i in many: w.y[i] = raw.decode_s16(many * 8 + i * 2) * 0.05
	if not river: w.over = raw.slice(many * 10)
	if _ways.size() > 260: _ways.erase(_ways.keys()[0])
	_ways[key] = w
	_lock.unlock()
	return w

## A square of the height map: 121 x 121 cells of 150 m. [heights, coast, roughness, water level, country]
static func tile(i: int, j: int) -> Array:
	var k := clampi(j, 0, 29) * 60 + posmod(i, 60)
	_lock.lock()
	if _tiles.has(k):
		var had: Array = _tiles[k]
		_lock.unlock()
		return had
	_file.seek(_offs[k])
	var b := _file.get_buffer(_offs[k + 1] - _offs[k]).decompress(121 * 121 * 8, FileAccess.COMPRESSION_ZSTD)
	if _tiles.size() > 14: _tiles.erase(_tiles.keys()[0])
	var t := [b, k]
	_tiles[k] = t
	_lock.unlock()
	return t

const Q := 121 * 121
## [height, metres from the coast (less than 0 in water), roughness, level of the water]
static func raw(x: float, z: float) -> Vector4:
	var u := (x + 540000.0) / CELL - 0.5
	var v := (z + 270000.0) / CELL - 0.5
	var i := int(floorf(u))
	var j := clampi(int(floorf(v)), 0, HIGH - 2)
	var fu := u - i
	var fv := clampf(v - j, 0, 1)
	i = posmod(i, WIDE)
	var b: PackedByteArray = tile(i / 120, j / 120)[0]
	var o := (j % 120) * 121 + i % 120
	var w0 := (1 - fu) * (1 - fv)
	var w1 := fu * (1 - fv)
	var w2 := (1 - fu) * fv
	var w3 := fu * fv
	return Vector4(
		(b.decode_s16(o * 2) * w0 + b.decode_s16(o * 2 + 2) * w1 + b.decode_s16(o * 2 + 242) * w2 + b.decode_s16(o * 2 + 244) * w3) * 0.05,
		(b.decode_s8(Q * 2 + o) * w0 + b.decode_s8(Q * 2 + o + 1) * w1 + b.decode_s8(Q * 2 + o + 121) * w2 + b.decode_s8(Q * 2 + o + 122) * w3) * 5.0,
		b[Q * 3 + o] * w0 + b[Q * 3 + o + 1] * w1 + b[Q * 3 + o + 121] * w2 + b[Q * 3 + o + 122] * w3,
		(b.decode_s16(Q * 4 + o * 2) * w0 + b.decode_s16(Q * 4 + o * 2 + 2) * w1 + b.decode_s16(Q * 4 + o * 2 + 242) * w2 + b.decode_s16(Q * 4 + o * 2 + 244) * w3) * 0.05)

## The number of the country, or -1 out at sea.
static func land_at(x: float, z: float) -> int:
	var i := posmod(int((x + 540000.0) / CELL), WIDE)
	var j := clampi(int((z + 270000.0) / CELL), 0, HIGH - 1)
	var b: PackedByteArray = tile(i / 120, j / 120)[0]
	var o := (j % 120) * 121 + i % 120
	if b.decode_s8(Q * 2 + o) * 5.0 < -500: return -1
	return b.decode_u16(Q * 6 + o * 2) - 1

static func life_at(x: float, z: float) -> String:
	return LIFE[clampi(int(life.get_pixel(posmod(int((x + 540000.0) / 600.0), 1800), clampi(int((z + 270000.0) / 600.0), 0, 899)).r8), 0, 11)]

static func tint_at(x: float, z: float) -> Color:
	var u := (x + 540000.0) / 600.0 - 0.5
	var v := clampf((z + 270000.0) / 600.0 - 0.5, 0, 898)
	var i := int(floorf(u))
	var j := int(v)
	var f := u - i
	var a := tint.get_pixel(posmod(i, 1800), j).lerp(tint.get_pixel(posmod(i + 1, 1800), j), f)
	return a.lerp(tint.get_pixel(posmod(i, 1800), j + 1).lerp(tint.get_pixel(posmod(i + 1, 1800), j + 1), f), v - j)


# ---------------------------------------------------------------- the ground near one place
## What shapes the ground in a square: towns, roads and rivers. Made once for each piece of land.
class Bit:
	var x0 := 0.0            # world place of its corner
	var z0 := 0.0
	var size := 0.0
	var pads: Array = []      # [x, z, y, radius, port] from the corner
	var boxes: Array = []     # [x, z, y, heights]
	var segs := PackedFloat32Array()        # roads: ax az bx bz ya yb over
	var wets := PackedFloat32Array()       # rivers: ax az bx bz ya yb half
	var names := {}
	var sand := PackedFloat32Array([0, 0, 0, 0])
	var red := PackedFloat32Array([0, 0, 0, 0])
	var cu := 0                  # the squares of the height map under it
	var cv := 0
	var cw := 0
	var ch := PackedFloat32Array()
	var cd := PackedFloat32Array()
	var cr := PackedFloat32Array()
	var cl := PackedFloat32Array()

static func bit(x0: float, z0: float, size: float, margin := 0.0) -> Bit:
	var s := Bit.new()
	s.x0 = x0; s.z0 = z0; s.size = size
	var cx := x0 + size * 0.5
	var cz := z0 + size * 0.5
	var r := size * 0.5 + margin
	for t in towns_near(cx, cz, r + 1700):
		var x := dx(t.x - x0)
		var z := t.z - z0
		if t.great:
			if x + 900 + 700 > -margin and x - 700 - 700 < size + margin and absf(z - size * 0.5) < 704 + 700 + r: s.boxes.append([x, z, t.y, great.get(t.id, PackedFloat32Array())])
		elif Vector2(x - size * 0.5, z - size * 0.5).length() < r * 1.42 + (t.r + 1050.0 if not t.port else 1700.0): s.pads.append([x, z, t.y, t.r, t.port])
	for n: int in roads_near(cx, cz, r + 225): _cut(way(n), s, s.segs, -margin - 225, size + margin + 225, false)
	for n: int in rivers_near(cx, cz, r + 215): _cut(way(n, true), s, s.wets, -margin - 215, size + margin + 215, true)
	if size < 1600:                            # the lanes of villages are level ground too
		for n in villages_near(cx, cz, r + 300):
			if v_kind[n] != 2: continue
			var p := v_at(n)
			var e := lane(n)
			var y := v_more[n] * 0.05
			p = Vector2(dx(p.x - x0), p.y - z0)
			s.segs.append_array([p.x - e.x, p.y - e.y, p.x + e.x, p.y + e.y, y, y, 0.0])
	for i in 4:
		var l := life_at(x0 + size * (i % 2), z0 + size * (i / 2))
		s.sand[i] = 1.0 if l == "sand" else 0.0
		s.red[i] = 1.0 if l == "rock" else 0.0
	s.cu = int(floorf((x0 - margin - 62 + 540000.0) / CELL - 0.5))
	s.cv = int(floorf((z0 - margin - 62 + 270000.0) / CELL - 0.5))
	s.cw = int(ceilf((size + margin * 2 + 124) / CELL)) + 3
	var many := s.cw * s.cw
	s.ch.resize(many); s.cd.resize(many); s.cr.resize(many); s.cl.resize(many)
	var last := -1
	var b: PackedByteArray
	for j in s.cw:
		var v := clampi(s.cv + j, 0, HIGH - 1)
		for i in s.cw:
			var u := posmod(s.cu + i, WIDE)
			var k := v / 120 * 60 + u / 120
			if k != last:
				b = tile(u / 120, v / 120)[0]
				last = k
			var o := (v % 120) * 121 + u % 120
			var q := j * s.cw + i
			s.ch[q] = b.decode_s16(o * 2) * 0.05
			s.cd[q] = b.decode_s8(Q * 2 + o) * 5.0
			s.cr[q] = b[Q * 3 + o]
			s.cl[q] = b.decode_s16(Q * 4 + o * 2) * 0.05
	return s

static func _cut(w: Way1, s: Bit, out: PackedFloat32Array, lo: float, hi: float, river: bool) -> void:
	var sx := dx(w.x[0] * 0.1 - s.x0) - w.x[0] * 0.1
	var ax := w.x[0] * 0.1 + sx
	var az := w.z[0] * 0.1 - s.z0
	for i in range(1, w.x.size()):
		var bx := w.x[i] * 0.1 + sx
		var bz := w.z[i] * 0.1 - s.z0
		if (ax > lo or bx > lo) and (ax < hi or bx < hi) and (az > lo or bz > lo) and (az < hi or bz < hi):
			out.append_array([ax, az, bx, bz, w.y[i - 1], w.y[i], w.half if river else float(w.over[i - 1] + w.over[i])])
		ax = bx
		az = bz

static func smooth(a: float, b: float, v: float) -> float:
	var t := clampf((v - a) / (b - a), 0, 1)
	return t * t * (3 - 2 * t)

## The height of the ground at a place counted from the corner of the piece. x: height, y: metres from the water, z: level of that water, w: how near a road or street
static func ground(s: Bit, x: float, z: float) -> Vector4:
	var f := field(s, x, z, 1, 1.0)
	return Vector4(f[0][0], f[1][0], f[2][0], f[3][0])

## The same for n times n places, c apart.
static func field(s: Bit, x0: float, z0: float, n: int, c: float, streets := true) -> Array[PackedFloat32Array]:
	var many := n * n
	var hs := PackedFloat32Array(); hs.resize(many)
	var ds := PackedFloat32Array(); ds.resize(many)
	var ls := PackedFloat32Array(); ls.resize(many)
	var ts := PackedFloat32Array(); ts.resize(many)
	var cw := s.cw
	var ch := s.ch; var cd := s.cd; var cr := s.cr; var cl := s.cl
	var du := (s.x0 + 540000.0) / CELL - 0.5 - s.cu
	var dv := (s.z0 + 270000.0) / CELL - 0.5 - s.cv
	var dry := s.sand[0] + s.sand[1] + s.sand[2] + s.sand[3] > 0
	var rocky := s.red[0] + s.red[1] + s.red[2] + s.red[3] > 0
	# hills are gentler along highways, so that the road finds its way through
	var way := PackedFloat32Array(); way.resize(many); way.fill(1e9)
	var wy := PackedFloat32Array(); wy.resize(many)
	if s.segs.size(): _beside(s.segs, way, wy, x0, z0, n, c, 220.0, false)
	var o := 0
	for j in n:
		var z := z0 + j * c
		var wz := s.z0 + z
		for i in n:
			var x := x0 + i * c
			var wx := s.x0 + x
			var small := n2.get_noise_2d(wx, wz)
			var u := du + (x + small * 55.0) / CELL
			var v := dv + (z + n2.get_noise_2d(wz + 700.0, wx) * 55.0) / CELL
			var iu := clampi(int(u), 0, cw - 2)
			var iv := clampi(int(v), 0, cw - 2)
			u -= iu
			v -= iv
			var w0 := (1 - u) * (1 - v); var w1 := u * (1 - v); var w2 := (1 - u) * v; var w3 := u * v
			var k := iv * cw + iu
			var h := ch[k] * w0 + ch[k + 1] * w1 + ch[k + cw] * w2 + ch[k + cw + 1] * w3
			var d := cd[k] * w0 + cd[k + 1] * w1 + cd[k + cw] * w2 + cd[k + cw + 1] * w3 + small * 24.0
			var level := cl[k] * w0 + cl[k + 1] * w1 + cl[k + cw] * w2 + cl[k + cw + 1] * w3
			if d > 0:
				var r := cr[k] * w0 + cr[k + 1] * w1 + cr[k + cw] * w2 + cr[k + cw + 1] * w3
				var calm := 1.0 if way[o] > 220 else 0.1 + 0.9 * smooth(15, 220, way[o])
				h += (n1.get_noise_2d(wx, wz) + 0.25) * (1.6 + r * 1.25) * calm + small * (1.4 + r * 0.12) * calm + n3.get_noise_2d(wx, wz) * 4.0 * calm
				if dry:
					var a := lerpf(lerpf(s.sand[0], s.sand[1], x / s.size), lerpf(s.sand[2], s.sand[3], x / s.size), z / s.size)
					h += maxf(0, 1.0 - absf(n2.get_noise_2d(wx * 0.55 + wz * 0.2, wz * 1.15)) * 2.6) * 11.0 * a
				if rocky:                 # flat-topped rock with steps down its sides
					var a := lerpf(lerpf(s.red[0], s.red[1], x / s.size), lerpf(s.red[2], s.red[3], x / s.size), z / s.size)
					var up := smooth(0.12, 0.5, n3.get_noise_2d(wx * 1.7 + 5000, wz * 1.7)) * 26.0
					h += (floorf(up / 6.5) * 6.5 + smooth(3.8, 6.5, fposmod(up, 6.5)) * 6.5) * a
				if d < 280: h = lerpf(level + minf(d * 0.045, 5.0), maxf(h, level + 1.6), smooth(10, 280, d))
				else: h = maxf(h, level + 1.6)
			else: h = level + maxf(d * 0.075, -15.0)
			hs[o] = h
			ds[o] = d
			ls[o] = level
			o += 1
	# rivers cut their beds: each piece of river looks only at the places near it
	if s.wets.size():
		var best := PackedFloat32Array(); best.resize(many); best.fill(1e9)
		var ry := PackedFloat32Array(); ry.resize(many)
		_beside(s.wets, best, ry, x0, z0, n, c, 170.0, true)
		for k in many:
			var e := best[k]
			if e > 170 or ds[k] < -5: continue
			var y := ry[k]
			if e < 0: hs[k] = minf(hs[k], y - minf(3.2, 0.3 - e * 0.32))
			else: hs[k] = clampf(hs[k], lerpf(y + 0.5, hs[k], smooth(8, 170, e)), y + 0.4 + e * 0.5)
	# mountains step back from a town: slopes, not walls
	var most := -1e9
	for h in hs: most = maxf(most, h)
	for p: Array in s.pads:
		if most < p[2] + 25.0: continue
		for j in n:
			for i in n:
				var k := j * n + i
				if hs[k] < p[2] + 6.0: continue
				var px: float = x0 + i * c - p[0]
				var pz: float = z0 + j * c - p[1]
				var r: float = sqrt(px * px + pz * pz) - p[3] - 30.0
				if p[4]: r = minf(r, maxf(maxf(440 - px, px - 726), absf(pz) - 502) - 20.0)
				if r > 1000: continue
				var lim: float = p[2] + 5.0 + maxf(0, r) * 0.27
				if hs[k] > lim: hs[k] = lim + (hs[k] - lim) * lerpf(0.22, 1.0, smooth(150, 1000, r))
	if s.segs.size():                              # and from a road
		for k in many:
			if way[k] > 215 or hs[k] < -900: continue
			var lim := wy[k] + 1.0 + maxf(0, way[k] - 12.0) * 0.5
			if hs[k] > lim: hs[k] = lim + (hs[k] - lim) * lerpf(0.15, 1.0, smooth(50, 215, way[k]))
	# level ground for towns and airfields
	for p: Array in s.pads:
		var flat: float = p[3] + 16.0
		var reach: float = flat + maxf(70.0, 60.0 + float(p[3])) if not p[4] else 850.0
		var i0 := maxi(0, int(floorf((p[0] - reach - x0) / c))); var i1 := mini(n - 1, int(ceilf((p[0] + reach - x0) / c)))
		var j0 := maxi(0, int(floorf((p[1] - reach - z0) / c))); var j1 := mini(n - 1, int(ceilf((p[1] + reach - z0) / c)))
		for j in range(j0, j1 + 1):
			for i in range(i0, i1 + 1):
				var k := j * n + i
				var px: float = x0 + i * c - p[0]
				var pz: float = z0 + j * c - p[1]
				var r := sqrt(px * px + pz * pz)
				if r < flat + 60.0 + p[3]:
					hs[k] = lerpf(p[2] - 0.12, hs[k], smooth(flat, flat + (70.0 if ds[k] < 0 else 60.0 + float(p[3])), r))
					ts[k] = maxf(ts[k], 1 - smooth(flat - 8, flat + 30, r))
				if p[4]:
					var q := maxf(maxf(440 - px, px - 726), absf(pz) - 502)
					var lane := maxf(maxf(-px, px - 440), absf(pz) - 9.0)       # the road out to it
					if lane < 60: hs[k] = lerpf(p[2] - 0.12, hs[k], smooth(0, 60, lane))
					if lane < 0: ts[k] = maxf(ts[k], 0.8)
					if q < 110: hs[k] = lerpf(p[2] - 0.12, hs[k], smooth(0, 110, q))
					if q < 0: ts[k] = 1.0
	# the great cities bring their own ground; round them it runs on from their edge
	for p: Array in s.boxes:
		if p[3].size() == 0: continue
		for j in n:
			for i in n:
				var k := j * n + i
				var px: float = x0 + i * c - p[0]
				var pz: float = z0 + j * c - p[1]
				var q := maxf(maxf(-700 - px, px - 900), absf(pz) - 704)
				if q > 620: continue
				var e := edge(p[3], clampf(px, -699, 899), clampf(pz, -703, 703)) + float(p[2])
				hs[k] = lerpf(e, hs[k], smooth(0, 620, q)) if q > 0 else e - minf(0.7, -q * 0.06)
				if q < -30:                      # a hole for the city itself; from far away the ground just runs on under it
					ds[k] = 999.0
					if c > 2 and c < 12: hs[k] = -999.0
					elif c > 2: hs[k] = e - c * 0.16
					else: hs[k] = e
	if streets and s.segs.size():
		for k in many:
			var e := way[k]
			if e < 44 and hs[k] > -900:
				hs[k] = lerpf(wy[k] - 0.38, hs[k], smooth(12.5, 44, e))
				ts[k] = maxf(ts[k], 1 - smooth(5.5, 9.5, e))
	return [hs, ds, ls, ts]

static func _beside(a: PackedFloat32Array, best: PackedFloat32Array, ys: PackedFloat32Array, x0: float, z0: float, n: int, c: float, reach: float, river: bool) -> void:
	var i := 0
	while i < a.size():
		var ax := a[i]; var az := a[i + 1]
		var bx := a[i + 2] - ax; var bz := a[i + 3] - az
		var half := a[i + 6] if river else 0.0
		if not river and a[i + 6] > 1.5:
			i += 7
			continue
		var r := reach + half
		var i0 := maxi(0, int(ceilf((minf(ax, ax + bx) - r - x0) / c))); var i1 := mini(n - 1, int(floorf((maxf(ax, ax + bx) + r - x0) / c)))
		var j0 := maxi(0, int(ceilf((minf(az, az + bz) - r - z0) / c))); var j1 := mini(n - 1, int(floorf((maxf(az, az + bz) + r - z0) / c)))
		var l := maxf(bx * bx + bz * bz, 0.01)
		for j in range(j0, j1 + 1):
			var pz := z0 + j * c - az
			for q in range(i0, i1 + 1):
				var px := x0 + q * c - ax
				var t := clampf((px * bx + pz * bz) / l, 0, 1)
				var e := sqrt((px - bx * t) * (px - bx * t) + (pz - bz * t) * (pz - bz * t)) - half
				var k := j * n + q
				if e < best[k]:
					best[k] = e
					ys[k] = lerpf(a[i + 4], a[i + 5], t)
		i += 7

static func edge(g: PackedFloat32Array, x: float, z: float) -> float:
	var u := (x + 700) / 8.0
	var v := (z + 704) / 8.0
	var i := clampi(int(u), 0, 199)
	var j := clampi(int(v), 0, 175)
	u -= i
	v -= j
	return lerpf(lerpf(g[j * 201 + i], g[j * 201 + i + 1], u), lerpf(g[(j + 1) * 201 + i], g[(j + 1) * 201 + i + 1], u), v)

static func here(p: Vector3) -> Array: return [dx(p.x + ox), p.z + oz]
static func local(x: float, z: float, y := 0.0) -> Vector3: return Vector3(dx(x - ox), y - oy, z - oz)
static func lat(z: float) -> float: return -z / M
static func lon(x: float) -> float: return dx(x) / M
