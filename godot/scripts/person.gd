class_name Person
extends Node3D
## One of our people: body, clothes colours and recorded movement.

static var _info: Dictionary = {}

var id := ""
var body: MeshInstance3D
var anim: AnimationPlayer
var skeleton: Skeleton3D
## metres per second at which each recording was walked
var pace := {}
var _now := ""


static func make(person_id: String, skin: Color, hair: Color, top: Color, bottom: Color, shoes: Color, opts := {}) -> Person:
	if _info.is_empty():
		_info = JSON.parse_string(FileAccess.get_file_as_string("res://people/people.json"))
	var p := Person.new()
	p.id = person_id
	p.name = person_id.to_pascal_case()
	var model: Node3D = (load("res://people/%s.glb" % person_id) as PackedScene).instantiate()
	p.add_child(model)
	p.body = model.find_children("*", "MeshInstance3D", true, false)[0]
	p.anim = model.find_children("*", "AnimationPlayer", true, false)[0]
	p.skeleton = model.find_children("*", "Skeleton3D", true, false)[0]
	var info: Dictionary = _info[person_id]
	p.pace = info["speeds"]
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
	p.play("idle", 0.0)
	return p


static func _v(a: Array) -> Vector3:
	return Vector3(a[0], a[1], a[2])


func play(clip: String, blend := 0.25, speed := 1.0) -> void:
	anim.speed_scale = speed
	if clip != _now:
		_now = clip
		anim.play(clip, blend)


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
