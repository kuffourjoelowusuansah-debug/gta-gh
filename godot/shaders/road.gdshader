shader_type spatial;
// Asphalt from a photo, with patches, tyre-darkened lanes and dust at the edges. UV2.x = metres from the kerb.
uniform sampler2D photo : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D bumps : hint_normal, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D noise : repeat_enable, filter_linear_mipmap;
global uniform float wet;
global uniform vec2 shift;       // the drawn world moves under you as you travel; the picture on it must not
varying vec3 wp;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	vec2 q = wp.xz + shift;
	vec3 a = mix(texture(photo, q / 2.6).rgb, texture(photo, q.yx / 7.3 + 0.37).rgb, 0.35);
	vec3 big = texture(noise, q / 61.0).rgb;
	vec3 mid = texture(noise, q / 13.0).rgb;
	float patches = smoothstep(0.66, 0.68, big.r);
	float crack = smoothstep(0.012, 0.0, abs(mid.r - 0.5)) * smoothstep(0.5, 0.62, big.g);
	float lane = abs(fract(UV2.x / 3.4) - 0.5) * 2.0;
	float tyre = smoothstep(0.35, 0.0, abs(lane - 0.45)) * step(0.4, UV2.x);
	vec3 c = a * mix(0.92, 1.25, big.b) * (1.0 - tyre * 0.16) * (1.0 - patches * 0.3) * (1.0 - crack * 0.6);
	float dust = smoothstep(1.3, 0.0, UV2.x + (mid.g - 0.5) * 1.2);
	c = mix(c, vec3(0.36, 0.25, 0.17) * (0.6 + a.r), dust * 0.6);
	ALBEDO = c * vec3(0.56, 0.545, 0.52);
	NORMAL_MAP = texture(bumps, q / 2.6).rgb;
	NORMAL_MAP_DEPTH = 0.8;
	ROUGHNESS = 0.86 - tyre * 0.1 - patches * 0.1;
	SPECULAR = 0.35;
	if (wet > 0.0) {
		float pud = smoothstep(0.5, 0.62, mid.b) * wet;
		ALBEDO *= 1.0 - wet * 0.35;
		ROUGHNESS = mix(mix(ROUGHNESS, 0.42, wet), 0.06, pud);
		NORMAL_MAP_DEPTH = 0.8 * (1.0 - pud);
		SPECULAR = 0.5;
	}
}
