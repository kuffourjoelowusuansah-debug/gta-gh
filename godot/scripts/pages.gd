class_name Pages
extends RefCounted
## All full pages, laid out like the ones of the web game: the front, the four pages behind it, pause,
## the scenes of the story, the end of a mission and the desks where you buy something.

const HEROES := {
	"kwame": {"name": "Kwame \"Turbo\" Mensah", "alias": "Turbo", "role": "Osu Street Racer", "home": "Osu Oxford St, Accra", "bio": "Former Cantonments midnight circuit champion running pink-slip sprints between Independence Square and the Adomi Bridge.", "speed": 1.15, "strength": 1.0, "armour": 50},
	"abena": {"name": "Abena \"Gold\" Boateng", "alias": "Gold", "role": "Kumasi Trade Mogul", "home": "Adum, Kumasi", "bio": "Ashanti gold and wholesale market queenpin uniting trotro fleets from Kejetia market to the Tema container yards.", "speed": 1.05, "strength": 1.0, "armour": 60}}
const WEAPONS := [["fists", "Fists"], ["pistol", "9mm Tactical Pistol"], ["smg", "Vector Micro SMG"], ["shotgun", "Breacher Shotgun"], ["rifle", "Apex Carbine Rifle"], ["bomb", "C4 bomb"]]
const FLEET := [["sports", "Phantom V8 Roadster", "e11d48"], ["interceptor", "Police Interceptor", "1e3a8a"], ["cruiser", "Ranger 4x4 SUV", "059669"], ["vortex", "Vortex GT supercar", "c0182a"], ["sedan", "City Sedan", "8d9499"], ["taxi", "Taxi", "e8b21c"], ["trotro", "Minibus", "ecebe4"], ["superbike", "Superbike", "1f5fa8"], ["okada", "Okada motorbike", "a51f1f"], ["boat", "Speedboat", "f5f8f4"], ["airplane", "Light plane", "f5f8f4"], ["rover", "Moon rover", "c9cdd0"], ["ufo", "Flying saucer", "86e6ae"]]
const PAINTS := ["f59e0b", "10b981", "e11d48", "06b6d4", "ffffff", "8b5cf6"]
const LESSONS := [["patrol", "Patrol & Combat", "Move, run, change weapon and win a street fight."], ["driving", "Pursuit Driving", "Take a car, steer, drift round corners and use a police siren."], ["heist", "Buildings & Heists", "Go inside to eat or rest, or crack a bank vault."]]
const KEYS := [["Keyboard", [["Move or drive", "W A S D"], ["Run", "Shift"], ["Jump, or drift", "Space"], ["Shoot or punch", "Click"], ["Aim", "Right click"], ["Kick", "K"], ["Change weapon", "1 to 6, or wheel"], ["Get in or out", "F"], ["Use, talk, enter", "E"]]],
	["More keys", [["Map", "M"], ["Camera", "C"], ["Horn or siren", "H"], ["Lights", "L"], ["Radio station", "N"], ["Reload", "R"], ["Lock on to someone", "T"], ["Step aside", "V"], ["Change the time of day", "Z"], ["Fly up", "Space"], ["Fly down", "Ctrl"], ["Hold height", "V"], ["Land the plane", "X"], ["Pause", "Esc"]]],
	["Controller on foot", [["Move", "Left stick"], ["Look", "Right stick"], ["Run", "L3"], ["Kick", "R3"], ["Fire", "RT"], ["Lock on", "LT"], ["Jump", "A"], ["Dodge", "B"], ["Use", "X"], ["Get in", "Y"], ["Change weapon", "LB, RB"]]],
	["Controller driving", [["Gas", "RT"], ["Brake", "LT"], ["Steer", "Left stick"], ["Drift", "A or B"], ["Horn", "X"], ["Siren", "D-pad left"], ["Get out", "Y"], ["Shoot", "LB"], ["Lights", "L3"], ["Next station", "RB"], ["Radio on or off", "D-pad down"], ["Camera", "R3, D-pad up"], ["Map", "Back"], ["Pause", "Start"]]],
	["Controller flying", [["Climb", "A or B"], ["Go down", "X"], ["Hold height", "L3"], ["Land", "D-pad left"], ["Get out or jump", "Y"], ["Shoot", "LB"]]]]

var ui: GameUi
var tab := "missions"
var sub := {"missions": "story", "character": "characters", "settings": "controls"}
var from_pause := false
var _pick := -1
var _stand: Stand
var _stand_gun := "pistol"
var _part := ""

func _init(u: GameUi) -> void: ui = u

var g: Node:
	get: return Folk.game

static func money(n: int) -> String:
	var s := str(absi(n))
	var out := ""
	while s.length() > 3:
		out = "," + s.right(3) + out
		s = s.left(-3)
	return ("-" if n < 0 else "") + "₵" + s + out

func hero() -> Dictionary: return HEROES[g.who]

# ------------------------------------------------------------ small helpers
func _fresh(solid := true) -> Control:
	ui._clear()
	var m := ui._menu
	if solid:
		var c := Look.fill(Look.NIGHT)
		c.mouse_filter = Control.MOUSE_FILTER_STOP
		m.add_child(c)
	ui.shade_world(solid)
	return m

func _side() -> float: return ui.safe

func _tap(b: Button, f: Callable) -> Button:
	b.pressed.connect(f)
	return b

## A row of the menu: large words, white when it is the chosen one.
func _menu_row(t: String, size: float, tall: float, f: Callable) -> Button:
	var b := Button.new()
	b.text = t
	b.alignment = HORIZONTAL_ALIGNMENT_LEFT
	b.add_theme_font_override("font", Look.title())
	b.add_theme_font_size_override("font_size", Look.px(size))
	b.custom_minimum_size.y = Look.px(tall)
	b.add_theme_stylebox_override("normal", Look.box(Color.TRANSPARENT, 6, 12, 0))
	for k in ["hover", "focus", "pressed", "hover_pressed"]: b.add_theme_stylebox_override(k, Look.box(Look.PAPER, 6, 12, 0))
	for k in ["font_hover_color", "font_focus_color", "font_pressed_color", "font_hover_pressed_color"]: b.add_theme_color_override(k, Look.INK)
	b.add_theme_color_override("font_color", Look.PAPER)
	b.mouse_entered.connect(func() -> void: b.grab_focus())
	b.pressed.connect(func() -> void: Sound.ui("ui-tap"))
	b.pressed.connect(f)
	return b

func _emblem() -> Control:
	var h := Look.row(11)
	h.add_child(Look.pic("emblem", 50))
	var l := Look.head("OPEN\nWORLD", 35)
	l.add_theme_constant_override("line_spacing", -Look.px(10))
	h.add_child(l)
	return h

# ------------------------------------------------------------ the front
func front() -> void:
	from_pause = false
	ui.show_hud(false)
	var m := _fresh()
	var left := 0.416
	var pic := TextureRect.new()
	pic.texture = load("res://ui/pics/menu_river.jpg")
	pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	pic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	m.add_child(pic)
	pic.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	pic.anchor_left = left
	_stand = Stand.new()
	_stand.who = g.who
	m.add_child(_stand)
	_stand.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_stand.anchor_left = left
	var v := Look.col(1)
	m.add_child(v)
	v.set_anchors_and_offsets_preset(Control.PRESET_LEFT_WIDE)
	v.anchor_right = left
	v.offset_left = maxf(Look.px(20), _side())
	v.offset_right = -Look.px(14)
	v.offset_top = Look.px(4)
	v.offset_bottom = -Look.px(4)
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	var e := MarginContainer.new()
	e.add_theme_constant_override("margin_left", Look.px(6))
	e.add_child(_emblem())
	v.add_child(e)
	v.add_child(Look.gap(3))
	var next: int = g.next_mission()
	var s := Look.Sign.new(Look.GREEN, 14, 9)
	var h := Look.row(10)
	s.add_child(h)
	var c := Look.wide(Look.col(3)) as VBoxContainer
	h.add_child(c)
	c.add_child(Look.head("Play", 31))
	var l := Look.row(8)
	c.add_child(l)
	var t: String = Missions.ALL[next]["title"] if next >= 0 else "Every mission is passed"
	if next >= 0: l.add_child(Look.shield(str(next + 1), 23))
	var tl := Look.say(t, 14, Look.PAPER, 700)
	tl.clip_text = true
	tl.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	l.add_child(Look.wide(tl))
	h.add_child(Look.pic("way", 36))
	var b := Button.new()
	b.name = "Play"
	b.set_meta("say", "Play")
	b.text = "Play"
	for k in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color", "font_hover_pressed_color"]: b.add_theme_color_override(k, Color.TRANSPARENT)
	for k in ["normal", "hover", "pressed", "focus", "hover_pressed"]: b.add_theme_stylebox_override(k, StyleBoxEmpty.new())
	var box := MarginContainer.new()
	box.add_child(s)
	box.add_child(b)
	v.add_child(box)
	b.pressed.connect(func() -> void: Sound.ui("ui-go"))
	b.pressed.connect(func() -> void:
		if g.can_resume(): g.free_play()
		elif g.next_mission() >= 0: ui.play.emit(g.next_mission(), 0)
		else: ui.roam.emit())
	b.focus_entered.connect(func() -> void:
		s.ring = Look.YELLOW
		s.queue_redraw())
	b.focus_exited.connect(func() -> void:
		s.ring = Color.TRANSPARENT
		s.queue_redraw())
	v.add_child(Look.gap(2))
	for r: Array in [["Explore " + Places.label(Town.id), func() -> void: ui.roam.emit()], ["Missions", func() -> void: hub("missions")], ["Characters", func() -> void: hub("character")], ["Cities", func() -> void: hub("cities")], ["Settings", func() -> void: hub("settings")]]:
		v.add_child(_menu_row(r[0], 21, 27, r[1]))
	# who you are, at the bottom of the picture
	var bar := ColorRect.new()
	bar.color = Color(Look.NIGHT, 0.86)
	m.add_child(bar)
	bar.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	bar.anchor_left = left
	bar.offset_top = -Look.px(56)
	var r := Look.row(10)
	Look.full(r, 0, 0, 0, 0)
	r.alignment = BoxContainer.ALIGNMENT_CENTER
	bar.add_child(r)
	var words := Look.col(0)
	words.custom_minimum_size.x = Look.px(270)
	words.alignment = BoxContainer.ALIGNMENT_CENTER
	var n := Look.head(hero()["name"], 25)
	var o := Look.say(hero()["role"], 12, Look.PAPER)
	for x: Label in [n, o]:
		x.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		words.add_child(x)
	for k: String in ["back", "next"]:
		var a := Look.button("", "", k)
		a.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
		a.custom_minimum_size = Vector2(Look.px(44), Look.px(44))
		a.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		a.pressed.connect(func() -> void:
			ui.choose.emit("abena" if g.who == "kwame" else "kwame")
			n.text = hero()["name"]
			o.text = hero()["role"]
			_stand.show_as(g.who, "pistol"))
		r.add_child(a)
		if k == "back": r.add_child(words)
	b.grab_focus.call_deferred()

# ------------------------------------------------------------ the four pages
func hub(t := "", s := "") -> void:
	if t != "": tab = t
	if s != "": sub[tab] = s
	ui.show_hud(false)
	var m := _fresh()
	var top := ColorRect.new()
	top.color = Look.NIGHT.darkened(0.25)
	m.add_child(top)
	_top = top
	top.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	top.offset_bottom = Look.px(50)
	var h := Look.row(0)
	Look.full(h, 0, 0, 0, 0)
	h.offset_left = maxf(Look.px(6), _side() - Look.px(12))
	h.offset_right = -maxf(Look.px(12), _side())
	top.add_child(h)
	var back := Look.button("Back", "plain", "back")
	for q in ["normal", "hover", "pressed", "focus"]:
		for w in ["content_margin_left", "content_margin_right"]: back.get_theme_stylebox(q).set(w, Look.px(12))
	h.add_child(_tap(back, leave))
	for e: Array in [["missions", "Missions"], ["character", "Character"], ["cities", "Cities"], ["settings", "Settings"]]:
		var b := Button.new()
		b.text = e[1]
		b.add_theme_font_override("font", Look.title())
		b.add_theme_font_size_override("font_size", Look.px(22))
		var on: bool = tab == e[0]
		b.add_theme_stylebox_override("normal", Look.box(Look.PAPER if on else Color.TRANSPARENT, 0, 14, 0))
		b.add_theme_stylebox_override("hover", Look.box(Look.PAPER if on else Color(1, 1, 1, 0.1), 0, 14, 0))
		b.add_theme_stylebox_override("pressed", Look.box(Look.PAPER, 0, 14, 0))
		b.add_theme_stylebox_override("focus", Look.box(Color.TRANSPARENT, 0, 14, 0, Look.YELLOW, 2))
		for k in ["font_color", "font_hover_color", "font_focus_color"]: b.add_theme_color_override(k, Look.INK if on else Look.PAPER)
		b.add_theme_color_override("font_pressed_color", Look.INK)
		b.pressed.connect(func() -> void:
			Sound.ui("ui-pick")
			hub(e[0]))
		h.add_child(b)
	h.add_child(Look.wide(Look.gap(1)))
	var go := Look.button("Resume" if from_pause else "Play as " + hero()["alias"], "main", "play")
	go.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	go.custom_minimum_size.y = Look.px(40)
	h.add_child(_tap(go, func() -> void:
		if from_pause: ui.resume.emit()
		else: ui.roam.emit()))
	var body := Look.col(0)
	m.add_child(body)
	Look.full(body, 0, 50, 0, 0)
	body.offset_left = maxf(Look.px(12), _side())
	body.offset_right = -maxf(Look.px(12), _side())
	match tab:
		"missions": _missions(body)
		"character": _character(body)
		"cities": _cities(body)
		"settings": _settings(body)

## The page before or after this one, for LB and RB.
func turn(way: int) -> void:
	if not is_instance_valid(_top) or not _top.is_visible_in_tree(): return
	var l := ["missions", "character", "cities", "settings"]
	Sound.ui("ui-pick")
	hub(l[posmod(l.find(tab) + way, 4)])

var _top: Control

func leave() -> void:
	if from_pause: pause()
	else: front()

func _tabs(body: Control, l: Array, aside := "") -> void:
	var h := Look.row(20)
	h.custom_minimum_size.y = Look.px(38)
	body.add_child(h)
	for e: Array in l:
		var on: bool = sub[tab] == e[0]
		var b := Button.new()
		b.text = e[1]
		b.add_theme_font_override("font", Look.text(700))
		b.add_theme_font_size_override("font_size", Look.px(15))
		for k in ["normal", "hover", "pressed", "focus"]:
			var s := Look.box(Color.TRANSPARENT, 0, 0, 0)
			if on or k == "focus":
				s.border_width_bottom = Look.px(3)
				s.border_color = Look.PAPER if on else Look.YELLOW
			b.add_theme_stylebox_override(k, s)
		for k in ["font_color", "font_focus_color"]: b.add_theme_color_override(k, Look.PAPER if on else Look.MIST)
		b.pressed.connect(func() -> void:
			Sound.ui("ui-pick")
			hub(tab, e[0]))
		h.add_child(b)
	h.add_child(Look.wide(Look.gap(1)))
	if aside != "":
		var a := Look.say(aside, 13, Look.MIST)
		a.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		h.add_child(a)
	body.add_child(Look.rule())
	body.add_child(Look.gap(6))

# ---- missions
func _missions(body: Control) -> void:
	var done: Dictionary = g.done
	var next: int = g.next_mission()
	_tabs(body, [["story", "Black Star Odyssey"], ["passed", "Passed missions"], ["lessons", "Lessons"]], "%d of %d passed" % [done.size(), Missions.ALL.size()])
	match sub["missions"]:
		"lessons":
			var v := Look.scroll(body, 0)
			for e: Array in LESSONS:
				var h := Look.row(12)
				h.custom_minimum_size.y = Look.px(74)
				var c := Look.wide(Look.col(3)) as VBoxContainer
				c.alignment = BoxContainer.ALIGNMENT_CENTER
				c.add_child(Look.head(e[1], 23))
				c.add_child(Look.say(e[2], 14.5, Look.MIST))
				h.add_child(c)
				var b := Look.button("Start lesson", "white")
				b.size_flags_vertical = Control.SIZE_SHRINK_CENTER
				h.add_child(_tap(b, func() -> void: ui.lesson.emit(e[0])))
				v.add_child(h)
				v.add_child(Look.rule())
		"passed", "story":
			var only: bool = sub["missions"] == "passed"
			if _pick < 0 or only and not done.has(Missions.ALL[_pick]["id"]): _pick = next if next >= 0 and not only else (Missions.ALL.find_custom(func(m: Dictionary) -> bool: return done.has(m["id"])) if only else 0)
			if only and done.is_empty():
				body.add_child(Look.gap(14))
				body.add_child(Look.head("No missions passed yet", 24))
				body.add_child(Look.gap(6))
				body.add_child(Look.say("Missions you pass are kept here with your medal and time. Play them again whenever you like.", 14.5, Look.MIST, 500, true))
				return
			var h := Look.row(16)
			h.size_flags_vertical = Control.SIZE_EXPAND_FILL
			body.add_child(h)
			var v := Look.scroll(h, 4)
			var card := Look.wide(MarginContainer.new())
			card.add_theme_constant_override("margin_bottom", Look.px(12))
			card.add_theme_constant_override("margin_top", Look.px(3))
			var act := -1
			var at: Control
			for i in Missions.ALL.size():
				var m: Dictionary = Missions.ALL[i]
				if only and not done.has(m["id"]): continue
				if m["act"] != act:
					act = m["act"]
					var a := Look.row(8)
					var n := 0
					var all := 0
					for x: Dictionary in Missions.ALL:
						if x["act"] == act:
							all += 1
							if done.has(x["id"]): n += 1
					a.add_child(Look.head(m["act_title"], 19))
					a.add_child(Look.head("%d/%d" % [n, all], 19, Look.MIST))
					v.add_child(a)
				var b := _mission_row(i, m, i == _pick, next < 0 or i <= next)
				b.pressed.connect(func() -> void:
					Sound.ui("ui-pick")
					if at: _paint_row(at, false)
					_pick = i
					at = b
					_paint_row(b, true)
					_mission_card(card, i))
				v.add_child(b)
				if i == _pick: at = b
			v.add_child(Look.gap(10))
			h.add_child(card)
			_mission_card(card, _pick)
			if at: (v.get_parent() as ScrollContainer).ensure_control_visible.call_deferred(at)

func _mission_row(i: int, m: Dictionary, on: bool, open: bool) -> Button:
	var b := Button.new()
	b.custom_minimum_size.y = Look.px(45)
	var h := Look.row(8)
	Look.full(h, 8, 0, 12, 0)
	b.add_child(h)
	var n := Look.head(str(i + 1), 22)
	n.custom_minimum_size.x = Look.px(38)
	n.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	n.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	h.add_child(n)
	var c := Look.wide(Look.col(-1)) as VBoxContainer
	c.alignment = BoxContainer.ALIGNMENT_CENTER
	c.add_child(Look.say(m["title"], 14, Look.PAPER, 700))
	c.add_child(Look.say(m["where"], 12, Look.MIST))
	h.add_child(c)
	if g.done.has(m["id"]):
		h.add_child(Look.pic(String(g.done[m["id"]]).to_lower(), 24))
		if g.times.has(m["id"]): h.add_child(Look.say(_clock(g.times[m["id"]]), 13, Look.MIST, 700))
	elif not open: h.add_child(Look.pic("lock", 16, Look.MIST))
	b.set_meta("open", open)
	_paint_row(b, on)
	return b

func _paint_row(b: Button, on: bool) -> void:
	for k in ["normal", "hover", "pressed"]: b.add_theme_stylebox_override(k, Look.box(Look.PAPER if on else Color(1, 1, 1, 0.045 if k == "normal" else 0.1), 7))
	b.add_theme_stylebox_override("focus", Look.box(Color.TRANSPARENT, 7, 0, 0, Look.YELLOW, 2))
	var h := b.get_child(0)
	h.modulate.a = 1.0 if on or b.get_meta("open") else 0.5
	h.get_child(0).add_theme_color_override("font_color", Look.INK if on else Look.PAPER)
	h.get_child(1).get_child(0).add_theme_color_override("font_color", Look.INK if on else Look.PAPER)
	h.get_child(1).get_child(1).add_theme_color_override("font_color", Look.RAISED if on else Look.MIST)
	for i in range(2, h.get_child_count()):
		if h.get_child(i) is TextureRect and not g.done.has(Missions.ALL[mini(_pick, 0)].get("none", "")) and (h.get_child(i) as TextureRect).texture == Look.icon("lock"): h.get_child(i).modulate = Look.INK if on else Look.MIST
		elif h.get_child(i) is Label: h.get_child(i).add_theme_color_override("font_color", Look.INK if on else Look.MIST)

static func _clock(t: float) -> String: return "%d:%02d" % [int(t) / 60, int(t) % 60]

func _mission_card(card: Control, i: int) -> void:
	for c in card.get_children():
		card.remove_child(c)
		c.queue_free()
	var m: Dictionary = Missions.ALL[i]
	var next: int = g.next_mission()
	var open: bool = next < 0 or i <= next
	var s := Look.Sign.new(Look.SPACE if m["place"] in Places.SPACE else Look.GREEN, 11, 11)
	card.add_child(s)
	var v := Look.col(6)
	s.add_child(v)
	var h := Look.row(10)
	v.add_child(h)
	h.add_child(Look.shield(str(i + 1), 40))
	var c := Look.wide(Look.col(0)) as VBoxContainer
	var t := Look.head(m["title"], 27 if String(m["title"]).length() < 23 else 21)
	t.clip_text = true
	t.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	c.add_child(t)
	c.add_child(Look.say(m["where"], 13, Look.PAPER, 700))
	h.add_child(c)
	var b := Look.scroll(v, 6)
	b.add_child(Look.say(m["opening"] + " " + m["brief"], 13.5, Look.PAPER, 500, true))
	for k in m["steps"].size():
		var r := Look.row(8)
		r.add_child(Look.say("%d." % (k + 1), 13, Look.PAPER, 800))
		var w := Look.wide(Look.col(0)) as VBoxContainer
		w.add_child(Look.say(m["steps"][k]["sign"], 13, Look.PAPER, 800, true))
		if m["steps"][k].get("why", "") != "": w.add_child(Look.say(m["steps"][k]["why"], 12.5, Color(1, 1, 1, 0.85), 500, true))
		r.add_child(w)
		b.add_child(r)
	if not open: b.add_child(Look.say("Pass \"%s\" first to open this one." % Missions.ALL[next]["title"], 13, Look.YELLOW, 700, true))
	var f := Look.row(8)
	v.add_child(f)
	var p := Look.wide(Look.head(money(m["pay"]), 25))
	p.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	f.add_child(p)
	var go := Look.button("Play again" if g.done.has(m["id"]) else ("Start mission" if open else "Locked"), "main", "play" if open else "lock")
	go.disabled = not open
	f.add_child(_tap(go, func() -> void: ui.play.emit(i, 0)))

# ---- character
func _character(body: Control) -> void:
	_tabs(body, [["characters", "Characters"], ["weapons", "Weapons"], ["vehicles", "Vehicles and paint"]])
	match sub["character"]:
		"characters":
			var h := Look.row(16)
			h.size_flags_vertical = Control.SIZE_EXPAND_FILL
			body.add_child(h)
			var p := PanelContainer.new()
			p.custom_minimum_size.x = Look.px(326)
			p.clip_children = CanvasItem.CLIP_CHILDREN_AND_DRAW
			p.add_theme_stylebox_override("panel", Look.box(Color("3a6b7a"), 10))
			h.add_child(p)
			_stand = Stand.new()
			_stand.who = g.who
			_stand.gun = _stand_gun
			var grad := TextureRect.new()
			var gt := GradientTexture2D.new()
			gt.fill_to = Vector2(0, 1)
			gt.gradient = Gradient.new()
			gt.gradient.colors = PackedColorArray([Color("4a7f8e"), Color("1d3f4b")])
			grad.texture = gt
			p.add_child(grad)
			p.add_child(_stand)
			var guns := Look.col(4)
			guns.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
			guns.alignment = BoxContainer.ALIGNMENT_CENTER
			var mg := MarginContainer.new()
			mg.mouse_filter = Control.MOUSE_FILTER_IGNORE
			mg.add_theme_constant_override("margin_left", Look.px(8))
			mg.add_child(guns)
			p.add_child(mg)
			var bs: Array = []
			for w: String in ["fists", "pistol", "smg", "shotgun", "rifle"]:
				var b := Button.new()
				b.custom_minimum_size = Vector2(Look.px(56), Look.px(36))
				var i := Look.pic("fist" if w == "fists" else w, 18)
				Look.full(i, 6, 6, 6, 6)
				b.add_child(i)
				bs.append([b, i, w])
				b.pressed.connect(func() -> void:
					Sound.ui("ui-pick")
					_stand_gun = w
					_stand.show_as(g.who, w)
					for x: Array in bs: _paint_gun(x[0], x[1], x[2] == _stand_gun))
				_paint_gun(b, i, w == _stand_gun)
				guns.add_child(b)
			var v := Look.scroll(h, 8)
			var o := Look.row(8)
			v.add_child(o)
			for w: String in HEROES:
				var b := Look.wide(Look.opt(HEROES[w]["alias"], w == g.who)) as Button
				b.pressed.connect(func() -> void:
					ui.choose.emit(w)
					hub())
				o.add_child(b)
			var me := hero()
			v.add_child(Look.gap(1))
			v.add_child(Look.head(me["name"], 32))
			v.add_child(Look.say("%s from %s" % [me["role"], me["home"]], 14.5, Look.MIST, 600))
			v.add_child(Look.say(me["bio"], 13.5, Look.PAPER, 500, true))
			v.add_child(Look.gap(2))
			for r: Array in [[["Health", "150", 0.81, Look.MINT], ["Armour", str(me["armour"]), me["armour"] / 100.0, Look.ICE]], [["Speed", "%d%%" % roundi(me["speed"] * 100), me["speed"] / 1.3, Look.YELLOW], ["Strength", "%d%%" % roundi(me["strength"] * 100), me["strength"] / 1.3, Look.CORAL]]]:
				var q := Look.row(22)
				for x: Array in r: q.add_child(Look.meter(x[0], x[1], x[2], x[3]))
				v.add_child(q)
			v.add_child(Look.gap(8))
		"weapons":
			var v := Look.scroll(body, 0)
			for w: Array in WEAPONS:
				var d: Dictionary = Combat.GUNS[w[0]]
				var h := Look.row(14)
				h.custom_minimum_size.y = Look.px(48)
				var i := Look.pic("fist" if w[0] == "fists" else w[0], 24)
				i.custom_minimum_size.x = Look.px(64)
				h.add_child(i)
				var n := Look.head(w[1], 19)
				n.custom_minimum_size.x = Look.px(190)
				n.size_flags_vertical = Control.SIZE_SHRINK_CENTER
				h.add_child(n)
				var dmg: float = {"fists": 34.0, "bomb": 160.0}.get(w[0], float(d["dmg"]) * float(d.get("pellets", 1)))
				var far: int = {"fists": 3, "pistol": 88, "smg": 78, "shotgun": 52, "rifle": 118, "bomb": 8}[w[0]]
				for x: Array in [["Damage", str(roundi(dmg)), dmg / 120.0, Look.CORAL], ["Range", "%d m" % far, far / 100.0, Look.PAPER]]:
					var q := Look.meter(x[0], x[1], x[2], x[3])
					q.alignment = BoxContainer.ALIGNMENT_CENTER
					h.add_child(q)
				var rate := Look.row(4)
				rate.alignment = BoxContainer.ALIGNMENT_END
				rate.custom_minimum_size.x = Look.px(112)
				if w[0] == "fists": rate.add_child(Look.say("Always ready", 13, Look.MIST))
				else:
					if w[0] == "bomb": rate.add_child(Look.say("%d left" % int(g.guns.get("bomb", 0)), 13, Look.MIST))
					else:
						rate.add_child(Look.head("%.1f" % (1.0 / float(d["gap"])), 21))
						rate.add_child(Look.say("shots/s", 13, Look.MIST))
				for x in rate.get_children(): x.size_flags_vertical = Control.SIZE_SHRINK_CENTER
				h.add_child(rate)
				v.add_child(h)
				v.add_child(Look.rule())
			v.add_child(Look.gap(12))
		"vehicles":
			var v := Look.scroll(body, 0)
			var h := Look.row(8)
			h.custom_minimum_size.y = Look.px(58)
			var pl := Look.say("Paint my vehicle", 14.5, Look.PAPER, 700)
			pl.custom_minimum_size.x = Look.px(136)
			pl.size_flags_vertical = Control.SIZE_SHRINK_CENTER
			h.add_child(pl)
			for p: String in PAINTS:
				var b := Button.new()
				b.custom_minimum_size = Vector2(Look.px(56), Look.px(44))
				b.size_flags_vertical = Control.SIZE_SHRINK_CENTER
				var on: bool = g.paint == p
				for k in ["normal", "hover", "pressed"]: b.add_theme_stylebox_override(k, Look.box(Color(p), 8, 0, 0, Look.YELLOW if on else Color(1, 1, 1, 0.65), 4 if on else 2))
				b.add_theme_stylebox_override("focus", Look.box(Color.TRANSPARENT, 8, 0, 0, Look.YELLOW, 3))
				b.pressed.connect(func() -> void:
					Sound.ui("ui-pick")
					g.repaint(p)
					hub())
				h.add_child(b)
			v.add_child(h)
			v.add_child(Look.rule())
			for f: Array in FLEET:
				var d: Dictionary = Craft.MORE[f[0]] if Craft.MORE.has(f[0]) else Car.KINDS[f[0]]
				var r := Look.row(14)
				r.custom_minimum_size.y = Look.px(50)
				var dot := Panel.new()
				dot.add_theme_stylebox_override("panel", Look.box(Color(f[2]), 3))
				dot.custom_minimum_size = Vector2(Look.px(12), Look.px(32))
				dot.size_flags_vertical = Control.SIZE_SHRINK_CENTER
				r.add_child(dot)
				var n := Look.wide(Look.say(f[1], 15, Look.PAPER, 700))
				n.size_flags_vertical = Control.SIZE_SHRINK_CENTER
				r.add_child(n)
				var kg := Look.say("%s kg" % money(int(d["mass"])).trim_prefix("₵"), 13, Look.MIST)
				kg.size_flags_vertical = Control.SIZE_SHRINK_CENTER
				r.add_child(kg)
				var top: float = pow(float(d["power"]) / (float(d["mass"]) / 1500.0), 1.0 / 3.0) * 3.6 if d.has("power") else {"boat": 79.0, "airplane": 202.0, "ufo": 216.0}[f[0]]
				var k := Look.head("%d km/h" % roundi(top), 22)
				k.custom_minimum_size.x = Look.px(92)
				k.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
				k.size_flags_vertical = Control.SIZE_SHRINK_CENTER
				r.add_child(k)
				v.add_child(r)
				v.add_child(Look.rule())
			v.add_child(Look.gap(12))

func _paint_gun(b: Button, i: TextureRect, on: bool) -> void:
	for k in ["normal", "hover", "pressed"]: b.add_theme_stylebox_override(k, Look.box(Look.PAPER if on else Color(Look.NIGHT, 0.55 if k == "normal" else 0.75), 7))
	b.add_theme_stylebox_override("focus", Look.box(Color.TRANSPARENT, 7, 0, 0, Look.YELLOW, 2))
	i.modulate = Look.INK if on else Look.PAPER

# ---- cities
func _cities(body: Control) -> void:
	body.add_child(Look.gap(8))
	var v := Look.scroll(body, 0)
	var h := Look.row(10)
	v.add_child(h)
	for e: Array in [["station", "Space Station", "Float inside, or walk outside it"], ["moon", "Moon, Tranquility", "Domes, rovers and low gravity"], ["moon", "Moon, Xenon Citadel", "Meet the aliens who live there"]]:
		var s := Look.wide(Look.Sign.new(Look.SPACE, 10, 9)) as Look.Sign
		var c := Look.col(1)
		c.add_child(Look.head(e[1], 19))
		c.add_child(Look.say(e[2], 12, Look.PAPER, 600))
		s.add_child(c)
		var box := Look.wide(MarginContainer.new())
		for k in ["left", "right", "top", "bottom"]: box.add_theme_constant_override("margin_" + k, Look.px(2))
		box.add_child(s)
		box.add_child(_over(func() -> void: ui.travel.emit(e[0], "xenon" if String(e[1]).contains("Xenon") else "")))
		h.add_child(box)
	v.add_child(Look.gap(10))
	var r := Look.row(8)
	v.add_child(r)
	var find := Look.field("City or country")
	find.custom_minimum_size.x = Look.px(200)
	r.add_child(find)
	var sc := ScrollContainer.new()
	sc.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_SHOW_NEVER
	sc.custom_minimum_size.y = Look.px(44)
	r.add_child(Look.wide(sc))
	var fr := Look.row(6)
	sc.add_child(fr)
	var grid := GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", Look.px(16))
	grid.add_theme_constant_override("v_separation", 0)
	v.add_child(Look.gap(6))
	v.add_child(Look.wide(grid))
	var more := Look.button("Show more")
	v.add_child(more)
	v.add_child(Look.gap(12))
	var list: Array = []
	var shown := [0]
	var add := func() -> void:
		var n := 0
		while shown[0] < list.size() and n < 40:
			grid.add_child(_city(list[shown[0]]))
			shown[0] += 1
			n += 1
		more.visible = shown[0] < list.size()
	more.pressed.connect(add)
	var fill := func(l: Array) -> void:
		for c in grid.get_children():
			grid.remove_child(c)
			c.queue_free()
		list.assign(l)
		shown[0] = 0
		add.call()
		if l.is_empty(): grid.add_child(Look.say("Nothing by that name. Try the beginning of it.", 14.5, Look.MIST))
	var parts: Array = []
	for e: Array in [["All", ""], ["Africa", "Africa"], ["Asia", "Asia"], ["Europe", "Europe"], ["North America", "North America"], ["South America", "South America"], ["Oceania", "Oceania"], ["Spaceports", "port"]]:
		var b := Look.opt(e[0], e[1] == _part)
		b.pressed.connect(func() -> void:
			_part = e[1]
			for x: Array in parts: Look.set_opt(x[0], x[1] == _part)
			find.text = ""
			fill.call(_towns(_part)))
		parts.append([b, e[1]])
		fr.add_child(b)
	find.text_changed.connect(func(w: String) -> void:
		fill.call(GameUi.search(w, false, 60) if w.strip_edges().length() > 1 else _towns(_part)))
	fill.call(_towns(_part))

func _towns(part: String) -> Array:
	Earth.load_all()
	if part == "port": return [Earth.by_id["newyork"]]
	var l: Array = Earth.towns.filter(func(t: Earth.Town1) -> bool: return (t.cap or t.great or t.port and t.k > 2) and (part == "" or String(Earth.lands[t.land][2]) == part))
	l.sort_custom(func(p: Earth.Town1, q: Earth.Town1) -> bool: return GameUi.plain(p.name) < GameUi.plain(q.name))
	return l

func _city(t: Variant) -> Control:
	var b := Button.new()
	Look.wide(b)
	b.custom_minimum_size.y = Look.px(59)
	for k in ["normal", "hover", "pressed", "focus"]:
		var s := Look.box(Color(1, 1, 1, 0.07) if k == "hover" else Color.TRANSPARENT, 0)
		s.border_width_bottom = 1
		s.border_color = Look.YELLOW if k == "focus" else Look.LINE
		b.add_theme_stylebox_override(k, s)
	b.mouse_filter = Control.MOUSE_FILTER_PASS
	var c := Look.col(0)
	Look.full(c, 0, 0, 60, 0)
	c.alignment = BoxContainer.ALIGNMENT_CENTER
	var suburb: bool = t.get("of") != null
	c.add_child(Look.head(t.name, 20))
	c.add_child(Look.say((t.of.name + ", " if suburb else "") + Earth.lands[t.land][0], 12.5, Look.MIST))
	b.add_child(c)
	var r := Look.say("Travel", 13.5, Look.PAPER, 700)
	b.add_child(r)
	r.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	r.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	r.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	r.offset_right = -Look.px(4)
	b.pressed.connect(func() -> void:
		Sound.ui("ui-go")
		ui.travel.emit(t.id, ""))
	return b

## An unseen button on top of a sign.
func _over(f: Callable) -> Button:
	var b := Button.new()
	for k in ["normal", "pressed", "hover_pressed"]: b.add_theme_stylebox_override(k, StyleBoxEmpty.new())
	b.add_theme_stylebox_override("hover", Look.box(Color(1, 1, 1, 0.08), 10))
	b.add_theme_stylebox_override("focus", Look.box(Color.TRANSPARENT, 12, 0, 0, Look.YELLOW, 3))
	b.pressed.connect(func() -> void: Sound.ui("ui-go"))
	b.pressed.connect(f)
	return b

# ---- settings
func _put(k: String, v: float) -> void:
	ui.settings[k] = v
	ui.setting.emit(k, v)

func _group(v: Control, t: String) -> void:
	v.add_child(Look.gap(4))
	v.add_child(Look.head(t, 24))
	v.add_child(Look.gap(4))

## One setting: a name, a note, and what you set it with, beside it or below.
func _one(v: Control, t: String, note: String, what: Control, inline := false) -> Label:
	v.add_child(Look.gap(7))
	var c := Look.col(1)
	c.add_child(Look.say(t, 14.5, Look.PAPER, 700))
	var n := Look.say(note, 13, Look.MIST, 500, true)
	if note != "": c.add_child(n)
	if inline:
		var h := Look.row(12)
		h.add_child(Look.wide(c))
		if what: h.add_child(what)
		v.add_child(h)
	else:
		v.add_child(c)
		v.add_child(Look.gap(5))
		v.add_child(what)
	v.add_child(Look.gap(8))
	v.add_child(Look.rule())
	return n

func _choice(key: String, l: Array) -> HBoxContainer:
	var h := Look.row(6)
	var bs: Array = []
	for e: Array in l:
		var b := Look.wide(Look.opt(e[1], is_equal_approx(ui.settings[key], e[0]), e[2] if e.size() > 2 else "")) as Button
		b.size_flags_stretch_ratio = 1
		b.pressed.connect(func() -> void:
			_put(key, e[0])
			for x: Array in bs: Look.set_opt(x[0], x[1] == e[0]))
		bs.append([b, e[0]])
		h.add_child(b)
	return h

static func turn_words(v: float) -> String:
	return ("Turns gently" if v < 0.75 else ("Turns a little less than normal" if v < 0.99 else ("Normal" if v < 1.01 else ("Turns harder than normal" if v < 1.55 else "Turns very hard")))) + ". For cars, bikes, boats and planes"

func _settings(body: Control) -> void:
	_tabs(body, [["controls", "Controls"], ["graphics", "Graphics"], ["sound", "Sound"], ["game", "Game"], ["stats", "My stats"]])
	var v := Look.scroll(body, 0)
	var s := ui.settings
	var pc := func(x: float) -> String: return "%d%%" % roundi(x * 100)
	var on := func(k: String) -> Button: return Look.switch(s[k] > 0, func(o: bool) -> void: _put(k, float(o)))
	match sub["settings"]:
		"controls":
			_group(v, "Driving")
			var n := [null]
			n[0] = _one(v, "Steering sensitivity", turn_words(s["steering"]), Look.slider(s["steering"], 0.5, 2.0, 0.1, pc, func(x: float) -> void:
				n[0].text = turn_words(x)
				_put("steering", x)))
			_one(v, "Steering", "When you drive with touch buttons", _choice("arrows", [[0.0, "Steering wheel"], [1.0, "Arrows"]]))
			_group(v, "Looking and touch")
			_one(v, "Look speed", "How far the view turns when you drag", Look.slider(s["look"], 0.4, 2.0, 0.1, pc, func(x: float) -> void: _put("look", x)))
			_one(v, "Touch button size", "", _choice("size", [[1.0, "Normal"], [1.15, "Large"], [1.3, "Extra large"]]))
			_one(v, "Play with", "", _choice("with", [[0.0, "Automatic"], [1.0, "Touch buttons"], [2.0, "Keyboard and mouse"]]))
			_one(v, "Controller vibration", "You feel shots, crashes and blasts in your hands", on.call("rumble"), true)
			_one(v, "Standard controls", "Puts every setting on this page back", _tap(Look.button("Reset controls"), func() -> void:
				for k: String in ["steering", "arrows", "look", "size", "with", "rumble"]: s[k] = GameUi.START[k]
				_put("steering", 1.0)
				hub()), true)
			_one(v, "Controller", Input.get_joy_name(Input.get_connected_joypads()[0]) if Input.get_connected_joypads().size() else "Connect one by Bluetooth or USB and press any button", null, true)
			v.add_child(Look.gap(10))
			var h := Look.row(26)
			v.add_child(h)
			for k: Array in KEYS:
				var c := Look.wide(Look.col(4)) as VBoxContainer
				c.add_child(Look.head(k[0], 20))
				for r: Array in k[1]:
					var q := Look.row(6)
					q.add_child(Look.wide(Look.say(r[0], 12, Look.MIST)))
					q.add_child(Look.say(r[1], 12, Look.PAPER, 700))
					c.add_child(q)
					c.add_child(Look.rule())
				h.add_child(c)
		"graphics":
			_one(v, "Picture quality", "", _choice("quality", [[0.0, "Fast", "Smoothest, short shadows"], [1.0, "Balanced", "Sharp, with shadows"], [2.0, "High", "Sharpest shadows, longest view"]]))
			_one(v, "Sun shadows", "Buildings, people and cars cast shadows", on.call("shadows"), true)
			_one(v, "Blood", "Off removes blood, and its sound, when someone is hurt", on.call("blood"), true)
			_one(v, "Camera", "", _choice("camera", [[0.0, "Far"], [1.0, "Close"], [2.0, "Bonnet"], [3.0, "Cinematic"]]))
			_one(v, "Field of view", "How much you see at once", Look.slider(s["fov"], 52, 78, 1, func(x: float) -> String: return "%d°" % roundi(x), func(x: float) -> void: _put("fov", x)))
			_one(v, "Frame counter", "Shows how many pictures a second the phone draws", on.call("fps"), true)
		"sound":
			_one(v, "Sound", "Everything: engines, voices, music and buttons", on.call("sound"), true)
			_one(v, "Button sounds", "The clicks when you use menus", on.call("clicks"), true)
			_one(v, "Volume", "", Look.slider(s["volume"], 0, 1, 0.05, pc, func(x: float) -> void: _put("volume", x)))
			_one(v, "Music", "", Look.slider(s["music"], 0, 1, 0.05, pc, func(x: float) -> void: _put("music", x)))
			_one(v, "Car radio", "Plays when you drive", on.call("radio"), true)
			var l: Array = []
			for i in Radio.STATIONS.size(): l.append([float(i), Radio.STATIONS[i][0], Radio.STATIONS[i][1]])
			_one(v, "Station", "", _choice("station", l))
		"game":
			_one(v, "Play without internet", "Everything is on your device. You never need a connection.", null, true)
			_one(v, "Game version", "Version %s" % ProjectSettings.get_setting("application/config/version", "3.0.0"), null, true)
			_one(v, "Credits", "Who made the models, sounds, music and maps", _tap(Look.button("Read"), credits), true)
			_one(v, "Start over", "Erases missions, medals, cash and weapons. Settings stay.", _tap(Look.button("Erase my progress"), func() -> void:
				confirm("Erase your progress?", "All missions, medals, cash and weapons are gone for good.", "Erase", "Keep them", func() -> void: ui.erase.emit())), true)
			_one(v, "Main menu", "Your progress is saved", _tap(Look.button("Leave the game"), func() -> void: ui.to_title.emit()), true)
		"stats":
			var grid := GridContainer.new()
			grid.columns = 2
			grid.add_theme_constant_override("h_separation", Look.px(24))
			grid.add_theme_constant_override("v_separation", 0)
			v.add_child(Look.wide(grid))
			var md := {"Gold": 0, "Silver": 0, "Bronze": 0}
			for k: String in g.done: md[g.done[k]] = md.get(g.done[k], 0) + 1
			for r: Array in [["Cash", money(g.cash)], ["Rank", g.rank()], ["Reputation", str(g.rep)], ["Missions passed", "%d of %d" % [g.done.size(), Missions.ALL.size()]], ["Medals", "%d gold, %d silver, %d bronze" % [md["Gold"], md["Silver"], md["Bronze"]]], ["Takedowns", str(g.takedowns)], ["Postcards found", "%d of 12" % g.cards.size()], ["Playing as", hero()["name"]], ["Sights seen", str(g.sights.size())], ["Small jobs done", str(g.jobs)], ["Where you are", g.where_words()], ["Pet", g.pet.capitalize() if g.pet != "" else "None yet"]]:
				var c := Look.wide(Look.col(0)) as VBoxContainer
				var h := Look.row(8)
				h.custom_minimum_size.y = Look.px(40)
				var a := Look.wide(Look.say(r[0], 14.5, Look.MIST))
				var b := Look.head(r[1], 19)
				a.size_flags_vertical = Control.SIZE_SHRINK_CENTER
				b.size_flags_vertical = Control.SIZE_SHRINK_CENTER
				h.add_child(a)
				h.add_child(b)
				c.add_child(h)
				c.add_child(Look.rule())
				grid.add_child(c)
	v.add_child(Look.gap(14))

func credits() -> void:
	var m := _fresh()
	var v := Look.col(6)
	Look.full(v, 24, 12, 24, 10)
	v.offset_left = maxf(Look.px(24), _side())
	m.add_child(v)
	var h := Look.row(12)
	h.add_child(_tap(Look.button("Back", "", "back"), func() -> void: hub("settings", "game")))
	h.add_child(Look.head("Credits", 34))
	v.add_child(h)
	Look.scroll(v, 0).add_child(Look.say(FileAccess.get_file_as_string("res://CREDITS.txt"), 13, Look.PAPER, 500, true))

## Asks once more, over whatever page is open.
func confirm(t: String, note: String, yes: String, no: String, f: Callable) -> void:
	var d := Look.fill(Color(Look.NIGHT, 0.72))
	d.mouse_filter = Control.MOUSE_FILTER_STOP
	ui._menu.add_child(d)
	var cc := CenterContainer.new()
	cc.set_anchors_preset(Control.PRESET_FULL_RECT)
	d.add_child(cc)
	var p := Look.plate(22, 18, Look.PANEL, 12)
	p.custom_minimum_size.x = Look.px(400)
	cc.add_child(p)
	var v := Look.col(8)
	p.add_child(v)
	v.add_child(Look.head(t, 30))
	v.add_child(Look.say(note, 14.5, Look.PAPER, 500, true))
	v.add_child(Look.gap(4))
	var h := Look.row(10)
	v.add_child(h)
	h.add_child(Look.wide(_tap(Look.button(yes, "main"), func() -> void:
		d.queue_free()
		f.call())))
	var n := Look.wide(_tap(Look.button(no), func() -> void: d.queue_free())) as Button
	h.add_child(n)
	n.grab_focus.call_deferred()

# ------------------------------------------------------------ pause
func pause() -> void:
	from_pause = true
	ui.show_hud(false)
	var m := _fresh(false)
	var d := Look.fill(Color(Look.NIGHT, 0.45))
	d.mouse_filter = Control.MOUSE_FILTER_STOP
	m.add_child(d)
	var nav := ColorRect.new()
	nav.color = Look.NIGHT
	m.add_child(nav)
	nav.set_anchors_and_offsets_preset(Control.PRESET_LEFT_WIDE)
	var wide := maxf(Look.px(20), _side()) + Look.px(250)
	nav.offset_right = wide
	var job: bool = g.mission >= 0
	var l: Array = [["Resume", func() -> void: ui.resume.emit()], ["Map", func() -> void: ui.open_map.emit()]]
	if not Town.wild and not job: l.append(["Book a flight", func() -> void: ui.plan_flight.emit()])
	l.append_array([["Missions", func() -> void: hub("missions")], ["Character and gear", func() -> void: hub("character")], ["Cities", func() -> void: hub("cities")], ["Settings", func() -> void: hub("settings")]])
	if job:
		l.append(["Try this part again", func() -> void: ui.retry.emit()])
		l.append(["Leave the mission", func() -> void: confirm("Leave the mission?", "You go to the nearest city and this mission starts again from the beginning next time.", "Leave", "Keep playing", func() -> void: ui.roam.emit())])
	else: l.append(["Go to the docking hub" if Town.id == "station" else "Go to the nearest city", func() -> void: ui.nearest.emit()])
	var v := Look.col(1)
	nav.add_child(v)
	Look.full(v, 0, 4, 18, 4)
	v.offset_left = maxf(Look.px(20), _side())
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	var t := MarginContainer.new()
	t.add_theme_constant_override("margin_left", Look.px(12))
	t.add_child(Look.head("Paused", 30))
	v.add_child(t)
	v.add_child(Look.gap(1))
	var first: Button
	for e: Array in l:
		var b := _menu_row(e[0], 23, 32, e[1])
		v.add_child(b)
		if first == null: first = b
	first.grab_focus.call_deferred()
	# the right side: where you are, what you are doing, how you are
	var r := Look.col(9)
	m.add_child(r)
	Look.full(r, 0, 12, 0, 12)
	r.offset_left = wide + Look.px(14)
	r.offset_right = -maxf(Look.px(14), _side())
	var top := Look.row(8)
	r.add_child(top)
	var c := Look.wide(Look.col(1)) as VBoxContainer
	c.add_child(_shadow(Look.head(g.where_words(false), 25)))
	c.add_child(_shadow(Look.say(g.now_words(), 13.5, Look.PAPER, 600)))
	top.add_child(c)
	var q := Look.col(2)
	q.add_child(_shadow(Look.head(money(g.cash), 31, Look.MINT)))
	if g.police.stars > 0:
		var st := StarRow.new()
		st.n = g.police.stars
		st.size_flags_horizontal = Control.SIZE_SHRINK_END
		q.add_child(st)
	top.add_child(q)
	var sp := Control.new()
	sp.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sp.mouse_filter = Control.MOUSE_FILTER_IGNORE
	r.add_child(sp)
	var i: int = g.mission if job else g.next_mission()
	var mm: Dictionary = g.job if job else (Missions.ALL[i] if i >= 0 else {"title": "Story complete", "steps": []})
	var s := Look.Sign.new(Look.SPACE if Town.wild else Look.GREEN, 9, 9)
	r.add_child(s)
	var sv := Look.col(8)
	s.add_child(sv)
	var sh := Look.row(10)
	sv.add_child(sh)
	if i >= 0 and i < Missions.ALL.size(): sh.add_child(Look.shield(str(i + 1), 36))
	var sc := Look.wide(Look.col(1)) as VBoxContainer
	sc.add_child(Look.head(mm["title"], 24))
	sc.add_child(Look.say(g.now().get("sign", "") if job else ("Next mission, in %s" % mm["where"] if i >= 0 else "Play any mission again from the Missions page"), 13.5, Look.PAPER, 700, true))
	sh.add_child(sc)
	if ui.far >= 0:
		var a := SignArrow.new()
		a.big = 24
		a.angle = ui._arrow.angle
		sh.add_child(a)
		var dl := Look.head(GameUi.metres(ui.far), 21)
		dl.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		sh.add_child(dl)
	if job:
		var bars := Look.row(3)
		for k in mm["steps"].size():
			var x := ColorRect.new()
			x.color = Color(1, 1, 1, 1.0 if k < g.step else 0.3)
			x.custom_minimum_size.y = Look.px(5)
			bars.add_child(Look.wide(x))
		sv.add_child(bars)
	var p := Look.plate(12, 10, Color(Look.NIGHT, 0.95))
	r.add_child(p)
	var pv := Look.col(7)
	p.add_child(pv)
	var ph := Look.row(8)
	ph.add_child(Look.wide(Look.head(hero()["name"], 20)))
	var rk := Look.say("%s, %d takedowns" % [g.rank(), g.takedowns], 12, Look.MIST)
	rk.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	ph.add_child(rk)
	pv.add_child(ph)
	var pm := Look.row(12)
	for x: Array in [["Health", str(ceili(g.hp * 1.5)), g.hp / 100.0, Look.MINT], ["Armour", str(ceili(g.armour)), g.armour / 100.0, Look.ICE], ["Stamina", str(ceili(g.breath)), g.breath / 100.0, Look.YELLOW]]: pm.add_child(Look.meter(x[0], x[1], x[2], x[3]))
	pv.add_child(pm)

func _shadow(l: Label) -> Label:
	l.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.65))
	l.add_theme_constant_override("shadow_offset_x", 0)
	l.add_theme_constant_override("shadow_offset_y", Look.px(1))
	l.add_theme_constant_override("shadow_outline_size", Look.px(3))
	return l

# ------------------------------------------------------------ the end of a mission
func _centre(shade := 0.55, c := Look.NIGHT) -> CenterContainer:
	ui.show_hud(false)
	var m := _fresh(false)
	var d := Look.fill(Color(c, shade))
	d.mouse_filter = Control.MOUSE_FILTER_STOP
	m.add_child(d)
	var cc := CenterContainer.new()
	cc.set_anchors_preset(Control.PRESET_FULL_RECT)
	d.add_child(cc)
	return cc

func passed(medal: String, rows: Array, this: int, next: int) -> void:
	var m: Dictionary = Missions.ALL[this]
	var s := Look.Sign.new(Look.SPACE if m["place"] in Places.SPACE else Look.GREEN, 18, 16)
	s.custom_minimum_size.x = Look.px(600)
	_centre().add_child(s)
	var v := Look.col(9)
	s.add_child(v)
	var h := Look.row(14)
	v.add_child(h)
	var c := Look.wide(Look.col(6)) as VBoxContainer
	c.add_child(Look.head("Mission passed", 44))
	var t := Look.row(9)
	t.add_child(Look.shield(str(this + 1), 30))
	var tl := Look.say(m["title"], 17, Look.PAPER, 700)
	tl.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	t.add_child(tl)
	c.add_child(t)
	h.add_child(c)
	var mc := Look.col(1)
	mc.add_child(Look.pic(medal.to_lower(), 64))
	var ml := Look.say(medal, 14, Look.PAPER, 800)
	ml.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	mc.add_child(ml)
	h.add_child(mc)
	v.add_child(Look.rule(Color(1, 1, 1, 0.35)))
	var g2 := GridContainer.new()
	g2.columns = 2
	g2.add_theme_constant_override("h_separation", Look.px(28))
	g2.add_theme_constant_override("v_separation", Look.px(5))
	v.add_child(g2)
	for r: Array in rows:
		var q := Look.wide(Look.row(8))
		var a := Look.wide(Look.say(r[0], 14, Look.PAPER, 600))
		a.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		q.add_child(a)
		q.add_child(Look.head(r[1], 21))
		g2.add_child(q)
	v.add_child(Look.gap(3))
	var f := Look.row(9)
	v.add_child(f)
	f.add_child(_tap(Look.button("Play again", "", "refresh"), func() -> void: ui.play.emit(this, 0)))
	var look := Look.wide(_tap(Look.button("Look around", "white" if next >= 0 else "main"), func() -> void: ui.resume.emit()))
	f.add_child(look)
	if next >= 0:
		var b := Look.button("Next: %s" % Missions.ALL[next]["title"], "main", "next")
		b.icon_alignment = HORIZONTAL_ALIGNMENT_RIGHT
		b.clip_text = true
		b.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
		Look.wide(b)
		b.size_flags_stretch_ratio = 2.0
		f.add_child(_tap(b, func() -> void: ui.play.emit(next, 0)))
		b.grab_focus.call_deferred()

func failed(word: String, why: String) -> void:
	var s := Look.Sign.new(Look.LOST, 20, 18)
	s.custom_minimum_size.x = Look.px(520)
	_centre(0.6, Color("2a0b07")).add_child(s)
	var v := Look.col(8)
	s.add_child(v)
	v.add_child(Look.head(word, 48))
	v.add_child(Look.say(why, 16, Look.PAPER, 700, true))
	v.add_child(Look.say("Try this part again for free, or leave and do it another time.", 14, Look.PAPER, 500, true))
	v.add_child(Look.gap(4))
	var h := Look.row(9)
	v.add_child(h)
	var b := Look.wide(_tap(Look.button("Try again", "white", "refresh"), func() -> void: ui.retry.emit()))
	h.add_child(b)
	h.add_child(Look.wide(_tap(Look.button("Leave the mission", "plain"), func() -> void: ui.roam.emit())))
	b.grab_focus.call_deferred()

# ------------------------------------------------------------ the story
var _told: Array = []

## People talk to you one after another: black bars, a face, a name in yellow. Calls `after` at the end.
func scene(place: String, opening: String, lines: Array, after: Callable) -> void:
	ui.show_hud(false)
	var m := _fresh(false)
	for k in 2:
		var b := ColorRect.new()
		b.color = Color.BLACK
		b.mouse_filter = Control.MOUSE_FILTER_IGNORE
		m.add_child(b)
		b.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE if k == 0 else Control.PRESET_BOTTOM_WIDE)
		if k == 0: b.offset_bottom = Look.px(34)
		else: b.offset_top = -Look.px(24)
	var grad := TextureRect.new()
	var gt := GradientTexture2D.new()
	gt.fill_to = Vector2(0, 1)
	gt.gradient = Gradient.new()
	gt.gradient.colors = PackedColorArray([Color(Look.NIGHT, 0), Color(Look.NIGHT, 0.95)])
	gt.gradient.offsets = PackedFloat32Array([0, 0.62])
	grad.texture = gt
	m.add_child(grad)
	grad.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	grad.offset_top = -Look.px(210)
	var whole := _over(func() -> void: pass)
	for k in ["hover", "focus"]: whole.add_theme_stylebox_override(k, StyleBoxEmpty.new())
	for c in whole.pressed.get_connections(): whole.pressed.disconnect(c["callable"])
	m.add_child(whole)
	whole.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	whole.text = "Tap to go on"
	for k in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]: whole.add_theme_color_override(k, Color.TRANSPARENT)
	var h := Look.row(16)
	m.add_child(h)
	h.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	h.offset_left = maxf(Look.px(34), _side())
	h.offset_right = -maxf(Look.px(34), _side())
	h.offset_top = -Look.px(148)
	h.offset_bottom = -Look.px(30)
	var face := TextureRect.new()
	face.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	face.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	face.custom_minimum_size = Vector2(Look.px(104), Look.px(104))
	face.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	h.add_child(face)
	var v := Look.wide(Look.col(4)) as VBoxContainer
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	h.add_child(v)
	var nh := Look.row(10)
	var n := Look.head("", 25, Look.YELLOW)
	var j := Look.say("", 13, Look.MIST)
	j.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	nh.add_child(n)
	nh.add_child(j)
	v.add_child(nh)
	var t := Look.say("", 18, Look.PAPER, 600, true)
	v.add_child(t)
	var hint := Look.say("Tap to go on", 12, Look.MIST, 600)
	m.add_child(hint)
	hint.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_RIGHT)
	hint.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	hint.grow_vertical = Control.GROW_DIRECTION_BEGIN
	hint.offset_right = -maxf(Look.px(20), _side())
	hint.offset_bottom = -Look.px(4)
	var skip := Look.button("Skip the story", "", "skip")
	skip.icon_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	m.add_child(skip)
	skip.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	skip.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	skip.offset_right = -maxf(Look.px(14), _side())
	skip.offset_top = Look.px(44)
	var at := [-1]
	_told = lines
	var over := [false]
	var end := func() -> void:
		if over[0]: return
		over[0] = true
		after.call()
	var go := func() -> void:
		at[0] += 1
		if at[0] >= lines.size():
			end.call()
			return
		var l: Array = lines[at[0]]
		n.text = l[0]
		j.text = Cast.job(l[0])
		nh.visible = l[0] != ""
		t.text = l[1]
		t.add_theme_font_size_override("font_size", Look.px(18 if String(l[1]).length() < 150 else 16))
		face.visible = Cast.face(l[0]) != null
		if face.visible: face.texture = Cast.face(l[0])
	if opening != "": lines = [["", opening]] + lines
	whole.pressed.connect(func() -> void:
		Sound.ui("ui-tap")
		go.call())
	skip.pressed.connect(end)
	if place != "":
		var p := _shadow(Look.head(place, 34))
		m.add_child(p)
		p.position = Vector2(maxf(Look.px(20), _side()), Look.px(44))
	go.call()
	whole.grab_focus.call_deferred()

## What has to be done, and why. Nothing begins before you say so.
func plan(i: int, after: Callable) -> void:
	var m: Dictionary = Missions.ALL[i] if i < Missions.ALL.size() else g.job
	var s := Look.Sign.new(Look.SPACE if m["place"] in Places.SPACE else Look.GREEN, 16, 13)
	s.custom_minimum_size = Vector2(Look.px(610), Look.px(306))
	_centre(0.5).add_child(s)
	var v := Look.col(7)
	s.add_child(v)
	var h := Look.row(11)
	h.add_child(Look.shield(str(i + 1), 40))
	var c := Look.wide(Look.col(0)) as VBoxContainer
	c.add_child(Look.head("What has to be done", 29))
	c.add_child(Look.say("%s, %s" % [m["title"], m["where"]], 13.5, Look.PAPER, 700))
	h.add_child(c)
	v.add_child(h)
	v.add_child(Look.rule(Color(1, 1, 1, 0.35)))
	var b := Look.scroll(v, 7)
	for k in m["steps"].size():
		var r := Look.row(11)
		var n := Look.head(str(k + 1), 22)
		n.custom_minimum_size.x = Look.px(20)
		n.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
		r.add_child(n)
		var w := Look.wide(Look.col(0)) as VBoxContainer
		w.add_child(Look.say(m["steps"][k]["sign"], 15, Look.PAPER, 800, true))
		if m["steps"][k].get("why", "") != "": w.add_child(Look.say(m["steps"][k]["why"], 13.5, Color(1, 1, 1, 0.88), 500, true))
		r.add_child(w)
		b.add_child(r)
	var f := Look.row(10)
	var p := Look.wide(Look.head("Pay " + money(m["pay"]), 25))
	p.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	f.add_child(p)
	var go := Look.button("Start", "main", "play")
	go.custom_minimum_size.x = Look.px(150)
	f.add_child(_tap(go, after))
	v.add_child(f)
	go.grab_focus.call_deferred()

# ------------------------------------------------------------ desks
## A sheet with rows to choose from: [name, note, right side, what happens, can it be had]
func sheet(t: String, note: String, rows: Array, leave_words: String, space := false) -> void:
	var p := Look.plate(18, 14, Look.NIGHT, 12)
	p.custom_minimum_size = Vector2(Look.px(560), Look.px(316))
	_centre().add_child(p)
	var v := Look.col(6)
	p.add_child(v)
	var h := Look.row(10)
	h.add_child(Look.wide(Look.head(t, 32)))
	var c := Look.head(money(g.cash), 26, Look.MINT)
	c.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	h.add_child(c)
	h.add_child(_tap(Look.button(leave_words, "", "close"), func() -> void: ui.resume.emit()))
	v.add_child(h)
	if note != "": v.add_child(Look.say(note, 13.5, Look.MIST, 500, true))
	v.add_child(Look.rule())
	var b := Look.scroll(v, 0)
	for r: Array in rows:
		var q := Look.row(12)
		q.custom_minimum_size.y = Look.px(56)
		var w := Look.wide(Look.col(1)) as VBoxContainer
		w.alignment = BoxContainer.ALIGNMENT_CENTER
		w.add_child(Look.head(r[0], 21))
		w.add_child(Look.say(r[1], 13, Look.MIST, 500, true))
		q.add_child(w)
		var x := Look.button(r[2], "space" if space else "white")
		x.disabled = not r[4]
		x.custom_minimum_size.x = Look.px(104)
		x.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		q.add_child(_tap(x, r[3]))
		b.add_child(q)
		b.add_child(Look.rule())

## Every flight from here, on a black and yellow board.
func departures(from: String) -> void:
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", Look.box(Look.INK, 12))
	p.custom_minimum_size = Vector2(minf(ui._menu.size.x - Look.px(24), Look.px(860)), ui._menu.size.y - Look.px(16))
	_centre().add_child(p)
	var v := Look.col(0)
	p.add_child(v)
	var hp := PanelContainer.new()
	hp.add_theme_stylebox_override("panel", Look.box(Look.YELLOW, 10, 16, 6))
	v.add_child(hp)
	var h := Look.row(12)
	hp.add_child(h)
	h.add_child(Look.pic("plane", 28, Look.INK))
	var c := Look.wide(Look.col(-2)) as VBoxContainer
	c.add_child(Look.head("Departures", 29, Look.INK))
	c.add_child(Look.say("%s Airport" % Places.label(from), 13, Look.INK, 700))
	h.add_child(c)
	var m := Look.head(money(g.cash), 26, Look.INK)
	m.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	h.add_child(m)
	if Town.spots.has("runway") and g.mission < 0 and not g.in_car: h.add_child(_tap(Look.button("Fly it yourself", "", "plane"), func() -> void: g._fly_liner()))
	var x := Look.button("", "yellow", "close")
	h.add_child(_tap(x, func() -> void: ui.resume.emit()))
	var mg := MarginContainer.new()
	mg.size_flags_vertical = Control.SIZE_EXPAND_FILL
	for k in ["left", "right"]: mg.add_theme_constant_override("margin_" + k, Look.px(16))
	mg.add_theme_constant_override("margin_top", Look.px(9))
	v.add_child(mg)
	var body := Look.col(5)
	mg.add_child(body)
	var fr := Look.row(6)
	body.add_child(fr)
	var find := Look.field("Where to? City or country")
	find.custom_minimum_size.x = Look.px(230)
	fr.add_child(find)
	var sc := ScrollContainer.new()
	sc.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_SHOW_NEVER
	fr.add_child(Look.wide(sc))
	var pr := Look.row(5)
	sc.add_child(pr)
	var list := Look.scroll(body, 0)
	var fill := func(ids: Array) -> void:
		for k in list.get_children():
			list.remove_child(k)
			k.queue_free()
		(list.get_parent() as ScrollContainer).scroll_vertical = 0
		for id: String in ids.slice(0, 80):
			if id != from: list.add_child(_flight_row(from, id))
		if ids.is_empty(): list.add_child(Look.say("No airport by that name.", 15, Look.YELLOW))
	var some := func(part: String) -> Array:
		if part == "": return Places.ORDER
		var l: Array = Earth.towns.filter(func(t: Earth.Town1) -> bool: return t.port and (t.cap or t.great or t.k > 3) and String(Earth.lands[t.land][2]) == part)
		l.sort_custom(func(a: Earth.Town1, b: Earth.Town1) -> bool: return GameUi.plain(a.name) < GameUi.plain(b.name))
		return l.map(func(t: Earth.Town1) -> String: return t.id)
	var tabs: Array = []
	for e: Array in [["Top", ""], ["Africa", "Africa"], ["Asia", "Asia"], ["Europe", "Europe"], ["North America", "North America"], ["South America", "South America"], ["Oceania", "Oceania"]]:
		var b := Look.opt(e[0], e[1] == "")
		tabs.append([b, e[1]])
		b.pressed.connect(func() -> void:
			for q: Array in tabs: Look.set_opt(q[0], q[1] == e[1])
			fill.call(some.call(e[1])))
		pr.add_child(b)
	find.text_changed.connect(func(w: String) -> void:
		fill.call(GameUi.search(w, true, 30).map(func(t: Variant) -> String: return t.id) if w.strip_edges().length() > 1 else some.call("")))
	fill.call(some.call(""))

func _flight_row(from: String, id: String) -> Button:
	var km := Places.distance(from, id)
	var pay := Places.price(from, id)
	var b := Button.new()
	b.mouse_filter = Control.MOUSE_FILTER_PASS
	b.custom_minimum_size.y = Look.px(47)
	b.disabled = g.cash < pay
	for k in ["normal", "hover", "pressed", "focus", "disabled"]:
		var s := Look.box(Look.YELLOW if k in ["hover", "pressed"] else Color.TRANSPARENT, 0)
		s.border_width_bottom = 1
		s.border_color = Color(Look.YELLOW, 0.9 if k == "focus" else 0.25)
		b.add_theme_stylebox_override(k, s)
	var h := Look.row(10)
	Look.full(h, 4, 0, 4, 0)
	b.add_child(h)
	var name := Look.wide(Look.head(Places.label(id), 21, Look.YELLOW)) as Label
	name.size_flags_stretch_ratio = 1.3
	name.clip_text = true
	name.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	h.add_child(name)
	var land := Look.wide(Look.say(Places.about(id)["country"], 13, Color(Look.YELLOW, 0.8))) as Label
	land.clip_text = true
	h.add_child(land)
	for e: Array in [["%s km" % money(int(km)).trim_prefix("₵"), 82], ["%.1f h" % (km / 820.0 + 0.5), 52]]:
		var l := Look.say(e[0], 13, Color(Look.YELLOW, 0.8))
		l.custom_minimum_size.x = Look.px(e[1])
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
		h.add_child(l)
	var p := Look.head("Book for %s" % money(pay), 20, Look.YELLOW)
	p.custom_minimum_size.x = Look.px(128)
	p.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	h.add_child(p)
	if b.disabled: h.modulate.a = 0.45
	for l in h.get_children(): l.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	b.mouse_entered.connect(func() -> void: if not b.disabled: for l in h.get_children(): l.add_theme_color_override("font_color", Look.INK))
	b.mouse_exited.connect(func() -> void: for l in h.get_children(): l.add_theme_color_override("font_color", Look.YELLOW))
	b.set_meta("say", "Fly to " + Places.label(id))
	b.pressed.connect(func() -> void: ui.book.emit(id))
	return b

# ------------------------------------------------------------ lessons
func lesson_done(t: String) -> void:
	sheet("Lesson finished", "You finished \"%s\"." % t, LESSONS.map(func(e: Array) -> Array: return [e[1], e[2], "Start lesson", func() -> void: ui.lesson.emit(e[0]), true]), "Look around")
