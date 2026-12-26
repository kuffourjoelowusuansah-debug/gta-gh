shader_type spatial;
// Painted walls: a photographed old wall tinted with each building's own paint, with rain stains and dust near the ground.
uniform sampler2D photo : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D bumps : hint_normal, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D noise : repeat_enable, filter_linear_mipmap;
varying vec3 wp;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	vec3 a = texture(photo, UV / vec2(4.2, 6.4)).rgb;
	vec3 big = texture(noise, vec2(wp.x + wp.z, wp.y) / 23.0).rgb;
	vec3 streak = texture(noise, vec2((wp.x + wp.z) / 3.1, wp.y / 40.0)).rgb;
	float dust = smoothstep(1.1, 0.0, wp.y + (big.g - 0.5) * 1.6);
	vec3 c = COLOR.rgb * a * 1.5;
	c *= mix(1.0, 0.72, smoothstep(0.55, 0.85, streak.g) * smoothstep(0.35, 0.7, big.r));
	c = mix(c, vec3(0.33, 0.21, 0.13) * (0.7 + a.r * 0.6), dust * 0.55);
	ALBEDO = c;
	NORMAL_MAP = texture(bumps, UV / vec2(4.2, 6.4)).rgb;
	NORMAL_MAP_DEPTH = 0.7;
	ROUGHNESS = 0.92;
	SPECULAR = 0.25;
	AO = COLOR.a;
	AO_LIGHT_AFFECT = 0.35;
}
