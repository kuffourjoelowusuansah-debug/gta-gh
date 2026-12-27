shader_type spatial;
render_mode cull_disabled;
// Skin, cloth, denim, shoes and hair for our people, drawn from the resting body (CUSTOM0/1),
// so that every thread stays where it is while the body moves.

uniform vec3 tints[9] : source_color;
uniform vec3 eye_l;
uniform vec3 eye_r;
uniform vec3 nose;
uniform vec3 levels; // neck, hip, knee
uniform vec3 pattern_colour : source_color = vec3(1.0);
uniform vec3 brow : source_color = vec3(0.05, 0.04, 0.035);
uniform float beard = 0.0;
uniform int pattern = 0;
uniform float seed = 0.0;
uniform bool female = false;
uniform bool straight = false;
uniform float bulk = 0.0;    // a space suit: thick, white all over

varying vec3 rest;
varying vec3 rest_n;
varying float cls;

void vertex() {
	rest = CUSTOM0.xyz;
	rest_n = CUSTOM1.xyz;
	cls = CUSTOM0.w;
	if (bulk > 0.0) {
		float low = smoothstep(-0.12, 0.2, rest.y);
		float limb = 1.0 + 0.4 * sin(rest.y * 75.0) * smoothstep(0.05, 0.3, abs(rest.y - levels.y));   // the rings of the joints
		VERTEX += NORMAL * bulk * low * limb * (1.0 - smoothstep(levels.x - 0.03, levels.x + 0.02, rest.y));
	}
}

float hash(vec3 p) {
	p = fract(p * 0.1031);
	p += dot(p, p.zyx + 31.32);
	return fract((p.x + p.y) * p.z);
}
float noise(vec3 p) {
	vec3 i = floor(p);
	vec3 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(
		mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
		mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p) {
	return 0.5 * noise(p) + 0.25 * noise(p * 2.07) + 0.125 * noise(p * 4.28);
}
float seen(float freq, float fw) { return clamp(1.0 - fw * freq * 1.6, 0.0, 1.0); }

void fragment() {
	int c = int(cls + 0.5);
	if (bulk > 0.0 && c == 0) c = 1;
	vec3 p = rest;
	vec3 n = normalize(rest_n);
	float fw = length(fwidth(p)) + 1e-6;
	vec3 col = COLOR.rgb * tints[c];
	float rough = 0.7;
	float h = 0.0;
	float sheen = 0.0;
	float neck = levels.x;
	float hip = levels.y;
	float knee = levels.z;
	SPECULAR = 0.4;
	if (c == 0) {
		rough = 0.52;
		float mott = fbm(p * 24.0 + seed) - 0.45;
		float pores = noise(p * 950.0) * seen(950.0, fw);
		col *= 1.0 + mott * 0.16 - (pores - 0.5) * 0.06;
		h = pores * 0.14;
		if (p.y > neck) {
			float front = smoothstep(nose.z - 0.075, nose.z - 0.03, p.z);
			float tzone = front * (smoothstep(0.03, 0.0, abs(p.x)) * smoothstep(nose.y - 0.03, nose.y + 0.01, p.y) + smoothstep(eye_l.y + 0.02, eye_l.y + 0.05, p.y));
			rough = mix(rough, 0.36, clamp(tzone, 0.0, 1.0) * 0.8);
			float de = min(distance(p, eye_l), distance(p, eye_r));
			col *= 1.0 - 0.12 * smoothstep(0.034, 0.02, de) * smoothstep(0.012, 0.02, de) * step(p.y, eye_l.y + 0.006);
			vec3 e = p.x > 0.0 ? eye_l : eye_r;
			float rr = 0.0125;
			float o = (p.x - e.x) * sign(e.x) / (1.7 * rr);
			float ex = clamp(o, -1.0, 1.0);
			float arc = rr * (1.62 + 0.3 * (1.0 - ex * ex) - 0.25 * max(ex, 0.0));
			float th = rr * mix(0.32, 0.14, smoothstep(-1.0, 1.0, ex)) * (female ? 0.7 : 1.0);
			float bm = smoothstep(th, th * 0.35, abs(p.y - e.y - arc)) * smoothstep(1.0, 0.82, abs(o)) * step(e.z - 0.012, p.z);
			float hairs = noise(vec3(p.x * 900.0, p.y * 3800.0, seed));
			col = mix(col, brow, bm * (0.55 + 0.4 * hairs));
			float cheek = smoothstep(0.05, 0.0, abs(abs(p.x) - 0.042)) * smoothstep(0.035, 0.0, abs(p.y - (nose.y - 0.005))) * front;
			col *= mix(vec3(1.0), vec3(1.1, 0.96, 0.94), clamp(cheek + smoothstep(0.02, 0.0, distance(p.xy, nose.xy)) * front, 0.0, 1.0));
			float mouth = nose.y - 0.032;
			float fold = smoothstep(0.004, 0.0, abs(abs(p.x) - (0.018 + (nose.y - p.y) * 0.6))) * step(mouth - 0.01, p.y) * step(p.y, nose.y - 0.005);
			col *= 1.0 - fold * 0.12 * front;
			if (beard > 0.0) {
				float lip = smoothstep(0.01, 0.022, abs(p.y - mouth)) + smoothstep(0.022, 0.04, abs(p.x));
				float jaw = smoothstep(nose.y - 0.008, nose.y - 0.025, p.y) * smoothstep(neck - 0.01, neck + 0.04, p.y) * smoothstep(nose.z - 0.15, nose.z - 0.075, p.z) * clamp(lip, 0.0, 1.0);
				float dots = step(0.52, noise(p * 1500.0 + seed)) * seen(700.0, fw) + (1.0 - seen(700.0, fw)) * 0.45;
				col *= 1.0 - jaw * beard * (0.18 + dots * 0.42);
			}
		}
		// light that has been through the skin is redder
		BACKLIGHT = col * vec3(0.35, 0.12, 0.08);
	} else if (c == 1 || c == 2 || c == 8) {
		rough = 0.88;
		SPECULAR = 0.2;
		float knit = (sin(p.y * 1400.0) * 0.5 + 0.5) * seen(1400.0, fw);
		float rib = (sin((p.x + p.z) * 900.0) * 0.5 + 0.5) * seen(900.0, fw);
		float creases = fbm(p * vec3(7.0, 16.0, 7.0) + seed);
		float bunch = smoothstep(0.12, 0.0, abs(p.y - (hip + 0.07))) + smoothstep(0.1, 0.0, abs(abs(p.x) - 0.3) + abs(p.y - (neck - 0.33)) * 0.6);
		h = knit * 0.25 + rib * 0.15 + creases * (1.6 + bunch * 1.5);
		col *= 0.86 + creases * 0.3 + knit * 0.04;
		if (c == 1) {
			if (pattern == 1) {
				col = mix(col, pattern_colour * (0.86 + creases * 0.3), step(0.55, fract(p.y * 11.0)));
			} else if (pattern == 2) {
				float a = step(0.5, fract(p.y * 9.0));
				float b = step(0.5, fract((p.x + p.z * 0.5) * 9.0));
				float t = step(0.85, fract(p.y * 36.0)) + step(0.85, fract((p.x + p.z * 0.5) * 36.0));
				col = mix(col, pattern_colour * (0.86 + creases * 0.3), (a + b) * 0.3);
				col = mix(col, col * 0.55, clamp(t, 0.0, 1.0) * 0.4);
			}
		}
	} else if (c == 3) {
		rough = 0.9;
		SPECULAR = 0.2;
		float twill = (sin((p.y + p.x * 0.7 + p.z * 0.7) * 2300.0) * 0.5 + 0.5) * seen(2300.0, fw);
		float slub = noise(p * vec3(40.0, 260.0, 40.0) + seed);
		float creases = fbm(p * vec3(8.0, 18.0, 8.0) + seed * 1.7);
		float thigh = smoothstep(knee + 0.02, hip - 0.05, p.y) * smoothstep(hip + 0.02, hip - 0.12, p.y);
		float kn = smoothstep(0.08, 0.0, abs(p.y - knee));
		float wear = clamp((thigh * 0.6 + kn * 0.55) * max(n.z, 0.0) + creases * 0.15, 0.0, 1.0);
		float whisk = smoothstep(0.05, 0.0, abs(p.y - (hip - 0.1))) * step(0.0, p.z) * (sin(p.x * 70.0 + p.y * 30.0) * 0.5 + 0.5);
		col *= 0.84 + slub * 0.18 + creases * 0.16 + twill * 0.05;
		col = mix(col, col * 1.45 + 0.03, wear * 0.45 + whisk * 0.18);
		h = twill * 0.3 + creases * (1.5 + kn * 1.4);
	} else if (c == 4) {
		float grain = noise(p * 700.0) * seen(700.0, fw);
		col *= 0.92 + grain * 0.14;
		h = grain * 0.4;
		float sole = smoothstep(0.03, 0.022, p.y);
		col = mix(col, vec3(0.75, 0.73, 0.69), sole);
		rough = mix(0.45, 0.75, sole);
	} else if (c == 5) {
		vec3 fine = straight ? vec3(900.0, 45.0, 900.0) : vec3(900.0);
		vec3 lock = straight ? vec3(170.0, 14.0, 170.0) : vec3(160.0);
		float coil = noise(p * fine) * seen(900.0, fw);
		float clump = noise(p * lock + seed);
		col *= 0.65 + clump * 0.5 + coil * 0.2;
		h = coil * 0.6 + clump * 0.7;
		rough = straight ? 0.5 : 0.7;
	} else if (c == 6) {
		rough = 0.08;
		SPECULAR = 0.6;
	}
	// raised and sunken threads, pores and creases
	vec3 pos = VERTEX;
	vec3 sx = dFdx(pos);
	vec3 sy = dFdy(pos);
	vec3 r1 = cross(sy, NORMAL);
	vec3 r2 = cross(NORMAL, sx);
	float det = dot(sx, r1);
	vec2 dh = vec2(dFdx(h), dFdy(h)) * 0.0011;
	NORMAL = normalize(abs(det) * NORMAL - sign(det) * (dh.x * r1 + dh.y * r2));
	ALBEDO = col;
	ROUGHNESS = rough;
}
