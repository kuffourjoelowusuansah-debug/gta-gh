shader_type spatial;
// Brick, stone, tiles or plaster, tinted with each building's own colour. Rain streaks run down, and a little dirt gathers at the foot.
uniform sampler2D photo : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D bumps : hint_normal, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D noise : repeat_enable, filter_linear_mipmap;
uniform vec2 metres = vec2(2.4);
uniform float gain = 1.5;
uniform float dirt = 0.35;
uniform float rough = 0.88;
uniform vec3 soil : source_color = vec3(0.32, 0.27, 0.22);
varying vec3 wp;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	vec2 q = UV / metres;
	vec3 a = texture(photo, q).rgb;
	vec3 big = texture(noise, vec2(wp.x + wp.z, wp.y) / 23.0).rgb;
	vec3 streak = texture(noise, vec2((wp.x + wp.z) / 3.1, wp.y / 40.0)).rgb;
	vec3 dye = mix(COLOR.rgb, vec3(dot(COLOR.rgb, vec3(0.3, 0.6, 0.1))), 0.28);
	vec3 c = dye * a * gain * mix(0.9, 1.08, big.b);
	c *= mix(1.0, 0.74, dirt * smoothstep(0.5, 0.85, streak.g) * smoothstep(0.3, 0.7, big.r) * 1.6);
	c = mix(c, soil * (0.7 + a.r * 0.6), smoothstep(0.9, 0.0, wp.y + (big.g - 0.5) * 1.4) * dirt * 0.8);
	ALBEDO = c;
	NORMAL_MAP = texture(bumps, q).rgb;
	NORMAL_MAP_DEPTH = 0.75;
	ROUGHNESS = rough;
	SPECULAR = 0.3;
}
