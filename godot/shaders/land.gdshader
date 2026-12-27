shader_type spatial;
// Open country: two kinds of ground, bare rock where it is steep, sand along the water.
uniform sampler2D low : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D low_n : hint_normal, repeat_enable, filter_linear_mipmap;
uniform sampler2D wood : source_color, repeat_enable, filter_linear_mipmap;
uniform sampler2D rock : source_color, repeat_enable, filter_linear_mipmap;
uniform sampler2D noise : repeat_enable, filter_linear_mipmap;
uniform vec3 low_tint : source_color = vec3(1.0);
uniform vec3 wood_tint : source_color = vec3(1.0);
uniform vec3 rock_tint : source_color = vec3(1.0);
uniform vec3 shore_tint : source_color = vec3(0.80, 0.69, 0.50);
uniform float shore = -100.0;
uniform float gain = 1.7;
uniform float green = 1.0;     // woods seen from far off are treetops, not fallen leaves
varying vec3 wp;
varying vec3 wn;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; wn = NORMAL; }
void fragment() {
	vec2 p = wp.xz;
	vec3 big = texture(noise, p / 310.0).rgb;
	vec3 mid = texture(noise, p / 47.0).rgb;
	float off = smoothstep(40.0, 260.0, -VERTEX.z);      // far away, leaves and pebbles melt into one colour
	vec3 a = mix(mix(texture(low, p / 4.3).rgb, texture(low, p.yx / 17.0 + 0.3).rgb, 0.45), textureLod(low, p / 40.0, 5.0).rgb, off * 0.85);
	vec3 c = a * low_tint * gain * mix(0.78, 1.2, big.g) * mix(0.88, 1.1, mid.b);
	vec3 w = mix(mix(texture(wood, p / 3.1).rgb, texture(wood, p / 13.0).rgb, 0.4), textureLod(wood, p / 40.0, 5.0).rgb * mix(vec3(1.0), vec3(0.72, 0.95, 0.6), green), off * 0.85) * wood_tint * gain;
	c = mix(c, w, smoothstep(0.35, 0.62, COLOR.r + (mid.r - 0.5) * 0.9));
	float steep = smoothstep(0.86, 0.72, wn.y + (mid.g - 0.5) * 0.16);
	vec3 ax = abs(wn);
	vec3 r = (texture(rock, wp.zy / 11.0).rgb * ax.x + texture(rock, wp.xy / 11.0).rgb * ax.z + texture(rock, p / 11.0).rgb * ax.y) / (ax.x + ax.y + ax.z);
	r = r * 0.8 + 0.06;
	c = mix(c, r * rock_tint, steep);
	c = mix(c, shore_tint * (0.72 + a.g * 0.6), smoothstep(shore + 1.3, shore + 0.5, wp.y + (mid.r - 0.5) * 0.8));
	ALBEDO = c;
	NORMAL_MAP = mix(texture(low_n, p / 4.3).rgb, vec3(0.5, 0.5, 1.0), steep);
	NORMAL_MAP_DEPTH = 0.7;
	ROUGHNESS = 0.95;
	SPECULAR = 0.2;
}
