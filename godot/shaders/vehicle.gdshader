shader_type spatial;
// Traffic cars, bikes and guns: every part of the body in one mesh.
// COLOR: colour. UV: roughness, metal. UV2.x: 1 paint, 2 rear lamp, 3 headlamp, 4 red beacon, 5 blue beacon, 6 indicator.
uniform vec3 paint : source_color = vec3(0.5);
uniform float brake = 0.0;
uniform float beacon = 0.0;

varying flat float part;

void vertex() { part = UV2.x; }

void fragment() {
	int p = int(part + 0.5);
	ALBEDO = p == 1 ? paint : COLOR.rgb;
	ROUGHNESS = UV.x;
	METALLIC = UV.y;
	SPECULAR = 0.5;
	if (p == 1) { ROUGHNESS = 0.24; METALLIC = 0.35; }
	if (p == 2) EMISSION = vec3(0.75, 0.02, 0.01) * (0.35 + brake * 3.0);
	if (p == 3) EMISSION = vec3(0.9, 0.87, 0.75) * 0.7;
	float t = fract(TIME * 2.2);
	if (p == 4) EMISSION = vec3(1.0, 0.03, 0.02) * (0.15 + beacon * 6.0 * step(t, 0.5) * step(0.3, fract(TIME * 9.0)));
	if (p == 5) EMISSION = vec3(0.03, 0.15, 1.0) * (0.15 + beacon * 6.0 * step(0.5, t) * step(0.3, fract(TIME * 9.0)));
}
