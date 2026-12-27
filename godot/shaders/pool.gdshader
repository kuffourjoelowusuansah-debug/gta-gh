shader_type spatial;
render_mode blend_add, unshaded, depth_draw_never, shadows_disabled, cull_disabled, fog_disabled;
// Light on the ground under a lamp or before a car, only after dark.
uniform vec3 tint : source_color = vec3(1.0, 0.78, 0.48);
uniform float power = 0.34;
uniform bool cone = false;
global uniform float night;
void vertex() { if (night < 0.05) VERTEX = vec3(0.0); }
void fragment() {
	vec2 p = UV * 2.0 - 1.0;
	float a = pow(max(0.0, 1.0 - length(p)), 1.6);
	if (cone) {
		float w = mix(0.28, 0.95, UV.y);
		a = smoothstep(w, 0.0, abs(p.x)) * smoothstep(0.0, 0.12, UV.y) * pow(1.0 - UV.y, 1.3) * 1.5;
	}
	ALBEDO = tint * a * power * night;
}
