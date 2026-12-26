extends Node
## Plays the whole mission by itself, to check that it can be finished.
##   godot --path godot res://tools/play.tscn -- [picture prefix]
var g: Node3D
var pics := ""
var _n := 0
var _t := 0.0
var _last := -9
var _stuck := 0.0
var _rev := 0.0
var _top := 0.0
var _slide := 0.0

func _ready() -> void:
	RenderingServer.render_loop_enabled = false
	var a := OS.get_cmdline_user_args()
	if a.size() > 0: pics = a[0]
	g = load("res://scenes/main.tscn").instantiate()
	add_child(g)
	while g.state != "title": await get_tree().process_frame
	print("title after ", Time.get_ticks_msec(), " ms")
	await shot("title")
	g.bot = true
	g.begin()
	while g.state != "play": await get_tree().process_frame

func shot(n: String) -> void:
	if pics == "": return
	RenderingServer.render_loop_enabled = true
	for i in 3: await get_tree().process_frame
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png("%s_%s.png" % [pics, n])
	RenderingServer.render_loop_enabled = false

func _physics_process(dt: float) -> void:
	if g == null or not g.bot: return
	_t += dt
	if g.step != _last:
		print("%.1fs step %d at %s left %.1f dents %d top %.0f km/h slide %.2f" % [_t, g.step, g.car.global_position.snapped(Vector3.ONE * 0.1), g.left, g.dents, _top * 3.6, _slide])
		_last = g.step
	if g.state == "end" or _t > 200:
		print("END ", g.state, " used ", g.used, " dents ", g.dents, " t ", _t)
		g.bot = false
		await shot("end")
		get_tree().quit()
		return
	if g.state != "play" or g.busy: return
	if not g.in_car:
		var d: Vector3 = g.car.global_position - g.player.global_position
		d.y = 0
		g.player.want = d.normalized()
		if d.length() < 2.6: g.use()
		return
	var car: Car = g.car
	_top = maxf(_top, car.speed); _slide = maxf(_slide, car.slide)
	var r: PackedVector2Array = g.route(car.global_position, g.target())
	var me := r[0]
	var left := me.distance_to(r[-1])
	var to := r[1]
	# keep right of the middle line, aim a little ahead
	if r.size() > 2:
		var dir := (r[1] - r[0]).normalized()
		var axis := Vector2(signf(dir.x), 0) if absf(dir.x) > absf(dir.y) else Vector2(0, signf(dir.y))
		var next := (r[2] - r[1]).normalized()
		var off := 4.6 if absf(r[1].x) < 1 and axis.x == 0 else 2.2
		var lane := r[1] + Vector2(-axis.y, axis.x) * off
		var al := (lane - me).dot(axis)
		to = lane - axis * maxf(0, al - 9)
		if al < 8: to = lane + next * (9 - al)
	var turn := me.distance_to(r[1]) if r.size() > 2 else left
	var f := car.global_basis.z
	var e := -angle_difference(atan2(f.x, f.z), atan2(to.x - me.x, to.y - me.y))
	var want := minf(20.0, 6.5 + maxf(0, turn - 9) * 0.35)
	if r.size() == 2: want = clampf(left * 0.45, 0.0, 14.0) if left > 3.5 else 0.0
	if car.linear_velocity.length() < 0.5 and want > 1: _stuck += dt
	else: _stuck = 0
	if _stuck > 1.2: _rev = 1.3; _stuck = 0
	_rev -= dt
	if _rev > 0:
		car.throttle = -1; car.steer = -signf(e)
	else:
		car.steer = clampf(e * 1.7, -1, 1)
		car.throttle = clampf((want - car.speed) * 0.4, -1, 1)
	_n += 1
	if pics != "" and _n % 170 == 60: shot("drive%d" % (_n / 170))
