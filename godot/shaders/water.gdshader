shader_type spatial;
render_mode cull_disabled;
// Sea and rivers: crossing waves, sky in the surface, paler where you look straight down.
uniform sampler2D noise : repeat_enable, filter_linear_mipmap;
uniform vec3 deep : source_color = vec3(0.02, 0.13, 0.17);
uniform vec3 pale : source_color = vec3(0.10, 0.36, 0.38);
uniform float rough_sea = 1.0;
global uniform vec2 shift;       // the drawn world moves under you as you travel; the picture on it must not
varying vec3 wp;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
vec2 slope(vec2 q) {
	float e = 0.02;
	float a = texture(noise, q).g;
	return vec2(texture(noise, q + vec2(e, 0.0)).g - a, texture(noise, q + vec2(0.0, e)).g - a);
}
void fragment() {
	float t = TIME;
	vec2 p = wp.xz + shift;
	float far = smoothstep(700.0, 60.0, length(wp - CAMERA_POSITION_WORLD));
	vec2 s = slope(p / 38.0 + vec2(t * 0.012, t * 0.007)) * 1.4 + slope(p.yx / 13.0 - vec2(t * 0.022, t * 0.016)) * 0.8 * far + slope(p / 4.7 + vec2(-t * 0.05, t * 0.04)) * 0.4 * far;
	vec3 n = normalize(vec3(-s.x * 0.55 * rough_sea, 1.0, -s.y * 0.55 * rough_sea));
	vec3 v = normalize(CAMERA_POSITION_WORLD - wp);
	float down = clamp(dot(n, v), 0.0, 1.0);
	float crest = smoothstep(0.62, 0.8, texture(noise, p / 21.0 + vec2(t * 0.013, -t * 0.01)).g) * 0.12 * rough_sea;
	ALBEDO = mix(deep, pale, pow(down, 1.5) * 0.7 + crest);
	// waves never show the underside of the sky
	vec3 up = reflect(-v, n);
	n = normalize(n + v * max(0.0, 0.03 - up.y) * 0.5);
	NORMAL = normalize((VIEW_MATRIX * vec4(n, 0.0)).xyz);
	ROUGHNESS = 0.09;
	SPECULAR = 0.75;
	METALLIC = 0.0;
}
