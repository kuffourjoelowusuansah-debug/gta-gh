shader_type canvas_item;
// Paints the heights of the land as a map: sea, beach, plain and hills with light from the north-west.
uniform vec4 low : source_color;
uniform vec4 high : source_color;
uniform float sea = -99.0;

vec4 weights(float t) {
	float u = 1.0 - t;
	return vec4(u * u * u, 3.0 * t * t * t - 6.0 * t * t + 4.0, 3.0 * u * u * u - 6.0 * u * u + 4.0, t * t * t) / 6.0;
}
float height(sampler2D tex, vec2 uv) {            // smooth at any size, whatever the phone can filter
	ivec2 n = textureSize(tex, 0);
	vec2 p = uv * vec2(n) - 0.5;
	ivec2 i = ivec2(floor(p));
	vec4 a = weights(p.x - float(i.x));
	vec4 b = weights(p.y - float(i.y));
	float h = 0.0;
	for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) h += a[x] * b[y] * texelFetch(tex, clamp(i + ivec2(x - 1, y - 1), ivec2(0), n - 1), 0).r;
	return h;
}
void fragment() {
	float h = height(TEXTURE, UV);
	vec2 e = TEXTURE_PIXEL_SIZE * 0.75;
	float s = h - height(TEXTURE, UV - e);
	vec3 c = mix(low.rgb, high.rgb, clamp(h / 45.0, 0.0, 1.0));
	c *= 1.0 + clamp(s * 0.05, -0.28, 0.2);
	float w = max(fwidth(h), 0.02);
	vec3 deep = mix(vec3(0.36, 0.63, 0.75), vec3(0.17, 0.42, 0.56), clamp((sea - h) / 6.0, 0.0, 1.0));
	c = mix(deep, c, smoothstep(sea - w, sea + w, h));
	COLOR = vec4(c, 1.0);
}
