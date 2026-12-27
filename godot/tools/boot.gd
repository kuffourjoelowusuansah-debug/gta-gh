extends Node
## How long until the menu, and until you stand in a town. -- place…
func _ready() -> void:
	var t0 := Time.get_ticks_msec()
	var g: Node = load("res://scenes/main.tscn").instantiate(); add_child(g)
	print("boot made ", Time.get_ticks_msec() - t0, " engine ", t0)
	while g.state == "load": await get_tree().process_frame
	print("boot menu ", Time.get_ticks_msec() - t0)
	for p in OS.get_cmdline_user_args():
		var t := Time.get_ticks_msec()
		g._travel(p, "x"); await get_tree().process_frame
		var worst := 0
		var last := Time.get_ticks_msec()
		while g.state == "load" or g.busy:
			await get_tree().process_frame
			worst = maxi(worst, Time.get_ticks_msec() - last); last = Time.get_ticks_msec()
		print("boot ", p, " ", Time.get_ticks_msec() - t, " worst step ", worst)
	get_tree().quit()
