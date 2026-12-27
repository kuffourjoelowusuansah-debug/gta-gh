shader_type spatial;
render_mode cull_disabled;
// A tree far away: its picture, turned to you.
uniform sampler2D photo : source_color, filter_linear_mipmap;
varying float dark;
void vertex() {
	vec3 at = MODEL_MATRIX[3].xyz;
	vec3 to = CAMERA_POSITION_WORLD - at;
	to.y = 0.0;
	to = normalize(to + vec3(0.0001));
	vec3 side = vec3(to.z, 0.0, -to.x);
	float s = length(MODEL_MATRIX[1].xyz);
	vec3 w = at + side * VERTEX.x * s + vec3(0.0, VERTEX.y * s, 0.0);
	VERTEX = (inverse(MODEL_MATRIX) * vec4(w, 1.0)).xyz;
	NORMAL = normalize(transpose(mat3(MODEL_MATRIX)) * (vec3(0.0, 1.0, 0.0) + to * 0.4));
	dark = 0.88 + 0.2 * fract(at.x * 0.37 + at.z * 0.71);
}
void fragment() {
	vec4 t = texture(photo, UV);
	ALBEDO = t.rgb * dark * vec3(2.7, 2.3, 1.6);
	ALPHA = t.a;
	ALPHA_SCISSOR_THRESHOLD = 0.4;
	ROUGHNESS = 0.8;
	SPECULAR = 0.1;
}
