extends Node
## Every page as a picture, to lay beside the web game: ... res://tools/pages.tscn -- out/prefix
var g: Node; var out := ""; var n := 0
func secs(t: float) -> void: await get_tree().create_timer(t).timeout
func shot(w: String) -> void:
	await secs(0.35); await RenderingServer.frame_post_draw
	n += 1; get_viewport().get_texture().get_image().save_png("%s_%02d_%s.png" % [out, n, w])
func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	out = OS.get_cmdline_user_args()[0]
	g = load("res://scenes/main.tscn").instantiate(); g.bot = true; add_child(g)
	while g.state != "title": await get_tree().process_frame
	await secs(0.5); await shot("front")
	for a: Array in [["missions", "story"], ["missions", "lessons"], ["character", "characters"], ["character", "weapons"], ["character", "vehicles"], ["cities", ""], ["settings", "game"], ["settings", "controls"], ["settings", "graphics"], ["settings", "sound"], ["settings", "stats"]]:
		g.ui.pages.hub(a[0], a[1]); await shot(a[0] + a[1])
	g.ui.pages.leave()
	g.free_play()
	while g.state != "play": await get_tree().process_frame
	await secs(4); await shot("play")
	g._give_car(["sports", g.frame * Vector3(-1.9, 0, -3), g.frame.basis.get_euler().y]); g._leave(); g._sit(); await secs(1.5); await shot("drive")
	g.pause(); await secs(0.6); await shot("pause")
	print("done"); get_tree().quit()
