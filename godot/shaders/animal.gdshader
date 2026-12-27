shader_type spatial;
render_mode cull_back;
// Every animal of one kind is drawn at once. CUSTOM0: where the part turns, and which part. CUSTOM1: the knee.
// UV: how much it bends, pattern zone. INSTANCE_CUSTOM (or `solo`): leg phase, swing, head, tail or wings.
uniform bool single = false;
uniform vec4 solo = vec4(0.0);
uniform int gait = 0;        // 0 trot, 1 hop, 2 wings
uniform int pattern = 0;     // 1 zebra, 2 giraffe, 3 cow, 4 patches, 5 tabby, 6 spots
uniform sampler2D fur : filter_linear_mipmap, repeat_enable;

varying vec3 at;
varying float zone;

mat3 rot_x(float a) { float c = cos(a), s = sin(a); return mat3(vec3(1, 0, 0), vec3(0, c, s), vec3(0, -s, c)); }
mat3 rot_y(float a) { float c = cos(a), s = sin(a); return mat3(vec3(c, 0, -s), vec3(0, 1, 0), vec3(s, 0, c)); }
mat3 rot_z(float a) { float c = cos(a), s = sin(a); return mat3(vec3(c, s, 0), vec3(-s, c, 0), vec3(0, 0, 1)); }

void vertex() {
	vec4 an = single ? solo : INSTANCE_CUSTOM;
	int part = int(CUSTOM0.w + 0.5);
	float ang = 0.0;
	float knee = 0.0;
	int axis = 0;
	if (gait == 2) {
		if (part == 7) { ang = sin(an.w) * an.y; axis = 2; }
		else if (part == 8) { ang = -sin(an.w) * an.y; axis = 2; }
		else if (part == 6) { ang = sin(an.w * 0.5) * 0.15; }
	} else {
		float off = gait == 1 ? 0.0 : 3.14159;
		float hop = gait == 1 ? 1.4 : 1.0;
		if (part == 1) { ang = sin(an.x) * an.y; knee = max(0.0, cos(an.x)) * an.y * 1.7; }
		else if (part == 2) { ang = sin(an.x + off) * an.y; knee = max(0.0, cos(an.x + off)) * an.y * 1.7; }
		else if (part == 3) { ang = sin(an.x + off) * an.y * hop; knee = max(0.0, cos(an.x + off)) * an.y * 1.4; }
		else if (part == 4) { ang = sin(an.x) * an.y * hop; knee = max(0.0, cos(an.x)) * an.y * 1.4; }
		else if (part == 5) { ang = an.z + sin(an.x * 2.0) * an.y * 0.08; }
		else if (part == 6) { ang = sin(an.w) * 0.35; axis = 1; }
	}
	float w = ang * UV.x;
	mat3 m = axis == 0 ? rot_x(w) : (axis == 1 ? rot_y(w) : rot_z(w));
	mat3 k = rot_x(-knee * CUSTOM1.w);
	at = VERTEX;
	zone = UV.y;
	vec3 p = VERTEX;
	if (CUSTOM1.w > 0.001) p = k * (p - CUSTOM1.xyz) + CUSTOM1.xyz;
	VERTEX = m * (p - CUSTOM0.xyz) + CUSTOM0.xyz;
	NORMAL = m * (k * NORMAL);
}

void fragment() {
	vec3 c = COLOR.rgb;
	vec3 p = at;
	if (zone > 0.5) {
		if (pattern == 1) {
			float st = zone > 1.5 ? sin(p.y * 34.0) : sin(p.z * 40.0 + sin(p.y * 5.0) * 1.6 + abs(p.x) * 4.0);
			c = mix(c, vec3(0.004), smoothstep(0.0, 0.15, st));
		} else if (pattern == 2) {
			float a = sin(p.z * 12.0 + sin(p.y * 10.0) * 1.5);
			float b = sin(p.y * 12.0 + p.x * 8.0 + sin(p.z * 10.0) * 1.5);
			if (!(abs(a) < 0.22 || abs(b) < 0.22) && p.y > 0.9) c = vec3(0.32, 0.087, 0.015) * (0.85 + 0.15 * sin(p.x * 30.0));
		} else if (pattern == 3) {
			float n = sin(p.z * 5.5 + 1.2) * sin(p.y * 7.0 + p.x * 4.0) + 0.3 * sin(p.x * 11.0 + p.z * 9.0);
			c = mix(c, vec3(0.005), smoothstep(0.22, 0.28, n));
		} else if (pattern == 4) {
			c = mix(c, vec3(0.89, 0.85, 0.75), smoothstep(0.27, 0.33, sin(p.z * 4.0 + 0.4) * sin(p.y * 5.0 - p.x * 3.0)));
		} else if (pattern == 5) {
			c *= 1.0 - 0.5 * smoothstep(0.35, 0.55, sin(p.z * 30.0 + p.y * 6.0 + sin(p.x * 20.0) * 0.8));
		} else if (pattern == 6) {
			vec2 g = vec2(p.z + p.x * 0.6, p.y) * 13.0;
			vec2 i = floor(g);
			vec2 h = fract(sin(vec2(dot(i, vec2(127.1, 311.7)), dot(i, vec2(269.5, 183.3)))) * 43758.5);
			c = mix(vec3(0.012), c, smoothstep(0.24, 0.3, length(fract(g) - 0.3 - h * 0.4)));
		}
	}
	float n = texture(fur, p.zy * vec2(1.1, 5.0) + p.x * 0.7).r * 0.6 + texture(fur, p.zy * vec2(4.0, 17.0) + p.x * 2.0).r * 0.4;
	c = pow(max(c, vec3(0.0)), vec3(0.8));
	c = mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))), c, 0.82);
	c *= 0.72 + 0.56 * n;
	ALBEDO = c;
	ROUGHNESS = 0.86;
	SPECULAR = 0.22;
}
