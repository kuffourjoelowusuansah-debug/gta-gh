// What the missions are about: who is asking, why it matters, what has to be done and how it ends.
// campaign.ts says what happens in the world; this file says why.

import { getCampaignMission, type CampaignMission } from './campaign';

/** Who is talking. 'me' is whoever you play. Anyone not in the cast is named as written. */
export type Voice = 'me' | 'kojo' | 'esi' | 'owusu' | 'maya' | 'crane' | 'radio' | (string & {});
export type Line = readonly [who: Voice, text: string];

export interface MissionStory {
  /** Told over the opening shot: where things stand. */
  opening: string;
  /** The scene before it starts. */
  talk: Line[];
  /** For each step, what to do and why. */
  plan: string[];
  /** For each step, what is said as it begins. */
  during: Line[][];
  /** The scene when it is over. */
  after: Line[];
}

export const CAST: Record<string, { name: string; job: string }> = {
  kojo: { name: 'Kojo', job: 'Your mechanic and oldest friend' },
  esi: { name: 'Auntie Esi', job: 'Runs half of Makola Market' },
  owusu: { name: 'Dr. Owusu', job: 'Rocket scientist, built AURORA' },
  maya: { name: 'Maya', job: 'Pilot for hire' },
  crane: { name: 'Viktor Crane', job: 'Owner of Meridian' },
  radio: { name: 'Police radio', job: '' },
};

const STORY: Record<string, MissionStory> = {
  // ================================================================ The Wrong Passenger
  m1: {
    opening: 'Accra, four in the afternoon. Rent is due on Friday, and Kojo\'s taxi is the only thing in the yard that still starts.',
    talk: [
      ['kojo', 'My back is finished, I can\'t drive today. But there is a fare waiting in Osu and she has paid double, in cash.'],
      ['me', 'Double? For a ride to the airport? What is wrong with her?'],
      ['kojo', 'She sounded scared. She said no phones, no questions, and please don\'t be late.'],
      ['me', 'And you thought of me.'],
      ['kojo', 'I thought of the rent. Yours and mine. Bring my taxi back without a scratch.'],
    ],
    plan: [
      'Kojo\'s taxi is parked by Makola Market. It is the car she is looking for.',
      'She is waiting on the street in Osu. Stop next to her.',
      'Somebody is following her. Head for the open road at Black Star Square and shake them.',
      'Her plane leaves in minutes. Get her to Kotoka Airport before the gunmen stop you.',
    ],
    during: [
      [['kojo', 'The door sticks. Pull it like you hate it.']],
      [['kojo', 'She is in Osu, by the shops. Small woman, big bag, looks like a teacher.']],
      [['owusu', 'Drive. Don\'t look back. Please, just drive!'], ['me', 'Madam, there is a black car behind us.'], ['owusu', 'I know. They have been behind me for three days.']],
      [['kojo', 'Who is shooting at my TAXI? Lean out and shoot back!'], ['owusu', 'My name is Dr. Owusu. I built something, and those men want it.'], ['me', 'Then why are they shooting at ME?']],
    ],
    after: [
      ['owusu', 'You could have pushed me out of the car. Anybody else would have.'],
      ['me', 'You had already paid. What is in the bag?'],
      ['owusu', 'Nothing, now. They took it from my lab last night. I was running to warn people, and nobody believes me.'],
      ['me', 'I have eleven bullet holes in a taxi. I believe you.'],
    ],
  },
  m2: {
    opening: 'Dr. Owusu never got on the plane. She slept on the sofa in Kojo\'s workshop, and at dawn she told them everything.',
    talk: [
      ['owusu', 'It is called AURORA. It pulls on asteroids, gently, so one day we could push a dangerous one away from Earth.'],
      ['kojo', 'That sounds like a good thing.'],
      ['owusu', 'It works in both directions. It can also pull one down, onto a city. A man called Viktor Crane worked that out before I did.'],
      ['me', 'And he has it.'],
      ['owusu', 'His trucks left for Kumasi an hour ago. One of the four should be carrying the core.'],
      ['kojo', 'Four trucks and guards. You will need something faster than my taxi.'],
    ],
    plan: [
      'Kojo has left a superbike by the road north. Nothing else will catch the trucks.',
      'The four trucks have an armed escort. Ride alongside and blow up all of them, so the core goes nowhere.',
      'Crane\'s bikers are the last people who saw your face. Stop them before they report back.',
    ],
    during: [
      [['kojo', 'I borrowed it from a customer. He doesn\'t know yet.']],
      [['kojo', 'Four trucks. Pull alongside and light them up!'], ['owusu', 'Fire cannot hurt the core. Burn them all, I will find it in the ashes.']],
      [['crane', 'Somebody stopped my convoy? On a motorbike? Find out who that is. Then bury them.'], ['kojo', 'Bikers behind you! They are not here to talk!']],
    ],
    after: [
      ['owusu', 'I have been through all four trucks. Fuel drums, and bricks to make up the weight. No core.'],
      ['me', 'He sent empty trucks past us?'],
      ['owusu', 'He wanted to see who would come. But look, the fuel papers all have the same stamp. Tema harbour, shed nine.'],
    ],
  },
  m3: {
    opening: 'Shed nine, Tema harbour. Ten at night, heavy rain, and more guards than any fuel company needs.',
    talk: [
      ['owusu', 'The core left Tema by sea yesterday. I am sorry. We are too late for that.'],
      ['me', 'So why am I standing in the rain?'],
      ['owusu', 'Because this fuel is for rockets. Without it, AURORA stays on the ground and Crane has to start again.'],
      ['esi', 'My boys on the docks counted six tankers. The night guards change at ten. That is all I can give you, so don\'t waste it.'],
      ['kojo', 'Auntie Esi sells tomatoes. How does she know these things?'],
      ['esi', 'Everybody buys tomatoes, Kojo.'],
    ],
    plan: [
      'Go in while the guards change over. This is the only quiet minute you will get.',
      'Blow up all six tankers. No fuel means no launch, and it buys Dr. Owusu weeks.',
      'The whole harbour will see it. Get out of sight until the police give up.',
      'The roads are blocked, so leave by boat. Crane\'s speedboats will try to stop you. Sink them.',
    ],
    during: [
      [['esi', 'Ten o\'clock. Go now.']],
      [['kojo', 'Shoot them from far away. FAR away.']],
      [['radio', 'All units, the harbour is on fire. Suspect is armed.'], ['kojo', 'I can see it from my house!']],
      [['maya', 'You, in the little boat! Three more coming round the wall. I am Maya. I was flying their cargo, until about a minute ago.'], ['me', 'Why help me?'], ['maya', 'They pay late. Survive this and we should talk.']],
    ],
    after: [
      ['maya', 'I flew a metal case to Lagos last night. Heavy, and warm to touch. The man who signed for it is called Silas.'],
      ['owusu', 'Warm. That is the core.'],
      ['maya', 'Silas only does business with people who win. He races at midnight. So can you drive, or only burn things?'],
    ],
  },
  m4: {
    opening: 'Lagos, midnight. The streets are closed by men with radios, and half the city has come out to watch.',
    talk: [
      ['maya', 'That is Silas, on the bonnet of the white car. He buys and sells for Crane. Guns, people, metal cases.'],
      ['me', 'Why not just grab him now?'],
      ['maya', 'He has forty friends here. But the winner sits in his car and drinks with him, alone. That is the custom.'],
      ['kojo', 'I have tuned this engine for two days. If you lose, tell people somebody else did it.'],
      ['me', 'Three laps. Then I ask him where the core is.'],
    ],
    plan: [
      'Come first after three laps. Only the winner gets close to Silas.',
      'He will run the moment he works out who you are. Smash his car until it stops. He knows where the core went.',
    ],
    during: [
      [['kojo', 'Second place is for people who brake.'], ['Silas', 'Fresh meat! Show our visitor how Lagos drives.']],
      [['Silas', 'Wait. I know that face. You burned Tema! Get me out of here!'], ['maya', 'He is running! Two bikes with him. Don\'t kill him, we need him to talk!']],
    ],
    after: [
      ['Silas', 'All right, ALL RIGHT! I sold it on. Poachers, in Kenya, in the Rift Valley. They move things nobody looks for.'],
      ['me', 'You sold Crane\'s own machine behind his back?'],
      ['Silas', 'He was going to have me killed after this job. Now he will do it slower. Please, take me with you.'],
      ['maya', 'We are not a taxi.'],
      ['me', 'Well.'],
    ],
  },
  m5: {
    opening: 'The Great Rift Valley, Kenya. Six rangers went out looking for a poachers\' camp. None of them came home.',
    talk: [
      ['maya', 'Two hundred kilometres of nothing. I can land here, but I can\'t wait. That storm will flip my plane.'],
      ['Ranger Achieng', 'I am the one who stayed behind to mind the radio. Those are my friends out there. The poachers took them this morning.'],
      ['me', 'We are looking for a metal case they bought.'],
      ['Ranger Achieng', 'Then we are looking for the same men. Take my truck. Bring my people back, and whatever is in that camp is yours.'],
    ],
    plan: [
      'The poachers\' leader is driving away across open country. Run his truck down before the storm hides him.',
      'The rangers are tied up around the camp. Cut all of them loose before the poachers come back.',
      'The poachers are coming back angry. Hold the camp until the rangers are safely away.',
    ],
    during: [
      [['maya', 'No roads out here. Just elephants, lightning and men with rifles.'], ['Ranger Achieng', 'The leader is in the front truck. He has the camp keys.']],
      [['Ranger Achieng', 'They are alive! I can see them! Hurry, there are more of those men on the way.']],
      [['Ranger Achieng', 'My people can hardly walk. Give them time. Please.'], ['me', 'Everybody behind me.']],
    ],
    after: [
      ['Ranger Achieng', 'All six. I had already started writing to their families. Thank you.'],
      ['me', 'The case is gone, isn\'t it.'],
      ['Ranger Achieng', 'A buyer came by helicopter. But he left this: a time and a place. Tomorrow at sunset, at the Pyramids.'],
      ['owusu', 'He wants to sell it back? That is too easy.'],
      ['me', 'I know. We go anyway.'],
    ],
  },

  // ================================================================ Sand and Thunder
  m6: {
    opening: 'Giza, sunset. The last tour bus left an hour ago, and it was in a hurry.',
    talk: [
      ['owusu', 'He says he will sell the core for two million. I told him we have it. We do not have it.'],
      ['me', 'I only need to see the case. After that I will think of something.'],
      ['maya', 'There are no guards. No tourists, no sellers, no camels. Does that not worry you?'],
      ['me', 'It worried me before we landed.'],
      ['owusu', 'If it is a trap, then Crane is here, and the core is close. Be careful. I can\'t do this without you.'],
    ],
    plan: [
      'Meet the buyer in front of the Pyramids and see whether he really has the core.',
      'Crane\'s soldiers come in waves, and a man called the Jackal leads them. Beat them all to open the road.',
      'Their rockets have found your position. Drive to Cairo fast, and never in a straight line.',
    ],
    during: [
      [['maya', 'I will circle once. If I start shouting, run.']],
      [['crane', 'So this is the taxi driver. You came all this way to die in the sand.'], ['crane', 'Jackal, no witnesses.'], ['maya', 'RUN! They are coming from every side!']],
      [['maya', 'Rockets! Weave! Don\'t drive in a straight line!'], ['owusu', 'Cairo, the bridge! They won\'t follow you into the crowds!']],
    ],
    after: [
      ['me', 'He never had it there. It was only about killing us.'],
      ['owusu', 'No. He told me something without meaning to. He said "us". He thinks there is a whole army working against him.'],
      ['maya', 'There are four of us and a broken taxi.'],
      ['me', 'Don\'t tell him. Maya, how hard is it to fly?'],
    ],
  },
  m7: {
    opening: 'Maya keeps her plane on a dirt strip above the Zambezi. She learned to fly here, below the radar, carrying medicine in and people out.',
    talk: [
      ['maya', 'Crane owns people at every big airport. So we fly where airports can\'t see: low, through the gorge.'],
      ['me', 'You mean you fly.'],
      ['maya', 'One day I\'ll be hit, and you will be sitting next to me. That day I want you to know what the stick does.'],
      ['me', 'That is the worst reason to learn anything.'],
      ['maya', 'It\'s how my brother taught me. He was right, too. Up you go.'],
    ],
    plan: [
      'Follow the rings down the gorge, in order. They mark the safe line between the walls.',
      'Crane\'s fighters have picked you up. Turn, get behind them and shoot them down, or they will follow you home.',
    ],
    during: [
      [['maya', 'Hold up to climb, down to dive. Hit the rings. Miss a wall, that\'s a bonus.'], ['maya', 'Good. Breathe. The plane wants to fly, you only have to let it.']],
      [['maya', 'Company! Your guns fire where the nose points. Get behind them!'], ['me', 'It has GUNS?'], ['maya', 'It was a rough neighbourhood.']],
    ],
    after: [
      ['maya', 'Your first day, and you shot down three. My brother needed a month to land.'],
      ['me', 'Where is he now?'],
      ['maya', 'He flew for Crane, and asked too many questions about the cargo. That is why I got close to them. You are not the only one with a reason.'],
    ],
  },
  m8: {
    opening: 'Dubai. Crane pays three thousand soldiers, and he doesn\'t trust banks. He pays them in gold.',
    talk: [
      ['owusu', 'Everyone he bribes, every ship, every launch site: it is all in one book. He keeps it in his car.'],
      ['me', 'Who keeps a book like that in a car?'],
      ['kojo', 'A man whose car is made of GOLD, my friend! I have dreamed of this car. Please don\'t scratch it.'],
      ['maya', 'It is parked at his hotel. The minute you touch it, four stars of police will come. He pays them too.'],
      ['me', 'Then we had better make it look good.'],
    ],
    plan: [
      'Take Crane\'s golden car. The book of everyone he pays is locked in the glovebox.',
      'Kojo is waiting under the Burj Khalifa to copy the book. You have one minute.',
      'Every police car in the city is after a golden car. Stay out of sight until they lose you.',
      'Crane has shut every road but one, and his drivers hold it. Beat them there and you are out.',
    ],
    during: [
      [['kojo', 'Solid gold! If you scratch it I will cry.']],
      [['kojo', 'I am at the tower with the camera! Hold the book up to the window and don\'t stop!']],
      [['kojo', 'I have it, I have every page! Now lose them!']],
      [['crane', 'You like my car? One lap. You win, you keep it. You lose, you lose everything.'], ['me', 'Kojo, is he serious?'], ['kojo', 'WIN THE CAR!']],
    ],
    after: [
      ['owusu', 'This is worse than I thought. He isn\'t selling AURORA. He is selling safety from it.'],
      ['me', 'Explain that to a driver.'],
      ['owusu', 'Pay him every year, or a rock falls on your city. He has sent the letter to forty governments. Nine have paid already.'],
      ['kojo', 'There is a name here on every page. A banker, in Mumbai. He holds the codes.'],
    ],
  },
  m9: {
    opening: 'Mumbai, the first night of the monsoon. Mr. Rao leaves his office at seven every evening and takes the same taxi home.',
    talk: [
      ['owusu', 'AURORA won\'t start without two codes. Crane has one and Rao keeps the other, so that neither can cheat the other.'],
      ['me', 'So we take Rao\'s code, and AURORA is a very heavy paperweight.'],
      ['owusu', 'If he knows he is followed, he will burn it. He has to lead us to it himself.'],
      ['kojo', 'I found you a grey car. The most boring car in India. Nobody has ever remembered this car.'],
    ],
    plan: [
      'Follow Rao\'s taxi to where he keeps the code. Too close and he sees you, too far and you lose him.',
      'He has seen you and he is running with the code. Stop the taxi before he can burn it.',
      'You crashed half of a city street. Lose the police before you meet the others.',
    ],
    during: [
      [['owusu', 'Not too close. If he sees you, he burns the codes.'], ['kojo', 'Drive boring. Think boring.']],
      [['Mr. Rao', 'That grey car again! Driver, go! I will pay you anything!'], ['owusu', 'He has the lighter out! Stop him!']],
      [['radio', 'Reckless driver in a grey car. No one can describe the car.'], ['kojo', 'You see? The perfect car.']],
    ],
    after: [
      ['Mr. Rao', 'You don\'t understand. I read the letters he sends. My daughter lives in one of those cities. I wanted to stop, and I was afraid.'],
      ['owusu', 'Then stop now. Give me the code.'],
      ['Mr. Rao', 'Crane made a copy last week. Taking mine won\'t stop him. But he has to send it to space by radio, and there is only one mast high enough.'],
      ['me', 'How high?'],
      ['Mr. Rao', 'The highest there is.'],
    ],
  },

  // ================================================================ Rising Sun
  m10: {
    opening: 'Mount Everest, six in the morning. Somebody has built a radio mast where nobody was ever supposed to look.',
    talk: [
      ['owusu', 'AURORA is on the ground, but its aim comes from satellites. That mast talks to them. Without it he is blind.'],
      ['maya', 'Rao gave us the code that switches it off. It only works from close by, and all the way round.'],
      ['me', 'All the way round Everest.'],
      ['maya', 'In a plane built for crop spraying. I know. I\'ve checked the engine twice, and I have written a letter to my mother.'],
      ['owusu', 'If it goes wrong, turn back. We will find another way.'],
      ['me', 'You always say that. There is never another way.'],
    ],
    plan: [
      'Fly every ring round the mountain, climbing all the time. Each one sends part of the switch-off code.',
      'Crane\'s best pilots guard the mast. Shoot them down, or they will simply switch it on again.',
    ],
    during: [
      [['maya', 'Thin air. The wings want to stall. Keep the speed up.'], ['owusu', 'It is working! Keep going, all the way round!']],
      [['crane', 'Nobody has ever beaten my pilots at nine thousand metres.'], ['maya', 'Nobody has ever been stupid enough to try. Let\'s go!']],
    ],
    after: [
      ['owusu', 'The mast is dead. He can\'t aim any more. We did it, we have really done it!'],
      ['maya', 'Doctor. What happens if he fires it without aiming?'],
      ['owusu', 'Nobody would be that... oh no.'],
    ],
  },
  m11: {
    opening: 'Java, nine in the evening. The ground moved at six. At seven, a stone from the sky hit the side of Mount Merapi.',
    talk: [
      ['owusu', 'He fired it blind. A small rock, the size of a bus. It has cracked the mountain open.'],
      ['Village head Sari', 'The road is gone and the ash is coming. I have six people still up there. My father is one of them.'],
      ['me', 'Which way did they go?'],
      ['Village head Sari', 'Up. Old people always go up. Take my car. If the sky is red, drive faster.'],
      ['owusu', 'I built this thing to save people. Please. Let us save these ones.'],
    ],
    plan: [
      'Drive round the slopes and pick up all six villagers before the lava cuts them off.',
      'The mountain is coming down behind you, and Crane\'s men want no witnesses. Reach the safe ground.',
    ],
    during: [
      [['owusu', 'He is testing it. He did this. Get those people out!'], ['Village head Sari', 'Look for their torches!']],
      [['Village head Sari', 'That is everybody! The whole slope is moving! GO!'], ['kojo', 'Who sends gunmen to a VOLCANO?']],
    ],
    after: [
      ['Village head Sari', 'My father says you drive like a devil. He means it kindly.'],
      ['owusu', 'Crane called it "a successful demonstration". Eleven more governments paid him this morning.'],
      ['me', 'Then we stop running after him. What does he need next?'],
      ['owusu', 'To put AURORA in orbit, where nobody can reach it. The launcher is coming by ship. Someone in Tokyo sells the route.'],
    ],
  },
  m12: {
    opening: 'Tokyo, one in the morning, raining. Five drivers who have never been caught are waiting under the lights.',
    talk: [
      ['kojo', 'The one who sells the route is called Haruka. She used to draw sea charts for Meridian. Now she runs this race.'],
      ['Haruka', 'I don\'t want money. Crane has money. I want to know that you won\'t be frightened when he comes for you.'],
      ['me', 'And a race tells you that?'],
      ['Haruka', 'Three laps in the rain with those five? Yes. It tells me everything.'],
      ['kojo', 'New tyres, soft ones. I changed them myself. I also prayed.'],
    ],
    plan: [
      'Win three laps against five street legends. Haruka only gives the chart to the winner.',
      'Crane has paid a bike gang to take the chart from you. Fight them off.',
      'The shooting woke the city. Disappear before the police find the chart on you.',
    ],
    during: [
      [['kojo', 'Tokyo! In the rain! Turn the steering wheel with respect!']],
      [['crane', 'Congratulations. Your prize is on its way. Two wheels each.'], ['Haruka', 'Keep the chart dry! I only drew one!']],
      [['Haruka', 'Small streets. Lights off. This city hides people who are polite to it.']],
    ],
    after: [
      ['Haruka', 'You weren\'t frightened.'],
      ['me', 'I was, the whole time.'],
      ['Haruka', 'Good. The other ones lie about it. Here: three ships, off Hong Kong, at dawn. They sail without lights.'],
    ],
  },
  m13: {
    opening: 'The South China Sea, just before dawn. Three cargo ships, no lights, no names on the side.',
    talk: [
      ['owusu', 'One carries the engines, one the fuel, one the frame. Together they are a launcher. If two arrive, he can buy the third.'],
      ['me', 'So all three.'],
      ['maya', 'I will keep their radio busy. I\'ve told them I am a fishing boat with a sick cat.'],
      ['kojo', 'And after it goes boom? There will be guard boats everywhere.'],
      ['maya', 'There is a channel through the rocks, too narrow for ships. Get there first and they can\'t box you in.'],
    ],
    plan: [
      'Sink all three ships. Each carries a part of the launcher that cannot be bought again quickly.',
      'The guards are racing you to the only way out. Two laps of the wreck, then beat them into the channel.',
    ],
    during: [
      [['maya', 'Big, slow, full of rocket fuel. My favourite kind of ship.'], ['maya', 'The crews are already in the lifeboats. Nobody sensible stays near that fuel.']],
      [['maya', 'Now the channel! Don\'t let them get in front!']],
    ],
    after: [
      ['maya', 'Three ships down, and the cat has recovered.'],
      ['owusu', 'He has lost his launcher. He has to hire someone else\'s, and that takes time. Now I want to take the sky away from him.'],
      ['me', 'You have a face like Kojo when he finds a cheap engine.'],
      ['owusu', 'There is a control room in Beijing that can shout louder than AURORA. For one minute, I could make it deaf for good.'],
    ],
  },
  m14: {
    opening: 'Beijing, two in the afternoon. An old friend has left a door open, and he may lose his job for it. Or worse.',
    talk: [
      ['Professor Lin', 'I taught Ama Owusu when she was twenty. She argued with every lecture. She was usually right.'],
      ['owusu', 'Professor, once we start, Crane will know exactly where we are.'],
      ['Professor Lin', 'Then work quickly, as I taught you.'],
      ['me', 'How long do you need?'],
      ['owusu', 'Two minutes to connect, and then sixty seconds to transmit. If I stop halfway, it is all for nothing.'],
      ['me', 'Then you won\'t stop halfway.'],
    ],
    plan: [
      'Reach the control room Professor Lin has opened for you.',
      'Keep Crane\'s soldiers out while Dr. Owusu connects. Watch the sky, he is firing missiles too.',
      'She is transmitting. Stay alive for sixty seconds. If you fall, nobody is left to guard that door.',
    ],
    during: [
      [['Professor Lin', 'Side entrance. I have told the guard you are the plumber.']],
      [['owusu', 'I need time! Keep them off me!'], ['Professor Lin', 'Missiles! In MY city!']],
      [['owusu', 'Transmitting! Sixty seconds! Keep moving, use the walls!'], ['owusu', 'Halfway! Don\'t stand still!']],
    ],
    after: [
      ['owusu', 'It is done. AURORA cannot hear its satellites. He has to carry it up there himself now.'],
      ['Professor Lin', 'She argued with me about lunch as well, you know.'],
      ['me', 'He won\'t take this quietly.'],
      ['crane', 'No. I won\'t. You have hurt me, driver. Now I will learn who you love.'],
    ],
  },

  // ================================================================ The Old World Burns
  m15: {
    opening: 'Rome, eleven in the morning. Crane has stopped using phones. Everything he says now travels in one man\'s jacket.',
    talk: [
      ['maya', 'The courier picks up orders at the Colosseum and carries them to Crane by hand. We take his bag, we know what Crane is planning.'],
      ['me', 'What is the catch?'],
      ['maya', 'The catch is a hundred and forty kilos and used to wrestle. They call him Il Toro.'],
      ['kojo', 'People fought lions in there! You will be fine. A lion has teeth.'],
      ['me', 'That does not help, Kojo.'],
    ],
    plan: [
      'Il Toro and his men guard the courier at the Colosseum. Beat them all.',
      'The courier is escaping on a motorbike with Crane\'s orders. Ride him down before he passes them on.',
    ],
    during: [
      [['crane', 'My man in Rome weighs a hundred and forty kilos. Enjoy.'], ['Il Toro', 'So small! Crane was afraid of THIS?']],
      [['maya', 'The courier is off! Red bike! There are guards with him!'], ['kojo', 'Those are ancient streets, don\'t break anything ancient!']],
    ],
    after: [
      ['maya', 'I have the bag. It is one page. It is a list of places, with times next to them.'],
      ['owusu', 'All the same city. All tonight.'],
      ['me', 'Paris.'],
    ],
  },
  m16: {
    opening: 'Paris, nine in the evening. Two million people are having dinner. Five clocks are running, and only you know.',
    talk: [
      ['crane', 'You took my ships, my mast and my satellites. So I am taking something too. Five bombs. Four minutes.'],
      ['me', 'These people did nothing to you.'],
      ['crane', 'That is why it hurts, isn\'t it?'],
      ['owusu', 'I have the list from the courier. The wiring is simple. Cut the yellow one, only the yellow one. I will talk you through it.'],
      ['kojo', 'The car is running. I took out the back seats. Go, go, GO!'],
    ],
    plan: [
      'Defuse five bombs across the city, the last under the Eiffel Tower. When time runs out, they all go off.',
      'The man who built them is watching from the tower. Catch him, or he will only build more.',
      'The police found you standing next to a bomb. There is no time to explain. Get out of Paris.',
    ],
    during: [
      [['crane', 'Five gifts for Paris. Tick, tick, tick.'], ['owusu', 'Yellow wire. Then go. Don\'t stop to breathe.']],
      [['The Bombmaker', 'All five? Nobody has ever done all five.'], ['me', 'You are going to tell me where Crane is.']],
      [['radio', 'Interpol to all units: they are still at the tower.'], ['kojo', 'You saved them and they are chasing you! What kind of thanks is this?']],
    ],
    after: [
      ['esi', 'I saw Paris on the television. They say a terrorist did it. They showed your face, my child.'],
      ['me', 'You know that isn\'t true.'],
      ['esi', 'I told the whole market. Anybody who says different buys no tomatoes. Where is he, this Crane?'],
      ['me', 'In the Alps. His bomb man told us. He is leaving in the morning.'],
    ],
  },
  m17: {
    opening: 'The Matterhorn, eight in the morning. Viktor Crane\'s private jet is climbing out of the valley, with AURORA in the hold.',
    talk: [
      ['maya', 'There. White jet, gold stripe. I have dreamed about that stripe for two years.'],
      ['me', 'Your brother.'],
      ['maya', 'He was on that plane when he asked his questions. He wasn\'t on it when it landed.'],
      ['owusu', 'AURORA is on board. If you bring it down on the snow, it won\'t explode. I am almost sure.'],
      ['me', 'Almost.'],
      ['maya', 'His escort will cut us off at the peak. We have to be round it first.'],
    ],
    plan: [
      'Beat Crane\'s pilots round the mountain. Whoever is first round gets the clean shot at the jet.',
      'Shoot the jet down. AURORA is in the hold, and so is Crane.',
    ],
    during: [
      [['maya', 'Whoever is first round the mountain gets the clean shot.']],
      [['crane', 'You are shooting at MY plane? Do you know what it cost?'], ['maya', 'I know exactly what it cost.']],
    ],
    after: [
      ['maya', 'I went through the wreck. The hold is empty. There is one parachute missing.'],
      ['owusu', 'He jumped with it? It weighs ninety kilos!'],
      ['me', 'He is alive, he has it, and he needs somewhere to launch from.'],
      ['maya', 'I thought I would feel better. I don\'t. Let\'s finish this.'],
    ],
  },
  m18: {
    opening: 'London, eleven at night, raining. A nervous man in a good coat looks over both shoulders and gets into a black cab.',
    talk: [
      ['owusu', 'That is Crane\'s London banker. He is paying for a rocket launch tonight, in cash. We don\'t know where the rocket is.'],
      ['me', 'But the man he is paying does.'],
      ['owusu', 'The launch director. Nobody has ever seen a photograph of him. Follow the banker and he will take you to him.'],
      ['kojo', 'They drive on the wrong side here. I want you to know that before you start.'],
    ],
    plan: [
      'Follow the cab without being noticed. It will lead you to the launch director.',
      'Break up the meeting under Big Ben and get the launch papers off the director.',
      'The city is locked down. Keep driving and stay alive until Maya can pick you up.',
    ],
    during: [
      [['owusu', 'He is meeting Crane\'s launch director. Let him lead you there.'], ['kojo', 'LEFT side! LEFT!']],
      [['The Launch Director', 'We were followed. You idiot, you were followed!']],
      [['radio', 'London is closed. Nobody gets out.'], ['maya', 'I am on my way. I need a minute. Maybe a bit more than a minute.']],
    ],
    after: [
      ['owusu', 'These are the launch papers. The rocket flies from Cape Canaveral. The parts are made in three places in America.'],
      ['me', 'Then that is where we are going.'],
      ['maya', 'Every airport has your picture. There is one flight that nobody will search. You won\'t like it.'],
    ],
  },

  // ================================================================ New World
  m19: {
    opening: 'The Atlantic, four in the morning. Flight 88 to New York, two hundred people on board, straight into a hurricane.',
    talk: [
      ['maya', 'The captain is an old friend. He let us on as crew. Then he drank a coffee that somebody else had made.'],
      ['me', 'Is he alive?'],
      ['maya', 'Asleep. So is the other pilot. Crane knows we are here, and he doesn\'t care who else is.'],
      ['owusu', 'There are two hundred people behind that door.'],
      ['maya', 'I will hold the radio and the fuel. You fly. You know what the stick does.'],
      ['me', 'This is the day you talked about.'],
    ],
    plan: [
      'Keep the jet in the air through the storm while Crane\'s fighters attack from both sides.',
      'The runway is flooded. Put the plane down on any flat ground near the city, slowly.',
      'A Meridian engineer wants to talk, and will only do it at the Statue of Liberty. Go and find out why.',
    ],
    during: [
      [['me', 'Maya, there are guns on this thing.'], ['maya', 'On a passenger jet? KOJO!'], ['kojo', 'I had one free evening at the airport and I was worried about you!']],
      [['maya', 'Any flat ground. Ease off, press Land, and pray.'], ['owusu', 'Everybody back here is holding hands. Even the ones who don\'t know each other.']],
      [['maya', 'They are all out. All two hundred. Go, I will tell the police I flew it.']],
    ],
    after: [
      ['Engineer Reyes', 'I saw the plane come down on the news. I build engines for Meridian. I didn\'t know what for until Paris.'],
      ['me', 'So tell me.'],
      ['Engineer Reyes', 'They are tested in the Grand Canyon and built in the Amazon. If he loses that camp, the rocket on the pad is his last one.'],
    ],
  },
  m20: {
    opening: 'The Grand Canyon, six in the evening. Radar sees everything above the rim. Nobody thought to look below it.',
    talk: [
      ['Engineer Reyes', 'The test site is at the far end. Its computers have the flight plan. When does it launch, and what is it aimed at?'],
      ['maya', 'I will take photographs with the wing camera. We have to pass right over the top, low and slow.'],
      ['me', 'And to get there without being seen?'],
      ['maya', 'Same as the Zambezi, only longer. And the sun will be in your eyes.'],
      ['me', 'You are enjoying this.'],
      ['maya', 'A bit.'],
    ],
    plan: [
      'Fly the canyon from end to end, below the rim. Follow the rings and stay under the radar.',
      'They have seen the camera flash. Turn and shoot down the fighters, or the pictures never get home.',
    ],
    during: [
      [['maya', 'Ninety metres of rock on each side. Don\'t sneeze.']],
      [['maya', 'I have the pictures! Now turn round and get these two off my tail!']],
    ],
    after: [
      ['owusu', 'I have been staring at these numbers for an hour. It isn\'t one target. He has a list. He goes down it, one city a week, until everybody pays.'],
      ['me', 'Who is first?'],
      ['owusu', 'Accra.'],
      ['kojo', 'He is doing this because of us.'],
      ['me', 'Then it stops with us.'],
    ],
  },
  m21: {
    opening: 'The Amazon, first light. Four days ago the birds stopped singing on this side of the river.',
    talk: [
      ['Guide Iara', 'My people used to fish here. Now the water burns your hands. It comes from their camp.'],
      ['me', 'How many men?'],
      ['Guide Iara', 'Enough. They work for a man called the Colonel. He was thrown out of three armies.'],
      ['kojo', 'I have decided to guard the hotel.'],
      ['Guide Iara', 'The river is the only way in. Go quietly for as long as you can. That will not be long.'],
    ],
    plan: [
      'Patrol boats guard the river. Sink them, so you can reach the camp and get back out again.',
      'Four trucks are loaded with rocket engines. Burn them all, and Crane can never build another rocket.',
      'The Colonel won\'t let this go. Beat him and his men, and give the river back.',
    ],
    during: [
      [['kojo', 'Crocodiles! Piranhas! Men with guns! I am staying in the hotel.']],
      [['Guide Iara', 'Those trucks. The engines are under the green cloth.']],
      [['The Colonel', 'You have burned a hundred million dollars! I will take it out of your skin!']],
    ],
    after: [
      ['Guide Iara', 'Listen.'],
      ['me', 'I don\'t hear anything.'],
      ['Guide Iara', 'A bird. One. It is a start.'],
      ['owusu', 'I have something as well. I have finished it. The twin.'],
    ],
  },
  m22: {
    opening: 'Rio, carnival night. Under a blanket in the back of an old minibus is the only thing in the world that can stop AURORA.',
    talk: [
      ['owusu', 'I have built a second one. What the first pulls, this one can push away. With both I can send everything back where it came from.'],
      ['me', 'You built it in a hotel room?'],
      ['owusu', 'Three hotel rooms. It has to reach the airfield, and Crane knows. Every gang in Rio has been offered a million for it.'],
      ['me', 'So who drives the bus?'],
      ['owusu', 'I do. Nobody else can hold it steady. I\'ve watched you do it. How hard can it be?'],
    ],
    plan: [
      'Stay close to Dr. Owusu\'s minibus and keep the bikers off. If it is destroyed, the twin goes with it.',
      'Crane\'s hired gang has followed you up the mountain. Hold out under the statue until Maya lands.',
    ],
    during: [
      [['owusu', 'I have never driven a bus. Or anything. Stay close!'], ['kojo', 'She is in SECOND GEAR! I can hear it from here!']],
      [['Rei do Morro', 'A million for a blanket! Bring it to me!'], ['maya', 'I can see the statue! Two minutes! Hold on!']],
    ],
    after: [
      ['owusu', 'It is on the plane. Not a scratch on it. The bus is less good.'],
      ['me', 'You drove across Rio under fire, in second gear.'],
      ['owusu', 'There are OTHER gears?'],
      ['maya', 'Look at the news. The Cape. They have moved the launch. It is today.'],
    ],
  },
  m23: {
    opening: 'Cape Canaveral, five in the morning. Viktor Crane left the Earth eleven minutes ago.',
    talk: [
      ['crane', 'Good morning, driver. The view is lovely. I can cover your whole country with my thumb.'],
      ['owusu', 'He has AURORA up there with him. He will reach the space station first, then the Moon, where there is nothing to stop it.'],
      ['Engineer Reyes', 'There is a second rocket on the next pad. It was his spare. It needs a few minutes of fuel.'],
      ['me', 'I drive taxis.'],
      ['kojo', 'You drove a passenger jet into a field. This one only goes UP.'],
      ['owusu', 'I would come with you, but I have to work the twin from here. You have to be my hands.'],
    ],
    plan: [
      'Missile cars are shelling the launch pad. Destroy all four before they hit the rocket.',
      'It takes a few minutes to fuel. Keep Crane\'s soldiers away from the pad.',
      'The rocket is ready and the window is closing. Get in.',
      'Hold the launch button and ride it into orbit. It will dock with the space station on its own.',
    ],
    during: [
      [['crane', 'See you in orbit, driver. Or not.'], ['Engineer Reyes', 'Four missile cars! One hit on that fuel tank and we all go!']],
      [['Engineer Reyes', 'Fuel is flowing! Keep them away from the hoses!']],
      [['owusu', 'Get in and hold the launch button. You will dock with the space station.'], ['kojo', 'Bring me something back! A small thing!']],
      [['owusu', 'Three, two, one. Go well, my friend.']],
    ],
    after: [
      ['me', 'Doctor. I can see all of it. Africa, the sea. The whole thing is just hanging there.'],
      ['owusu', 'I have wanted to see that since I was six years old. Tell me what it looks like.'],
      ['me', 'Small. It looks small. Like something you would carry very carefully.'],
    ],
  },

  // ================================================================ Beyond the Sky
  m24: {
    opening: 'The International Space Station, four hundred kilometres up. Nobody has answered the radio for two hours.',
    talk: [
      ['Commander Sato', 'Whoever has docked, be quiet and listen. Meridian men are on board. My crew is locked in the end module.'],
      ['me', 'Is Crane here?'],
      ['Commander Sato', 'He came through for fuel. He left for the Moon, and he left these men to make sure nobody follows.'],
      ['owusu', 'His ship is faster, but yours can catch up if you leave soon. You need the station\'s fuel as well.'],
      ['me', 'Then I had better introduce myself.'],
    ],
    plan: [
      'Crane\'s men hold both ends of the station. Beat them and free the crew.',
      'Commander Sato has refuelled your ship. It is outside, so go through the airlock.',
      'Follow Crane to the Moon before AURORA is switched on.',
    ],
    during: [
      [['owusu', 'Careful what you hit. There is only one wall between you and space.']],
      [['Commander Sato', 'All of us are safe. Your ship is fuelled. The airlock is at the end. Go and get him.']],
      [['crane', 'Follow me, then. It is a lovely place to be buried.']],
    ],
    after: [
      ['Commander Sato', 'We watched you leave through the window. The whole crew waved.'],
      ['me', 'I waved back. I don\'t think you could see.'],
      ['Commander Sato', 'We saw.'],
    ],
  },
  m25: {
    opening: 'The Sea of Tranquility. People first walked here in 1969. Tonight the sky is throwing stones at it.',
    talk: [
      ['crane', 'You came! All this way, in my own spare rocket. Let me show you what your friend built.'],
      ['owusu', 'He has switched it on. He is pulling rocks down on top of you. You can\'t stay there!'],
      ['me', 'There is a rover here. Where do I go?'],
      ['owusu', 'Artemis dome. It was built for meteors. After that there is a place on the map called Xenon. The map doesn\'t say what it is.'],
    ],
    plan: [
      'Take the rover to Artemis dome before the meteors bury you.',
      'Artemis is empty, but there are lights at Xenon. Cross the basin, whatever is flying above it.',
      'The people of Xenon never asked for this war. Help them hold off Crane\'s men.',
    ],
    during: [
      [['owusu', 'Rocks that size at that speed... don\'t stop. Whatever you do, don\'t stop.']],
      [['maya', 'Er. Those are flying saucers. Nobody told me about flying saucers.'], ['crane', 'Did you think Meridian built everything itself? I found some things up here. So did they.']],
      [['Elder of Xenon', 'You are from the blue one. So is he. Show us which kind you are.']],
    ],
    after: [
      ['Elder of Xenon', 'We watched your world for a very long time. We argued about whether to say hello.'],
      ['me', 'What did you decide?'],
      ['Elder of Xenon', 'We had not decided. Then he came and stole six of our ships. You came and stood in front of our door. That settles it.'],
    ],
  },
  m26: {
    opening: 'Xenon, on the far side of the basin. For the first time in their history, they have opened the hangar to a stranger.',
    talk: [
      ['Elder of Xenon', 'He holds the sky with our own ships. While he does, nobody can reach the place where he keeps the machine.'],
      ['me', 'You are going to lend me one.'],
      ['Elder of Xenon', 'If you can fly it. Two of my pilots will race you. They do not think that you can.'],
      ['maya', 'I have waited my whole life for this, and YOU get to do it. I am so angry. Bank with your hips.'],
    ],
    plan: [
      'Fly one circuit against two of Xenon\'s pilots. Win and the saucer is yours for the battle.',
      'Crane has six stolen saucers. Shoot them all down to open the way to Tycho.',
    ],
    during: [
      [['maya', 'Alien steering. No wings, no rules. I am so jealous.']],
      [['crane', 'All ships. Swat that thing out of my sky.'], ['Elder of Xenon', 'Bring them down. Better broken than his.']],
    ],
    after: [
      ['Elder of Xenon', 'It is quiet again. The way to Tycho is open.'],
      ['owusu', 'AURORA is warming up. He is choosing his first target. You don\'t have long.'],
      ['me', 'Tell Kojo to get everybody out of Accra.'],
      ['owusu', 'He tried. Auntie Esi says she isn\'t closing the market for a man like that.'],
    ],
  },
  m27: {
    opening: 'Tycho Spaceport, the Moon. One man, one machine, and three hundred and eighty-four thousand kilometres to home.',
    talk: [
      ['crane', 'I gave them a simple choice. Pay, and sleep well. Most of them would have paid, you know. People do.'],
      ['me', 'You dropped a mountain on a village.'],
      ['crane', 'And eleven countries paid by breakfast. I built the biggest company in history. You drive a taxi. What do you even want?'],
      ['me', 'You owe my friend for eleven bullet holes.'],
      ['owusu', 'Get to AURORA. I need you to touch it to the twin\'s signal. And come home. That is an order.'],
    ],
    plan: [
      'His last guards stand between you and the machine. Break through them.',
      'Fight Viktor Crane. He is still pulling meteors down, so keep moving.',
      'Take AURORA back so that Dr. Owusu can link it to the twin.',
      'He fired it before he fell. Your rocket is the only way to warn Earth in time. Run.',
      'Fly home ahead of the swarm.',
    ],
    during: [
      [['crane', 'You are a TAXI DRIVER! How are you on the MOON?']],
      [['crane', 'Fine. I will do it myself. I always have to do it myself.']],
      [['owusu', 'Is it over? Is he... pick it up. Quickly. Let me see the readings.']],
      [['owusu', 'No. He already fired it. There is a swarm on its way to Earth. Come home. NOW.']],
      [['owusu', 'I can turn them, but I need AURORA here, with the twin. Fly faster than you have ever driven.']],
    ],
    after: [
      ['maya', 'I can see you! Coming in over the sea! And behind you... oh. There are so many of them.'],
      ['owusu', 'Bring it to me. There is still one thing we can do.'],
    ],
  },
  m28: {
    opening: 'Accra, eight in the evening. The first stones came down at sunset. Nobody has left. They are standing in the streets, looking up.',
    talk: [
      ['owusu', 'Four beacons, on four corners of the city. Switched on together, they make AURORA and the twin into one machine.'],
      ['me', 'And it turns the swarm around?'],
      ['owusu', 'In theory. I have never had enough nerve to say this before, but I am sure.'],
      ['esi', 'My child! The sky is on fire! Tell me you know how to fix it!'],
      ['me', 'I know somebody who does, Auntie. I am only the driver.'],
      ['kojo', 'The best car I have ever built is outside. Scratch it as much as you want.'],
    ],
    plan: [
      'Drive to all four beacons and switch them on. Together they link the two machines.',
      'What is left of Meridian wants revenge. Keep them out of the control room while she turns the sky.',
      'It is over. Go home. They are waiting for you at Black Star Square.',
    ],
    during: [
      [['kojo', 'Osu, Makola, the west side, the airport! In any order! JUST DRIVE!']],
      [['owusu', 'All four are on! Ninety seconds to turn them all. Don\'t let anyone through that door!'], ['maya', 'I am above you. I can see them slowing down. Don\'t stop!']],
      [['kojo', 'They are turning! They are all turning! ...So who is paying for my taxi?']],
    ],
    after: [
      ['esi', 'The whole market is here. I closed it. First time in thirty-one years.'],
      ['maya', 'I told my brother about today. I think he would have asked a lot of questions.'],
      ['owusu', 'I have switched it off, both of them. For good. Somebody will need a new idea about asteroids. It might be me.'],
      ['kojo', 'There is a fare waiting in Osu. She says she will pay double.'],
      ['me', 'Tell her I am on my way.'],
    ],
  },
};

// ---------------------------------------------------------------- the jobs after the story
const CLIENTS = ['Nadia', 'Tomas', 'Amara', 'Lee', 'Farah', 'Mateo', 'Ingrid', 'Sunil', 'Rosa', 'Yusuf', 'Claire', 'Anton'];

function sideStory(m: CampaignMission, level: number): MissionStory {
  const n = level - 29;
  const who = CLIENTS[(n * 7 + 3) % CLIENTS.length];
  const place = m.locationName.split(',')[0].replace(/^Off /, '');
  const say = (text: string): Line => [who, text];
  switch (((n % 12) + 12) % 12) {
    case 0:
      return {
        opening: `${place}. The best drivers in the city meet once a month, and nobody from outside has ever won.`,
        talk: [say('My garage has been in the family for forty years. I bet it on this race. Then my driver broke his arm.'), ['me', 'You bet the whole garage?'], say('I was angry! Please. Three laps. If you lose, my father\'s sign comes down tomorrow.'), ['kojo', 'A garage! We are doing this one for free. Almost.']],
        plan: [`Come first after three laps, or ${who} loses the garage.`],
        during: [[say('The one in front cheats on the corners. Stay on the inside!')]],
        after: [say('The sign stays up! My father is crying. He never cries.'), ['me', 'Next time, bet a wheel.']],
      };
    case 1:
      return {
        opening: `${place}. Three trucks are leaving town tonight with guns that were supposed to have been destroyed.`,
        talk: [say('I am a customs officer. I signed the paper that said those guns were melted down. I was lied to.'), ['me', 'Why not tell your boss?'], say('My boss sold them. By tomorrow they are over the border, and somebody\'s children will be holding them.'), ['me', 'They won\'t get to the border.']],
        plan: ['Destroy all three trucks before they leave the city with the guns.', 'Nobody will believe the reason. Lose the police before you explain anything.'],
        during: [[say('They keep to the ring road. There are guards in front and behind!')], [say('That was all three. Now get away from there!')]],
        after: [say('I have resigned. I sent the papers to every newspaper in the country.'), ['me', 'That was the brave part. I only drove.']],
      };
    case 2:
      return {
        opening: `Open water off ${place}. Two laps, five boats, and one cup that has been in the wrong hands for ten years.`,
        talk: [say('That cup was my sister\'s. She won it fairly, and they said her engine was illegal. It wasn\'t.'), ['me', 'And you want it back.'], say('I want them to lose it. In front of everybody.'), ['maya', 'I like this one.']],
        plan: [`Win two laps in open water and take the cup back for ${who}'s sister.`, 'The old champions are bad losers, and they have guns on board. Fight them off.'],
        during: [[say('Cut across the wake, not along it!')], [say('They are SHOOTING? It\'s a boat race!')]],
        after: [say('She has it on the kitchen table. She keeps touching it.')],
      };
    case 3:
      return {
        opening: `${place}. Somebody has called the police with five addresses and a time. The bomb squad is stuck on the wrong side of the river.`,
        talk: [say('I run the bomb squad. We have one van, and it can\'t get through. You are the fastest person in this city.'), ['me', 'I have done this once before.'], say('I know. I saw Paris. That is why I am calling you and not the news.'), ['owusu', 'Yellow wire. It is nearly always the yellow wire.']],
        plan: ['Reach every bomb and defuse it before the clock runs out.'],
        during: [[say('I am clearing the streets ahead of you. Go!')]],
        after: [say('Not one window broken. I have been doing this for nineteen years, and I have never been able to say that.')],
      };
    case 4:
      return {
        opening: `${m.locationName}. The air race round the mountain is closed to beginners, to strangers and to anybody Maya has insulted.`,
        talk: [['maya', 'I am banned. I may have called the organiser a pigeon. So you are flying, with my name on the tail.'], ['me', 'What happens if I win?'], ['maya', 'They pay for a rescue helicopter up here. There isn\'t one. Two climbers died last winter waiting.'], ['me', 'You could have started with that.']],
        plan: ['Win the race round the mountain. The prize pays for a rescue helicopter.', 'The losing pilots have decided nobody gets the prize. Shoot them down.'],
        during: [[['maya', 'Keep the speed up when you climb. Let the mountain pull you round.']], [['maya', 'Oh, NOW they are pigeons.']]],
        after: [['maya', 'They have ordered the helicopter. They are naming it after me. By accident. I filled in the form.']],
      };
    case 5:
      return {
        opening: `${place}. A gang has told every shop in the old centre to pay by tonight or be burned out.`,
        talk: [say('I sell bread. They wanted half of everything. I said no, and now all the other shops have said no as well.'), ['me', 'That was brave.'], say('It was loud. They are coming tonight, all of them. We have brooms.'), ['me', 'Keep the brooms. Stay inside, and leave the lights on so I can see.']],
        plan: ['Stand in front of the landmark and beat every wave, then their leader. The shops are right behind you.'],
        during: [[say('Here they come! There are so many of them!'), ['The Gang Leader', 'One person? They sent ONE PERSON?']]],
        after: [say('You eat free here. For ever. So do your friends.'), ['kojo', 'I heard "friends". I am on my way.']],
      };
    case 6:
      return {
        opening: `${place}. A child was taken from a school gate this morning. The kidnappers want their money tonight, by courier.`,
        talk: [say('He is seven. He is afraid of the dark. They said no police, so I am asking you.'), ['me', 'The courier picks up the money and goes back to them?'], say('Yes. If he sees anyone behind him, I never see my son again.'), ['me', 'He won\'t see me.']],
        plan: ['Follow the courier without being seen, until he gives away where the boy is.', 'He is running to warn them. Stop his car now.'],
        during: [[say('Please, not too close.')], [say('He knows! Don\'t let him make that call!')]],
        after: [say('He is home. He\'s asleep, with the light on. He wants to know what kind of car you have.')],
      };
    case 7:
      return {
        opening: `${m.locationName}. The mountain gave no warning at all.`,
        talk: [say('I study this volcano. I said it was safe. I took a school group up there this morning.'), ['me', 'How many are still on the slopes?'], say('Five. They are spread all the way round. The helicopters can\'t fly in the ash.'), ['me', 'I have driven in worse. Give me the map.']],
        plan: ['Drive round the slopes and bring down all five people before the lava reaches them.'],
        during: [[say('The lava is following the valleys. Keep to the high side!')]],
        after: [say('All five. Their parents are here. I didn\'t know what to say to them, and they hugged me.')],
      };
    case 8:
      return {
        opening: `${place}, ten at night. A few of Crane\'s stones never turned round. They have been falling towards this city for months.`,
        talk: [['owusu', 'I missed some. I checked the numbers again and again, and I missed some. It is my fault.'], ['me', 'It is Crane\'s fault. What do you need?'], ['owusu', 'Four beacons, the same as in Accra. I am too far away. I need my driver.'], ['me', 'You have one.']],
        plan: ['Switch on all four beacons so Dr. Owusu can push the stones away.', 'The last few are already too low to turn. Stay alive until they have fallen.'],
        during: [[['owusu', 'The first ones are nearly here. Quickly!']], [['owusu', 'The big ones have turned! Keep moving, small ones coming down!']]],
        after: [['owusu', 'The sky is clear. I am going to count them once more. Then I am going to sleep for a week.']],
      };
    case 9:
      return {
        opening: `${place}. Tomorrow one person will stand up in court and end the biggest gang in the city. If they get there.`,
        talk: [say('I was their bookkeeper. I know every name. They have already found two of the houses I was hidden in.'), ['me', 'Who is moving you?'], say('Nobody would. So I bought a minibus.'), ['me', 'You bought a... fine. You drive, I will be right next to you.']],
        plan: [`Drive beside the minibus and keep the bikers off until ${who} reaches the court.`],
        during: [[say('There is a motorbike behind me! There are two! There are MORE!')]],
        after: [say('I read out every name. It took forty minutes. My voice only shook at the start.')],
      };
    case 10:
      return {
        opening: `The sea off ${place}. Two ships are carrying medicine that is really chalk.`,
        talk: [say('I am a nurse. We gave those pills to people for a month before we knew. It was chalk, all of it.'), ['me', 'And there is more on the way.'], say('Two ships full. The harbour master has been paid not to look.'), ['me', 'The crews will have time to get off. The chalk won\'t.']],
        plan: ['Sink both ships before the fake medicine reaches the harbour. Guard boats circle them.'],
        during: [[say('The guard boats are fast. Take them first if they get close!')]],
        after: [say('The real medicine came by air this morning. Somebody paid for it and left no name.'), ['kojo', 'So THAT is where our money went.']],
      };
    default:
      return {
        opening: `${place}. There is a black car parked in the centre with a dead man\'s phone still inside it.`,
        talk: [say('My brother was a reporter. The police say he fell. His phone is in that car, and the men who took it are the police.'), ['me', 'So when I take it...'], say('Every police car in the city will come after you. I am sorry. I had nobody else to ask.'), ['me', 'Four stars. I have had worse Tuesdays.']],
        plan: ['Take the black car with the phone still inside it.', 'They will send everything they have. Keep moving until the phone has finished uploading.', 'It is all online now. Lose the police and you are free.'],
        during: [[say('It is unlocked. They were that sure of themselves.')], [say('It is uploading! Don\'t stop the car!')], [say('It is everywhere now. The whole country is listening to him.')]],
        after: [say('He recorded everything. At the end he says goodnight to me. He always did that.')],
      };
  }
}

const cache = new Map<number, MissionStory>();
export function missionStory(level: number): MissionStory {
  let s = cache.get(level);
  if (!s) {
    const m = getCampaignMission(level);
    cache.set(level, (s = STORY[m.id] ?? sideStory(m, level)));
  }
  return s;
}

/** Long enough to read a line out loud. */
export const lineSeconds = (text: string) => 1.9 + text.length * 0.05;
