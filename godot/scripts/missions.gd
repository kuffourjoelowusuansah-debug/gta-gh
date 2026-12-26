class_name Missions
## The story, one job after another. A step says what to do, where, and where you start again after failing.
## do: enter, pickup, drive, reach, fight, take, race, chase, lose, wreck
## at_start: me = where you stand, car = [kind, place, turn], in = you sit in it, with = the doctor is in it too

const HOTEL := Vector3(-6.7, 0, 46)
const SALON := Vector3(-70.6, 0, -58)
const CORNER := Vector3(70.6, 0, -66)
const RED := ["sports", Vector3(6.7, 0, 66), PI]

const ALL := [
	{"id": "driver", "title": "The missing driver", "about": "Dr. Owusu's driver never came, and she has a talk to give.", "pay": 400, "par": [45, 62], "steps": [
		{"do": "enter", "sign": "Get in the red car", "at_start": {"me": Vector3(10, 0, 59), "car": RED}, "say": [
			["Kojo", "Kwame! A Dr. Owusu just rang. Her driver never came, and she has a talk to give at the Palm Court Hotel."],
			["Kwame", "How long has she got?"],
			["Kojo", "Not long. She's on the back street, two corners from you. Take the red car, and don't scratch it."]]},
		{"do": "pickup", "sign": "Dr. Owusu", "at": CORNER, "stand": Vector3(68.3, 0, -65), "at_start": {"car": RED, "in": true}, "say": [["Kwame", "All right, doctor. Hold on."]]},
		{"do": "drive", "sign": "Bright Star Salon", "at": SALON, "time": 100, "errand": true, "at_start": {"car": ["sports", CORNER, PI], "in": true, "with": true}, "say": [
			["Dr. Owusu", "Thank you for coming. The Palm Court, please. In that room are the only people who can pay for my telescope."],
			["Dr. Owusu", "Wait, my notes! I left them at the salon on the other side of town. We have to stop there first."],
			["Kwame", "Seat belt on, then."]]},
		{"do": "drive", "sign": "Palm Court Hotel", "at": HOTEL, "keep_time": 50, "drop": true, "at_start": {"car": ["sports", SALON, 0.0], "in": true, "with": true}, "say": [
			["Dr. Owusu", "Got them. Now the hotel, as fast as you can."],
			["Kwame", "What does the telescope look for?"],
			["Dr. Owusu", "Rocks. Big ones, coming this way."]]}],
		"end": [["Dr. Owusu", "You got me here, and in one piece. Keep my number, Kwame. I think I'll need a driver again."]]},

	{"id": "folder", "title": "Three men and a folder", "about": "The men who beat up her driver have the plans of the telescope.", "pay": 600, "par": [75, 120], "steps": [
		{"do": "reach", "sign": "The west back street", "at": Vector3(-67.5, 0, 26), "r": 9.0, "at_start": {"me": Vector3(10, 0, 59), "car": RED}, "say": [
			["Dr. Owusu", "Kwame, they found my driver. Three men beat him and took the folder with the plans of my telescope."],
			["Kwame", "Did he say where they went?"],
			["Dr. Owusu", "They hang about on the back street, west side. Please, no guns. I only want my folder."]]},
		{"do": "fight", "sign": "Beat all three", "foes": [[Vector3(-67.4, 0, 38), "fists", 65], [Vector3(-66.2, 0, 41), "fists", 65], [Vector3(-68, 0, 43), "fists", 90]], "at_start": {"me": Vector3(-67.5, 0, 25), "car": ["sports", Vector3(-71.6, 0, 18), 0.0]}, "say": [
			["Kwame", "That folder isn't yours."],
			["Stranger", "Then come and take it, taxi man."]]},
		{"do": "take", "sign": "Pick up the folder", "item": "folder", "at": Vector3(-66.6, 0, 45), "at_start": {"me": Vector3(-67.5, 0, 36), "car": ["sports", Vector3(-71.6, 0, 18), 0.0]}, "say": [["Kwame", "Stay down."]]},
		{"do": "drive", "sign": "Palm Court Hotel", "at": HOTEL, "at_start": {"me": Vector3(-67.5, 0, 44), "car": ["sports", Vector3(-71.6, 0, 18), 0.0]}, "say": [
			["Dr. Owusu", "You have it? Bring it to the hotel. And look inside. Somebody wrote a price on the first page."]]}],
		"end": [["Dr. Owusu", "This is not the writing of a street thief. Somebody is paying them, and paying well."], ["Kwame", "Then I'll find out who."]]},

	{"id": "race", "title": "Faster than Ray", "about": "Ray the courier saw who paid them. He only talks to people who can beat him.", "pay": 700, "gun": "pistol", "par": [62, 78], "steps": [
		{"do": "enter", "kind": "superbike", "sign": "Get on the orange bike", "at_start": {"me": Vector3(11.6, 0, -31), "car": ["superbike", Vector3(5.2, 0, -30), PI]}, "say": [
			["Ray", "You want a name? I carried the envelope. But I don't hand things to slow people."],
			["Kwame", "Then what do you want?"],
			["Ray", "One lap of the whole town. That bike is yours for today. Beat me and you get the name."]]},
		{"do": "race", "sign": "Beat Ray", "rival": Vector3(2.6, 0, -30), "way": [1, 0, 3, 4, 5, 8, 7, 4], "at_start": {"car": ["superbike", Vector3(5.2, 0, -30), PI], "in": true}, "say": [["Ray", "Try to keep my back light in sight."]]}],
		"end": [["Ray", "Nobody has done that before. The man with the envelope works for Viktor Crane."], ["Ray", "Take this pistol as well. If you go looking for Crane, you'll want it."]]},

	{"id": "lens", "title": "The lens", "about": "Crane's men are driving away with the heart of the telescope.", "pay": 900, "par": [120, 190], "arms": "pistol", "steps": [
		{"do": "chase", "sign": "Ram the green car", "car": "cruiser", "from": Vector3(-3.2, 0, 20), "at_start": {"car": ["sports", Vector3(-6.4, 0, -18), 0.0], "in": true}, "say": [
			["Dr. Owusu", "Kwame! They broke into my room. The lens is gone. It took four years to grind!"],
			["Kwame", "I see them. Green car, driving off right in front of me."],
			["Dr. Owusu", "Stop them, but please, the lens is glass."]]},
		{"do": "fight", "sign": "Stop the men in the car", "near_car": true, "foes": [[Vector3(-8, 0, 60), "pistol", 80], [Vector3(-11, 0, 62), "fists", 90]], "at_start": {"me": Vector3(-6, 0, 45), "car": ["sports", Vector3(-6.4, 0, 38), 0.0]}, "say": [["Stranger", "It's the taxi driver! Get rid of him!"]]},
		{"do": "take", "sign": "Take the lens", "item": "case", "at": Vector3(-9.5, 0, 60), "near_car": true, "stars": 2, "at_start": {"me": Vector3(-6, 0, 45), "car": ["sports", Vector3(-6.4, 0, 38), 0.0]}},
		{"do": "lose", "sign": "Get away from the police", "stars": 2, "at_start": {"me": Vector3(-9.5, 0, 60), "car": ["sports", Vector3(-6.4, 0, 54), 0.0]}, "say": [
			["Kwame", "I have it. But half the street called the police, and it looks like I robbed somebody."],
			["Dr. Owusu", "Then don't bring them here! Lose them first."]]},
		{"do": "drive", "sign": "Palm Court Hotel", "at": HOTEL, "at_start": {"car": ["sports", Vector3(71.8, 0, 60), PI], "in": true}, "say": [["Kwame", "They're gone. I'm on my way."]]}],
		"end": [["Dr. Owusu", "Not one scratch. Tonight I can finish the numbers."], ["Kwame", "What numbers?"], ["Dr. Owusu", "The ones Crane doesn't want anybody to see. There is a rock coming, and he knows where it will fall."]]},

	{"id": "door", "title": "Hold the door", "about": "Dr. Owusu needs a few more minutes. Crane's men are on the way.", "pay": 1200, "par": [110, 170], "arms": "pistol", "steps": [
		{"do": "reach", "sign": "The hotel door", "at": Vector3(-11.6, 0, 46), "r": 3.0, "at_start": {"me": Vector3(10, 0, 59), "car": RED}, "say": [
			["Dr. Owusu", "I am sending everything to the newspapers, but the hotel line is slow. And there are men in the street, looking up at my window."],
			["Kwame", "Lock the door. I'll be downstairs."]]},
		{"do": "fight", "sign": "Keep them out", "guard": Vector3(-11.6, 0, 46), "ammo": 60, "foes": [[Vector3(-11.7, 0, 84), "pistol", 60], [Vector3(11.7, 0, 78), "pistol", 60], [Vector3(-11.7, 0, 12), "fists", 90]], "at_start": {"me": Vector3(-11.6, 0, 46), "car": RED}, "say": [["Kwame", "Here they come."]]},
		{"do": "fight", "sign": "Keep them out", "guard": Vector3(-11.6, 0, 46), "ammo": 45, "foes": [[Vector3(-11.7, 0, 10), "pistol", 70], [Vector3(11.7, 0, 16), "smg", 70], [Vector3(11.7, 0, 90), "pistol", 60], [Vector3(-11.7, 0, 92), "fists", 90]], "at_start": {"me": Vector3(-11.6, 0, 46), "car": RED}, "say": [["Dr. Owusu", "Half of it is sent! How is it down there?"], ["Kwame", "Busy. Stay away from the window."]]},
		{"do": "fight", "sign": "The last of them", "guard": Vector3(-11.6, 0, 46), "ammo": 60, "foes": [[Vector3(-11.7, 0, 88), "smg", 80], [Vector3(11.7, 0, 84), "shotgun", 90], [Vector3(11.7, 0, 10), "smg", 80], [Vector3(-11.7, 0, 9), "pistol", 80]], "at_start": {"me": Vector3(-11.6, 0, 46), "car": RED}, "say": [["Dr. Owusu", "One more minute. Only one!"]]}],
		"end": [["Dr. Owusu", "Sent! Every newspaper in the country has it."], ["Kwame", "Good. Now pack. We can't stay here."]]},

	{"id": "van", "title": "Out of town", "about": "Crane has bought the police. Get Dr. Owusu out, then finish it.", "pay": 2000, "gun": "smg", "arms": "smg", "par": [170, 260], "steps": [
		{"do": "lose", "sign": "Lose the police", "stars": 2, "with": true, "at_start": {"car": ["sports", Vector3(-6.7, 0, 46), 0.0], "in": true, "with": true}, "say": [
			["Dr. Owusu", "Why are the police outside? I called them for help!"],
			["Kwame", "Crane called them first. Head down, doctor."]]},
		{"do": "drive", "sign": "Kojo's safe house", "at": Vector3(70.6, 0, -92), "drop": true, "at_start": {"car": ["sports", Vector3(71.8, 0, 60), PI], "in": true, "with": true}, "say": [["Kwame", "Kojo has a room on the east side. Nobody will look for you there."]]},
		{"do": "wreck", "sign": "Destroy Crane's van", "kind": "trotro", "van": [Vector3(-71.8, 0, -84), 0.0], "ammo": 120, "foes": [[Vector3(-67.6, 0, -78), "smg", 80], [Vector3(-67.4, 0, -88), "pistol", 80], [Vector3(-67.8, 0, -94), "rifle", 90], [Vector3(-74, 0, -76), "pistol", 80]], "at_start": {"me": Vector3(68.5, 0, -92), "car": ["sports", Vector3(70.6, 0, -92), PI]}, "say": [
			["Dr. Owusu", "He has a van full of his own machines. With those he can still tell the world that I'm lying."],
			["Kwame", "Where is it?"],
			["Dr. Owusu", "West back street, north end. Kwame, there are four men with it."]]},
		{"do": "lose", "sign": "Get away", "stars": 3, "at_start": {"me": Vector3(-67.5, 0, -60), "car": ["sports", Vector3(-71.8, 0, -54), 0.0]}, "say": [["Kwame", "That's the end of the van. Now I need to not be here."]]}],
		"end": [["Dr. Owusu", "It is on every radio, Kwame. They believe us. They are pointing real telescopes at it now."], ["Kwame", "And the rock?"], ["Dr. Owusu", "Still coming. But now we have two years, and friends. I'll need a driver."]]},
]
