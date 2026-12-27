shader_type spatial;
render_mode unshaded, shadows_disabled, fog_disabled;
// The Earth from outside: land and sea, drifting clouds, a day side and a night side, and the blue rim of air.
uniform sampler2D land : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D clouds : repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D noise : repeat_enable, filter_linear_mipmap;
uniform vec3 sun = vec3(0.6, 0.5, 0.6);
uniform float drift = 0.0;
uniform float gain = 1.0;
varying vec3 wn;
varying vec3 wv;
void vertex() {
	wn = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
	wv = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}
void fragment() {
	vec3 n = normalize(wn);
	vec3 v = normalize(CAMERA_POSITION_WORLD - wv);
	vec3 s = normalize(sun);
	float day = smoothstep(-0.12, 0.28, dot(n, s));
	vec3 c = texture(land, UV).rgb;
	float sea = smoothstep(0.02, 0.12, c.b - c.r);
	float k = texture(clouds, UV + vec2(drift, 0.0)).r;
	float f = texture(noise, UV * vec2(46.0, 23.0) + vec2(drift * 20.0, 0.0)).g * 0.6 + texture(noise, UV * vec2(170.0, 85.0)).b * 0.3 + (texture(noise, UV * vec2(900.0, 450.0)).g - 0.5) * 0.35;
	k = smoothstep(0.16, 0.8, k + (f - 0.5) * 0.5 * smoothstep(0.02, 0.3, k));
	c *= 0.62 + 0.42 * texture(noise, UV * vec2(130.0, 65.0)).g + 0.34 * texture(noise, UV * vec2(700.0, 350.0)).b;
	c = mix(c * 1.05, vec3(0.93), k * 0.92);
	c += sea * (1.0 - k) * pow(max(dot(reflect(-s, n), v), 0.0), 26.0) * vec3(0.9, 0.8, 0.6) * 0.7;
	c *= day * (0.25 + 0.85 * max(dot(n, s), 0.0));
	vec3 lights = vec3(1.0, 0.72, 0.36) * (1.0 - sea) * step(0.62, fract(sin(dot(floor(UV * vec2(900.0, 450.0)), vec2(12.98, 78.2))) * 43758.5)) * 0.35 * (1.0 - k);
	c += lights * (1.0 - day) * smoothstep(0.03, 0.2, texture(land, UV).g);
	float rim = pow(1.0 - max(dot(n, v), 0.0), 3.2);
	c += vec3(0.22, 0.5, 1.0) * rim * (day * 0.95 + 0.05);
	ALBEDO = c * gain;
}
