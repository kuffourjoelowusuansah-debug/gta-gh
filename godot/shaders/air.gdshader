shader_type spatial;
render_mode unshaded, blend_add, cull_front, depth_draw_never, shadows_disabled, fog_disabled;
// The thin glow of air standing outside the Earth's edge.
uniform vec3 sun = vec3(0.6, 0.5, 0.6);
uniform float strength = 1.0;
varying vec3 wn;
varying vec3 wv;
void vertex() {
	wn = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
	wv = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}
void fragment() {
	vec3 v = normalize(wv - CAMERA_POSITION_WORLD);
	float k = clamp(dot(normalize(wn), v) * 3.2, 0.0, 1.0);
	float day = smoothstep(-0.25, 0.4, dot(normalize(wn), normalize(sun)));
	ALBEDO = vec3(0.25, 0.55, 1.0) * k * k * day * strength;
}
