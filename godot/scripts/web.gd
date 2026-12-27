class_name Web
## What is different when the game runs in a browser. The great cities and the music are not in the first download:
## each comes when it is needed, and the page (web/play.html) keeps it for the next time.

static var on := OS.has_feature("web")
## A phone or tablet, as an app or in a browser.
static var phone := OS.has_feature("mobile") or OS.has_feature("web_ios") or OS.has_feature("web_android") or (on and DisplayServer.is_touchscreen_available())

static var _page: JavaScriptObject = JavaScriptBridge.get_interface("OpenWorld") if on else null
static var _calls := {}      # a callback lives only as long as something holds it
static var _state := {}      # city -> "coming", "here", or the time it may be tried again
static var _root := "/tmp/"

## Where the packed city lies.
static func city(id: String) -> String: return _root + id + ".city" if on else "res://places/%s.city" % id
## Where it is unpacked to. Not in user://, which a browser writes to its own store.
static func room(id: String) -> String: return _root + "place-%s.scn" % id if on else "user://place-%s-%d.scn" % [id, OS.get_process_id()]

## Whether a city is at hand. If not, it is sent for.
static func ready(id: String) -> bool:
	if not on: return true
	var s: Variant = _state.get(id, 0)
	if s is String: return s == "here"
	if Time.get_ticks_msec() < int(s): return false
	_state[id] = "coming"
	var f := func(a: Array) -> void:
		_calls.erase(id)
		if a[0] == null:
			_state[id] = Time.get_ticks_msec() + 4000
			return
		var w := FileAccess.open(city(id), FileAccess.WRITE)
		w.store_buffer(JavaScriptBridge.js_buffer_to_packed_byte_array(a[0]))
		w.close()
		_state[id] = "here"
	_calls[id] = JavaScriptBridge.create_callback(f)
	_page.city(id, _calls[id])
	return false

static func fetch(id: String) -> void:
	while not ready(id): await (Engine.get_main_loop() as SceneTree).process_frame

## Unpacked: the packed one need not take up memory as well.
static func used(id: String) -> void:
	if not on: return
	DirAccess.remove_absolute(city(id))
	_state.erase(id)

# ---- music is played by the page itself, so it never stutters and is never held whole in memory
static func song(n: String) -> void: _page.song(n)
static func song_level(v: float) -> void: _page.level(v)
static func song_on() -> bool: return bool(_page.playing())

## The menu is up: this engine works here.
static func up() -> void:
	if on:
		_page.up()
		_tour()

## For tests: a page opened with ?test=paris,tokyo goes there by itself and says so.
static func _tour() -> void:
	var g: Variant = root_game()
	for a in OS.get_cmdline_user_args():
		if not a.begins_with("go="): continue
		var t := (Engine.get_main_loop() as SceneTree)
		while g.state != "title": await t.process_frame
		g.free_play()
		while g.state != "play": await t.process_frame
		print("ow at ", Town.id)
		for id in a.substr(3).split(","):
			await t.create_timer(3).timeout
			g._fly(id)
			while g.state != "fly": await t.process_frame
			g.flight.ended = true
			while g.state != "play": await t.process_frame
			print("ow at ", Town.id)
static func root_game() -> Node: return (Engine.get_main_loop() as SceneTree).current_scene

## On the main menu nothing is lost by opening a newer version, if there is one.
static func fresh() -> void:
	if on: _page.fresh()

## The room a phone's camera and round corners need at each side.
static func edge() -> float: return float(_page.edge())

## A phone's browser cannot type into the picture, so the page asks.
static func ask(question: String, was: String) -> String:
	var a: Variant = _page.ask(question, was)
	return was if a == null else str(a)
