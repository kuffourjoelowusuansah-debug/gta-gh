extends Node3D
## Late afternoon in Accra: sky, sun and haze.

func _ready() -> void:
	var sky_mat := PanoramaSkyMaterial.new()
	sky_mat.panorama = load("res://textures/sky.png")
	var sky := Sky.new()
	sky.sky_material = sky_mat
	sky.radiance_size = Sky.RADIANCE_SIZE_256
	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_color = Color("b9b2a6")
	env.ambient_light_sky_contribution = 0.45
	env.ambient_light_energy = 0.8
	env.tonemap_mode = Environment.TONE_MAPPER_AGX
	env.tonemap_exposure = 1.25
	env.fog_enabled = true
	env.fog_light_color = Color("c9d3d6")
	env.fog_density = 0.0016
	env.fog_sky_affect = 0.0
	env.fog_sun_scatter = 0.15
	env.adjustment_enabled = true
	env.adjustment_contrast = 1.08
	env.adjustment_saturation = 1.12
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	# the sun stands where it is painted in the sky picture
	var sun := DirectionalLight3D.new()
	sun.name = "Sun"
	var to_sun := Vector3(cos(0.66) * sin(2.2), sin(0.66), -cos(0.66) * cos(2.2))
	sun.look_at_from_position(to_sun, Vector3.ZERO)
	sun.light_color = Color("ffe3bd")
	sun.light_energy = 2.1
	sun.shadow_enabled = true
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
	sun.directional_shadow_max_distance = 120
	if OS.has_feature("mobile"):
		sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
		sun.directional_shadow_max_distance = 80
	sun.directional_shadow_blend_splits = false
	sun.shadow_blur = 0.8
	add_child(sun)
