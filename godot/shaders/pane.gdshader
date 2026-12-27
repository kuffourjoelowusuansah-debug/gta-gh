shader_type spatial;
// Window glass. After dark some rooms have their lights on.
uniform float metal = 0.0;
uniform vec2 room = vec2(3.0, 3.2);
global uniform vec2 shift;
global uniform float night;
varying vec3 wp;
varying vec3 wn;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; wn = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz); }
float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
void fragment() {
	ALBEDO = COLOR.rgb;
	ROUGHNESS = 0.06;
	METALLIC = metal;
	SPECULAR = 0.9;
	if (night > 0.02 && abs(wn.y) < 0.6) {
		vec2 q = wp.xz + shift;
		float along = abs(wn.x) > abs(wn.z) ? q.y : q.x;
		vec3 c = floor(vec3(along / room.x, wp.y / room.y, dot(q, abs(wn.xz)) / 7.0));
		float h = hash(c);
		float on = step(0.6, h) * smoothstep(0.0, 0.3 + h * 0.4, night);
		vec3 lamp = mix(vec3(1.0, 0.72, 0.38), vec3(0.85, 0.92, 1.0), step(0.86, h));
		EMISSION = lamp * on * (0.45 + 0.5 * fract(h * 17.0)) * (0.75 + 0.25 * fract(wp.y / room.y));
	}
}
