class_name Places
## The eight great cities and every other town: what they are called, who lives there, what they drive and say.

const ORDER := ["accra", "london", "paris", "newyork", "rio", "cairo", "tokyo", "sydney"]

const DARK := ["4a2c1d", "5c3a24", "6f4329", "3b2219", "5a3522"]
const BROWN := ["a8714a", "b98258", "8d5a3a", "c4906a"]
const FAIR := ["e3b595", "d9a583", "ebc3a6", "cf9a78"]
const EAST := ["e2b48f", "d6a57f", "ecc4a2"]
const DARK_HAIR := ["0f0c0a", "1a120c", "24160e"]
const MIXED_HAIR := ["1a120c", "3a2415", "6b4526", "a77a45", "8c3f1e"]

## people: [body, skins, hair, how often]
const ALL := {
	"accra": {"name": "Accra", "country": "Ghana", "at": Vector2(-0.2, 5.6), "kinds": ["taxi", "sedan", "trotro", "okada", "sedan", "taxi", "cruiser"], "taxi": "e8b21c", "police": ["8a9bb5", "1a2233", "141c30"],
		"hello": ["Good afternoon!", "Drive slowly on this street.", "It is hot today, eh?", "Looking for the bank? Left at the lights.", "Mind the taxis. They don't stop for anybody.", "You look like you're late for something."]},
	"london": {"name": "London", "country": "United Kingdom", "at": Vector2(-0.1, 51.5), "kinds": ["taxi", "sedan", "sedan", "cruiser", "sedan", "taxi", "superbike"], "taxi": "111316", "police": ["e9ebea", "15181d", "15181d"],
		"hello": ["All right?", "Is it going to rain, do you think?", "Mind how you go.", "The river's just down that way.", "Lovely afternoon, for once.", "Sorry, I'm late for a meeting."],
		"people": [["m-swept", FAIR, MIXED_HAIR], ["m-beanie", FAIR, MIXED_HAIR], ["f-waves", FAIR, MIXED_HAIR], ["f-pony", FAIR, MIXED_HAIR], ["m-silver", FAIR, ["b9b4ab"]], ["f-silver", FAIR, ["c9c4bb"]], ["m-wavy", BROWN, DARK_HAIR], ["f-long", BROWN, DARK_HAIR], ["m-fade", DARK, DARK_HAIR], ["f-braids", DARK, DARK_HAIR], ["m-office", DARK, DARK_HAIR], ["f-hijab", BROWN, DARK_HAIR]],
		"tops": ["2c3a4a", "6b2a2e", "8b8f86", "3d4a3c", "c9c3b4", "1f2226", "b88a3e"]},
	"paris": {"name": "Paris", "country": "France", "at": Vector2(2.3, 48.9), "kinds": ["sedan", "taxi", "sedan", "cruiser", "sedan", "superbike", "taxi"], "taxi": "d9dad6", "police": ["22304a", "1a2030", "1a2030"],
		"hello": ["Bonjour!", "The tower? You can't miss it.", "Try the bakery on the corner.", "Careful, they drive like madmen round the arch.", "Bonne journée!", "I am only here for the coffee."],
		"people": [["m-swept", FAIR, MIXED_HAIR], ["f-bob", FAIR, DARK_HAIR], ["f-waves", FAIR, MIXED_HAIR], ["f-long", FAIR, MIXED_HAIR], ["m-wavy", BROWN, DARK_HAIR], ["m-silver", FAIR, ["b9b4ab"]], ["m-fade", DARK, DARK_HAIR], ["f-crop", DARK, DARK_HAIR], ["m-fringe", FAIR, MIXED_HAIR], ["f-granny", FAIR, ["d1ccc2"]]],
		"tops": ["1f2226", "e6e1d6", "2c3a5a", "8b2f34", "a99c84", "5b6360"]},
	"newyork": {"name": "New York", "country": "United States", "at": Vector2(-74.0, 40.7), "kinds": ["taxi", "taxi", "sedan", "cruiser", "taxi", "sedan", "cruiser"], "taxi": "f2b705", "police": ["1e2a44", "151b2a", "151b2a"],
		"hello": ["How you doing?", "Best pizza in town is right there.", "I'm walking here!", "The park? Two blocks up.", "Take the bridge, not the tunnel.", "Have a good one."],
		"people": [["m-cap", FAIR, MIXED_HAIR], ["m-bear", FAIR, ["8d8880"]], ["f-pony", FAIR, MIXED_HAIR], ["f-waves", BROWN, DARK_HAIR], ["m-fade", DARK, DARK_HAIR], ["m-locs", DARK, DARK_HAIR], ["f-afro", DARK, DARK_HAIR], ["m-fringe", EAST, DARK_HAIR], ["f-bob", EAST, DARK_HAIR], ["m-swept", FAIR, MIXED_HAIR], ["f-curvy", BROWN, DARK_HAIR], ["m-beanie", BROWN, DARK_HAIR]],
		"tops": ["1f2226", "d8d4c8", "7a2430", "2f4a78", "50614a", "c06a2a", "8e959b"]},
	"rio": {"name": "Rio de Janeiro", "country": "Brazil", "at": Vector2(-43.2, -22.9), "kinds": ["taxi", "sedan", "okada", "sedan", "cruiser", "taxi", "okada"], "taxi": "f3c512", "police": ["5d6f82", "2a3340", "26303c"],
		"hello": ["Oi! Tudo bem?", "The beach is that way.", "Did you see the match last night?", "Go up the mountain before sunset.", "What heat, eh?", "Try the juice bar on the corner."],
		"people": [["m-wavy", BROWN, DARK_HAIR], ["m-fade", DARK, DARK_HAIR], ["f-waves", BROWN, DARK_HAIR], ["f-afro", DARK, DARK_HAIR], ["f-long", BROWN, DARK_HAIR], ["m-flat", DARK, DARK_HAIR], ["f-curvy", BROWN, DARK_HAIR], ["m-cap", BROWN, DARK_HAIR], ["f-pony", FAIR, MIXED_HAIR], ["m-silver", BROWN, ["b9b4ab"]], ["f-locs", DARK, DARK_HAIR]],
		"tops": ["f2d43a", "2f9e6a", "e9e6da", "e2603a", "3f8cc4", "e0719a", "f4f1e8"]},
	"cairo": {"name": "Cairo", "country": "Egypt", "at": Vector2(31.2, 30.0), "kinds": ["taxi", "sedan", "sedan", "okada", "cruiser", "taxi", "sedan"], "taxi": "eceae2", "police": ["e6e4da", "e6e4da", "1a1c20"],
		"hello": ["Ahlan! Welcome.", "The pyramids are worth the drive.", "Tea? Come, sit.", "Mind the traffic, my friend.", "The mosque is beautiful at this hour.", "It is cooler by the river."],
		"people": [["m-thobe", BROWN, DARK_HAIR], ["f-hijab", BROWN, DARK_HAIR], ["m-wavy", BROWN, DARK_HAIR], ["f-hijab", BROWN, DARK_HAIR], ["m-swept", BROWN, DARK_HAIR], ["m-thobe", BROWN, DARK_HAIR], ["f-long", BROWN, DARK_HAIR], ["m-silver", BROWN, ["b9b4ab"]], ["m-grandad", BROWN, ["c9c4bb"]], ["m-fringe", BROWN, DARK_HAIR]],
		"tops": ["e9e2d0", "7a94a8", "8c5a3a", "44566a", "b0a487", "6b2f3c", "4f6b58"]},
	"tokyo": {"name": "Tokyo", "country": "Japan", "at": Vector2(139.7, 35.7), "kinds": ["taxi", "sedan", "sedan", "sedan", "cruiser", "taxi", "superbike"], "taxi": "1c2f4a", "police": ["9fb4c9", "1c2430", "1c2430"],
		"hello": ["Konnichiwa!", "The big crossing is one street over.", "Please wait for the light.", "The shrine is quiet in the afternoon.", "Did you try the noodles there?", "Have a good trip!"],
		"people": [["m-fringe", EAST, DARK_HAIR], ["f-bob", EAST, DARK_HAIR], ["f-long", EAST, DARK_HAIR], ["m-swept", EAST, DARK_HAIR], ["f-pony", EAST, DARK_HAIR], ["m-grandad", EAST, ["b9b4ab"]], ["f-granny", EAST, ["c9c4bb"]], ["m-cap", EAST, DARK_HAIR], ["f-waves", EAST, ["3a2415"]], ["m-fringe", EAST, ["4a2c1a"]]],
		"tops": ["1f2226", "e9e7e2", "2c3a5a", "8b8f94", "c9b7a2", "7d5560", "3f5a52"]},
	"sydney": {"name": "Sydney", "country": "Australia", "at": Vector2(151.2, -33.9), "kinds": ["taxi", "sedan", "cruiser", "sedan", "cruiser", "sedan", "superbike"], "taxi": "f4f2ea", "police": ["7f96ad", "1f2a3a", "1f2a3a"],
		"hello": ["G'day!", "The ferry's quicker, if you've got time.", "Watch out for the birds. They'll take your chips.", "Good day for a swim.", "The Opera House? Straight on to the water.", "No worries."],
		"people": [["m-cap", FAIR, MIXED_HAIR], ["f-pony", FAIR, MIXED_HAIR], ["m-swept", FAIR, MIXED_HAIR], ["f-waves", FAIR, MIXED_HAIR], ["m-bear", FAIR, ["9a948a"]], ["m-fringe", EAST, DARK_HAIR], ["f-bob", EAST, DARK_HAIR], ["m-wavy", BROWN, DARK_HAIR], ["f-silver", FAIR, ["d1ccc2"]], ["f-long", BROWN, DARK_HAIR]],
		"tops": ["3f8cc4", "e9e6da", "2f6a5a", "e2a03a", "1f2a3a", "c4574a", "9fb0b4"]}}

## Reached by rocket, not by aeroplane.
const SPACE := {
	"station": {"name": "Space station", "country": "400 km up", "at": Vector2(-20, 10), "kinds": [], "hello": ["Mind your head. There is no up in here.", "Sixteen sunrises a day. You never get used to it.", "The big window is the best place in the house.", "Hold the rail when you turn.", "Coffee comes in a bag here.", "Did you see the lightning over Africa?"],
		"people": [["m-swept", FAIR, MIXED_HAIR], ["f-pony", BROWN, DARK_HAIR]], "tops": ["2c4a6b", "d8d4c8"]},
	"moon": {"name": "The Moon", "country": "384,000 km away", "at": Vector2(0, 0), "kinds": [], "hello": ["Long steps. Let the ground go.", "That's home up there, that blue ball.", "Dust gets into everything.", "Quiet here, isn't it?", "The rover is slow, but it never stops.", "We grow our own beans, you know."],
		"people": [["m-swept", FAIR, MIXED_HAIR], ["f-pony", BROWN, DARK_HAIR]], "tops": ["eceae4"]}}

const BOTTOMS := ["27364a", "2a2f36", "5b5346", "3a3f45", "8a7d66", "1f2226"]
const SHOES := ["1a1512", "e6e1d6", "3b2a20", "2a2d31"]

# ---- everywhere else on the Earth, by country and part of the world
const EURO := [["m-swept", FAIR, MIXED_HAIR], ["f-waves", FAIR, MIXED_HAIR], ["m-beanie", FAIR, MIXED_HAIR], ["f-pony", FAIR, MIXED_HAIR], ["m-silver", FAIR, ["b9b4ab"]], ["f-bob", FAIR, MIXED_HAIR], ["m-cap", FAIR, MIXED_HAIR], ["f-long", FAIR, MIXED_HAIR], ["f-granny", FAIR, ["d1ccc2"]], ["m-bear", FAIR, MIXED_HAIR], ["m-fade", DARK, DARK_HAIR], ["f-long", BROWN, DARK_HAIR]]
const SOUTH := [["m-wavy", ["d9a583", "c4906a", "b98258"], DARK_HAIR], ["f-waves", ["d9a583", "cf9a78"], DARK_HAIR], ["m-swept", ["d9a583", "c4906a"], DARK_HAIR], ["f-long", ["cf9a78", "c4906a"], DARK_HAIR], ["m-silver", ["d9a583"], ["b9b4ab"]], ["f-bob", ["d9a583"], MIXED_HAIR], ["m-grandad", ["cf9a78"], ["c9c4bb"]], ["f-granny", ["d9a583"], ["d1ccc2"]], ["f-pony", ["d9a583"], MIXED_HAIR], ["m-cap", ["c4906a"], DARK_HAIR]]
const ARAB := [["m-thobe", BROWN, DARK_HAIR], ["f-hijab", BROWN, DARK_HAIR], ["m-wavy", BROWN, DARK_HAIR], ["f-hijab", BROWN, DARK_HAIR], ["m-swept", BROWN, DARK_HAIR], ["f-long", BROWN, DARK_HAIR], ["m-silver", BROWN, ["b9b4ab"]], ["m-grandad", BROWN, ["c9c4bb"]], ["m-fringe", BROWN, DARK_HAIR], ["f-hijab", BROWN, DARK_HAIR]]
const INDIA := [["m-wavy", ["8d5a3a", "a8714a", "7a4a2e"], DARK_HAIR], ["f-long", ["8d5a3a", "a8714a"], DARK_HAIR], ["m-swept", ["a8714a", "8d5a3a"], DARK_HAIR], ["f-long", ["b98258", "a8714a"], DARK_HAIR], ["m-silver", ["a8714a"], ["b9b4ab"]], ["f-hijab", ["a8714a"], DARK_HAIR], ["m-fringe", ["8d5a3a"], DARK_HAIR], ["f-pony", ["8d5a3a"], DARK_HAIR], ["m-grandad", ["8d5a3a"], ["c9c4bb"]], ["f-granny", ["a8714a"], ["c9c4bb"]], ["m-fade", ["7a4a2e"], DARK_HAIR]]
const ORIENT := [["m-fringe", EAST, DARK_HAIR], ["f-bob", EAST, DARK_HAIR], ["f-long", EAST, DARK_HAIR], ["m-swept", EAST, DARK_HAIR], ["f-pony", EAST, DARK_HAIR], ["m-grandad", EAST, ["b9b4ab"]], ["f-granny", EAST, ["c9c4bb"]], ["m-cap", EAST, DARK_HAIR], ["f-waves", EAST, DARK_HAIR], ["m-wavy", EAST, DARK_HAIR]]
const ISLES := [["m-fringe", ["c4906a", "b98258", "d6a57f"], DARK_HAIR], ["f-long", ["c4906a", "d6a57f"], DARK_HAIR], ["m-cap", ["b98258"], DARK_HAIR], ["f-hijab", ["c4906a"], DARK_HAIR], ["f-pony", ["c4906a"], DARK_HAIR], ["m-wavy", ["b98258", "a8714a"], DARK_HAIR], ["f-bob", ["d6a57f"], DARK_HAIR], ["m-grandad", ["b98258"], ["b9b4ab"]], ["f-granny", ["c4906a"], ["c9c4bb"]], ["m-swept", ["c4906a"], DARK_HAIR]]
const LATIN := [["m-wavy", BROWN, DARK_HAIR], ["f-waves", BROWN, DARK_HAIR], ["f-long", BROWN, DARK_HAIR], ["m-cap", BROWN, DARK_HAIR], ["f-curvy", BROWN, DARK_HAIR], ["m-swept", FAIR, DARK_HAIR], ["f-pony", BROWN, DARK_HAIR], ["m-silver", BROWN, ["b9b4ab"]], ["m-grandad", BROWN, ["c9c4bb"]], ["f-granny", BROWN, ["c9c4bb"]], ["m-fade", DARK, DARK_HAIR]]
const SAHEL := [["m-thobe", DARK, DARK_HAIR], ["f-hijab", DARK, DARK_HAIR], ["m-fade", DARK, DARK_HAIR], ["f-braids", DARK, DARK_HAIR], ["m-flat", DARK, DARK_HAIR], ["f-hijab", DARK, DARK_HAIR], ["m-office", DARK, DARK_HAIR], ["m-thobe", DARK, DARK_HAIR]]
const AFRICA := [["m-fade", DARK, DARK_HAIR], ["f-braids", DARK, DARK_HAIR], ["m-flat", DARK, DARK_HAIR], ["f-afro", DARK, DARK_HAIR], ["m-office", DARK, DARK_HAIR], ["f-crop", DARK, DARK_HAIR], ["m-locs", DARK, DARK_HAIR], ["f-locs", DARK, DARK_HAIR], ["f-curvy", DARK, DARK_HAIR], ["m-cap", DARK, DARK_HAIR]]
const PARTS := {"Eastern Africa": AFRICA, "Middle Africa": AFRICA, "Southern Africa": AFRICA, "Western Africa": AFRICA, "Northern Africa": ARAB, "Western Asia": ARAB, "Central Asia": ORIENT, "Eastern Asia": ORIENT, "South-Eastern Asia": ISLES, "Southern Asia": INDIA, "Southern Europe": SOUTH, "Caribbean": AFRICA, "Central America": LATIN, "South America": LATIN, "Melanesia": AFRICA, "Micronesia": ISLES, "Polynesia": ISLES}
const FOLKS := {"MLI": SAHEL, "NER": SAHEL, "TCD": SAHEL, "MRT": SAHEL, "SDN": SAHEL, "SEN": SAHEL, "SOM": SAHEL, "DJI": SAHEL, "BFA": SAHEL, "GMB": SAHEL, "GIN": SAHEL, "CYP": SOUTH, "ISR": SOUTH, "GEO": SOUTH, "ARM": SOUTH, "TUR": SOUTH, "AZE": SOUTH, "IRN": ARAB, "AFG": ARAB, "PAK": ARAB, "VNM": ORIENT, "SGP": ORIENT, "ARG": SOUTH, "URY": SOUTH, "CUB": LATIN, "DOM": LATIN, "PRI": LATIN, "GRL": ORIENT, "MDG": ISLES, "MUS": INDIA, "GUY": INDIA, "TTO": INDIA, "FJI": ISLES}
# who, in the language of the place, says hello
const HELLO := {
	"es": ["¡Hola!", "¡Buenas tardes!", "ESP MEX GTM HND SLV NIC CRI PAN CUB DOM PRI COL VEN ECU PER BOL CHL ARG URY PRY GNQ"], "pt": ["Olá!", "Boa tarde!", "PRT BRA AGO MOZ CPV GNB STP TLS"],
	"fr": ["Bonjour!", "Bonne journée!", "FRA BEL LUX MCO SEN MLI NER BFA CIV GIN TGO BEN TCD CAF COG COD GAB CMR HTI NCL PYF MDG COM DJI"], "de": ["Guten Tag!", "Hallo!", "DEU AUT LIE CHE"], "it": ["Ciao!", "Buongiorno!", "ITA SMR VAT"],
	"nl": ["Goedemiddag!", "Hallo!", "NLD SUR"], "da": ["Hej!", "God dag!", "DNK SWE"], "no": ["Hei!", "God dag!", "NOR"], "fi": ["Moi!", "Hyvää päivää!", "FIN ALD"], "is": ["Góðan daginn!", "Halló!", "ISL"], "pl": ["Cześć!", "Dzień dobry!", "POL"],
	"cs": ["Ahoj!", "Dobrý den!", "CZE SVK"], "hu": ["Szia!", "Jó napot!", "HUN"], "ro": ["Bună!", "Bună ziua!", "ROU MDA"], "ru": ["Privet!", "Dobry den!", "RUS BLR UKR BGR"], "hr": ["Bok!", "Dobar dan!", "HRV SRB BIH MNE SVN MKD"], "el": ["Yassas!", "Kalispera!", "GRC CYP"],
	"tr": ["Merhaba!", "İyi günler!", "TUR AZE"], "ar": ["Ahlan!", "Marhaba!", "EGY MAR DZA TUN LBY SDN SAU ARE QAT KWT BHR OMN YEM JOR SYR LBN IRQ PSE MRT SAH"], "he": ["Shalom!", "Welcome!", "ISR"], "fa": ["Salam!", "Welcome!", "IRN AFG TJK PAK UZB TKM KAZ KGZ"],
	"hi": ["Namaste!", "Namaste, welcome.", "IND NPL"], "bn": ["Nomoshkar!", "Welcome!", "BGD"], "si": ["Ayubowan!", "Welcome!", "LKA"], "th": ["Sawasdee!", "Welcome!", "THA LAO"], "vi": ["Xin chào!", "Chào bạn!", "VNM"], "km": ["Suostei!", "Welcome!", "KHM"], "my": ["Mingalaba!", "Welcome!", "MMR"],
	"id": ["Halo!", "Selamat sore!", "IDN MYS BRN"], "tl": ["Kumusta!", "Magandang hapon!", "PHL"], "zh": ["Ni hao!", "Xiawu hao!", "CHN TWN HKG MAC SGP"], "ko": ["Annyeong haseyo!", "Welcome!", "KOR PRK"], "mn": ["Sain baina uu!", "Welcome!", "MNG"],
	"sw": ["Jambo!", "Habari!", "KEN TZA UGA RWA BDI"], "am": ["Selam!", "Welcome!", "ETH ERI"], "so": ["Salaan!", "Welcome!", "SOM"], "zu": ["Sawubona!", "Howzit!", "ZAF SWZ LSO"], "mi": ["Kia ora!", "G'day!", "NZL"], "au": ["G'day!", "No worries.", "AUS"], "sm": ["Talofa!", "Welcome!", "WSM ASM"], "fj": ["Bula!", "Welcome!", "FJI"]}
const SMALL := ["The %s square is just down there.", "Have you come far?", "Quiet here in %s, isn't it?", "Mind the traffic.", "The next town is a good drive from here.", "You're not from here, are you?", "Nice car, if that one is yours.", "Best to fill up before the long road."]
const BIG := ["Everybody is in a hurry in %s.", "Have you seen the square? Worth the walk.", "Watch the crossing up there.", "I've lived in %s all my life.", "The airport is out on the east side.", "Rent goes up every year.", "You look lost.", "Traffic was worse yesterday."]
const CABS := {"GBR": "111316", "IRL": "e9e6da", "DEU": "e8dcb8", "ITA": "f1f0ea", "ESP": "f1f0ea", "MEX": "d9558c", "IND": "f0b81c", "THA": "e0569a", "CHN": "c8a23a", "KOR": "e07a2a", "TUR": "f2c21a", "IRN": "f2c21a", "ARE": "e6d8b8", "BRA": "f3c512", "COL": "f2c80f", "PER": "f1f0ea", "NLD": "15181d", "RUS": "f2c21a", "HKG": "b5202a", "SGP": "2f6fb0", "ZAF": "f1f0ea", "NGA": "f0c419", "KEN": "f1f0ea", "MAR": "b8442c", "PRT": "1c2a22", "GRC": "f2c21a", "USA": "f2b705", "CAN": "e8842a", "AUS": "f4f2ea"}
const SHIRTS := {"hot": ["f2d43a", "2f9e6a", "e9e6da", "e2603a", "3f8cc4", "e0719a", "f4f1e8", "8a5a34"], "cool": ["2c3a4a", "6b2a2e", "8b8f86", "3d4a3c", "c9c3b4", "1f2226", "b88a3e", "5b6360"]}
static var _made := {}

## Everything about a place, one of the eight or any town of the Earth.
static func about(id: String) -> Dictionary:
	if ALL.has(id): return ALL[id]
	if SPACE.has(id): return SPACE[id]
	if _made.has(id): return _made[id]
	var t: Earth.Town1 = Earth.by_id.get(id)
	if t == null: t = Earth.nearest(Earth.ox, Earth.oz)      # out in the open: as in the nearest town
	if ALL.has(t.id): return ALL[t.id]
	if _made.has(t.id): return _made[t.id]
	var l: Array = Earth.lands[t.land]
	var a3: String = l[1]
	var poor: bool = l[2] in ["Africa"] or l[3] in ["Southern Asia", "South-Eastern Asia", "Central America"]
	var kinds: Array = ["sedan", "taxi", "sedan", "cruiser", "sedan", "taxi", "superbike"]
	if poor: kinds = ["sedan", "okada", "trotro", "taxi", "sedan", "okada", "cruiser"]
	elif l[3] in ["South America", "Caribbean", "Eastern Asia"]: kinds = ["sedan", "taxi", "sedan", "okada", "cruiser", "sedan", "taxi"]
	elif a3 in ["USA", "CAN", "AUS"]: kinds = ["cruiser", "sedan", "taxi", "cruiser", "sedan", "sedan", "superbike"]
	if t.k == 0: kinds = kinds.filter(func(x: String) -> bool: return x != "taxi")
	var police: Array = {"Africa": ["8a9bb5", "1a2233", "141c30"], "Europe": ["22304a", "1a2030", "1a2030"], "Asia": ["9fb4c9", "1c2430", "1c2430"], "North America": ["1e2a44", "151b2a", "151b2a"], "South America": ["5d6f82", "2a3340", "26303c"], "Oceania": ["7f96ad", "1f2a3a", "1f2a3a"]}.get(l[2], ["22304a", "1a2030", "1a2030"])
	var hello: Array = []
	for k: String in HELLO:
		if String(HELLO[k][2]).contains(a3):
			hello = [HELLO[k][0], HELLO[k][1]]
			break
	if hello.is_empty(): hello = ["Hello!", "Good afternoon!"]
	var words: Array = (SMALL if t.k < 2 else BIG).filter(func(w: String) -> bool: return t.port or not w.contains("airport"))
	var r := RandomNumberGenerator.new()
	r.seed = hash(t.id)
	for i in 4:
		var w: String = words[r.randi() % words.size()]
		words.erase(w)
		hello.append(w % t.name if w.contains("%s") else w)
	var d := {"name": t.name, "country": l[0], "at": Vector2(t.x, -t.z) / Earth.M, "kinds": kinds, "taxi": CABS.get(a3, "e9e6da" if r.randf() < 0.5 else "f0c419"), "police": police, "hello": hello,
		"people": FOLKS.get(a3, PARTS.get(l[3], EURO)), "tops": SHIRTS["hot" if absf(t.z) < 28 * Earth.M else "cool"], "land": a3}
	if _made.size() > 60: _made.clear()
	_made[t.id] = d
	return d

static func here() -> Dictionary: return about(Town.id)
static func label(id: String) -> String: return about(id)["name"] if id != "open" else ""
static func siren() -> String:
	var a3: String = {"paris": "FRA", "tokyo": "JPN"}.get(Town.id, here().get("land", ""))
	if a3 in ["JPN", "KOR", "TWN"]: return "slow"
	return "two-tone" if a3 in ["FRA", "DEU", "ITA", "CHE", "AUT", "BEL", "NLD", "LUX", "DNK", "NOR", "SWE", "FIN", "CZE", "SVK", "HUN", "SVN", "HRV"] else "wail"

static func _one(a: Array) -> String: return a[randi() % a.size()]

## Somebody who could live here.
static func look(id := "", n := -1) -> Array:
	var p: Dictionary = about(id) if id != "" else here()
	if not p.has("people"): return Folk.LOOKS[(n if n >= 0 else randi()) % Folk.LOOKS.size()]
	var l: Array = p["people"]
	var b: Array = l[(n if n >= 0 else randi()) % l.size()]
	var o := {}
	var top := _one(p["tops"])
	if b[0] in ["f-hijab", "m-thobe", "m-beanie", "m-cap"]: o["gear"] = Color(_one(["2c3a4a", "8c2f45", "e6e1d6", "44566a", "1f2226"]) if b[0] != "m-thobe" else "f0ece1")
	if b[0] == "m-thobe": top = _one(["efeae0", "d9d2c2", "9fb0bd"])
	if String(b[0]).begins_with("m-") and randf() < 0.35: o["beard"] = randf_range(0.4, 0.9)
	if randf() < 0.18:
		o["pattern"] = 1
		o["pattern_colour"] = Color("e6e1d6")
	return [b[0], _one(b[1]), _one(b[2]), top, _one(BOTTOMS) if b[0] != "m-thobe" else top, _one(SHOES), o]

static func gang(n: int) -> Array:
	if Town.id == "accra": return Folk.GANG[n % Folk.GANG.size()]
	var l := look()
	for k in 8:
		if String(l[0]).begins_with("m-") and not l[0] in ["m-grandad", "m-silver", "m-thobe"]: break
		l = look()
	l[3] = ["1d1f22", "26282b", "3a1416", "17191c"][n % 4]
	l[4] = "202226"
	return l

static func officer() -> Person:
	var p := here()
	var skins: Array = DARK if Town.id == "accra" else p["people"][randi() % p["people"].size()][1]
	var c: Array = p["police"]
	return Person.make(Folk.POLICE[randi() % 3], Color(_one(skins)), Color("0d0b0a"), Color(c[0]), Color(c[1]), Color("111214"), {"gear": Color(c[2])})

static func car(k: String) -> Car:
	return Car.make_kind(k, Color(here()["taxi"]) if k == "taxi" else Color.TRANSPARENT)

static func kind() -> String: return _one(here()["kinds"])

static func distance(a: String, b: String) -> float:       # kilometres
	var p: Vector2 = (about(a)["at"] as Vector2) * (PI / 180)
	var q: Vector2 = (about(b)["at"] as Vector2) * (PI / 180)
	var h := pow(sin((q.y - p.y) / 2), 2) + cos(p.y) * cos(q.y) * pow(sin((q.x - p.x) / 2), 2)
	return 12742.0 * asin(sqrt(h))

static func price(a: String, b: String) -> int: return 40 + int(distance(a, b) / 1000.0) * 10


# ---- the places are kept tightly packed: pieces of 16 MB, each pressed together on its own
const PIECE := 16 << 20

static func pack(from: String, id: String) -> int:
	var r := FileAccess.open(from, FileAccess.READ)
	var w := FileAccess.open("res://places/%s.city" % id, FileAccess.WRITE)
	w.store_32((r.get_length() + PIECE - 1) / PIECE)
	while r.get_position() < r.get_length():
		var b := r.get_buffer(PIECE)
		var c := b.compress(FileAccess.COMPRESSION_ZSTD)
		w.store_32(b.size())
		w.store_32(c.size())
		w.store_buffer(c)
	return w.get_length()

## Writes the place out as a scene file that can be loaded, and says where it is. Runs beside the game.
static func unpack(id: String) -> String:
	var to := "user://place-%s-%d.scn" % [id, OS.get_process_id()]
	var r := FileAccess.open("res://places/%s.city" % id, FileAccess.READ)
	var w := FileAccess.open(to, FileAccess.WRITE)
	for i in r.get_32():
		var n := r.get_32()
		var c := r.get_32()
		w.store_buffer(r.get_buffer(c).decompress(n, FileAccess.COMPRESSION_ZSTD))
	return to
