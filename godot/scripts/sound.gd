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

static func at(n: String, p: Vector3, db := 0.0, pitch := 1.0) -> void:
	if root == null: return
	var a := AudioStreamPlayer3D.new()
	a.stream = _get_stream(n)
	a.volume_db = db
	a.pitch_scale = pitch
	a.unit_size = 7
	root.add_child(a)
	a.global_position = p
	a.finished.connect(a.queue_free)
	a.play()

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
