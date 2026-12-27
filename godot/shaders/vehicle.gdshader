shader_type spatial;
// Traffic cars, bikes and guns: every part of the body in one mesh.
// COLOR: colour. UV: roughness, metal. UV2.x: 1 paint, 2 rear lamp, 3 headlamp, 4 red beacon, 5 blue beacon, 6 indicator, 7 second paint, 8 seats.
uniform vec3 paint : source_color = vec3(0.5);
uniform vec3 paint2 : source_color = vec3(0.2);
uniform vec3 seats : source_color = vec3(0.1);
uniform float brake = 0.0;
uniform float beacon = 0.0;
uniform float lamps = 0.0;
global uniform float night;

varying flat float part;

void vertex() { part = UV2.x; }

void fragment() {
	int p = int(part + 0.5);
	ALBEDO = p == 1 ? paint : COLOR.rgb;
	ROUGHNESS = UV.x;
	METALLIC = UV.y;
	SPECULAR = 0.5;
	if (p == 7) ALBEDO = paint2;
	if (p == 8) ALBEDO = seats;
	if (p == 1 || p == 7) { ROUGHNESS = 0.24; METALLIC = 0.35; }
	if (p == 2) EMISSION = vec3(0.75, 0.02, 0.01) * (0.35 + night * 0.8 + brake * 3.0);
	if (p == 3) EMISSION = vec3(0.9, 0.87, 0.75) * (0.5 + 2.5 * max(lamps, night));
	float t = fract(TIME * 2.2);
	if (p == 4) EMISSION = vec3(1.0, 0.03, 0.02) * (0.15 + beacon * 6.0 * step(t, 0.5) * step(0.3, fract(TIME * 9.0)));
	if (p == 5) EMISSION = vec3(0.03, 0.15, 1.0) * (0.15 + beacon * 6.0 * step(0.5, t) * step(0.3, fract(TIME * 9.0)));
}
