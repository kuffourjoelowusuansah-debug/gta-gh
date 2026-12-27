"""Turns the hundred missions of the web game (webm.json, written out by its own code) into the ones of this game.
Places are named instead of numbered, because the two worlds do not share coordinates.
use: python3 -I missions.py <webm.json> <world.json> <missions.json>"""
import json, sys, math
W = json.load(open(sys.argv[1])); T = json.load(open(sys.argv[2]))['towns']
ids = {t[0]: t for t in T}
ACTS = ["", "The Wrong Passenger", "Sand and Thunder", "Rising Sun", "The Old World Burns", "New World", "Beyond the Sky", "Legend Jobs"]
WHO = {"me": "Kwame", "kojo": "Kojo", "esi": "Auntie Esi", "owusu": "Dr. Owusu", "maya": "Maya", "crane": "Viktor Crane", "radio": "Police radio"}
PLACE = {"giza": "cairo", "new-york": "newyork", "cape-canaveral": "newyork", "iss": "station", "moon-tranquility": "moon", "moon-xenon": "moon",
         "moon-tycho-spaceport": "moon", "marrakech": "marrakesh", "ho-chi-minh": "ho-chi-minh-city"}
KIND = {"cheetah": "sports", "banshee": "sports"}
PEAK = {7: (25.86, -17.93), 10: (86.92, 27.99), 11: (110.44, -7.54), 17: (7.66, 45.98), 20: (-112.1, 36.1)}
NAMED = {"Mount Kilimanjaro": (37.35, -3.07), "Mount Etna": (14.99, 37.75), "Mount Fuji": (138.73, 35.36), "Kilauea": (-155.29, 19.42), "Aconcagua": (-70.01, -32.65),
         "Popocatépetl": (-98.62, 19.02), "Denali": (-151.0, 63.07), "Cotopaxi": (-78.44, -0.68), "K2": (76.51, 35.88), "Nyiragongo": (29.25, -1.52), "Mont Blanc": (6.87, 45.83), "Vesuvius": (14.43, 40.82)}
NAMES = ["Rosa", "Anton", "Silas", "Haruka", "Mateo"]

def by(p, least=0):
    x, z = p[0] * 3000, -p[1] * 3000
    return min((t for t in T if t[6] >= least), key=lambda t: math.hypot(t[3] - x, t[4] - z))[0]

def talk(l): return [[WHO.get(a, a), b] for a, b in l]
def kind(v): return KIND.get(v, v)

def step(n, i, s, m):
    k, hunt, rocks = s["kind"], s.get("hunters"), s.get("barrage")
    air = s.get("vehicle") == "aircraft" or s.get("mount", {}).get("vehicle") in ("airplane", "jetliner") or s.get("vehicle") in ("airplane",)
    o = {"sign": s["label"]}
    if s.get("timeLimit"): o["time"] = round(s["timeLimit"] * 1.25); o["late"] = "Time ran out."
    if rocks: o["rocks"] = {"meteors": 1.5, "lava": 1.5, "missiles": 1.9}[rocks]; o["rock"] = rocks; o["health"] = True
    if hunt and k not in ("fight",): o["hunt"] = {"kind": kind(hunt["vehicle"]), "n": hunt["count"], "of": hunt["total"]}; o["health"] = True
    if s.get("hour") is not None: o["hour"] = s["hour"]
    if s.get("weather"): o["weather"] = s["weather"]
    p = PEAK.get(n) or NAMED.get(m["locationName"].split(",")[0])
    if k == "steal":
        o |= {"do": "enter", "kind": kind(s["vehicle"])}
        if s.get("wanted"): o["then_stars"] = min(3, s["wanted"])
        if s.get("color"): o["paint"] = "%06x" % s["color"]
    elif k == "goto":
        if s.get("landed"): o |= {"do": "land", "at": "runway"}
        elif s["vehicle"] == "rocket": o |= {"do": "reach", "at": "launch", "r": 3.0, "foot": True}
        elif s["vehicle"] == "marked": o |= {"do": "drive", "at": "corner %d 260 620" % (n * 2 + i)}
        else: o |= {"do": "reach", "at": "corner %d 180 420" % (n + i), "r": 8.0}
    elif k == "destroy":
        o |= {"do": "blow", "kind": kind(s["vehicle"]), "what": s["what"], "n": len(s["targets"])}
        if s.get("path"): o["way"] = "9"
        if s["vehicle"] == "ship": o["way"] = "water 8"
    elif k == "lose-wanted": o |= {"do": "lose", "stars": min(4, s["stars"])}
    elif k == "fight": o |= {"do": "clear", "hunt": {"kind": kind(hunt["vehicle"]), "n": hunt["count"], "of": hunt["total"]}, "health": True}
    elif k == "defend": o |= {"do": "waves", "waves": s["waves"], "n": s["count"], "at": "here"}
    elif k == "eliminate": o |= {"do": "waves", "waves": 1, "n": s["count"], "at": "corner %d 90 260" % (n + 3), "wait": True}
    elif k == "survive": o |= {"do": "last", "secs": s["seconds"]}
    elif k == "race":
        v = kind(s["vehicle"])
        o |= {"do": "race", "rivals": [[kind(s["rivalVehicle"]), NAMES[j]] for j in range(min(4, s["rivals"]))]}
        o["way"] = {"boat": "water 12", "airplane": "air", "ufo": "moon"}.get(v, str(min(22, 6 + 5 * s["laps"])))
    elif k == "chase": o |= {"do": "chase", "car": kind(s["vehicle"]), "way": "9", "bar": "Their car", "away": "They got away.", "gap": 30}
    elif k == "tail": o |= {"do": "tail", "car": kind(s["vehicle"]), "way": "7"}
    elif k == "escort": o |= {"do": "escort", "car": "trotro", "way": "7", "ambush": [2, 5], "gang": [["pistol", 70], ["smg", 70], ["fists", 90]], "bar": "The minibus", "lost": "The minibus is gone, and everybody in it."}
    elif k == "collect":
        c = len(s["points"])
        if s["item"] == "ring": o |= {"do": "gates", "way": "air", "n": c, "r": 26.0}
        else:
            o |= {"do": "fix", "touch": True, "word": {"bomb": "Bombs", "person": "People", "beacon": "Beacons", "crate": "Crates"}[s["item"]], "thing": s["item"],
                  "way": ["corner %d 110 %d" % (j * 2 + n, 420) for j in range(c)]}
            if p: o["way"] = ["slope %d" % j for j in range(c)]
    elif k == "space": o |= {"do": "rocket", "to": {"iss": "station", "moon": "moon", "earth": "newyork"}[s["realm"]]}
    if s.get("boss"): o["boss"] = s["boss"]
    if p: o["peak"] = p
    return o

# what the general rules cannot know: [mission][step] changes
FIX = {
 1: {0: {}, 1: {"do": "pickup", "at": "corner 2 90 220", "time": None}, 2: {"at": "corner 5 200 420"}, 3: {"at": "road airport", "drop": True}},
 2: {0: {"at_start": {"at": "home", "kind": "superbike"}}},
 3: {0: {"at": "corner 4 60 260"}, 1: {}, 3: {"at_start": {"kind": "boat", "in": True}, "sea": True}},
 6: {0: {"at": "road The Pyramids", "r": 12.0}, 1: {"at": "camp", "at_start": {"at": "road The Pyramids", "kind": "sports"}}, 2: {"at": "home", "at_start": {"at": "The Pyramids", "in": True, "kind": "cruiser"}}},
 14: {1: {"at": "corner 14 180 420"}, 2: {}},
 15: {0: {"at": "corner 2 60 220"}},
 16: {1: {"at": "road Eiffel Tower"}},
 17: {1: {"car": "airplane", "bar": "Crane's jet", "gap": 170, "way": "air"}},
 18: {1: {"at": "road Big Ben"}},
 19: {0: {"at_start": {"kind": "airplane", "sky": [-300, 260, 900]}}, 1: {"at_start": {"kind": "airplane", "sky": [655, 120, -900]}}, 2: {"at": "road Statue of Liberty", "r": 14.0, "at_start": {"at": "airport", "in": True}}},
 21: {0: {"at_start": {"kind": "boat", "in": True}, "sea": True}, 1: {"dry": True, "at_start": {"at": "home", "kind": "cruiser", "in": True}}},
 22: {1: {"at": "there"}},
 23: {0: {"at_start": {"kind": "cruiser", "in": True}}, 1: {"at": ["launch", [0, 0, 16]], "r": 16, "at_start": {"at": ["launch", [0, 0, 9]], "foot": True}}, 2: {"at_start": {"at": ["launch", [0, 0, 40]], "foot": True}}, 3: {"at_start": {"at": ["launch", [0, 0, 9]], "foot": True}}},
 24: {0: {"do": "fix", "thing": "intruder", "word": "Fighting", "secs": 1.6, "way": [[0.5, 1.35, -13], [0, 1.35, -21], [0.3, 1.35, 5]], "at_start": {"at": [0, 1.35, 2], "foot": True}}, 1: {"at": [-6.0, 1.35, -10.5], "r": 1.6, "at_start": {"at": [0, 1.35, -5], "foot": True}}, 2: {"at_start": {"at": [0, 1.35, -5], "foot": True}}},
 25: {0: {"at": "Great crater", "r": 30, "at_start": {"at": [38, 0, 22], "kind": "rover", "in": True}}, 1: {"at": "Moon base", "r": 12, "at_start": {"at": [-120, 0, -100], "kind": "rover", "in": True}}, 2: {"at": [24, 0, 14], "at_start": {"at": [20, 0, 10], "foot": True}}},
 26: {0: {"at_start": {"at": [62, 0, 30], "kind": "ufo", "in": True}}, 1: {"at_start": {"kind": "ufo", "sky": [150, 70, -110]}}},
 27: {0: {"at": ["Crane's base", [0, 0, 10]], "at_start": {"at": ["Crane's base", [-26, 0, 28]], "foot": True}}, 1: {"at": ["Crane's base", [0, 0, 10]], "wait": False, "at_start": {"at": ["Crane's base", [-20, 0, 24]], "foot": True}},
      2: {"do": "take", "item": "case", "at": ["Crane's base", [0, 0, 14]], "at_start": {"at": ["Crane's base", [-20, 0, 20]], "foot": True}}, 3: {"at_start": {"at": [80, 0, 40], "kind": "rover", "in": True}, "time": 200}, 4: {"at_start": {"at": [52, 0, 40], "foot": True}}},
 28: {0: {}, 1: {"at": "here"}, 2: {"at": "home", "at_start": {"at": "corner 31 200 420", "in": True, "kind": "sports"}}},
}

out = []
for n, m in enumerate(W, 1):
    st = m["story"]
    p = PEAK.get(n) or NAMED.get(m["locationName"].split(",")[0])
    place = PLACE.get(m["cityId"], m["cityId"])
    if n not in PEAK and p: place = by(p)
    if n == 17: place = by(p, 1)
    if n == 2: place = "accra"
    assert place in ids or place in ("station", "moon"), place
    ride, steps, here = "sports", [], "home"
    for i, s in enumerate(m["steps"]):
        o = step(n, i, s, m)
        mt = s.get("mount")
        if s["kind"] == "steal": ride = kind(s["vehicle"])
        elif s["kind"] in ("race",): ride = kind(s["vehicle"])
        elif mt: ride = {"jetliner": "airplane"}.get(kind(mt["vehicle"]), kind(mt["vehicle"]))
        fly = ride in ("airplane", "ufo")
        if ride == "airplane" and p: a = {"kind": "airplane", "sky": "peak"}
        elif ride == "airplane": a = {"kind": "airplane", "sky": [0, 170, 0]}
        elif ride == "ufo": a = {"kind": "ufo", "sky": [100, 60, 0]}
        elif ride == "boat": a = {"kind": "boat", "in": True}
        else:
            a = {"kind": ride}
            if s["kind"] != "steal": a["in"] = True
            if i: a["at"] = here
            if o["do"] == "waves" and not o.get("wait") and i: a.pop("in", 0)
        if p and not fly: a["at"] = "foot of peak"; a["in"] = True
        o["at_start"] = a
        o |= FIX.get(n, {}).get(i, {})
        o = {k: v for k, v in o.items() if v is not None}
        if o["do"] in ("race", "chase", "blow") and ride == "boat" and not o.pop("dry", False) and not str(o.get("way", "")).startswith("water"): o["way"] = "water 9"
        o["why"] = st["plan"][i] if i < len(st["plan"]) else ""
        if i < len(st["during"]) and st["during"][i]: o["say"] = talk(st["during"][i])
        if n == 24 or n == 23 and i > 2: o["place"] = "station" if n == 24 else "newyork"
        steps.append(o)
        if o["do"] in ("drive", "reach", "waves") and isinstance(o.get("at"), str) and o["at"] != "here": here = o["at"]
    first = next((WHO.get(a, a) for a, b in st["talk"] if a not in ("me", "radio")), "Kojo")
    a = m["actTitle"] if m["act"] < 7 else "Legend Jobs"
    out.append({"id": m["id"], "act": m["act"], "act_title": ACTS[m["act"]], "title": m["title"], "where": m["locationName"], "place": place, "by": first, "about": m["brief"], "brief": m["brief"],
                "opening": st["opening"], "talk": talk(st["talk"]), "pay": m["rewardCash"], "rep": m["rewardRep"], "rank": m["rank"], "par": [round(m["par"] * 1.0), round(m["par"] * 1.5)],
                "arms": "rifle" if n > 12 else ("smg" if n > 4 else "pistol"), "steps": steps, "end": talk(st["after"])})
# the Amazon mission: at the mouth of the river, where the water is deep; its last part is on land
for m in out:
    if m['id'] == 'm21': m['place'] = 'belem'; m['steps'][2]['at_start'] = {'at': 'home', 'kind': 'cruiser', 'in': True}
json.dump(out, open(sys.argv[3], "w"), ensure_ascii=False, separators=(",", ":"))
from collections import Counter
print(len(out), Counter(s["do"] for m in out for s in m["steps"]))
print([(i + 1, m["place"]) for i, m in enumerate(out) if i > 5 and i < 28 or m["cityId" if 0 else "place"] != PLACE.get(W[i]["cityId"], W[i]["cityId"])])
