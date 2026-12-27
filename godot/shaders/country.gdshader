shader_type spatial;
// The open land of the whole Earth. COLOR: how it looks from above; its alpha: trodden earth by roads and towns.
// UV: sand, snow. UV2: woods, fields.
global uniform vec2 shift;
uniform sampler2D grass : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D grass_n : hint_normal, repeat_enable, filter_linear_mipmap;
uniform sampler2D wood : source_color, repeat_enable, filter_linear_mipmap;
uniform sampler2D sand : source_color, repeat_enable, filter_linear_mipmap;
uniform sampler2D rock : source_color, repeat_enable, filter_linear_mipmap;
uniform sampler2D earth : source_color, repeat_enable, filter_linear_mipmap;
uniform sampler2D noise : repeat_enable, filter_linear_mipmap;
// round a great city the ground is the one that city brought along
uniform sampler2D home_low : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D home_wood : source_color, repeat_enable, filter_linear_mipmap;
uniform vec3 home_tint : source_color = vec3(1.0);
uniform vec3 home_wood_tint : source_color = vec3(1.0);
uniform float home_gain = 1.0;
uniform float home_green = 1.0;
uniform vec3 home_at = vec3(0.0, 0.0, -1.0);      // where its middle is; the last one: whether there is one
varying vec2 wl;
varying vec3 wp;
varying vec3 wn;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; wl = wp.xz; wp += vec3(shift.x, 0.0, shift.y); wn = NORMAL; }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void fragment() {
	vec2 p = wp.xz;
	vec3 big = texture(noise, p / 320.0).rgb;
	vec3 mid = texture(noise, p / 48.0).rgb;
	float off = smoothstep(40.0, 300.0, -VERTEX.z);
	float grain = (mid.r - 0.5) * 0.9;
	// every photo only lends its grain; the colour is the one of that part of the Earth
	vec3 g = mix(texture(grass, p / 4.0).rgb, texture(grass, p.yx / 16.0 + 0.3).rgb, 0.4) / vec3(0.296, 0.41, 0.197);
	g = vec3(clamp(pow(dot(g, vec3(0.333)), 0.75), 0.5, 1.6)) * mix(vec3(1.0), clamp(g, 0.7, 1.3), 0.35);
	g = mix(g, vec3(1.0), off * 0.8);
	vec3 tint = COLOR.rgb;
	vec3 c = tint * g * mix(0.8, 1.2, big.g) * mix(0.9, 1.1, mid.b);
	// fields: long strips of different crops
	float field = smoothstep(0.35, 0.65, UV2.y + (big.r - 0.5) * 0.5);
	vec2 q = p + (vec2(big.b, big.r) - 0.5) * 9.0;
	vec2 cell = floor(q / vec2(120.0, 80.0));
	float kind = hash(mod(cell, vec2(8.0, 12.0)));
	vec2 in_cell = fract(q / vec2(120.0, 80.0));
	float hedge = smoothstep(0.022, 0.012, min(min(in_cell.x, 1.0 - in_cell.x) * 1.5, min(in_cell.y, 1.0 - in_cell.y)));
	vec3 crop = kind < 0.3 ? tint * vec3(1.12, 1.15, 0.7) : (kind < 0.55 ? tint * vec3(0.62, 0.95, 0.6) : (kind < 0.75 ? tint * vec3(1.05, 0.92, 0.8) : tint));
	float rows = mix(1.0, 0.86 + 0.28 * smoothstep(0.3, 0.7, abs(fract((kind < 0.5 ? q.x : q.y) / 1.6) - 0.5) * 2.0), 1.0 - smoothstep(30.0, 120.0, -VERTEX.z));
	c = mix(c, mix(crop * g * rows, tint * 0.55, hedge), field * 0.85);
	vec3 w = mix(texture(wood, p / 3.0).rgb, texture(wood, p / 12.0).rgb, 0.4);
	w = vec3(clamp(dot(w, vec3(1.32)), 0.4, 1.7)) * mix(tint, vec3(0.085, 0.07, 0.035), 0.6);
	w = mix(w, tint * vec3(0.5, 0.62, 0.45), off * 0.9);
	c = mix(c, w, smoothstep(0.4, 0.7, UV2.x + grain));
	if (home_at.z > 0.0) {
		vec2 b = wl - home_at.xy;
		float edge = length(max(max(vec2(-700.0, -704.0) - b, b - vec2(900.0, 704.0)), 0.0));
		float near = 1.0 - smoothstep(60.0, 1500.0, edge + (big.g - 0.5) * 700.0 * smoothstep(0.0, 300.0, edge));
		if (near > 0.0) {
			vec3 hb = texture(noise, wl / 310.0).rgb;
			vec3 hm = texture(noise, wl / 47.0).rgb;
			float hoff = smoothstep(40.0, 260.0, -VERTEX.z);
			vec3 h = mix(mix(texture(home_low, wl / 4.3).rgb, texture(home_low, wl.yx / 17.0 + 0.3).rgb, 0.45), textureLod(home_low, wl / 40.0, 5.0).rgb, hoff * 0.85) * home_tint * home_gain * mix(0.78, 1.2, hb.g) * mix(0.88, 1.1, hm.b);
			vec3 hw = mix(mix(texture(home_wood, wl / 3.1).rgb, texture(home_wood, wl / 13.0).rgb, 0.4), textureLod(home_wood, wl / 40.0, 5.0).rgb * mix(vec3(1.0), vec3(0.72, 0.95, 0.6), home_green), hoff * 0.85) * home_wood_tint * home_gain;
			c = mix(c, mix(h, hw, smoothstep(0.35, 0.62, hb.r * 0.75 + (hm.r - 0.5) * 0.9)), near);
		}
	}
	vec3 s = mix(texture(sand, p / 4.0).rgb, texture(sand, p.yx / 12.0).rgb, 0.4) / vec3(0.477, 0.332, 0.17);
	s = mix(s, vec3(1.0), off * 0.6);
	vec3 dune = mix(tint * 1.05, vec3(0.42, 0.30, 0.16), 0.5);
	c = mix(c, s * dune, smoothstep(0.3, 0.7, UV.x + grain * 0.6));
	c = mix(c, texture(earth, p / 4.0).rgb * vec3(0.55, 0.47, 0.42), smoothstep(0.35, 0.8, COLOR.a + grain * 1.3 - 0.3) * 0.55);
	float steep = smoothstep(0.87, 0.74, wn.y + (mid.g - 0.5) * 0.16);
	vec3 ax = abs(wn);
	vec3 r = (texture(rock, wp.zy / 12.0).rgb * ax.x + texture(rock, wp.xy / 12.0).rgb * ax.z + texture(rock, p / 12.0).rgb * ax.y) / (ax.x + ax.y + ax.z);
	float bands = 0.85 + 0.3 * texture(noise, vec2(wp.y / 34.0, 0.3 + mid.b * 0.04)).g;
	c = mix(c, r * mix(vec3(1.0), tint / max(dot(tint, vec3(0.34)), 0.03), mix(0.18, 0.7, smoothstep(0.1, 0.5, UV.x))) * bands * mix(0.62, 1.0, smoothstep(0.1, 0.5, UV.x)), steep);
	float snow = smoothstep(0.42, 0.62, UV.y + grain * 0.5 - steep * 0.45);
	c = mix(c, vec3(0.60, 0.65, 0.72) * (0.9 + mid.g * 0.15), snow);
	ALBEDO = c;
	NORMAL_MAP = mix(texture(grass_n, p / 4.0).rgb, vec3(0.5, 0.5, 1.0), max(steep, max(off, snow * 0.7)));
	NORMAL_MAP_DEPTH = 0.7;
	ROUGHNESS = 0.95 - snow * 0.25;
	SPECULAR = 0.2;
}
