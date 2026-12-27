shader_type spatial;
render_mode unshaded, cull_disabled, shadows_disabled, fog_disabled;
// Two uses: the white round the aeroplane inside a cloud, and the sea of clouds seen from above.
uniform sampler2D noise : repeat_enable, filter_linear_mipmap;
uniform float thick = 1.0;
uniform bool sheet = false;
uniform vec2 drift = vec2(0.0);
varying vec3 wp;
varying vec3 lp;
// Heaps with round tops and soft folds between them.
float puff(vec2 q, float lod) {
	float a = abs(textureLod(noise, q / 3400.0, lod).g * 2.0 - 1.0);
	float b = abs(textureLod(noise, q / 1300.0 + 0.37, lod).g * 2.0 - 1.0);
	return sqrt(clamp(a * 1.3, 0.0, 1.0)) * 0.62 + sqrt(clamp(b * 1.3, 0.0, 1.0)) * 0.38;
}
void vertex() {
	lp = VERTEX;
	wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	if (sheet) VERTEX.y += (puff(wp.xz + drift, 4.0) - 0.5) * 95.0;
}
void fragment() {
	if (sheet) {
		vec2 q = wp.xz + drift;
		float h = puff(q, 2.5);
		float s = h - puff(q + vec2(70.0, 50.0), 3.0);
		float w = texture(noise, q / 420.0).g * 0.6 + texture(noise, q / 130.0).g * 0.4 - 0.5;
		float lit = clamp(0.30 + h * 0.62 + s * 0.35 + w * 0.22, 0.0, 1.0);
		vec3 c = mix(vec3(0.72, 0.79, 0.88), vec3(1.0, 0.98, 0.94), smoothstep(0.1, 0.95, lit));
		float d = length(wp - CAMERA_POSITION_WORLD);
		c = mix(c, vec3(0.80, 0.86, 0.91), smoothstep(700.0, 3000.0, d));
		ALBEDO = pow(c, vec3(1.9));
		ALPHA = thick;
	} else {
		vec3 n = normalize(lp);
		float a = texture(noise, vec2(atan(n.x, n.y) * 0.32, n.z * 0.9 + TIME * 0.55)).g;
		float b = texture(noise, vec2(atan(n.x, n.y) * 0.8, n.z * 2.1 + TIME * 0.95)).g;
		float m = a * 0.65 + b * 0.35;
		ALBEDO = vec3(0.78, 0.82, 0.86) + m * 0.2;
		ALPHA = clamp(thick * 1.9 - (1.0 - m) * 0.9 * (1.0 - thick) , 0.0, 1.0) * step(0.001, thick);
	}
}
