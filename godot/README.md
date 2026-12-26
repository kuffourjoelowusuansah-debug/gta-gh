# Open World: Godot trial

One street, one driver, one car and one mission, made with Godot 4.7.2.

## Open it
1. Get "Godot Engine 4.7.2" (the standard version, not .NET) from godotengine.org and unzip it.
2. Start Godot, choose Import, and pick `project.godot` in this folder.
3. Press F5 to play.

Keys: W A S D to walk and drive, Shift to run, E to get in or out, Space to drift, H for the horn, Esc to pause.

## Where things are
| Folder | What |
| --- | --- |
| `scripts/game.gd` | the mission, camera and controls |
| `scripts/car.gd` | how the car drives |
| `scripts/pad.gd`, `scripts/ui.gd` | touch controls and screens |
| `tools/build_town.gd` | builds the street; change it and run `godot --headless --path . -s tools/build_town.gd` |
| `tools/build_car.gd` | puts the car together; needs `CarConcept.glb` from the Khronos glTF Sample Assets saved as `car/car.glb` |
| `tools/play.tscn`, `tools/touch.tscn`, `tools/turn.tscn` | play the mission alone, test the touch controls, measure the steering |

Sources of everything borrowed are in `CREDITS.txt`.
