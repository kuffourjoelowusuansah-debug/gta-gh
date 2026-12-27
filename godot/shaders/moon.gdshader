shader_type spatial;
// Moon ground: grey dust with fine grit, darker plains and bright rims.
uniform sampler2D sand : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D sand_n : hint_normal, repeat_enable, filter_linear_mipmap;
uniform sampler2D rock : source_color, repeat_enable, filter_linear_mipmap;
uniform sampler2D noise : repeat_enable, filter_linear_mipmap;
varying vec3 wp;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
float g(vec3 c) { return dot(c, vec3(0.33)); }
void fragment() {
	vec2 p = wp.xz;
	float fine = g(texture(sand, p / 2.7).rgb) * 0.55 + g(texture(rock, p / 9.0).rgb) * 0.45;
	float big = texture(noise, p / 260.0).g * 0.6 + texture(noise, p / 60.0).b * 0.4;
	fine = mix(0.52, fine, 0.45);
	float v = fine * mix(0.62, 1.25, big) * mix(0.8, 1.3, COLOR.r);
	ALBEDO = vec3(1.0, 0.985, 0.95) * clamp(v * 0.95, 0.02, 0.8);
	NORMAL_MAP = texture(sand_n, p / 5.3).rgb;
	NORMAL_MAP_DEPTH = 0.32 * (1.0 - smoothstep(20.0, 160.0, length(wp - CAMERA_POSITION_WORLD)));
	ROUGHNESS = 1.0;
	SPECULAR = 0.05;
}
