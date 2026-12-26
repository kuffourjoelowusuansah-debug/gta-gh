extends Node3D
## Late afternoon: sky, sun and haze, a little different in every place.

#               haze, how thick, light, how strong, warmth of the shade, colour
const PLACES := {
	"accra": ["c9d3d6", 0.0007, "ffe3bd", 2.1, "b9b2a6", 1.12], "london": ["c3ccd1", 0.0007, "ffeacf", 1.75, "a9b2b8", 1.0],
	"paris": ["d3d3d0", 0.0005, "ffe6c4", 2.0, "b4b2ae", 1.08], "newyork": ["c4cfd8", 0.00045, "ffe9cc", 2.05, "aab2ba", 1.06],
	"rio": ["c6d8de", 0.00045, "fff0d6", 2.2, "b2bab6", 1.2], "cairo": ["e3cfa8", 0.0006, "ffdca6", 2.25, "cdb48c", 1.08],
	"tokyo": ["cdd3da", 0.00045, "ffead2", 1.95, "aeb0ba", 1.08], "sydney": ["c2dae6", 0.0004, "fff2da", 2.25, "b0bac0", 1.18]}

var place := "accra"
var haze: MeshInstance3D
var env: Environment

func _ready() -> void:
	var w: Array = PLACES[place]
	var sky_mat := PanoramaSkyMaterial.new()
	sky_mat.panorama = load("res://textures/sky.png")
	var sky := Sky.new()
	sky.sky_material = sky_mat
	sky.radiance_size = Sky.RADIANCE_SIZE_256
	env = Environment.new()
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_color = Color(w[4])
	env.ambient_light_sky_contribution = 0.45
	env.ambient_light_energy = 0.8
	env.tonemap_mode = Environment.TONE_MAPPER_AGX
	env.tonemap_exposure = 1.25
	env.fog_enabled = true
	env.fog_light_color = Color(w[0])
	env.fog_density = w[1]
	env.fog_sky_affect = 0.0
	env.fog_sun_scatter = 0.15
	env.adjustment_enabled = true
	env.adjustment_contrast = 1.08
	env.adjustment_saturation = w[5]
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	# the sun stands where it is painted in the sky picture
	var sun := DirectionalLight3D.new()
	sun.name = "Sun"
	var to_sun := Vector3(cos(0.66) * sin(2.2), sin(0.66), -cos(0.66) * cos(2.2))
	sun.look_at_from_position(to_sun, Vector3.ZERO)
	sun.light_color = Color(w[2])
	sun.light_energy = w[3]
	sun.shadow_enabled = true
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
	sun.directional_shadow_max_distance = 120
	if OS.has_feature("mobile"):
		sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
		sun.directional_shadow_max_distance = 80
	sun.directional_shadow_blend_splits = false
	sun.shadow_blur = 0.8
	add_child(sun)
	# a band of haze where the land ends, always level with your eyes
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var c := Color(w[0])
	for i in 48:
		for k in 3:
			var y: Array = [-1600.0, -30.0, 40.0, 330.0]
			var al: Array = [1.0, 1.0, 0.75, 0.0]
			var p: Array = []
			for e: Array in [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]]: p.append([Vector3(sin(TAU * e[0] / 48) * 3500, y[e[1]], cos(TAU * e[0] / 48) * 3500), al[e[1]]])
			for e: int in [0, 1, 2, 0, 2, 3]:
				st.set_color(Color(c, p[e][1]))
				st.add_vertex(p[e][0])
	haze = MeshInstance3D.new()
	haze.mesh = st.commit()
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.vertex_color_use_as_albedo = true
	m.vertex_color_is_srgb = true
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	m.disable_fog = true
	m.render_priority = -50
	haze.material_override = m
	haze.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	haze.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	haze.extra_cull_margin = 5000
	add_child(haze)

func _process(_dt: float) -> void:
	var c := get_viewport().get_camera_3d()
	if c == null: return
	haze.global_position = c.global_position
	# the air is thinner higher up
	env.fog_density = PLACES[place][1] * lerpf(1.0, 0.28, smoothstep(30, 420, c.global_position.y))
