shader_type spatial;
render_mode cull_disabled;
// Palm fronds and leaves: cut out, moved by the wind, lit through from behind.
uniform sampler2D photo : source_color, repeat_enable, filter_linear_mipmap;
uniform float sway = 0.12;
uniform float base = 4.0;
uniform float depth = 4.0;
uniform float grey = 0.0;       // 1 for blossom: only light and dark is kept of the leaf
void vertex() {
	vec3 w = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	float size = length(MODEL_MATRIX[1].xyz);
	float loose = clamp((VERTEX.y * size - base) / depth, 0.0, 1.0) * sway / size;
	VERTEX.x += (sin(TIME * 1.1 + w.x * 0.4 + w.z * 0.3) + 0.4 * sin(TIME * 3.7 + w.x * 1.9)) * loose;
	VERTEX.z += cos(TIME * 0.9 + w.z * 0.5) * loose * 0.7;
}
void fragment() {
	vec4 t = texture(photo, UV);
	t.rgb = mix(t.rgb, vec3(dot(t.rgb, vec3(0.35, 0.5, 0.15)) * 1.5 + 0.12), grey);
	ALBEDO = t.rgb * COLOR.rgb;
	ALPHA = t.a;
	ALPHA_SCISSOR_THRESHOLD = 0.45;
	ROUGHNESS = 0.6;
	SPECULAR = 0.25;
	BACKLIGHT = t.rgb * vec3(0.45, 0.5, 0.18);
}
