# Open World in Godot

One town with traffic, people and police, six missions and free play, made with Godot 4.7.2.

## Open it
1. Get "Godot Engine 4.7.2" (the standard version, not .NET) from godotengine.org and unzip it.
2. Start Godot, choose Import, and pick `project.godot` in this folder.
3. Press F5 to play.

Keys: W A S D to walk and drive, Shift to run, E to get in, get out or talk, Space to drift, H for the horn, Esc to pause.
Left mouse button to punch or fire, right button to aim, K to kick, Q to change weapon, R to reload.

## Where things are
| Folder | What |
| --- | --- |
| `scripts/game.gd` | the rules: missions, free play, money, saving, camera, controls |
| `scripts/missions.gd` | the six missions, written as lists of steps |
| `scripts/car.gd` | every car and motorbike, and how it drives |
| `scripts/traffic.gd`, `scripts/town.gd` | other drivers, and the streets they follow |
| `scripts/folk.gd` | people in the street, gang members and officers: what they notice and do |
| `scripts/police.gd` | wanted stars and the chase |
| `scripts/person.gd`, `scripts/hands.gd` | bodies, movement, falling, and hands on guns |
| `scripts/combat.gd`, `scripts/fx.gd` | guns; blood, smoke, sparks and fire |
| `scripts/pad.gd`, `scripts/ui.gd` | touch controls and screens |

## Tools
Run them with `godot --headless --fixed-fps 60 --path . <tool>`, except where noted.

| Tool | What |
| --- | --- |
| `res://tools/play.tscn -- 3` | plays a mission alone (0 to 5, or `roam`) |
| `res://tools/touch.tscn` | presses every touch control and checks what happens (this one also clears saved progress) |
| `res://tools/flow.tscn` | watches the traffic and the people for three minutes |
| `res://tools/look.tscn -- <prefix> gun police` | takes pictures of moments in the game (not headless) |
| `-s tools/build_town.gd` | builds the town |
| `-s tools/build_vehicles.gd` | builds the cars, bikes and guns from `tools/veh` |
| `-s tools/shade.gd` | run after either of the car tools: one simple shadow per car |
| `-s tools/build_car.gd` | puts the sports car together; needs `CarConcept.glb` from the Khronos glTF Sample Assets saved as `car/car.glb` |
| `tools/make_people.py` | makes the bodies and their movements |

Sources of everything borrowed are in `CREDITS.txt`.
