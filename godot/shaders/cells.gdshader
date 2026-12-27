shader_type spatial;
render_mode cull_disabled;
// Solar wings: blue cells in front, copper coloured film behind. One square plane, stretched.
void fragment() {
	vec2 p = UV / 0.42;
	vec2 f = abs(fract(p) - 0.5);
	float w = clamp(fwidth(p.x) + fwidth(p.y), 0.0, 1.0);
	float line = smoothstep(0.47 - w, 0.49, max(f.x, f.y)) * (1.0 - w * 0.7);
	vec2 big = abs(fract(p / 5.0) - 0.5);
	line = max(line, smoothstep(0.485 - w * 0.4, 0.495, max(big.x, big.y)));
	float cell = fract(sin(dot(floor(p), vec2(12.99, 78.23))) * 43758.5);
	if (FRONT_FACING) {
		ALBEDO = mix(vec3(0.035, 0.055, 0.17) * (0.8 + cell * 0.5), vec3(0.42, 0.36, 0.27), line);
		METALLIC = 0.5; ROUGHNESS = 0.22;
		EMISSION = vec3(0.004, 0.008, 0.03);
	} else {
		ALBEDO = mix(vec3(0.52, 0.29, 0.11) * (0.85 + cell * 0.3), vec3(0.3, 0.19, 0.1), line);
		METALLIC = 0.4; ROUGHNESS = 0.5;
	}
}
