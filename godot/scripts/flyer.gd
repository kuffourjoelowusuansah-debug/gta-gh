class_name Flyer
extends Node
## Somebody who comes after you in the air: gets behind you, shoots, breaks away and comes round again.

var game: Node
var craft: Craft
var _t := 0.0
var _off := 0.0
var _burst := 0.0
var _round := 0.0
var _aim := Vector3.ZERO

static func send(g: Node, kind: String, at: Vector3, paint: Color) -> Flyer:
	var f := Flyer.new()
	f.game = g
	f.craft = Craft.made(kind)
	f.craft._skin.set_shader_parameter("paint", paint)
	g.world.add_child(f.craft)
	var to: Vector3 = g.me() - at
	f.craft.place(Transform3D(Basis(Vector3.UP, atan2(to.x, to.z)), at), 42)
	f.craft.set_meta("locked", true)
	f.craft.seat(Person.make("m-bald", Color("a8714a"), Color("15110f"), Color("1d1f22"), Color("202226"), Color("111214"), {}))
	f.craft.hp = 62 - 6 * g.mercy()
	f._round = randf() * TAU
	g.world.add_child(f)
	return f

func _exit_tree() -> void:
	if is_instance_valid(craft): craft.queue_free()

func _physics_process(dt: float) -> void:
	if not is_instance_valid(craft):
		queue_free()
		return
	if craft.wrecked or game.state != "play": return
	_t += dt
	_burst -= dt
	_off -= dt
	var me: Vector3 = game.me() + Vector3.UP
	var p := craft.global_position
	var d := p.distance_to(me)
	var want: float = clampf((game.car as Car).speed + 6.0, 30, 56) if game.in_car else 34.0
	var floor_y := maxf(Town.land(p.x, p.z), Town.sea)
	if _off > 0:                                    # away, and up
		craft.head_for(_aim, want + 6, dt)
	else:
		var v: Vector3 = (game.car as Car).linear_velocity if game.in_car else Vector3.ZERO
		_aim = me + v * clampf(d / 90.0, 0, 1.2) + Vector3(sin(_t * 0.7 + _round) * 16, 7 + sin(_t * 0.5 + _round) * 9, cos(_t * 0.6 + _round) * 16)
		_aim.y = maxf(_aim.y, floor_y + 22)
		craft.head_for(_aim, want, dt)
		if d < 38:
			_off = randf_range(2.6, 4.2)
			_aim = p + craft.global_basis.z * 150 + craft.global_basis.x * (90 if randf() > 0.5 else -90) + Vector3.UP * randf_range(20, 70)
		elif d < 190 and craft.global_basis.z.angle_to(me - p) < 0.2 and _burst < 0 and game._t_shot < 0:
			game._t_shot = 1.1          # one at a time
			_shoot(d)
	for o in game.fleet:                             # not into each other
		if o != self and is_instance_valid(o.craft) and o.craft.global_position.distance_to(p) < 26: craft.lift = 0.6 if o.get_index() > get_index() else -0.2
	if p.y > maxf(Town.land(p.x, p.z), Town.sea) + 240: craft.lift = minf(craft.lift, -0.35)
	if p.y < floor_y + 16: craft.lift = 1.0

func _shoot(d: float) -> void:
	_burst = randf_range(1.5, 2.8) + game.mercy() * 0.4
	for i in 5:
		if not is_instance_valid(craft) or craft.wrecked or game.state != "play": return
		var from := craft.global_position + Vector3.UP * 1.2 + craft.global_basis.z * 3.6
		var to: Vector3 = game.me() + Vector3.UP
		var hit: bool = randf() < clampf(0.5 - d * 0.0014, 0.14, 0.42) - game.mercy() * 0.04 and Town.clear(from, to)
		Fx.tracer(from, to + Vector3(randfn(0, 1), randfn(0, 1), randfn(0, 1)) * (0.2 if hit else 3.0))
		Fx.muzzle(from, craft.global_basis.z)
		Sound.at("rifle-far" if d > 60 else "rifle-1", from, 0)
		if hit:
			if game.in_car: (game.car as Car).damage(2.6)
			game.hurt(1.6 if game.in_car else 8.0, from)
		await get_tree().create_timer(0.11, false).timeout
