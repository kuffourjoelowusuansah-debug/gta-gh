class_name Cast
## Everybody with a name in the story: how they look, wherever they turn up.

const WHO := {
	"Kwame": ["kwame", "6f4329", "15110f", "8f2f24", "2b3a4d", "dcd7cc", {}, "2a5a63"],
	"Abena": ["abena", "6b4028", "120d0b", "2f6f68", "23262c", "4a3524", {}, "8a5a2c"],
	"Kojo": ["m-stocky", "4a2c1d", "0f0d0c", "2f5d7c", "3a3f45", "2a211c", {}, "a86a35"],
	"Dr. Owusu": ["f-office", "5c3a24", "120d0a", "25405c", "20242a", "1a1512", {"inner": "efe9dc"}, "7a8f6a"],
	"Ray": ["m-fade", "5c3a24", "0b0b0b", "d9c23a", "22252a", "e8e4da", {}, "46606a"],
	"Claire": ["f-silver", "e3b595", "c9c4bb", "6b2a2e", "2a2f36", "1a1512", {"inner": "e6e1d6"}, "6f7f86"],
	"Nadia": ["f-long", "a8714a", "1a120c", "e6e1d6", "27364a", "3b2a20", {}, "566b8c"],
	"Tomas": ["m-swept", "ebc3a6", "6b4526", "1f2226", "3a3f45", "e6e1d6", {"beard": 0.4}, "7c4a3e"],
	"Yusuf": ["m-thobe", "8d5a3a", "c9c4bb", "e9e2d0", "e9e2d0", "3b2a20", {"beard": 0.9, "gear": "f0ece1"}, "a98a52"],
	"Farah": ["f-hijab", "b98258", "1a120c", "6b2f3c", "44566a", "3b2a20", {"gear": "44566a"}, "8f7a58"],
	"Maya": ["f-pony", "c4906a", "24160e", "50614a", "5b5346", "3b2a20", {}, "6d8fa8"],
	"Haruka": ["f-bob", "ecc4a2", "0f0c0a", "1f2226", "2a2f36", "e6e1d6", {}, "4a4a78"],
	"Mr. Lee": ["m-fringe", "e2b48f", "0f0c0a", "8b8f94", "1f2226", "1a1512", {}, "4c5a66"],
	"Rosa": ["f-waves", "cf9a78", "8c3f1e", "2f6a5a", "27364a", "e6e1d6", {}, "b0684a"],
	"Mateo": ["m-cap", "a8714a", "1a120c", "f4f1e8", "27364a", "e6e1d6", {"gear": "2f9e6a"}, "3f7f6a"],
	"Rei": ["m-locs", "6f4329", "a77a45", "e2b03a", "1f2226", "e6e1d6", {"beard": 0.5}, "7a3a62"],
	"Anton": ["m-bear", "e3b595", "8d8880", "2c3a4a", "3a3f45", "2a2d31", {"beard": 0.8}, "6a5a4c"],
	"Launch director": ["m-silver", "d9a583", "b9b4ab", "2c3a5a", "2a2f36", "1a1512", {"inner": "e6e1d6"}, "45606e"],
	"Commander Sato": ["m-swept", "e3b98f", "15110f", "2c4a6b", "2f353c", "e8e4da", {}, "2c3f66"],
	"Ingrid": ["f-bob", "f0c8a4", "c79a55", "2c4a6b", "2f353c", "e8e4da", {}, "4f7486"],
	"Sunil": ["m-wavy", "8a5a38", "0f0c0a", "2c4a6b", "2f353c", "e8e4da", {}, "4a5f50"],
	"Professor Lin": ["f-silver", "e2b48f", "d1ccc2", "8b8f94", "2a2f36", "e8e4da", {}, "6e6e74"],
	"Viktor Crane": ["m-silver", "e3b595", "c9c4bb", "17191c", "17191c", "111214", {"inner": "e9ebea"}, "5c2228"],
	"The Colonel": ["m-bald", "cf9a78", "15110f", "4d5a34", "4d5a34", "15110f", {"beard": 0.6}, "4c4a34"],
	"Silas": ["m-bald", "3b2219", "0b0b0b", "26282b", "26282b", "111214", {"beard": 0.9}, "4b3a5c"],
	"Auntie Esi": ["f-wrap", "4a2c1d", "0f0d0c", "c2571f", "2f5d4a", "3b2a20", {"gear": "e2a03a"}, "8a5a2c"],
	"Lee": ["m-fringe", "e2b48f", "0f0c0a", "8b8f94", "1f2226", "1a1512", {}, "4c5a66"],
	"Mr. Rao": ["m-wavy", "8a5a38", "0f0c0a", "2c3a5a", "2a2f36", "1a1512", {"inner": "e6e1d6"}, "4a5f50"],
	"Amara": ["f-long", "5c3a24", "120d0a", "c98a2c", "27364a", "3b2a20", {}, "7a5a3a"],
	"Bruce": ["m-cap", "ebc3a6", "a77a45", "e2a03a", "8a7d66", "3b2a20", {"gear": "1f2a3a", "beard": 0.5}, "4a8296"],
}

static func opts(o: Dictionary) -> Dictionary:
	var d := o.duplicate()
	for k in ["inner", "gear"]:
		if d.has(k) and d[k] is String: d[k] = Color(d[k])
	return d

static func body(n: String) -> Person:
	var l: Array = WHO[n] if WHO.has(n) else WHO["Kojo"]
	return Person.make(l[0], Color(l[1]), Color(l[2]), Color(l[3]), Color(l[4]), Color(l[5]), opts(l[6]))

const FILES := {"Dr. Owusu": "owusu", "Viktor Crane": "crane", "Auntie Esi": "esi", "Launch director": "the-launch-director"}
const JOBS := {"Kojo": "Your mechanic and oldest friend", "Auntie Esi": "Runs half of Makola Market", "Dr. Owusu": "Rocket scientist, built AURORA", "Maya": "Pilot for hire", "Viktor Crane": "Owner of Meridian"}

static func file(n: String) -> String: return "res://ui/cast/%s.webp" % FILES.get(n, n.to_lower().replace(". ", "-").replace(" ", "-"))
static func face(n: String) -> Texture2D:
	return load(file(n)) if n != "" and ResourceLoader.exists(file(n)) else null
static func job(n: String) -> String: return JOBS.get(n, "")
