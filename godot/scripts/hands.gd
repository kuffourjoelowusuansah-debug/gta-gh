class_name Hands
extends SkeletonModifier3D
## Puts the hands where they belong after the recorded movement: round the grip of a gun, or up in the air.
## The people face +z, so their right side is -x.

# from the gun models: grip, end of the stock, other hand, barrel length
const GRIP := {"pistol": Vector3(0, -0.055, -0.006), "smg": Vector3(0, -0.06, -0.006), "shotgun": Vector3(0, -0.055, -0.085), "rifle": Vector3(0, -0.055, -0.018), "bomb": Vector3.ZERO}
const BUTT := {"pistol": Vector3(0, 0, -0.03), "smg": Vector3(0, 0, -0.265), "shotgun": Vector3(0, -0.02, -0.405), "rifle": Vector3(0, 0, -0.28)}
const OTHER := {"pistol": Vector3(0.012, -0.062, 0.012), "smg": Vector3(0, -0.05, 0.24), "shotgun": Vector3(0, -0.035, 0.33), "rifle": Vector3(0, -0.04, 0.3)}
const LENGTH := {"pistol": 0.18, "smg": 0.39, "shotgun": 0.65, "rifle": 0.67, "bomb": 0.1}

var gun := ""
var gun_node: Node3D
var aiming := false
var pitch := 0.0              # up is positive
var up := false               # hands up
var kick := 0.0               # recoil, falls back to 0
var fist := 0.0
var look := Vector3.INF       # what the eyes follow, in the world

var _aim := 0.0
var _ready_w := 0.0
var _up := 0.0
var _look := 0.0
var _look_dir := Vector3.BACK
var _from: Array = []
var _from_left := 0.0
var _b := {}
var _rest := {}
var _child := {}

func _ready() -> void:
	var sk := get_skeleton()
	for n in ["spine03", "spine01", "neck01", "head", "upperarm01_L", "lowerarm01_L", "wrist_L", "upperarm01_R", "lowerarm01_R", "wrist_R"]:
		_b[n] = sk.find_bone(n)
	for s in ["L", "R"]:
		var h := func(n: String) -> Vector3: return sk.get_bone_global_rest(sk.find_bone(n + "_" + s)).origin
		var w: Vector3 = h.call("wrist")
		var fd: Vector3 = (h.call("finger3-1") - w).normalized()
		var ac: Vector3 = (h.call("finger5-1") - h.call("finger2-1")).normalized()
		var palm := fd.cross(ac).normalized()
		if (h.call("finger1-2") - w).dot(palm) < 0: palm = -palm
		_rest[s] = {"hand": Basis(fd, palm, fd.cross(palm)), "palm": palm, "hold": h.call("finger3-1") - w + palm * 0.028 - fd * 0.018,
			"upper": h.call("lowerarm01") - h.call("upperarm01"), "fore": w - h.call("lowerarm01")}
		var ax := fd.cross(palm).normalized()
		var fingers := []
		for i in range(2, 6):
			for j in 3: fingers.append([sk.find_bone("finger%d-%d_%s" % [i, j + 1, s]), Quaternion(ax, [1.05, 1.35, 0.8][j])])
		fingers.append([sk.find_bone("finger1-2_" + s), Quaternion(ax, 0.55)])
		fingers.append([sk.find_bone("finger1-3_" + s), Quaternion(ax, 0.7)])
		_rest[s]["fingers"] = fingers

func start_from(pose: Array) -> void:
	_from = pose
	_from_left = 0.45

func _process_modification_with_delta(dt: float) -> void:
	var sk := get_skeleton()
	if _from_left > 0:
		_from_left -= dt
		var k := smoothstep(0.0, 1.0, clampf(_from_left / 0.45, 0, 1))
		for i in sk.get_bone_count():
			var par := sk.get_bone_parent(i)
			var l: Transform3D = _from[i] if par < 0 else (_from[par] as Transform3D).affine_inverse() * (_from[i] as Transform3D)
			sk.set_bone_pose_rotation(i, sk.get_bone_pose_rotation(i).slerp(l.basis.get_rotation_quaternion(), k))
			if par < 0: sk.set_bone_pose_position(i, sk.get_bone_pose_position(i).lerp(l.origin, k))
	kick = lerpf(kick, 0, 1 - exp(-14 * dt))
	_aim = move_toward(_aim, 1.0 if aiming and gun != "" else 0.0, dt * 7)
	_up = move_toward(_up, 1.0 if up else 0.0, dt * 4)
	_eyes(sk, dt)
	if gun != "":
		_hold(sk)
	elif fist > 0:
		_close(sk, "L", fist)
		_close(sk, "R", fist)
	if _up > 0:
		var k := smoothstep(0, 1, _up)
		for s: String in ["L", "R"]:
			var x := 1.0 if s == "L" else -1.0
			var sh := sk.get_bone_global_pose(_b["upperarm01_" + s]).origin
			_arm(sk, s, sh + Vector3(x * 0.16, 0.42, 0.12), Basis(Vector3(0, 1, 0), Vector3(0, 0, 1), Vector3(1, 0, 0)), Vector3(x, -0.2, -0.3), k)

func _eyes(sk: Skeleton3D, dt: float) -> void:
	var on := false
	if look != Vector3.INF:
		var h := sk.get_bone_global_pose(_b["head"])
		var d := (sk.global_transform.affine_inverse() * look - h.origin).normalized()
		on = d.z > 0.1
		if on: _look_dir = _look_dir.slerp(d, 1 - exp(-7 * dt)).normalized()
	_look = move_toward(_look, 1.0 if on else 0.0, dt * 3)
	if _look > 0:
		var q := Quaternion(Vector3.BACK, _look_dir)
		_turn(sk, "neck01", Quaternion.IDENTITY.slerp(q, 0.35 * _look))
		_turn(sk, "head", Quaternion.IDENTITY.slerp(q, 0.45 * _look))

## Turns a bone, and everything on it, by q in the skeleton's own space.
func _turn(sk: Skeleton3D, n: String, q: Quaternion) -> void:
	var i: int = _b[n]
	var par := sk.get_bone_global_pose(sk.get_bone_parent(i)).basis.get_rotation_quaternion()
	sk.set_bone_pose_rotation(i, (par.inverse() * q * par * sk.get_bone_pose_rotation(i)).normalized())

func _hold(sk: Skeleton3D) -> void:
	var k := smoothstep(0.0, 1.0, _aim) if gun != "bomb" else 0.0      # a bomb just lies in the hand
	var long := gun != "pistol" and gun != "bomb"
	if k > 0:                                    # square up to the target and lean into it
		_turn(sk, "spine03", Quaternion(Vector3.RIGHT, -pitch * 0.35 * k))
		_turn(sk, "spine01", Quaternion(Vector3.UP, (0.28 if long else 0.0) * -k) * Quaternion(Vector3.RIGHT, -pitch * 0.35 * k + 0.08 * k))
	var sh := sk.get_bone_global_pose(_b["upperarm01_R"]).origin
	var neck := sk.get_bone_global_pose(_b["neck01"]).origin
	var dir := Basis(Vector3.RIGHT, -pitch - kick * 0.12)
	var t := Transform3D(dir, Vector3.ZERO)
	if long: t.origin = Vector3(lerpf(sh.x, neck.x, 0.42), sh.y + 0.055, sh.z + 0.075) - dir * (BUTT[gun] as Vector3) - dir.z * kick * 0.045
	else: t.origin = Vector3(neck.x - 0.035, neck.y + 0.045, neck.z + 0.05) + dir.z * (0.50 - kick * 0.05)
	if long:                                     # carried across the chest
		var rb := Basis.looking_at(-Vector3(0.62, -0.42, 0.66), Vector3.UP)
		var r := Transform3D(rb, Vector3(sh.x + 0.05, sh.y - 0.27, sh.z + 0.17))
		t = r.interpolate_with(t, k)
		_place(sk, t, 1.0, 1.0)
	else:
		if k > 0: _place(sk, t, k, k)
		var hand := _hand_gun(sk)
		t = hand if k < 0.02 else hand.interpolate_with(t, k)
		_close(sk, "R", 1.0)
		if k > 0.5: _close(sk, "L", 0.9)
	if gun_node: gun_node.global_transform = sk.global_transform * t

## Where a pistol sits in the hanging right hand.
func _hand_gun(sk: Skeleton3D) -> Transform3D:
	var r: Dictionary = _rest["R"]
	var w := sk.get_bone_global_pose(_b["wrist_R"])
	var h := w.basis.orthonormalized() * (r["hand"] as Basis)      # columns: fingers, palm, across
	var b := Basis(h.y, -h.z if (Basis(h.y, h.z, h.x).determinant() < 0) else h.z, h.x)
	return Transform3D(b.orthonormalized(), w.origin + w.basis * (r["hold"] as Vector3) - b * (GRIP["bomb" if gun == "bomb" else "pistol"] as Vector3))

func _place(sk: Skeleton3D, t: Transform3D, wr: float, wl: float) -> void:
	var b := t.basis
	# columns: which way the fingers point, which way the palm looks
	var hr := _frame(b * Vector3(0.0, -0.25, 1).normalized(), b * Vector3(1, 0, 0))
	_arm(sk, "R", t * (GRIP[gun] as Vector3), hr, Vector3(-0.75, -0.8, -0.1), wr)
	var hl: Basis
	if gun == "pistol": hl = _frame(b * Vector3(-0.25, -0.3, 1).normalized(), b * Vector3(-1, 0, 0))
	else: hl = _frame(b * Vector3(-0.75, 0.1, 0.55).normalized(), b * Vector3(-0.35, 1, 0).normalized())
	_arm(sk, "L", t * (OTHER[gun] as Vector3), hl, Vector3(0.6, -1, 0), wl)
	_close(sk, "R", wr)
	_close(sk, "L", wl * 0.8)

func _frame(fingers: Vector3, palm: Vector3) -> Basis:
	palm = (palm - fingers * palm.dot(fingers)).normalized()
	return Basis(fingers, palm, fingers.cross(palm))

## Bends an arm so that the palm is at `at`, with the hand turned as `hand` says.
func _arm(sk: Skeleton3D, s: String, at: Vector3, hand: Basis, pole: Vector3, w: float) -> void:
	var r: Dictionary = _rest[s]
	var hb: Basis = hand * (r["hand"] as Basis).transposed()
	var wrist := at - hb * (r["hold"] as Vector3)
	var iu: int = _b["upperarm01_" + s]
	var fo: int = _b["lowerarm01_" + s]
	var iw: int = _b["wrist_" + s]
	var a := sk.get_bone_global_pose(iu).origin
	var l1 := (r["upper"] as Vector3).length()
	var l2 := (r["fore"] as Vector3).length()
	var d := wrist - a
	var l := minf(d.length(), (l1 + l2) * 0.995)
	var u := d.normalized()
	var k := (l1 * l1 - l2 * l2 + l * l) / (2 * l)
	pole = (pole - u * pole.dot(u)).normalized()
	var el := a + u * k + pole * sqrt(maxf(0, l1 * l1 - k * k))
	var end := a + u * l
	var qu := Quaternion((r["upper"] as Vector3).normalized(), (el - a).normalized())
	var fd := (end - el).normalized()
	var qf := Quaternion((r["fore"] as Vector3).normalized(), fd)
	# roll the forearm most of the way with the hand
	var p0 := qf * (r["palm"] as Vector3)
	var p1 := hb * (r["palm"] as Vector3)
	p0 = (p0 - fd * p0.dot(fd)).normalized()
	p1 = (p1 - fd * p1.dot(fd)).normalized()
	if p0.is_normalized() and p1.is_normalized():
		qf = Quaternion(fd, p0.signed_angle_to(p1, fd) * 0.75) * qf
	_put(sk, iu, qu, w)
	_put(sk, fo, qf, w)
	_put(sk, iw, hb.get_rotation_quaternion(), w)

func _put(sk: Skeleton3D, i: int, q: Quaternion, w: float) -> void:
	var par := sk.get_bone_global_pose(sk.get_bone_parent(i)).basis.get_rotation_quaternion()
	var l := (par.inverse() * q).normalized()
	sk.set_bone_pose_rotation(i, l if w >= 1 else sk.get_bone_pose_rotation(i).slerp(l, w))

func _close(sk: Skeleton3D, s: String, w: float) -> void:
	for f: Array in _rest[s]["fingers"]:
		sk.set_bone_pose_rotation(f[0], sk.get_bone_pose_rotation(f[0]).slerp(f[1], w))
