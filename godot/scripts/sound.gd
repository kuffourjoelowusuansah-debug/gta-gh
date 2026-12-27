class_name Sound
## Short sounds, flat or in the world.

static var root: Node
static var _c := {}

static func _get_stream(n: String) -> AudioStream:
	if not _c.has(n):
		_c[n] = load("res://sounds/%s.mp3" % n)
	return _c[n]

static func play(n: String, db := 0.0, pitch := 1.0) -> void:
	if root == null: return
	var a := AudioStreamPlayer.new()
	a.stream = _get_stream(n)
	a.volume_db = db
	a.pitch_scale = pitch
	root.add_child(a)
	a.finished.connect(a.queue_free)
	a.play()

## `carries` for a shot or a blast: from far off you see it before you hear it.
static func at(n: String, p: Vector3, db := 0.0, pitch := 1.0, carries := false) -> void:
	if root == null: return
	if airless:                                       # no air: dull and faint
		db -= 8
	var late := p.distance_to(ear) / 343.0
	if carries and late > 0.08:
		root.get_tree().create_timer(minf(late, 2.0), false).timeout.connect(_now_at.bind(n, p, db, pitch))
	else: _now_at(n, p, db, pitch)

static func _now_at(n: String, p: Vector3, db: float, pitch: float) -> void:
	if not is_instance_valid(root): return
	var a := AudioStreamPlayer3D.new()
	a.stream = _get_stream(n)
	a.volume_db = db
	a.pitch_scale = pitch
	a.unit_size = 7
	a.bus = WORLD
	root.add_child(a)
	a.global_position = p
	a.finished.connect(a.queue_free)
	a.play()

## One of several recordings of the same thing, never the same one twice running.
static func one(n: String, of: int) -> String:
	var i := 1 + randi() % of
	if of > 1 and _took.get(n, 0) == i: i = 1 + i % of
	_took[n] = i
	return "%s-%d" % [n, i]
static var _took := {}

# ---- the air the world's sounds come through: a room echoes and shuts the street out, a car dulls it, the Moon has none
const WORLD := &"World"
static var ear := Vector3.ZERO
static var airless := false
static var _air := ""
static func air(kind: String) -> void:
	if _air == kind: return
	_air = kind
	airless = kind == "none"
	var i := _world()
	AudioServer.set_bus_effect_enabled(i, 0, kind in ["car", "none"])
	AudioServer.set_bus_effect_enabled(i, 1, kind == "room")
	(AudioServer.get_bus_effect(i, 0) as AudioEffectLowPassFilter).cutoff_hz = 480.0 if kind == "none" else 3600.0
	AudioServer.set_bus_volume_db(i, -3.0 if kind == "car" else 0.0)

static func _world() -> int:
	var i := AudioServer.get_bus_index(WORLD)
	if i >= 0: return i
	i = AudioServer.bus_count
	AudioServer.add_bus(i)
	AudioServer.set_bus_name(i, WORLD)
	AudioServer.set_bus_send(i, &"Master")
	AudioServer.add_bus_effect(i, AudioEffectLowPassFilter.new())
	var r := AudioEffectReverb.new()
	r.room_size = 0.32
	r.damping = 0.55
	r.wet = 0.2
	r.dry = 0.92
	AudioServer.add_bus_effect(i, r)
	for k in 2: AudioServer.set_bus_effect_enabled(i, k, false)
	return i

## A sound that goes on and on, such as a busy street or music.
static func loop(n: String, db: float) -> AudioStreamPlayer:
	var a := AudioStreamPlayer.new()
	var s: AudioStreamMP3 = _get_stream(n).duplicate()
	s.loop = true
	a.stream = s
	a.volume_db = db
	a.process_mode = Node.PROCESS_MODE_ALWAYS
	root.add_child(a)
	a.play()
	return a

static var buttons := true
static var _last := 0

## A click in the menus, if they are wanted.
static func ui(n: String) -> void:
	if not buttons: return
	var off := n == "ui-off"
	if n in ["ui-on", "ui-off"]: n = "ui-switch"
	if root == null: return
	var a := AudioStreamPlayer.new()
	a.stream = _get_stream(n)
	a.volume_db = -5
	a.pitch_scale = 0.78 if off else 1.0
	a.process_mode = Node.PROCESS_MODE_ALWAYS
	root.add_child(a)
	a.finished.connect(a.queue_free)
	a.play()
