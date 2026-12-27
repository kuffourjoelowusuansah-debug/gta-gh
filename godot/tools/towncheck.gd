extends SceneTree
## Looks for buildings that stand on a road:  godot --headless --path . -s tools/towncheck.gd -- <one town in how many> <from>, or 0 0 for the towns with a landmark
func _initialize() -> void:
	Earth.load_all()
	var arg := OS.get_cmdline_user_args()
	var n := 0; var bad := 0; var bare := 0
	for i in range(int(arg[1]) if int(arg[0]) else 0, Earth.towns.size(), maxi(int(arg[0]), 1)):
		var t: Earth.Town1 = Earth.towns[i]
		if Places.ALL.has(t.id) or (int(arg[0]) == 0 and not Landmarks.OF.has(t.id)): continue
		var b := Burg.new()
		b.t = t
		b.style = Styles.of(t)
		b.streets = Burg.plan_of(t)
		b._settle(Burg.kit(b.style))
		n += 1
		var hit := 0
		for o in b.outlines.slice(1 if t.port else 0): if not b._off_roads(o, -0.3): hit += 1
		if hit: bad += 1; print("on a road: ", t.id, " ", hit, " mark" if Landmarks.OF.has(t.id) else "")
		if not Landmarks.OF.has(t.id) and not b.houses.any(func(h: Array) -> bool: return h[0]["kind"] == "holy"): bare += 1
		b.free()
	print("%d towns, %d with a building on a road, %d without a church or mosque" % [n, bad, bare])
	quit()
