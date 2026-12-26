shader_type spatial;
render_mode unshaded, cull_disabled, shadows_disabled, fog_disabled;
// Two uses: the white round the aeroplane inside a cloud, and the sea of clouds seen from above.
uniform sampler2D noise : repeat_enable, filter_linear_mipmap;
uniform float thick = 1.0;
uniform bool sheet = false;
uniform vec2 drift = vec2(0.0);
varying vec3 wp;
varying vec3 lp;
void vertex() {
	lp = VERTEX;
	wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	if (sheet) {
		vec2 q = wp.xz + drift;
		float h = textureLod(noise, q / 4200.0, 4.0).g * 0.75 + textureLod(noise, q / 1500.0, 4.0).g * 0.25;
		VERTEX.y += (h - 0.5) * 210.0;
	}
}
void fragment() {
	if (sheet) {
		vec2 q = wp.xz + drift;
		float a = texture(noise, q / 2600.0).g * 0.6 + texture(noise, q / 700.0).g * 0.3 + texture(noise, q / 160.0).g * 0.1;
		float b = texture(noise, (q + vec2(60.0, 45.0)) / 2600.0).g * 0.6 + texture(noise, (q + vec2(60.0, 45.0)) / 700.0).g * 0.3 + texture(noise, (q + vec2(14.0, 10.0)) / 160.0).g * 0.1;
		float lit = clamp(0.62 + (a - b) * 1.5 + (a - 0.5) * 1.1, 0.0, 1.0);
		vec3 c = mix(vec3(0.70, 0.76, 0.84), vec3(1.0, 0.97, 0.92), lit);
		float d = length(wp - CAMERA_POSITION_WORLD);
		c = mix(c, vec3(0.80, 0.86, 0.91), smoothstep(900.0, 3300.0, d));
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
