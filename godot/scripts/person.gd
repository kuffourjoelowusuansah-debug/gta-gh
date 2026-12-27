class_name Person
extends Node3D
## One of our people: body, clothes colours and recorded movement.

static var _info: Dictionary = {}

var id := ""
var body: MeshInstance3D
var afar: MeshInstance3D
var shade: MeshInstance3D
const FINE := 30.0
var anim: AnimationPlayer
var skeleton: Skeleton3D
## metres per second at which each recording was walked
var pace := {}
var hands: Hands
var gun: MeshInstance3D
var weapon := ""
var _now := ""
var _once := 0.0             # seconds left of a movement that plays once
var _sim: PhysicalBoneSimulator3D
var limp := false

static var _moves := {}
static var _kept := {}          # everyone seen so far stays in memory, or the disk would stop the picture

## The recorded movements, shared by everybody.
static func moves(n: String) -> AnimationLibrary:
	if not _moves.has(n):
		var src: Node = (load("res://people/%s.glb" % n) as PackedScene).instantiate()
		var ap: AnimationPlayer = src.find_children("*", "AnimationPlayer", true, false)[0]
		var lib := AnimationLibrary.new()
		for a in ap.get_animation_list():
			var c: Animation = ap.get_animation(a).duplicate()
			for t in c.get_track_count():
				c.track_set_path(t, "Skeleton3D:" + String(c.track_get_path(t)).get_slice(":", 1))
			lib.add_animation(a, c)
		src.free()
		_moves[n] = lib
	return _moves[n]


static func make(person_id: String, skin: Color, hair: Color, top: Color, bottom: Color, shoes: Color, opts := {}) -> Person:
	if _info.is_empty():
		_info = JSON.parse_string(FileAccess.get_file_as_string("res://people/people.json"))
	var p := Person.new()
	p.id = person_id
	p.name = person_id.to_pascal_case()
	var from: PackedScene = _kept[person_id] if _kept.has(person_id) else load("res://people/%s.glb" % person_id)
	if not Web.on: _kept[person_id] = from
	var model: Node3D = from.instantiate()
	p.add_child(model)
	p.body = model.find_children("*", "MeshInstance3D", true, false)[0]
	p.skeleton = model.find_children("*", "Skeleton3D", true, false)[0]
	var info: Dictionary = _info[person_id]
	var set_name: String = "moves-f" if info["female"] else "moves-m"
	var size: float = info["hip"] / _info[set_name]["hip"]
	p.pace = {}
	for k in ["walk", "jog", "run"]: p.pace[k] = _info[set_name]["speeds"][k] * size
	p.skeleton.motion_scale = size
	p.anim = AnimationPlayer.new()
	p.anim.root_node = NodePath("..")
	p.skeleton.get_parent().add_child(p.anim)
	p.anim.add_animation_library("", moves(set_name))
	p.hands = Hands.new()
	p.hands.name = "Hands"
	p.skeleton.add_child(p.hands)
	var m := ShaderMaterial.new()
	m.shader = load("res://shaders/person.gdshader")
	var gear: Color = opts.get("gear", Color("b91c1c"))
	var inner: Color = opts.get("inner", Color("ecebe6"))
	m.set_shader_parameter("tints", PackedColorArray([skin, top, inner, bottom, shoes, hair, Color.WHITE, Color("0b0908"), gear]))
	m.set_shader_parameter("eye_l", _v(info["eye_l"]))
	m.set_shader_parameter("eye_r", _v(info["eye_r"]))
	m.set_shader_parameter("nose", _v(info["nose"]))
	m.set_shader_parameter("levels", _v(info["levels"]))
	m.set_shader_parameter("female", info["female"])
	m.set_shader_parameter("straight", info["straight"])
	m.set_shader_parameter("beard", opts.get("beard", 0.0))
	m.set_shader_parameter("pattern", opts.get("pattern", 0))
	m.set_shader_parameter("pattern_colour", opts.get("pattern_colour", Color.WHITE))
	m.set_shader_parameter("brow", hair.darkened(0.3))
	m.set_shader_parameter("seed", float(hash(person_id) % 97) * 0.37)
	p.body.material_override = m
	p.body.extra_cull_margin = 1.0
	# from a distance a body with fewer points looks the same and is far quicker to bend and draw
	var light := "res://people/far/%s.res" % person_id
	if ResourceLoader.exists(light):
		p.afar = MeshInstance3D.new()
		p.afar.name = "Afar"
		p.afar.mesh = load(light)
		p.afar.skin = p.body.skin
		p.afar.material_override = m
		p.afar.extra_cull_margin = 1.0
		p.afar.visibility_range_begin = FINE
		p.body.visibility_range_end = FINE
		p.body.add_sibling(p.afar)
		p.afar.transform = p.body.transform
		p.afar.skeleton = p.body.skeleton
		# close by, the lighter body throws the shadow of the finer one: the outline is the same
		p.shade = p.afar.duplicate()
		p.shade.name = "Shade"
		p.shade.visibility_range_begin = 0
		p.shade.visibility_range_end = FINE
		p.shade.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY
		p.body.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		p.body.add_sibling(p.shade)
		p.shade.transform = p.body.transform
		p.shade.skeleton = p.body.skeleton
	p.play("idle", 0.0)
	p.anim.seek(randf())
	return p


static func _v(a: Array) -> Vector3:
	return Vector3(a[0], a[1], a[2])


func play(clip: String, blend := 0.25, speed := 1.0) -> void:
	if limp or _once > 0: return
	anim.speed_scale = speed * (0.45 if clip in ["idle", "aim"] else 1.0)
	if clip != _now:
		_now = clip
		anim.play(clip, blend)


## Something done once, such as a punch. Nothing else plays until it is over.
func act(clip: String, speed := 1.0, blend := 0.08, until := 1.0) -> float:
	if limp: return 0.0
	var a := anim.get_animation(clip)
	_once = a.length * until / speed
	set_process(true)
	_now = clip
	anim.speed_scale = 1.0
	anim.play(clip, blend, speed)
	anim.seek(0.0)
	return _once

func acting() -> bool: return _once > 0
func stop_act() -> void: _once = 0

func _process(dt: float) -> void:
	_once -= dt
	if _once <= 0: set_process(false)


## Walks, jogs or runs so that the feet keep up with the ground.
func move_at(speed: float) -> void:
	if speed < 0.15:
		play("idle", 0.3)
	elif speed < (pace["walk"] + pace["jog"]) * 0.5:
		play("walk", 0.25, speed / pace["walk"])
	elif speed < (pace["jog"] + pace["run"]) * 0.5:
		play("jog", 0.25, speed / pace["jog"])
	else:
		play("run", 0.25, speed / pace["run"])


# ---------------------------------------------------------------- guns
func hold(w: String) -> void:
	if weapon == w: return
	weapon = w
	if gun == null:
		gun = MeshInstance3D.new()
		gun.top_level = true
		gun.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
		add_child(gun)
	gun.visible = w != "" and w != "fists"
	if gun.visible: gun.mesh = load("res://vehicles/%s.res" % w)
	hands.gun = w if gun.visible else ""
	hands.gun_node = gun

func muzzle() -> Vector3:
	return gun.global_transform * Vector3(0, 0.035, Hands.LENGTH[weapon]) if gun and gun.visible else global_position + Vector3.UP * 1.4


# ---------------------------------------------------------------- falling
const PARTS := {   # bone: [end bone, radius, mass, joint, swing]
	"root": ["spine03", 0.13, 14.0, "", 0],
	"spine01": ["neck01", 0.14, 18.0, "root", 32],
	"head": ["", 0.105, 5.0, "spine01", 40],
	"upperarm01_L": ["lowerarm01_L", 0.05, 2.5, "spine01", 85], "lowerarm01_L": ["wrist_L", 0.042, 2.0, "upperarm01_L", -1],
	"upperarm01_R": ["lowerarm01_R", 0.05, 2.5, "spine01", 85], "lowerarm01_R": ["wrist_R", 0.042, 2.0, "upperarm01_R", -1],
	"upperleg01_L": ["lowerleg01_L", 0.075, 8.0, "root", 55], "lowerleg01_L": ["foot_L", 0.055, 4.0, "upperleg01_L", 1],
	"upperleg01_R": ["lowerleg01_R", 0.075, 8.0, "root", 55], "lowerleg01_R": ["foot_R", 0.055, 4.0, "upperleg01_R", 1],
}

## Lets go of every muscle. `push` is a speed in metres per second, `at` where it hits.
func fall(push: Vector3, at := Vector3.INF, drift := Vector3.ZERO) -> void:
	if limp: return
	limp = true
	_once = 0
	anim.stop(true)
	if gun: gun.visible = false
	hands.active = false
	_sim = PhysicalBoneSimulator3D.new()
	skeleton.add_child(_sim)
	var made := {}
	for b: String in PARTS:
		var d: Array = PARTS[b]
		var i := skeleton.find_bone(b)
		var from := skeleton.get_bone_global_rest(i).origin
		var to := skeleton.get_bone_global_rest(skeleton.find_bone(d[0])).origin if d[0] != "" else from + Vector3(0, 0.15, 0.03)
		var pb := PhysicalBone3D.new()
		pb.name = "Part " + b
		pb.bone_name = b
		var along := to - from
		if b == "root": along = Vector3(0, 0.12, 0)
		var cs := CollisionShape3D.new()
		var cap := CapsuleShape3D.new()
		cap.radius = d[1]
		cap.height = maxf(along.length() + d[1] * (1.0 if d[0] != "" else 0.6), d[1] * 2.05)
		cs.shape = cap
		if b in ["root", "spine01"]:       # hips and chest are wider than deep
			cs.basis = Basis(Vector3.BACK, PI / 2)
			cap.height = 0.36
			if b == "spine01": along += Vector3(0, -0.12, 0)
		else:
			cs.basis = Basis(Quaternion(Vector3.UP, along.normalized()))
		pb.add_child(cs)
		pb.body_offset = Transform3D(Basis(), along * 0.5)
		pb.joint_offset = Transform3D(Basis(), -along * 0.5)
		pb.mass = d[2]
		pb.friction = 0.9
		pb.linear_damp = 0.15
		pb.angular_damp = 1.6
		pb.collision_layer = 16
		pb.collision_mask = 1 | 2
		if d[4] is int and absi(d[4]) == 1:
			pb.joint_type = PhysicalBone3D.JOINT_TYPE_HINGE
			pb.joint_offset = Transform3D(Basis(Vector3.UP, PI / 2), -along * 0.5)
			pb.set("joint_constraints/angular_limit_enabled", true)
			pb.set("joint_constraints/angular_limit_upper", 5.0 if d[4] < 0 else 135.0)
			pb.set("joint_constraints/angular_limit_lower", -140.0 if d[4] < 0 else -3.0)
		elif d[3] != "":
			pb.joint_type = PhysicalBone3D.JOINT_TYPE_CONE
			pb.joint_offset = Transform3D(Basis(Quaternion(Vector3.RIGHT, along.normalized())), -along * 0.5)
			pb.set("joint_constraints/swing_span", float(d[4]))
			pb.set("joint_constraints/twist_span", 25.0)
		_sim.add_child(pb)
		made[b] = pb
	_sim.physical_bones_start_simulation()
	_hips = made["root"]
	_lying.clear()
	if not skeleton.skeleton_updated.is_connected(_note_pose): skeleton.skeleton_updated.connect(_note_pose)
	var near: PhysicalBone3D = made["spine01"]
	if at != Vector3.INF:
		for b: String in made:
			if (made[b] as PhysicalBone3D).global_position.distance_to(at) < near.global_position.distance_to(at): near = made[b]
	for b: String in made:
		var pb: PhysicalBone3D = made[b]
		pb.linear_velocity = drift + push * (0.45 if b in ["root", "spine01", "head"] else 0.25)
	near.apply_central_impulse(push * 7.0)

var _hips: PhysicalBone3D
var _lying: Array[Transform3D] = []

## The fallen pose only exists while the skeleton is being updated, so it is written down then.
func _note_pose() -> void:
	if _sim == null: return
	_lying.resize(skeleton.get_bone_count())
	for i in _lying.size(): _lying[i] = skeleton.get_bone_global_pose(i)

## Where the hips are, in the world.
func lies_at() -> Vector3:
	if _sim and is_instance_valid(_hips): return _hips.global_position
	return skeleton.global_transform * skeleton.get_bone_global_pose(0).origin

## Stops the falling and keeps the body as it lies.
func settle() -> void:
	if _sim == null: return
	var keep := _lying.duplicate()
	skeleton.skeleton_updated.disconnect(_note_pose)
	_sim.physical_bones_stop_simulation()
	skeleton.remove_child(_sim)
	_sim.queue_free()
	_sim = null
	if keep.is_empty(): return
	for i in skeleton.get_bone_count():
		var par := skeleton.get_bone_parent(i)
		var l: Transform3D = keep[i] if par < 0 else (keep[par] as Transform3D).affine_inverse() * keep[i]
		skeleton.set_bone_pose(i, l.orthonormalized())

## Gets back on their feet from wherever they landed. Gives the seconds it takes.
func get_up(mover: Node3D) -> float:
	var p := lies_at()
	settle()
	var b := skeleton.get_bone_global_pose(0).basis
	var up := (skeleton.global_basis * b * Vector3.UP).normalized()       # from the hips to the head
	var chest := (skeleton.global_basis * b * Vector3.BACK).normalized()
	var on_back := chest.y > 0
	var head := Vector2(up.x, up.z)
	var clip := "getup" if on_back else "getup_front"
	var was := skeleton.global_transform
	var pose: Array[Transform3D] = []
	for i in skeleton.get_bone_count(): pose.append(skeleton.get_bone_global_pose(i))
	limp = false
	# turn so that the recording starts with the head on the same side
	anim.play(clip, 0.0, 1.35)
	anim.advance(0.0)
	var a := (skeleton.get_bone_global_pose(0).basis * Vector3.UP)
	var turn := atan2(head.x, head.y) - atan2(a.x, a.z)
	mover.global_position = Vector3(p.x, mover.global_position.y, p.z)
	mover.rotation.y = turn
	mover.reset_physics_interpolation()
	var back := skeleton.global_transform.affine_inverse() * was
	hands.start_from(pose.map(func(t: Transform3D) -> Transform3D: return (back * t).orthonormalized()))
	hands.active = true
	_now = clip
	_once = anim.get_animation(clip).length / 1.35
	set_process(true)
	if gun: gun.visible = weapon != "" and weapon != "fists"
	return _once
