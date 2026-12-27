class_name Joy
extends Node
## A controller, by Bluetooth or USB. Laid out as Settings, Controls says. Menus use Godot's own movement between buttons.

var g: Node                    # the game
var on := false                # the last thing you touched was the controller

func _ready() -> void:
	process_mode = PROCESS_MODE_ALWAYS
	Input.joy_connection_changed.connect(func(_d: int, there: bool) -> void:
		if there: g.ui.note("Controller connected")
		elif on:
			_drop()
			if g.state == "play": g.pause())

var _deep := false
var _dev := -1                 # the one you used last
func _id() -> int: return _dev

func _two(x: JoyAxis, y: JoyAxis) -> Vector2:
	if not on or _id() < 0: return Vector2.ZERO
	var v := Vector2(Input.get_joy_axis(_id(), x), Input.get_joy_axis(_id(), y))
	var l := v.length()
	return v / l * clampf((l - 0.16) / 0.8, 0, 1) if l > 0.16 else Vector2.ZERO

func left() -> Vector2: return _two(JOY_AXIS_LEFT_X, JOY_AXIS_LEFT_Y)
func right() -> Vector2: return _two(JOY_AXIS_RIGHT_X, JOY_AXIS_RIGHT_Y)
func down(b: JoyButton) -> bool: return on and _id() >= 0 and Input.is_joy_button_pressed(_id(), b)
func gas() -> float: return maxf(0, Input.get_joy_axis(_id(), JOY_AXIS_TRIGGER_RIGHT) - 0.06) / 0.94 if on and _id() >= 0 else 0.0
func brake() -> float: return maxf(0, Input.get_joy_axis(_id(), JOY_AXIS_TRIGGER_LEFT) - 0.06) / 0.94 if on and _id() >= 0 else 0.0

func fire() -> bool: return down(JOY_BUTTON_LEFT_SHOULDER) if g.in_car else gas() > 0.3
func aim() -> bool: return not g.in_car and brake() > 0.3
func run() -> bool: return down(JOY_BUTTON_LEFT_STICK) or left().length() > 0.84
func drift() -> bool: return down(JOY_BUTTON_A) or down(JOY_BUTTON_B)
## In a plane A or B climbs and X goes down; without weight A is up and B is down.
func lift() -> float:
	if g.in_car: return float(drift()) - float(down(JOY_BUTTON_X))
	return float(down(JOY_BUTTON_A)) - float(down(JOY_BUTTON_B))

## A shake in the hands: shots, knocks, blows and blasts. `n` as strong as the picture shakes, 0 to about 0.45.
func rumble(n: float) -> void:
	if not on or _id() < 0 or g.ui.settings["rumble"] <= 0 or g.state != "play": return
	Input.start_joy_vibration(_id(), clampf(0.12 + n * 3.5, 0, 1), clampf(n * 3.0 - 0.12, 0, 1), clampf(0.09 + n * 0.9, 0.09, 0.45))

func _drop() -> void:
	on = false
	g.ui.pad.touch = DisplayServer.is_touchscreen_available() and g.ui.settings["with"] != 2.0

func _input(e: InputEvent) -> void:
	if e is InputEventScreenTouch or e is InputEventKey or e is InputEventMouseButton:
		if on: _drop()
		return
	if e is InputEventJoypadMotion and absf(e.axis_value) < 0.35 or not (e is InputEventJoypadMotion or e is InputEventJoypadButton):
		if e is InputEventJoypadMotion and e.axis == JOY_AXIS_TRIGGER_LEFT: _deep = false
		return
	_dev = e.device
	if not on:
		on = true
		g.ui.pad.clear()
		g.ui.pad.touch = false
	if g.state == "play":
		if e is InputEventJoypadButton and e.pressed: _play(e.button_index)
		elif e is InputEventJoypadMotion and e.axis == JOY_AXIS_TRIGGER_LEFT:
			var deep: bool = e.axis_value > 0.45
			if deep and not _deep and not g.in_car:       # LT locks on to whoever is in front of you
				g._locked = null
				g._lock_on()
			_deep = deep
		get_viewport().set_input_as_handled()
		return
	if g.state == "load": return
	if e is InputEventJoypadButton and e.pressed:
		match e.button_index:
			JOY_BUTTON_START:
				if g.state == "paused": g._resume()
				get_viewport().set_input_as_handled()
				return
			JOY_BUTTON_LEFT_SHOULDER, JOY_BUTTON_RIGHT_SHOULDER:
				g.ui.pages.turn(1 if e.button_index == JOY_BUTTON_RIGHT_SHOULDER else -1)
				get_viewport().set_input_as_handled()
				return
			JOY_BUTTON_B:
				_back()
				get_viewport().set_input_as_handled()
				return
	# something has to be chosen before the stick can move away from it
	var f := get_viewport().gui_get_focus_owner()
	if f == null or not f.is_visible_in_tree():
		for b: Button in g.ui.find_children("*", "Button", true, false):
			if b.is_visible_in_tree() and not b.disabled and b.focus_mode == Control.FOCUS_ALL:
				b.grab_focus()
				get_viewport().set_input_as_handled()
				return
		return
	if e is InputEventJoypadButton and e.pressed and e.button_index == JOY_BUTTON_A:      # Godot does not press buttons with A by itself
		var k := InputEventAction.new()
		k.action = "ui_accept"
		k.pressed = true
		var up := k.duplicate()
		up.pressed = false
		Input.parse_input_event(k)
		Input.parse_input_event(up)
		get_viewport().set_input_as_handled()

## The same buttons as in the web game.
func _play(b: JoyButton) -> void:
	var car: bool = g.in_car
	var fly: bool = car and g.car is Craft and (g.car as Craft).way in ["air", "hover"]
	match b:
		JOY_BUTTON_START: g.pause()
		JOY_BUTTON_BACK: g._open_map_now()
		JOY_BUTTON_Y: g.use("ride")
		JOY_BUTTON_X:
			if not car: g.use("thing")
			elif not fly: g._horn(false)
		JOY_BUTTON_A: if not car and not g.player.floating: g.player.jump()
		JOY_BUTTON_B:
			if not car and not g.player.floating:
				if g._locked: g._lock_on()        # lets go
				else: g.player.dodge()
		JOY_BUTTON_RIGHT_STICK:
			if car: g._view()
			elif not g.player.floating: g.punch("kick")
		JOY_BUTTON_LEFT_STICK:
			if fly: g._fly_self("hold")
			elif car: g._lamps_on()
		JOY_BUTTON_LEFT_SHOULDER: if not car: g.swap(-1)
		JOY_BUTTON_RIGHT_SHOULDER:
			if car: g._tune()
			else: g.swap(1)
		JOY_BUTTON_DPAD_UP: g._view()
		JOY_BUTTON_DPAD_DOWN: g._radio_flip()
		JOY_BUTTON_DPAD_LEFT:
			if fly: g._fly_self("land")
			elif car: g._horn(true)
			else: g.swap(-1)
		JOY_BUTTON_DPAD_RIGHT:
			if car: g._tune()
			else: g.swap(1)

## The button that leads back, whatever it is called here.
func _back() -> void:
	for t: String in ["Back", "Keep playing", "Leave", "Close", "Not now", "Resume"]:
		var l: Array = g.ui.find_children("*", "Button", true, false)
		l.reverse()
		for b: Button in l:
			if (b.text == t or b.get_meta("say", "") == t) and b.is_visible_in_tree() and not b.disabled:
				b.pressed.emit()
				return

## Big maps: the right stick moves them, the triggers zoom.
func _process(dt: float) -> void:
	if not on or g.state != "paused": return
	var r := right() * 700.0 * dt
	var z := 1.0 + (gas() - brake()) * 1.6 * dt
	if r == Vector2.ZERO and z == 1.0: return
	for m: Control in g.ui.find_children("*", "Control", true, false):
		if not m.is_visible_in_tree(): continue
		if m is CityMap or m is EarthMap:
			if z != 1.0: m._zoom(z, m._centre())
			if m is EarthMap: m._shift(-r)
			else:
				m.mid += r / m.zoom
				m.queue_redraw()
			return
		if m is ScrollContainer and r.y != 0: m.scroll_vertical += int(r.y)
