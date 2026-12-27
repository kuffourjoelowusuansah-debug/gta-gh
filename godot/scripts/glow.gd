class_name Glow
## What shines after dark: windows, street lamps, headlights.

static var _pool: Mesh
static var _beam: Mesh
static var _panes := {}
static var dark := false

## Pools of light and headlight beams are not even sent to the graphics chip by day.
static func after_dark(on: bool, tree: SceneTree) -> void:
	if on == dark: return
	dark = on
	for n in tree.get_nodes_in_group("after_dark"): n.visible = on

static func pane(metal: float) -> ShaderMaterial:
	if not _panes.has(metal):
		var m := ShaderMaterial.new()
		m.shader = load("res://shaders/pane.gdshader")
		m.set_shader_parameter("metal", metal)
		m.set_shader_parameter("room", Vector2(3.0, 3.2) if metal < 0.5 else Vector2(4.2, 3.6))
		_panes[metal] = m
	return _panes[metal]

static func pool() -> Mesh:
	if _pool == null: _pool = _flat(Vector2(13, 13), false)
	return _pool

static func beam() -> Mesh:
	if _beam == null: _beam = _flat(Vector2(5.4, 17), true)
	return _beam

static func _flat(size: Vector2, cone: bool) -> Mesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for e: Vector2 in [Vector2(0, 0), Vector2(1, 0), Vector2(1, 1), Vector2(0, 0), Vector2(1, 1), Vector2(0, 1)]:
		st.set_uv(e)
		st.add_vertex(Vector3((e.x - 0.5) * size.x, 0.09, (e.y - 0.5) * size.y))
	var m := ShaderMaterial.new()
	m.shader = load("res://shaders/pool.gdshader")
	m.set_shader_parameter("cone", cone)
	if cone:
		m.set_shader_parameter("tint", Color(1.0, 0.95, 0.82))
		m.set_shader_parameter("power", 0.5)
	m.render_priority = 2
	st.set_material(m)
	return st.commit()

## The great cities were saved with plain glass; give it the kind that lights up.
static func windows(town: Node) -> void:
	for n: Node in town.find_children("*", "MeshInstance3D", true, false):
		var mi := n as MeshInstance3D
		if mi.mesh == null: continue
		for i in mi.mesh.get_surface_count():
			var m := mi.get_active_material(i)
			if m and m.resource_name in ["glass", "tower"]: mi.set_surface_override_material(i, pane(0.75 if m.resource_name == "tower" else 0.0))
