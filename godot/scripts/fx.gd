class_name Fx
## Blood, sparks, flashes, smoke and fire.

static var world: Node3D
static var blood_on := true
static var _mats := {}
static var _marks: Array[Node] = []

static func _soft() -> Texture2D:
	if not _mats.has("soft"):
		var g := Gradient.new()
		g.set_color(0, Color.WHITE)
		g.set_color(1, Color(1, 1, 1, 0))
		g.add_point(0.45, Color(1, 1, 1, 0.55))
		var t := GradientTexture2D.new()
		t.gradient = g
		t.fill = GradientTexture2D.FILL_RADIAL
		t.fill_from = Vector2(0.5, 0.5)
		t.fill_to = Vector2(0.5, 0.0)
		t.width = 64
		t.height = 64
		_mats["soft"] = t
	return _mats["soft"]

static func _mat(n: String, glow: bool, soft: bool) -> StandardMaterial3D:
	if not _mats.has(n):
		var m := StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED if glow else BaseMaterial3D.SHADING_MODE_PER_VERTEX
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		m.vertex_color_use_as_albedo = true
		m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
		m.billboard_keep_scale = true
		if glow: m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
		if soft: m.albedo_texture = _soft()
		m.cull_mode = BaseMaterial3D.CULL_DISABLED
		_mats[n] = m
	return _mats[n]

static func _puff(parent: Node, at: Vector3, n: int, life: float, mat: String, glow: bool, size: float, col: Color, once := true) -> CPUParticles3D:
	var p := CPUParticles3D.new()
	var q := QuadMesh.new()
	q.size = Vector2.ONE * size
	q.material = _mat(mat, glow, true)
	p.mesh = q
	p.amount = n
	p.lifetime = life
	p.one_shot = once
	p.color = col
	p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	p.position = at
	parent.add_child(p)
	if once:
		p.explosiveness = 0.95
		p.emitting = true
		p.finished.connect(p.queue_free)
	return p

static func _fade(p: CPUParticles3D, grow: float) -> void:
	var g := Gradient.new()
	g.set_color(0, Color.WHITE)
	g.set_color(1, Color(1, 1, 1, 0))
	p.color_ramp = g
	var c := Curve.new()
	c.max_value = maxf(grow, 1.0)
	c.add_point(Vector2(0, 1.0 if grow < 1 else 0.6))
	c.add_point(Vector2(1, grow))
	p.scale_amount_curve = c

static func blood(at: Vector3, dir: Vector3) -> void:
	if not blood_on or world == null: return
	var p := _puff(world, at, 22, 0.55, "blood", false, 0.055, Color(0.32, 0.01, 0.01))
	p.direction = dir
	p.spread = 28
	p.initial_velocity_min = 1.2
	p.initial_velocity_max = 4.6
	p.scale_amount_min = 0.4
	p.scale_amount_max = 1.3
	mark(at + dir * randf_range(0.5, 1.3), randf_range(0.1, 0.22))
	mark(at + dir * randf_range(0.2, 0.9) + Vector3(randf() - 0.5, 0, randf() - 0.5) * 0.6, randf_range(0.06, 0.12))

## A stain on the ground. With `grow` it spreads slowly.
static func mark(at: Vector3, size: float, grow := 0.0) -> void:
	if not blood_on or world == null: return
	if not _mats.has("stain"):
		var im := Image.create(128, 128, true, Image.FORMAT_RGBA8)
		var n := FastNoiseLite.new()
		n.frequency = 0.035
		for y in 128:
			for x in 128:
				var d := Vector2(x - 63.5, y - 63.5)
				var r := d.length() / 63.5 + n.get_noise_2d(x, y) * 0.42
				im.set_pixel(x, y, Color(0.19, 0.006, 0.008, clampf((0.82 - r) * 9.0, 0, 1) * 0.93))
		im.generate_mipmaps()
		var m := StandardMaterial3D.new()
		m.albedo_texture = ImageTexture.create_from_image(im)
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		m.roughness = 0.55
		m.metallic_specular = 0.25
		m.render_priority = 2
		_mats["stain"] = m
	var mi := MeshInstance3D.new()
	var q := PlaneMesh.new()
	q.size = Vector2.ONE * 2.0
	q.material = _mats["stain"]
	mi.mesh = q
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.position = Vector3(at.x, Town.height(at.x, at.z) + 0.012 + randf() * 0.01, at.z)
	mi.rotation.y = randf() * TAU
	mi.scale = Vector3.ONE * size
	world.add_child(mi)
	_marks.append(mi)
	if grow > 0: mi.create_tween().tween_property(mi, "scale", Vector3.ONE * grow, 6.0).set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_QUAD)
	while _marks.size() > 60:
		var old: Variant = _marks.pop_front()
		if is_instance_valid(old): old.queue_free()

static func clean() -> void:
	for m: Variant in _marks:
		if is_instance_valid(m): m.queue_free()
	_marks.clear()

## One of everything, tiny and in front of the camera, so the graphics chip has it ready before the first shot is fired.
static func ready(root: Node3D) -> void:
	for e: Array in [["spark", true], ["dust", false], ["smoke", false], ["fire", true]]:
		_fade(_puff(root, Vector3.ZERO, 4, 0.5, e[0], e[1], 0.05, Color(1, 1, 1, 0.02), false), 2.0)
	var l := OmniLight3D.new()
	l.omni_range = 6
	l.light_energy = 0.05
	root.add_child(l)
	for f in ["res://vehicles/pistol.res", "res://vehicles/rifle.res", "res://vehicles/shotgun.res", "res://vehicles/smg.res", "res://vehicles/bomb.res", "res://vehicles/sports_far.res"]:
		var mi := MeshInstance3D.new()
		mi.mesh = load(f)
		mi.scale = Vector3.ONE * 0.02
		root.add_child(mi)
	for f in ["interceptor", "vortex", "superbike"]:
		var m: Node3D = load("res://vehicles/%s.scn" % f).instantiate()
		m.scale = Vector3.ONE * 0.01
		root.add_child(m)

static func sparks(at: Vector3, dir: Vector3) -> void:
	if world == null: return
	var p := _puff(world, at, 9, 0.28, "spark", true, 0.035, Color(1, 0.75, 0.35))
	p.direction = dir
	p.spread = 40
	p.initial_velocity_min = 2
	p.initial_velocity_max = 6
	var d := _puff(world, at, 5, 0.7, "dust", false, 0.22, Color(0.6, 0.56, 0.5, 0.45))
	d.direction = dir
	d.initial_velocity_max = 1.2
	d.gravity = Vector3(0, 0.3, 0)
	_fade(d, 2.2)

static func muzzle(at: Vector3, dir: Vector3) -> void:
	if world == null: return
	var p := _puff(world, at + dir * 0.06, 3, 0.05, "spark", true, 0.24, Color(1, 0.78, 0.42))
	p.gravity = Vector3.ZERO
	p.scale_amount_min = 0.5
	var d := _puff(world, at + dir * 0.1, 3, 0.5, "dust", false, 0.12, Color(0.75, 0.75, 0.75, 0.25))
	d.direction = dir
	d.initial_velocity_max = 1.5
	d.gravity = Vector3(0, 0.5, 0)
	_fade(d, 3.0)

static func tracer(a: Vector3, b: Vector3) -> void:
	if world == null or a.distance_to(b) < 4: return
	var mi := MeshInstance3D.new()
	var m := BoxMesh.new()
	m.size = Vector3(0.012, 0.012, 1.8)
	if not _mats.has("tracer"):
		var t := StandardMaterial3D.new()
		t.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		t.albedo_color = Color(1.0, 0.85, 0.55)
		_mats["tracer"] = t
	m.material = _mats["tracer"]
	mi.mesh = m
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	world.add_child(mi)
	var d := (b - a).normalized()
	mi.look_at_from_position(a + d, b, Vector3.UP if absf(d.y) < 0.98 else Vector3.RIGHT)
	var t := mi.create_tween()
	t.tween_property(mi, "global_position", b - d, a.distance_to(b) / 260.0)
	t.tween_callback(mi.queue_free)

static func smoke(parent: Node3D, at: Vector3) -> CPUParticles3D:
	var p := _puff(parent, at, 26, 2.0, "smoke", false, 0.6, Color(0.35, 0.34, 0.33, 0.5), false)
	p.direction = Vector3.UP
	p.spread = 14
	p.gravity = Vector3(0.3, 0.9, 0)
	p.initial_velocity_min = 0.6
	p.initial_velocity_max = 1.3
	_fade(p, 3.2)
	return p

static func flames(parent: Node3D, at: Vector3) -> CPUParticles3D:
	var p := _puff(parent, at, 24, 0.6, "fire", true, 0.7, Color(1.0, 0.42, 0.1, 0.8), false)
	p.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	p.emission_sphere_radius = 0.4
	p.direction = Vector3.UP
	p.gravity = Vector3(0, 3.5, 0)
	p.initial_velocity_max = 1.0
	_fade(p, 0.3)
	return p

## White water behind a boat.
static func wake(parent: Node3D, at: Vector3) -> CPUParticles3D:
	var p := _puff(parent, at, 60, 1.5, "smoke", false, 0.7, Color(0.93, 0.96, 0.97, 0.6), false)
	p.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	p.emission_box_extents = Vector3(0.7, 0.05, 0.4)
	p.direction = Vector3(0, 0.5, -1)
	p.spread = 32
	p.gravity = Vector3(0, -3.2, 0)
	p.initial_velocity_min = 1
	p.initial_velocity_max = 3.4
	p.emitting = false
	_fade(p, 3.0)
	return p

static func splash(at: Vector3, size := 1.0) -> void:
	if world == null: return
	var p := _puff(world, at, 26, 0.9, "smoke", false, 0.35 * size, Color(0.93, 0.96, 0.97, 0.75))
	p.direction = Vector3.UP
	p.spread = 38
	p.gravity = Vector3(0, -8, 0)
	p.initial_velocity_min = 1.5 * size
	p.initial_velocity_max = 5.0 * size
	_fade(p, 1.8)

static func spout(at: Vector3) -> void:
	if world == null: return
	var p := _puff(world, at, 40, 1.6, "smoke", false, 0.7, Color(0.95, 0.97, 0.98, 0.6))
	p.explosiveness = 0.5
	p.direction = Vector3.UP
	p.spread = 9
	p.gravity = Vector3(0, -6, 0)
	p.initial_velocity_min = 5
	p.initial_velocity_max = 9
	_fade(p, 2.6)

## An explosion: fire, smoke, and everything near is thrown about.
static func blast(at: Vector3, yours := true) -> void:
	if world == null: return
	var f := _puff(world, at, 34, 0.65, "fire", true, 2.4, Color(1.0, 0.5, 0.16))
	f.spread = 180
	f.initial_velocity_min = 1
	f.initial_velocity_max = 8
	f.gravity = Vector3(0, 2, 0)
	_fade(f, 1.8)
	var s := _puff(world, at, 30, 3.2, "smoke", false, 1.7, Color(0.09, 0.08, 0.075, 0.75))
	s.spread = 70
	s.direction = Vector3.UP
	s.initial_velocity_min = 1
	s.initial_velocity_max = 5
	s.damping_min = 1.5
	s.damping_max = 2.5
	s.gravity = Vector3(0.3, 0.8, 0)
	_fade(s, 2.6)
	var l := OmniLight3D.new()
	l.light_color = Color(1, 0.6, 0.25)
	l.light_energy = 9
	l.omni_range = 16
	world.add_child(l)
	l.global_position = at + Vector3.UP
	var t := l.create_tween()
	t.tween_property(l, "light_energy", 0.0, 0.7)
	t.tween_callback(l.queue_free)
	Sound.at("explosion-far" if at.distance_to(Sound.ear) > 170 else Sound.one("explosion", 3), at, 8, randf_range(0.9, 1.08), true)
	for w: Folk in Folk.all.duplicate():
		var d := w.global_position - at
		if d.length() < 7: w.hurt(150 * (1 - d.length() / 8), (d.normalized() + Vector3.UP * 0.7) * 6, w.global_position + Vector3.UP, false)
	for c: Car in Car.all:
		var d := c.global_position - at
		if d.length() < 7 and d.length() > 0.8 and not c.wrecked: c.damage(75 * (1 - d.length() / 8))
	if Folk.game: Folk.game.blast(at)
	Folk.alarm(at, 45, 2, null, yours)
