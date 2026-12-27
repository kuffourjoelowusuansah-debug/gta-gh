class_name Sharp
extends RefCounted
## Phones have far more points on their screens than the eye can use. When the graphics chip can't keep up, the world is drawn
## with a few less, never fewer than two a unit as in the web game. Buttons and writing always stay at full sharpness.
## If it doesn't help, because something else is slow, the full picture comes straight back.
const STEP := 0.1
var least := 1.0             # the lowest allowed on this screen
var scale := 1.0
var _sum := 0.0
var _n := 0
var _calm := 0.0
var _before := 0.0           # how long a frame took ahead of the last step down
var _tries := 0

func _init(height: float, units: float) -> void:
	least = clampf(units * 2.0 / maxf(height, 1), 0.72, 1.0)

## Takes the length of one frame while playing; gives the new scale when it changes, or 0.
func frame(dt: float) -> float:
	if dt > 0.25: return 0.0            # a pause, not a slow picture
	_sum += dt
	_n += 1
	if _sum < 2.5: return 0.0
	var each := _sum / _n
	_sum = 0
	_n = 0
	if _before > 0:
		var better := each < _before * 0.94
		_before = 0
		if not better:
			_tries += 1
			scale = minf(1.0, scale + STEP)
			return scale
	if each > 1.0 / 48 and scale > least + 0.01 and _tries < 2:
		_before = each
		_calm = 0
		scale = maxf(least, scale - STEP)
		return scale
	_calm = _calm + 2.5 if each < 1.0 / 57 else 0.0
	if _calm > 40 and scale < 1.0:
		_calm = 0
		scale = minf(1.0, scale + STEP)
		return scale
	return 0.0
