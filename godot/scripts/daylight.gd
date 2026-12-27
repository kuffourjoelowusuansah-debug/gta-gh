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

const SPACE := ["station", "moon", "orbit"]
var globe: MeshInstance3D            # the Earth
var glow: MeshInstance3D
var luna: MeshInstance3D             # the Moon, seen from far
var sun_dir := Vector3(0.62, 0.42, 0.66).normalized()
var sky_mat: ShaderMaterial
var sun: DirectionalLight3D

const SKY := """shader_type sky;
uniform float air = 0.0;
uniform vec3 sun = vec3(0.6, 0.4, 0.6);
uniform sampler2D noise : repeat_enable, filter_linear_mipmap;
float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
void sky() {
	vec3 d = EYEDIR;
	vec3 q = d * 170.0;
	vec3 c = floor(q);
	float h = hash(c);
	float s = 0.0;
	if (h > 0.985) {
		vec3 o = c + 0.5 + (vec3(hash(c + 1.0), hash(c + 2.0), hash(c + 3.0)) - 0.5) * 0.5;
		float r = length(cross(d, normalize(o)));
		s = smoothstep(0.0021, 0.0006, r) * pow(fract(h * 977.0), 3.0) * 1.6;
	}
	vec3 band = normalize(vec3(0.5, 0.75, -0.3));
	float m = 1.0 - abs(dot(d, band));
	float w = texture(noise, vec2(atan(d.x, d.z) * 0.6, d.y * 0.9)).g;
	vec3 col = vec3(1.0, 0.96, 0.9) * s + vec3(0.045, 0.045, 0.06) * pow(m, 9.0) * w * w * 2.2;
	float a = dot(d, normalize(sun));
	col += vec3(1.0, 0.96, 0.88) * (smoothstep(0.99985, 0.99993, a) * 30.0 + pow(max(a, 0.0), 1800.0) * 0.9 + pow(max(a, 0.0), 60.0) * 0.05);
	vec3 blue = mix(vec3(0.42, 0.62, 0.86), vec3(0.09, 0.22, 0.5), pow(clamp(d.y, 0.0, 1.0), 0.45));
	COLOR = mix(col, blue, air);
}"""

func _space() -> void:
	sky_mat = ShaderMaterial.new()
	var sh := Shader.new()
	sh.code = SKY
	sky_mat.shader = sh
	sky_mat.set_shader_parameter("noise", load("res://textures/noise.png"))
	if place == "moon": sun_dir = Vector3(-0.55, 0.36, 0.75).normalized()
	sky_mat.set_shader_parameter("sun", sun_dir)
	var sky := Sky.new()
	sky.sky_material = sky_mat
	sky.radiance_size = Sky.RADIANCE_SIZE_64
	env = Environment.new()
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("c2c8d4")
	env.ambient_light_energy = {"station": 0.55, "moon": 0.2, "orbit": 0.34}[place]
	env.reflected_light_source = Environment.REFLECTION_SOURCE_DISABLED
	env.tonemap_mode = Environment.TONE_MAPPER_AGX
	env.tonemap_exposure = 1.2
	env.adjustment_enabled = true
	env.adjustment_contrast = 1.1
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	sun = DirectionalLight3D.new()
	sun.look_at_from_position(sun_dir, Vector3.ZERO)
	sun.light_color = Color("fff6e8")
	sun.light_energy = 2.6 if place == "moon" else 1.7
	sun.shadow_enabled = true
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	sun.directional_shadow_max_distance = 130
	sun.shadow_blur = 0.35
	add_child(sun)
	globe = _ball("res://shaders/earth.gdshader")
	var g: ShaderMaterial = globe.material_override
	g.set_shader_parameter("land", load("res://textures/earth.jpg"))
	g.set_shader_parameter("clouds", load("res://textures/earth_clouds.png"))
	g.set_shader_parameter("noise", load("res://textures/noise.png"))
	g.set_shader_parameter("sun", sun_dir)
	glow = _ball("res://shaders/air.gdshader")
	(glow.material_override as ShaderMaterial).set_shader_parameter("sun", sun_dir)
	luna = _ball("res://shaders/luna.gdshader")
	var l: ShaderMaterial = luna.material_override
	l.set_shader_parameter("photo", load("res://textures/moon.jpg"))
	l.set_shader_parameter("noise", load("res://textures/noise.png"))
	l.set_shader_parameter("sun", sun_dir)

func _ball(shader: String) -> MeshInstance3D:
	var m := SphereMesh.new()
	m.radius = 1; m.height = 2; m.radial_segments = 160; m.rings = 90
	var mi := MeshInstance3D.new()
	mi.mesh = m
	var mat := ShaderMaterial.new()
	mat.shader = load(shader)
	mi.material_override = mat
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.physics_interpolation_mode = Node.PHYSICS_INTERPOLATION_MODE_OFF
	mi.extra_cull_margin = 16000
	add_child(mi)
	return mi

var own := false                     # a voyage moves the globe itself
var _turn := 0.0

## The Earth: its middle, its size, and how it is turned.
func earth(at: Vector3, r: float, b := Basis()) -> void:
	globe.global_transform = Transform3D(b.scaled(Vector3.ONE * r), at)
	glow.global_transform = Transform3D(Basis().scaled(Vector3.ONE * r * 1.022), at)

func moon(at: Vector3, r: float) -> void:
	luna.visible = r > 0
	if r > 0: luna.global_transform = Transform3D(Basis(Vector3.UP, 0.7).scaled(Vector3.ONE * r), at)

func _ready() -> void:
	if place in SPACE:
		_space()
		return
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
	if place in SPACE:
		if own: return
		_turn += _dt
		var o := c.global_position
		if place == "moon":
			earth(o + Vector3(0.36, 0.44, -0.82).normalized() * 3300, 235, Basis(Vector3.RIGHT, 0.3) * Basis(Vector3.UP, 2.2 + _turn * 0.004))
			moon(o, 0)
		else:
			earth(o * 0.0 + Vector3(0, -6371 - 420, 0), 6371, Basis(Vector3.RIGHT, 0.7 + _turn * 0.0016) * Basis(Vector3.UP, 1.4))
			moon(o + Vector3(-0.5, 0.3, -0.8).normalized() * 9000, 90)
		return
	haze.global_position = c.global_position
	# the air is thinner higher up
	env.fog_density = PLACES[place][1] * lerpf(1.0, 0.28, smoothstep(30, 420, c.global_position.y))
