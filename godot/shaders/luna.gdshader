shader_type spatial;
render_mode unshaded, shadows_disabled, fog_disabled;
// The Moon from far away.
uniform sampler2D photo : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D noise : repeat_enable, filter_linear_mipmap;
uniform vec3 sun = vec3(0.6, 0.5, 0.6);
varying vec3 wn;
void vertex() { wn = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz); }
void fragment() {
	vec3 n = normalize(wn);
	float l = max(dot(n, normalize(sun)), 0.0);
	vec3 c = texture(photo, UV).rgb;
	float f = texture(noise, UV * vec2(60.0, 30.0)).g * 0.6 + texture(noise, UV * vec2(260.0, 130.0)).b * 0.4;
	ALBEDO = c * (0.72 + f * 0.55) * (pow(l, 0.7) * 0.95 + 0.01);
}
