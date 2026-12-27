# Open World in Godot

The whole Earth, about 37 times smaller than the real one: 7,374 towns and cities in 240 countries and territories, 227,000 villages and suburbs, 1,757 airports, and real coasts, mountains, rivers and lakes. You can drive, sail and fly across it without stopping. Eight cities (Accra, London, Paris, New York, Rio de Janeiro, Cairo, Tokyo, Sydney) are built by hand; the others are put together from building sets of their part of the world. There is traffic, people and police, a launch pad, the space station and the Moon. A story of 25 missions goes round the world, to the Moon and back; there are small jobs, a plane, a boat, animals to ride and pets, and free play everywhere. Made with Godot 4.7.2.

## Open it
1. Get "Godot Engine 4.7.2" (the standard version, not .NET) from godotengine.org and unzip it.
2. Start Godot, choose Import, and pick `project.godot` in this folder.
3. Press F5 to play.

Keys: W A S D to walk and drive, Shift to run, E to get in, get out or talk, Space to drift, H for the horn, Esc to pause.
Left mouse button to punch or fire, right button to aim, K to kick, Q to change weapon, R to reload, T to lock on to someone, V to step aside.
In a plane: W for gas, Space up, Ctrl down, V to hold the height, X to land by itself, E to jump with a parachute.

## Where things are
| Folder | What |
| --- | --- |
| `scripts/game.gd` | the rules: missions, free play, money, saving, camera, controls |
| `scripts/missions.gd` | the 100 missions and the small jobs, written as lists of steps |
| `scripts/cast.gd` | the people in the story: bodies, clothes and pictures |
| `scripts/craft.gd`, `scripts/flyer.gd` | what flies and floats, and enemy pilots |
| `scripts/extras.gd`, `scripts/wildlife.gd` | the plane, boat, jetty and launch pad of each city; animals and pets |
| `scripts/space.gd`, `scripts/voyage.gd` | the station and the Moon; the rocket trips between them |
| `scripts/earth.gd` | the map data of the Earth: heights, water, roads, borders, towns (`earth/`) |
| `scripts/land.gd` | the ground, water, plants and highways round you, made while you move |
| `scripts/wide.gd` | which town is near, road signs, border posts, filling stations and farms |
| `scripts/streets.gd`, `scripts/burg.gd`, `scripts/styles.gd` | streets and houses of a town, and what each part of the world builds like |
| `scripts/earth_map.gd` | the map, from the streets to the whole Earth |
| `scripts/places.gd` | the eight cities built by hand: country, prices, people, taxi and police colours; packs and unpacks `places/*.city` |
| `scripts/flight.gd` | a flight as a passenger |
| `scripts/city_map.gd`, `scripts/route_map.gd` | the map of the city, and the map of the world |
| `scripts/car.gd` | every car and motorbike, and how it drives |
| `scripts/traffic.gd`, `scripts/town.gd` | other drivers, and the streets they follow |
| `scripts/folk.gd` | people in the street, gang members and officers: what they notice and do |
| `scripts/police.gd` | wanted stars and the chase |
| `scripts/person.gd`, `scripts/hands.gd` | bodies, movement, falling, and hands on guns |
| `scripts/bustle.gd` | cars at the kerb, street sellers, things to pick up and the garage |
| `scripts/combat.gd`, `scripts/fx.gd` | guns; blood, smoke, sparks and fire |
| `scripts/pad.gd`, `scripts/ui.gd` | touch controls and screens |

## Tools
Run them with `godot --headless --fixed-fps 60 --path . <tool>`, except where noted.

| Tool | What |
| --- | --- |
| `res://tools/play.tscn -- 3` | plays a mission alone (0 to 24, or `roam`) |
| `res://tools/touch.tscn` | presses every touch control and checks what happens (this one also clears saved progress) |
| `res://tools/roam.tscn -- - beasts cairo` | everything outside the missions: `beasts <city>`, `sea <city>`, `air <city> <city>`, `space`, `jobs <city>`, `pages <city>`. Give a prefix instead of the first `-` for pictures |
| `res://tools/roam.tscn -- - earth munich rosenheim` | takes a taxi to a town, then drives to the next |
| `res://tools/pilot.tscn -- accra 1`, `street`, `keys` | flies a plane of the airport and lands it; sellers, garage, tricks |
| `res://tools/crowd.tscn -- accra`, `cost.tscn -- accra` | how many people and cars are near, and what each script costs |
| `res://tools/screen.tscn -- <prefix> accra street plane` | the whole screen as on a phone (not headless) |
| `res://tools/tour.tscn -- kumasi mumbai cusco` | flies and rides from town to town, and writes down memory and speed |
| `res://tools/keep.tscn -- kumasi 60 40`, then without a town | whether you start again where you stopped (writes saved progress) |
| `python3 -I tools/earth/places.py`, `roads.py`, `life.py`, `borders.py`, `villages.py` | make the files in `earth/` from open map data |
| `-s tools/make_great.gd` | run after `build_city.gd`: hands the ground of the cities to the Earth |
| `res://tools/flow.tscn` | watches the traffic and the people for three minutes |
| `res://tools/look.tscn -- <prefix> gun police` | takes pictures of moments in the game (not headless) |
| `-s tools/towncheck.gd -- 100 0` | looks for buildings that stand on a road |
| `res://tools/world.tscn -- 16 paris rio` | road heights, traffic and people in each city |
| `res://tools/abroad.tscn -- paris rio` | police, sights, water and map in each city |
| `res://tools/round.tscn` | flies round the world and writes down the memory in use |
| `res://tools/trip.tscn -- <prefix> tokyo map desk out over in land` | takes pictures of a flight (not headless) |
| `res://tools/view.tscn -- paris <prefix>` | takes pictures of a city (not headless) |
| `-s tools/build_city.gd -- paris rio` | builds cities from `tools/plans.gd` into `places/` |
| `-s tools/build_extras.gd`, `-s tools/build_stage.gd` | plane, boat, rocket, rover, station, Moon and animals; jetties and the launch pad |
| `-s tools/build_air.gd`, `-s tools/build_cabin.gd` | the airliner, outside and inside |
| `tools/make_world_textures.py` | pictures of walls, land and leaves, and the world map |
| `-s tools/build_vehicles.gd` | builds the cars, bikes and guns from `tools/veh` |
| `-s tools/shade.gd` | run after either of the car tools: one simple shadow per car |
| `-s tools/build_car.gd` | puts the sports car together; needs `CarConcept.glb` from the Khronos glTF Sample Assets saved as `car/car.glb` |
| `tools/make_people.py` | makes the bodies and their movements |

How to put it on the Play Store is in `store/release.md`.

Sources of everything borrowed are in `CREDITS.txt`.
