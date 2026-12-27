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

	{"id": "door", "title": "Hold the door", "about": "Dr. Owusu needs a few more minutes. Crane's men are on the way.", "pay": 1200, "par": [60, 110], "arms": "pistol", "steps": [
		{"do": "reach", "sign": "The hotel door", "at": Vector3(-11.6, 0, 46), "r": 3.0, "at_start": {"me": Vector3(10, 0, 59), "car": RED}, "say": [
			["Dr. Owusu", "I am sending everything to the newspapers, but the hotel line is slow. And there are men in the street, looking up at my window."],
			["Kwame", "Lock the door. I'll be downstairs."]]},
		{"do": "fight", "sign": "Keep them out", "guard": Vector3(-11.6, 0, 46), "ammo": 60, "foes": [[Vector3(-11.7, 0, 84), "pistol", 60], [Vector3(11.7, 0, 78), "pistol", 60], [Vector3(-11.7, 0, 12), "fists", 90]], "at_start": {"me": Vector3(-11.6, 0, 46), "car": RED}, "say": [["Kwame", "Here they come."]]},
		{"do": "fight", "sign": "Keep them out", "guard": Vector3(-11.6, 0, 46), "ammo": 45, "foes": [[Vector3(-11.7, 0, 10), "pistol", 70], [Vector3(11.7, 0, 16), "smg", 70], [Vector3(11.7, 0, 90), "pistol", 60], [Vector3(-11.7, 0, 92), "fists", 90]], "at_start": {"me": Vector3(-11.6, 0, 46), "car": RED}, "say": [["Dr. Owusu", "Half of it is sent! How is it down there?"], ["Kwame", "Busy. Stay away from the window."]]},
		{"do": "fight", "sign": "The last of them", "guard": Vector3(-11.6, 0, 46), "ammo": 60, "foes": [[Vector3(-11.7, 0, 88), "smg", 80], [Vector3(11.7, 0, 84), "shotgun", 90], [Vector3(11.7, 0, 10), "smg", 80], [Vector3(-11.7, 0, 9), "pistol", 80]], "at_start": {"me": Vector3(-11.6, 0, 46), "car": RED}, "say": [["Dr. Owusu", "One more minute. Only one!"]]}],
		"end": [["Dr. Owusu", "Sent! Every newspaper in the country has it."], ["Kwame", "Good. Now pack. We can't stay here."]]},

	{"id": "van", "title": "Out of town", "about": "Crane has bought the police. Get Dr. Owusu out, then finish it.", "pay": 2000, "gun": "smg", "arms": "smg", "par": [130, 200], "steps": [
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

	# ---------------------------------------------------------------- London
	{"id": "money", "place": "london", "by": "Claire", "title": "Follow the money", "about": "Somebody in London pays Crane's bills. Claire has seen the car.", "pay": 1000, "par": [150, 210], "arms": "pistol", "steps": [
		{"do": "enter", "sign": "Get in the red car", "say": [
			["Claire", "You're Dr. Owusu's driver? Good. I kept the books at Crane's bank until I read them."],
			["Kwame", "What's in them?"],
			["Claire", "Half a billion for something he calls the pusher. A black car takes the cash across London every day. I want to know where."]]},
		{"do": "tail", "sign": "Follow the black car", "way": "7", "car": "sedan", "paint": "101418", "at_start": {"in": true}, "say": [
			["Claire", "There! Stay behind them, but not close enough to read their number plate."]]},
		{"do": "fight", "sign": "Stop the couriers", "foes": [["beside", "pistol", 70], [["beside", Vector3(2, 0, 3)], "fists", 90], [["beside", Vector3(-2, 0, -4)], "pistol", 70]], "at_start": {"at": "there"}, "say": [["Stranger", "That car has been behind us since the river. Get him!"]]},
		{"do": "take", "sign": "Take the ledger", "item": "folder", "at": ["beside", Vector3(0, 0, 1)], "at_start": {"at": "there"}},
		{"do": "drive", "sign": "Big Ben", "at": "road Big Ben", "at_start": {"at": "there", "in": true}, "say": [["Claire", "Bring it to me at Big Ben. And drive like somebody with nothing to hide."]]}],
		"end": [["Claire", "Here it is. The pusher moves rocks in space. It could push yours away."], ["Kwame", "That's good news, isn't it?"], ["Claire", "Not if he's the one steering. He means to sell the safe countries their safety. The next payment leaves by boat, tonight."]]},
	{"id": "thames", "place": "london", "by": "Claire", "title": "Thames run", "about": "The last payment is leaving London by water. So are you.", "pay": 1100, "par": [100, 140], "arms": "smg", "steps": [
		{"do": "enter", "kind": "boat", "sign": "Get in the speedboat", "at_start": {"kind": "boat"}, "say": [
			["Claire", "They cast off a minute ago. I've borrowed you a boat. Please don't ask from whom."],
			["Kwame", "I've never driven one."],
			["Claire", "It's a car with no brakes. Off you go!"]]},
		{"do": "gates", "sign": "Through the buoys", "way": "water 7", "r": 13.0, "time": 75, "late": "They were out at sea before you were round the bend.", "at_start": {"kind": "boat", "in": true}, "say": [["Claire", "Keep between the buoys or you'll be on the mud. I can see them ahead of you."]]},
		{"do": "chase", "sign": "Stop the grey boat", "car": "boat", "way": "water 9", "gap": 30.0, "bar": "Their boat", "away": "They reached the sea, with the money.", "at_start": {"kind": "boat", "in": true}, "say": [["Kwame", "I see them."], ["Claire", "Shoot the engine, not the money!"]]}],
		"end": [["Claire", "Eleven million, and a list of names. The first one is in Paris, and he's an engineer."], ["Kwame", "What did he build?"], ["Claire", "Ask him quickly. Somebody has crossed him out."]]},
	# ---------------------------------------------------------------- Paris
	{"id": "bombs", "place": "paris", "by": "Tomas", "title": "Four under Paris", "about": "Crane is getting rid of the man who built the pusher, and he doesn't mind who else gets hurt.", "pay": 1200, "par": [170, 230], "arms": "smg", "steps": [
		{"do": "enter", "sign": "Get in the red car", "say": [
			["Tomas", "I drew the engine of the pusher. Now they've put four bombs in the city, and sent me the bill."],
			["Kwame", "Where?"],
			["Tomas", "In the places I love best. They know me well. I can stop them, if you hold the phone to each one."]]},
		{"do": "fix", "sign": "Switch off the bombs", "word": "Switching it off", "thing": "bomb", "secs": 4.0, "time": 280, "late": "The first one went off. You heard it from three streets away.",
			"way": [["home", Vector3(20, 0, 90), "kerb"], ["Arc de Triomphe", Vector3(0, 0, 30), "kerb"], ["home", Vector3(-70, 0, -60), "kerb"], ["Eiffel Tower", Vector3(60, 0, 0), "kerb"]], "at_start": {"in": true}, "say": [
			["Tomas", "Red light, black box. Get out, stand close, and don't move until I tell you."]]},
		{"do": "fight", "sign": "The men who put them there", "foes": [[["Eiffel Tower", Vector3(38, 0, 14)], "smg", 80], [["Eiffel Tower", Vector3(44, 0, -10)], "pistol", 80], [["Eiffel Tower", Vector3(30, 0, 22)], "pistol", 80], [["Eiffel Tower", Vector3(46, 0, 6)], "fists", 110]], "at_start": {"at": "Eiffel Tower"}, "say": [["Tomas", "That was the last! But you aren't alone down there!"]]}],
		"end": [["Tomas", "Paris is still standing. Thank you."], ["Tomas", "The pusher has a key, a small one. Crane wears it round his neck, and tomorrow he'll be at the race."], ["Kwame", "What race?"]]},
	{"id": "prix", "place": "paris", "by": "Rosa", "title": "The night prize", "about": "The winner shakes hands with Viktor Crane. You need to be that close.", "pay": 1500, "par": [150, 195], "steps": [
		{"do": "enter", "sign": "Get in the red car", "say": [
			["Rosa", "So you're the taxi driver. Three of us have won this before. You haven't."],
			["Kwame", "I only need to win it once."],
			["Rosa", "Then stay off the kerbs. They cost me a wheel last year."]]},
		{"do": "race", "sign": "Beat all three", "way": "13", "rivals": [["sports", "Rosa"], ["sports", "Anton"], ["cruiser", "Silas"]], "at_start": {"in": true}, "say": [["Rosa", "See you at the finish!"]]}],
		"end": [["Viktor Crane", "A taxi driver. How charming. You smell of petrol."], ["Kwame", "And you smell of other people's money."], ["Viktor Crane", "Enjoy your cup. By the time it's full of dust, you'll be paying me to stay alive."], ["Tomas", "Did you see the key? I took a picture of it. Farah in Cairo can read the marks."]]},
	# ---------------------------------------------------------------- Cairo
	{"id": "siege", "place": "cairo", "by": "Farah", "title": "Siege at the pyramids", "about": "Farah found where the first piece of the pusher fell. Crane's private army found Farah.", "pay": 1600, "par": [90, 140], "arms": "rifle", "gun": "rifle", "steps": [
		{"do": "drive", "sign": "The pyramids", "at": "road The Pyramids", "at_start": {"in": true}, "say": [
			["Farah", "The marks on the key are a place in the sand, right behind the pyramids. I'm digging there now."],
			["Kwame", "Alone?"],
			["Farah", "Not any more. There are trucks coming. Hurry!"]]},
		{"do": "fight", "sign": "Hold the camp", "foes": [[["camp", Vector3(-26, 0, 8)], "pistol", 80], [["camp", Vector3(-30, 0, -6)], "pistol", 80], [["camp", Vector3(-24, 0, 20)], "smg", 80], [["camp", Vector3(-34, 0, 2)], "fists", 120]], "at_start": {"at": "camp"}, "say": [["Farah", "Here they come! Keep behind the stones!"]]},
		{"do": "fight", "sign": "The second wave", "foes": [[["camp", Vector3(24, 0, -22)], "smg", 80], [["camp", Vector3(30, 0, -14)], "rifle", 80], [["camp", Vector3(8, 0, -34)], "pistol", 80], [["camp", Vector3(-10, 0, -34)], "pistol", 80], [["camp", Vector3(20, 0, -30)], "shotgun", 100]], "at_start": {"at": "camp"}, "say": [["Farah", "More of them, from the other side!"], ["Kwame", "How many friends does this man have?"]]},
		{"do": "take", "sign": "Take the piece", "item": "case", "at": ["camp", Vector3(3, 0, 4)], "at_start": {"at": "camp"}, "say": [["Farah", "That's the one. It's warm. After two years in the sand, it's still warm."]]}],
		"end": [["Farah", "It's a guide. With the key it points the pusher wherever you like."], ["Kwame", "At a rock."], ["Farah", "Or at a city. We must get it out of Egypt, and the roads are full of his men. Can you fly?"]]},
	{"id": "wings", "place": "cairo", "by": "Maya", "title": "Desert wings", "about": "Every road out of Cairo is watched. The sky isn't, yet.", "pay": 1600, "par": [150, 200], "steps": [
		{"do": "enter", "kind": "airplane", "sign": "Get in the light plane", "at_start": {"kind": "airplane"}, "say": [
			["Maya", "Farah says you drive well. This is easier. There's nothing up there to hit."],
			["Kwame", "And coming down?"],
			["Maya", "That's the part we practise."]]},
		{"do": "gates", "sign": "Fly through the rings", "way": ["air", "The Pyramids", 330, 110, 7, 1.2], "r": 26.0, "health": true, "at_start": {"kind": "airplane", "in": true}, "say": [
			["Maya", "Gas on. Along the taxi way, onto the runway, and when we're fast, pull up gently."],
			["Maya", "I've hung smoke rings round the pyramids for you. Go through all of them."]]},
		{"do": "swarm", "sign": "Shoot them down", "kind": "airplane", "n": 2, "health": true, "at_start": {"kind": "airplane", "sky": ["The Pyramids", Vector3(0, 170, 0)]}, "say": [["Maya", "Two planes behind us, black ones. Those aren't mine!"], ["Kwame", "You said there was nothing to hit."]]},
		{"do": "land", "sign": "Land on the runway", "at": "runway", "at_start": {"kind": "airplane", "sky": Vector3(655, 85, -640)}, "say": [["Maya", "You'll do. Now bring her down. Slow, low and level, and let the runway come to you."]]}],
		"end": [["Maya", "You bent nothing. I'm almost proud."], ["Farah", "The next piece is in Tokyo. A small chip, in a big company, that belongs to Crane."]]},
	# ---------------------------------------------------------------- Tokyo
	{"id": "neon", "place": "tokyo", "by": "Haruka", "title": "Neon run", "about": "Haruka knows every door in Crane's company. First she wants to know you.", "pay": 1700, "par": [95, 130], "steps": [
		{"do": "enter", "kind": "superbike", "sign": "Get on the bike", "at_start": {"kind": "superbike"}, "say": [
			["Haruka", "I ride at night because the city is honest then. Ride with me and I'll know if you are."],
			["Kwame", "And if I win?"],
			["Haruka", "Then I'll be surprised, and you'll have a friend in Tokyo."]]},
		{"do": "race", "sign": "Beat Haruka", "way": "13", "rivals": [["superbike", "Haruka"], ["okada", "Mr. Lee"]], "at_start": {"kind": "superbike", "in": true}, "say": [["Haruka", "Left side of the road, driver. Remember that."]]}],
		"end": [["Haruka", "I'm surprised."], ["Haruka", "My boss carries the chip home himself every evening. He's afraid of his own guards."]]},
	{"id": "shadow", "place": "tokyo", "by": "Haruka", "title": "Shadow", "about": "Follow a frightened man home without becoming one of the things he's afraid of.", "pay": 1800, "par": [170, 230], "arms": "pistol", "steps": [
		{"do": "enter", "sign": "Get in the red car", "say": [["Haruka", "He leaves in one minute. White car. If he sees you he'll drive to the police, and they belong to Crane too."]]},
		{"do": "tail", "sign": "Follow the white car", "way": "8", "car": "sedan", "paint": "ecebe4", "at_start": {"in": true}, "say": [["Haruka", "Let other cars in between. Breathe."]]},
		{"do": "meet", "sign": "Talk to him", "who": "Mr. Lee", "at": "beside", "at_start": {"at": "there"}, "talk": [
			["Mr. Lee", "Please! Take the car, take my watch."],
			["Kwame", "I don't want your watch. I want to stop a rock."],
			["Mr. Lee", "You're with Dr. Owusu? Then take this chip, quickly. I pressed the alarm when I saw you. I'm so sorry."]]},
		{"do": "lose", "sign": "Get away from the police", "stars": 3, "at_start": {"at": "there"}, "say": [["Haruka", "Every police car in the ward is coming. Go!"]]},
		{"do": "drive", "sign": "Meet Haruka", "at": "road home", "at_start": {"at": "Tokyo Tower", "in": true}, "say": [["Haruka", "I hear no sirens. Come home."]]}],
		"end": [["Haruka", "Guide, chip and key. Two out of three."], ["Kwame", "And the pusher itself?"], ["Haruka", "In pieces, on a ship. The ship docks in Sydney on Friday."]]},
	# ---------------------------------------------------------------- Sydney
	{"id": "cup", "place": "sydney", "by": "Bruce", "title": "Harbour cup", "about": "Only the boats in the race may pass Crane's ship. So you're in the race.", "pay": 1900, "par": [75, 110], "steps": [
		{"do": "enter", "kind": "boat", "sign": "Get in the speedboat", "at_start": {"kind": "boat"}, "say": [
			["Bruce", "Harbour's shut for the cup, mate. Unless you've got a number on your boat."],
			["Kwame", "How do I get a number?"],
			["Bruce", "I've painted it on already. Win, and nobody will ask why you slowed down by that ship."]]},
		{"do": "race", "sign": "Win the cup", "way": "water 12", "rivals": [["boat", "Rosa"], ["boat", "Tomas"]], "at_start": {"kind": "boat", "in": true}, "say": [["Rosa", "You again! I hope you can swim."]]}],
		"end": [["Bruce", "And that, my friend, is how you win a harbour cup."], ["Kwame", "I saw the crates. They're loading them on a lorry."], ["Bruce", "Then we'd better have a lorry of our own."]]},
	{"id": "convoy", "place": "sydney", "by": "Bruce", "title": "Red dust convoy", "about": "One lorry, one road, and everybody wants what's inside.", "pay": 2000, "par": [220, 300], "arms": "rifle", "steps": [
		{"do": "enter", "kind": "cruiser", "sign": "Get in the big car", "at_start": {"kind": "cruiser"}, "say": [
			["Bruce", "I swapped the crates while they had lunch. The pusher is in my van now, and they've noticed."],
			["Kwame", "I'll clear the road. You just keep driving."]]},
		{"do": "escort", "sign": "Guard the van", "bar": "Bruce's van", "way": "10", "car": "trotro", "name": "Bruce", "ambush": [2, 5, 8], "gang": [["pistol", 70], ["pistol", 70], ["fists", 100]], "lost": "The van is burning, and the pusher with it.", "at_start": {"kind": "cruiser", "in": true}, "say": [["Bruce", "Stay close! If I see trouble I'll stop and keep my head down."]]}],
		"end": [["Bruce", "Not one hole in her. Well, eleven. But none in the crates."], ["Dr. Owusu", "Kwame, we have the pusher! All it needs is the key, and I know where Crane keeps it. He's in Rio, for the party."]]},
	# ---------------------------------------------------------------- Rio
	{"id": "carnival", "place": "rio", "by": "Mateo", "title": "Carnival of bullets", "about": "Crane's hired men dance badly. That's how Mateo knows which ones they are.", "pay": 2100, "par": [90, 140], "arms": "shotgun", "gun": "shotgun", "steps": [
		{"do": "drive", "sign": "Copacabana square", "at": "road Copacabana square", "at_start": {"in": true}, "say": [
			["Mateo", "The whole town is in the street tonight. So are Crane's men, in borrowed shirts."],
			["Kwame", "How do I tell them from the dancers?"],
			["Mateo", "They're the ones who can't."]]},
		{"do": "fight", "sign": "Crane's men", "foes": [[["Copacabana square", Vector3(12, 0, 6)], "pistol", 80], [["Copacabana square", Vector3(-10, 0, 10)], "smg", 80], [["Copacabana square", Vector3(6, 0, -12)], "pistol", 80], [["Copacabana square", Vector3(-12, 0, -8)], "fists", 120], [["Copacabana square", Vector3(0, 0, 15)], "shotgun", 80]], "at_start": {"at": "Copacabana square"}, "say": [["Silas", "That's him! Mr. Crane pays double for the driver!"]]},
		{"do": "chase", "sign": "Stop Silas", "car": "sports", "paint": "e2b03a", "way": "10", "bar": "Silas", "away": "Silas got away, and the key with him.", "at_start": {"at": "Copacabana square", "in": true}, "say": [["Mateo", "Silas has the key! Yellow car! Go, go!"]]},
		{"do": "take", "sign": "Take the key", "item": "case", "at": "beside", "near_car": true, "at_start": {"at": "home"}, "say": [["Silas", "All right! All right. He doesn't pay me enough for this."]]}],
		"end": [["Mateo", "The key! Now you'll have the whole world after you."], ["Kwame", "I'm getting used to it."], ["Maya", "Kwame, it's Maya. There's a storm coming in, and Crane's planes are coming with it. Get to the airport."]]},
	{"id": "storm", "place": "rio", "by": "Maya", "title": "Storm over the mountain", "about": "Four black planes stand between you and the sea.", "pay": 2300, "par": [150, 220], "steps": [
		{"do": "enter", "kind": "airplane", "sign": "Get in the light plane", "at_start": {"kind": "airplane"}, "say": [["Maya", "Remember Cairo? Same again, but more of it."], ["Kwame", "How much more?"], ["Maya", "Double."]]},
		{"do": "gates", "sign": "Up over the city", "way": [Vector3(655, 70, 440), Vector3(420, 130, 560), Vector3(120, 160, 470)], "r": 34.0, "health": true, "at_start": {"kind": "airplane", "in": true}, "say": [["Maya", "Take off to the south and climb over the bay."]]},
		{"do": "swarm", "sign": "Shoot them down", "kind": "airplane", "n": 4, "health": true, "at_start": {"kind": "airplane", "sky": Vector3(120, 180, 420), "turn": 3.1}, "say": [["Maya", "Here they are. Don't fly straight for more than a breath."]]},
		{"do": "land", "sign": "Land on the runway", "at": "runway", "at_start": {"kind": "airplane", "sky": Vector3(655, 85, -640)}, "say": [["Maya", "The sky is yours. Come home before the rain does."]]}],
		"end": [["Dr. Owusu", "We have everything: pusher, guide, chip and key. There's one problem left."], ["Kwame", "Only one?"], ["Dr. Owusu", "The rock is early. We don't have two years. We have eleven days, and we need a rocket. Come to New York."]]},
	# ---------------------------------------------------------------- New York
	{"id": "tower", "place": "newyork", "by": "Dr. Owusu", "title": "The tower", "about": "The rocket is ready. The launch codes are not, because Crane bought them.", "pay": 2400, "par": [170, 230], "arms": "smg", "steps": [
		{"do": "drive", "sign": "Empire State Building", "at": "road Empire State Building", "at_start": {"in": true, "with": true}, "say": [
			["Dr. Owusu", "The launch director is on our side, but Crane's people hold the codes. They work out of the big tower."],
			["Kwame", "Then I'll go and ask nicely."],
			["Dr. Owusu", "I packed you a machine gun, in case nicely takes too long."]], "drop": true},
		{"do": "fight", "sign": "Guards at the door", "foes": [[["there", Vector3(5, 0, 9)], "smg", 80], [["there", Vector3(-5, 0, 13)], "pistol", 80], [["there", Vector3(6, 0, -12)], "smg", 80], [["there", Vector3(-6, 0, -9)], "rifle", 80], [["there", Vector3(4, 0, 18)], "fists", 130]], "at_start": {"at": "Empire State Building"}, "say": [["Stranger", "The building is closed, sir. For ever."]]},
		{"do": "take", "sign": "Take the codes", "item": "folder", "at": ["there", Vector3(4, 0, 12)], "at_start": {"at": "Empire State Building"}},
		{"do": "lose", "sign": "Get away from the police", "stars": 3, "at_start": {"at": "Empire State Building"}, "say": [["Kwame", "Got them. And the whole of New York got me."]]},
		{"do": "drive", "sign": "The airport", "at": "road airport", "at_start": {"at": "home", "in": true}, "say": [["Launch director", "I hear you have something of mine. The pad is behind the airport. Come quickly."]]}],
		"end": [["Launch director", "These are the codes. We can fly tonight."], ["Dr. Owusu", "The crew is one short. The station needs somebody who can steer anything."], ["Kwame", "Doctor, I drive taxis."], ["Dr. Owusu", "Exactly."]]},
	{"id": "countdown", "place": "newyork", "by": "Launch director", "title": "Countdown", "about": "Everything Crane has left is on its way to the launch pad.", "pay": 3000, "par": [60, 110], "arms": "rifle", "steps": [
		{"do": "fight", "sign": "Defend the rocket", "foes": [[["launch", Vector3(-30, 0, 34)], "smg", 80], [["launch", Vector3(-24, 0, 44)], "pistol", 80], [["launch", Vector3(18, 0, 46)], "rifle", 80], [["launch", Vector3(28, 0, 36)], "pistol", 80]], "at_start": {"at": ["launch", Vector3(0, 0, 9)], "foot": true}, "say": [
			["Launch director", "Fuel is going in. I need five minutes without holes in anything."],
			["Kwame", "I see cars. A lot of cars."]]},
		{"do": "fight", "sign": "The second wave", "foes": [[["launch", Vector3(34, 0, 26)], "shotgun", 90], [["launch", Vector3(38, 0, 40)], "smg", 80], [["launch", Vector3(-36, 0, 28)], "rifle", 80], [["launch", Vector3(-40, 0, 44)], "smg", 80], [["launch", Vector3(0, 0, 52)], "pistol", 80], [["launch", Vector3(8, 0, 56)], "fists", 130]], "at_start": {"at": ["launch", Vector3(0, 0, 9)], "foot": true}, "say": [["Launch director", "Tanks are full! Hold them two more minutes!"]]},
		{"do": "rocket", "sign": "Get in the rocket", "to": "station", "at_start": {"at": ["launch", Vector3(0, 0, 9)], "foot": true}, "say": [["Launch director", "That's it. Get in, get in! We go now or not at all."], ["Dr. Owusu", "Bring my telescope back a nice picture."]]},
		{"do": "meet", "place": "station", "sign": "Commander Sato", "who": "Commander Sato", "at": Vector3(0.55, 1.35, -3.4), "at_start": {"at": Vector3(0, 1.35, 5.4), "foot": true}, "say": [["Kwame", "I'm floating. Nobody told me about the floating."]], "talk": [
			["Commander Sato", "Welcome aboard. You're the pilot?"],
			["Kwame", "I'm the driver."],
			["Commander Sato", "Up here that's the same thing."]]}],
		"end": [["Commander Sato", "The pusher is in our hold. But something is wrong with the station. We're losing power, and it isn't an accident."]]},
	# ---------------------------------------------------------------- space
	{"id": "station", "place": "station", "by": "Commander Sato", "title": "Four hundred kilometres up", "about": "Crane had somebody on the last crew. They left things switched off.", "pay": 3200, "par": [75, 120], "steps": [
		{"do": "fix", "sign": "Switch the boxes back on", "word": "Switching on", "secs": 2.5, "way": [Vector3(0.5, 1.5, -13.0), Vector3(0.0, 1.2, -23.0), Vector3(6.6, 1.35, 3.6)], "at_start": {"at": Vector3(0, 1.35, -2.0), "foot": true}, "say": [
			["Commander Sato", "Three boxes are dead inside, and two out on the skin. Start in here, where there's air."],
			["Kwame", "Which way is up?"],
			["Commander Sato", "Whichever you like."]]},
		{"do": "reach", "sign": "The way out", "at": Vector3(-6.0, 1.35, -10.5), "r": 1.6, "at_start": {"at": Vector3(0, 1.35, -8.0), "foot": true}, "say": [["Ingrid", "Good. Now the outside. The door is on the left, past the middle. Your suit is hanging there."]]},
		{"do": "fix", "out": true, "sign": "Mend the outside boxes", "word": "Mending", "secs": 3.0, "way": [Vector3(-22, 7.6, -4.6), Vector3(18, 7.6, -4.6)], "at_start": {"at": Vector3(-10.6, 1.35, -10.5), "foot": true}, "say": [["Ingrid", "Two boxes on the long beam. Don't look down."], ["Kwame", "I looked down."], ["Ingrid", "Everybody does. That's Africa. Wave."]]},
		{"do": "reach", "out": true, "sign": "Back to the door", "at": Vector3(-10.4, 1.35, -10.5), "r": 2.4, "at_start": {"at": Vector3(-10.6, 3.35, -10.5), "foot": true}, "say": [["Commander Sato", "All lights green. Come back in."]]}],
		"end": [["Commander Sato", "We have power. And we have bad news. Crane has a base on the Moon, with a second pusher."], ["Kwame", "Pointed at the rock?"], ["Commander Sato", "Pushing it. Towards us."]]},
	{"id": "meteors", "place": "station", "by": "Commander Sato", "title": "The far side of the sky", "about": "Three hundred and eighty-four thousand kilometres, then a drive.", "pay": 3500, "par": [130, 190], "steps": [
		{"do": "rocket", "sign": "Get in the ship", "to": "moon", "at_start": {"at": Vector3(0, 1.35, -2.0), "foot": true}, "say": [["Commander Sato", "Professor Lin runs the Moon base. She stopped answering this morning. Take the ship."], ["Kwame", "Is there a map?"], ["Commander Sato", "You can see it from the window."]]},
		{"do": "enter", "place": "moon", "kind": "rover", "sign": "Get in the rover", "at_start": {"at": Vector3(38, 0, 22), "kind": "rover"}, "say": [["Kwame", "I'm standing on the Moon. Kojo is never going to believe this."], ["Professor Lin", "Is somebody there? This is Lin. I'm stuck in the great crater, and stones are falling out of the sky!"]]},
		{"do": "gates", "sign": "To the great crater", "rocks": 1.0, "health": true, "way": [Vector3(-10, 0, 44), Vector3(-70, 0, 20), Vector3(-105, 0, -45), Vector3(-128, 0, -104)], "r": 9.0, "at_start": {"at": Vector3(38, 0, 22), "kind": "rover", "in": true}, "say": [["Professor Lin", "Pieces of the rock. The first ones. Keep moving and they'll land where you were."]]},
		{"do": "pickup", "rider": "Professor Lin", "sign": "Professor Lin", "at": Vector3(-140, 0, -120), "stand": Vector3(-144, 0, -120), "at_start": {"at": Vector3(-105, 0, -60), "kind": "rover", "in": true}},
		{"do": "drive", "drop": true, "rocks": 1.2, "health": true, "sign": "Moon base", "at": Vector3(24, 0, 6), "at_start": {"at": Vector3(-134, 0, -118), "kind": "rover", "in": true, "with": true}, "say": [["Professor Lin", "You came from Earth to fetch me?"], ["Kwame", "I've had longer trips to the airport."]]}],
		"end": [["Professor Lin", "Crane's base is past the ridge. He has guards with saucers. I thought I was dreaming."], ["Kwame", "Saucers."], ["Professor Lin", "One of them landed here yesterday. The door is open. The seat is still warm."]]},
	{"id": "saucers", "place": "moon", "by": "Professor Lin", "title": "Borrowed saucer", "about": "The only way over the ridge is in one of Crane's own machines.", "pay": 3800, "par": [130, 190], "steps": [
		{"do": "enter", "kind": "ufo", "sign": "Get in the saucer", "at_start": {"at": Vector3(62, 0, 30), "kind": "ufo"}, "say": [["Professor Lin", "No wheels, no wings. It goes where you lean."], ["Kwame", "Then it's a very quiet motorbike."]]},
		{"do": "gates", "sign": "Low over the ridge", "way": [Vector3(110, 34, -30), Vector3(150, 40, -90), Vector3(180, 52, -150), Vector3(215, 48, -195)], "r": 22.0, "health": true, "at_start": {"at": Vector3(62, 0, 30), "kind": "ufo", "in": true}, "say": [["Professor Lin", "Fly low, or his radar will see you."]]},
		{"do": "swarm", "sign": "Shoot them down", "kind": "ufo", "paint": "6e1412", "n": 3, "health": true, "at_start": {"kind": "ufo", "sky": Vector3(150, 70, -110)}, "say": [["Viktor Crane", "The taxi driver. On my Moon. In my saucer!"], ["Kwame", "I'll leave it with a full tank."]]},
		{"do": "land", "sign": "Land at Crane's base", "at": ["Crane's base", Vector3(-34, 0, 34)], "r": 34.0, "at_start": {"kind": "ufo", "sky": Vector3(215, 60, -195)}, "say": [["Professor Lin", "They're down! Land by the big mast and find his machine."]]}],
		"end": [["Professor Lin", "Take the key, the chip and the guide. If his pusher takes our key, we can turn it round."]]},
	{"id": "crane", "place": "moon", "by": "Professor Lin", "title": "Crane falls", "about": "One man, one machine, and nine billion people underneath.", "pay": 5000, "par": [200, 270], "arms": "rifle", "steps": [
		{"do": "fight", "sign": "Crane's guards", "foes": [[["Crane's base", Vector3(-8, 0, 16)], "rifle", 80], [["Crane's base", Vector3(10, 0, 14)], "smg", 80], [["Crane's base", Vector3(-16, 0, 4)], "pistol", 80], [["Crane's base", Vector3(16, 0, 2)], "smg", 80], [["Crane's base", Vector3(0, 0, 20)], "shotgun", 100]], "at_start": {"at": ["Crane's base", Vector3(-26, 0, 28)], "foot": true}, "say": [["Viktor Crane", "Stop him! Whoever stops him can have Portugal!"]]},
		{"do": "fix", "sign": "Turn the pusher round", "word": "Turning it", "secs": 4.0, "way": [["Crane's base", Vector3(-12, 0, 8)], ["Crane's base", Vector3(12, 0, 8)], ["Crane's base", Vector3(0, 0, 14)]], "at_start": {"at": ["Crane's base", Vector3(-20, 0, 20)], "foot": true}, "say": [["Dr. Owusu", "Kwame, I can hear you! Key first, then the guide, then the chip."]]},
		{"do": "enter", "kind": "rover", "sign": "Get in the rover", "at_start": {"at": ["Crane's base", Vector3(-18, 0, 26)], "kind": "rover"}, "say": [["Dr. Owusu", "It's turning! The rock is moving away! But Crane is running for his ship, and he has the spare key."]]},
		{"do": "chase", "sign": "Stop Viktor Crane", "car": "rover", "name": "Viktor Crane", "gap": 24.0, "paint": "17191c", "bar": "Viktor Crane", "away": "Crane reached his ship.", "way": [Vector3(230, 0, -180), Vector3(170, 0, -120), Vector3(110, 0, -60), Vector3(150, 0, 10), Vector3(210, 0, -50), Vector3(260, 0, -140)], "at_start": {"at": ["Crane's base", Vector3(-24, 0, 30)], "kind": "rover", "in": true, "turn": -2.4}, "say": [["Kwame", "End of the road, Mr. Crane."], ["Viktor Crane", "There are no roads here, you fool!"]]}],
		"end": [["Viktor Crane", "You could have been rich. You could have had a country."], ["Kwame", "I've got a car. Get in the back."], ["Dr. Owusu", "Kwame. The rock is going to miss. Do you hear me? It's going to miss! Come home."]]},
	{"id": "home", "place": "moon", "by": "Professor Lin", "title": "Home", "about": "The rock will miss. Some of the pieces won't.", "pay": 10000, "par": [140, 200], "steps": [
		{"do": "rocket", "sign": "Get in the ship", "to": "newyork", "at_start": {"at": Vector3(52, 0, 40), "foot": true}, "say": [["Professor Lin", "There's one seat, and it's yours. Say hello to the rain from me."]]},
		{"do": "meet", "place": "newyork", "sign": "The launch director", "who": "Launch director", "at": ["launch", Vector3(6, 0, 14)], "at_start": {"at": "launch", "foot": true}, "talk": [["Launch director", "Welcome back to Earth. You weigh something again."], ["Launch director", "One last thing. Small pieces are coming down over Accra, tonight, and the doctor won't leave her telescope."], ["Kwame", "Of course she won't. Get me a plane."]]},
		{"do": "pickup", "place": "accra", "travel": true, "sign": "Dr. Owusu", "at": CORNER, "stand": Vector3(68.3, 0, -65), "rocks": 1.3, "health": true, "at_start": {"car": RED, "in": true}, "say": [["Kojo", "Kwame! You're back! It's raining stones, and the doctor is on the back street with her telescope in a bag!"]]},
		{"do": "drive", "drop": true, "sign": "Palm Court Hotel", "at": HOTEL, "rocks": 1.0, "health": true, "at_start": {"car": ["sports", CORNER, PI], "in": true, "with": true}, "say": [["Dr. Owusu", "You came all the way from the Moon to drive me to a hotel."], ["Kwame", "Seat belt on, doctor."]]}],
		"end": [["Dr. Owusu", "Look up. That was the last one. The sky is only a sky again."], ["Kojo", "So where's your next fare, Mr. Moon man?"], ["Kwame", "Anywhere. I know the way now."]]},
]

## Small jobs you can do again and again, in every city.
const SIDE := [
	{"title": "Taxi ride", "about": "Pick somebody up and take them where they want to go.", "pay": 90},
	{"title": "Parcel run", "about": "Three doors, one clock.", "pay": 140},
	{"title": "Street race", "about": "Two others want the same money.", "pay": 220},
	{"title": "Clear the corner", "about": "Four men are bothering the shops.", "pay": 260},
	{"title": "Shake them off", "about": "Somebody wants the police busy for a while.", "pay": 180},
]

static func side(k: int, g: Node) -> Dictionary:
	var j := {"id": "side", "side": k, "title": SIDE[k]["title"], "about": SIDE[k]["about"], "pay": SIDE[k]["pay"], "place": Town.id, "steps": [], "end": [], "rider": "Passenger", "look": Places.look()}
	var a := _corner(g.me(), 90, 260)
	match k:
		0:
			var b := _corner(a, 200, 520)
			j["steps"] = [{"do": "pickup", "sign": "Your passenger", "at": a}, {"do": "drive", "sign": "Take them there", "at": b, "drop": true, "time": 50 + a.distance_to(b) * 0.16, "late": "They got out and walked.", "say": [["Passenger", ["I'm late already. Can you hurry?", "Nice car. Not too fast, please.", "Straight there, no sights."][randi() % 3]]]}]
			j["pay"] = 60 + int(a.distance_to(b) * 0.25)
		1:
			var b := _corner(a, 120, 330)
			var c := _corner(b, 120, 330)
			for p: Vector3 in [a, b, c]: j["steps"].append({"do": "drive", "sign": "Bring the parcel", "at": p, "time": 45 + 0.17 * (g.me() if p == a else (a if p == b else b)).distance_to(p), "late": "The parcel is no good now.", "calm": true})
		2: j["steps"] = [{"do": "enter", "kind": "sports", "sign": "Get in your car"}, {"do": "race", "sign": "Win the race", "way": "10", "rivals": [["sedan", "The grey car"], ["cruiser", "The big car"]], "at_start": {"in": true}}]
		3:
			var l: Array = []
			for i in 4: l.append([a + Vector3(sin(i * 1.6) * 5, 0, cos(i * 1.6) * 5), ["pistol", "fists", "fists", "smg"][i], 80])
			j["steps"] = [{"do": "fight", "sign": "Chase them off", "foes": l}]
			j["arms"] = "pistol"
		4: j["steps"] = [{"do": "lose", "sign": "Get away from the police", "stars": 3, "at_start": {"in": true}}]
	return j

## A road corner between so far and so far away.
static func _corner(from: Vector3, near: float, far: float) -> Vector3:
	var l: Array = []
	for i in Town.grid().get_point_ids():
		if not Town.inner(i): continue
		var c := Town.crossing(i)
		var d := c.distance_to(Vector2(from.x, from.z))
		if d > near and d < far: l.append(c)
	if l.is_empty(): return Town.road_near(from + Vector3(near, 0, 0))[0]
	var c: Vector2 = l[randi() % l.size()]
	return Town.road_near(Vector3(c.x + 14, 0, c.y + 14))[0]
