class_name Radio
## The car radio: five stations, as in the web game.

const STATIONS := [["Coast Road", "Jazz fusion", "coast"], ["Night Shift", "Synthwave", "night"], ["Back Street", "Hip hop", "street"], ["Beach House", "House", "beach"], ["Sunshine", "Reggae and funk", "sun"]]

static func song(station: int) -> String: return "%s-%d" % [STATIONS[clampi(station, 0, STATIONS.size() - 1)][2], 1 + randi() % 3]
