import { configure, defaults } from '../sim/config.js';
import { applyPreset } from '../sim/presets.js';

/** The same pumptrack for three wheels, so that the difference between them can be felt. Its waves grow. */
const PUMP = { roughness: 0, track: [['road', 20], ...Array(3).fill(['roller', 6, 0, 0.3]), ['road', 4], ...Array(3).fill(['roller', 7, 0, 0.5]), ['road', 4], ...Array(3).fill(['roller', 9, 0, 0.75]), ['road', 11]] };
const pumptrack = (id, wheel, skill, more) => ({ id, hasty: false, title: 'Pumptrack', distance: 105, wheel, skill, scene: ['park', 'clear', 'day'], terrain: PUMP, ...more });

/**
 * The story of a commuter and his wheels. Missions are played in order.
 * wheel: a preset; skill: [experience 0..1, metres he looks ahead], which grows along the way;
 * road: number of the road, part of the seed, chosen so that a careful and a hasty rider can both finish;
 * a look under 10 metres means he judges no hill by himself. With 0 metres he is too tired to react to anything, and the player has to brake, duck and jump. limit: seconds to the finish, late: text if he misses it;
 * hint: advice on the card; hasty: false if racing through is meant to fail;
 * scene and terrain: overrides of the default setup; distance: metres to the finish; buys: he has just bought this wheel.
 */
export const CHAPTERS = [
  { title: 'Fresh out of the box', missions: [
    { id: 'first-metres', title: 'First metres', distance: 100, wheel: 'city', buys: true, skill: [0, 20], scene: ['park', 'clear', 'day'], terrain: { roughness: 0, track: [['road', 40], ['road', 7, 15], ['road', 8], ['road', 14, -8]] },
      intro: 'The box said "learn in 15 minutes". It did not say whose 15 minutes. The park is empty, except for a pensioner who has brought a folding chair to watch. He has put it on top of the hill.',
      done: 'A hundred metres and a hill! The pensioner applauds, folds his chair and says he has seen worse. He does not say when.' },
    { id: 'second-lesson', hasty: false, title: 'Second lesson', distance: 188, wheel: 'city', skill: [0.05, 20], scene: ['park', 'clouds', 'day'],
      terrain: { roughness: 0.05, obstacles: false, sandMu: 0.4, track: [
        ['road', 30], ['road', 10, 10], ['road', 8], ['road', 14, -6], ['cobbles', 10], ['road', 16], ['road', 10, 20], ['road', 8], ['road', 24, -7], ['road', 8], ['sand', 7], ['road', 20], ['road', 9, 30]] },
      intro: 'Today the park has hills: 10, 20 and 30 degrees, with cobbles and a sandpit in between. The wheel is small but stubborn. It will climb anything, as long as nobody hurries it.',
      hint: 'Climb at about 5 km/h, where the motor pulls hardest. At the warning sign, tap ← to slow down, then let go of the keys: he holds the speed. Sand is the opposite: roll through at a steady 15, or the wheel digs in.',
      done: 'You overtook a jogger. He was tying his shoelaces, but the records will not show that.' },
    { id: 'to-work', road: 23, title: 'Road to work', distance: 250, wheel: 'city', skill: [0.15, 25], scene: ['city', 'clear', 'day'], terrain: { roughness: 0.1, kerbs: true },
      intro: 'You told everyone at the office you now "commute electrically". Eleven people will be at the window. Look natural.',
      done: 'You arrived on time, upright, and in a helmet you forgot to take off until lunch.' },
    { id: 'way-home', road: 19, title: 'Road home', distance: 300, wheel: 'city', skill: [0.25, 25], scene: ['city', 'clear', 'sunset'], terrain: { roughness: 0.08, dirt: true },
      intro: 'Same road, other direction. Somehow every bump has moved to the other side. Somebody has also spilled a flower bed over the cycle lane.',
      done: 'Home before the bus. The bus does not know it was a race, which is the best kind of race.' },
    pumptrack('pump-city', 'city', [0.3, 25], {
      title: 'Pumptrack, small wheel',
      intro: 'They have built a pumptrack: nine waves, each bigger than the last. The queue is you and six children on scooters. The children have knee pads and opinions.',
      hint: 'A small wheel without suspension: let go of → before the first wave and roll at about 15 km/h. Remember your time, this track will be back.',
      done: 'The children gave you four out of ten. The smallest one said "for a grown-up". You will return with a bigger wheel.' }),
  ] },
  { title: 'An upgrade, for safety reasons', missions: [
    { id: 'sudden-snow', road: 0, title: 'Sudden snowfall', distance: 350, wheel: 'cityPlus', buys: true, skill: [0.4, 30], scene: ['city', 'snowfall', 'sunset'], terrain: { roughness: 0.1, snow: true, snowDepth: 0.18, kerbs: true },
      intro: 'The new wheel has suspension, pads and a price you described at home as "reasonable". The forecast said "light clouds". They are now lying on the road, 18 centimetres deep.',
      hint: 'Deep snow hides kerbs, and nobody can brake for what he cannot see. Cross it slowly.',
      done: 'You passed forty stuck cars. Each driver looked at you the way you used to look at people on wheels.' },
    { id: 'road-works', road: 64, title: 'Sudden road works', distance: 400, wheel: 'cityPlus', skill: [0.55, 30], scene: ['works', 'clear', 'day'], terrain: { ground: 'gravel', roughness: 0.2, dirt: true, sand: true, potholes: true },
      intro: 'Overnight the city removed your road. In its place: gravel, dirt, sand, potholes, and a sign that says "Improving things for you". The sign is in the best condition of all.',
      done: 'A man in an orange vest nodded at you. From a road worker, that is a medal.' },
    { id: 'uphill', hasty: false, title: 'Uphill bet', distance: 300, wheel: 'cityPlus', skill: [0.55, 8], scene: ['hills', 'clouds', 'day'],
      terrain: { roughness: 0, track: [['road', 30], ['road', 50, 20], ['road', 60, 25], ['road', 15, 10], ['road', 60, 28], ['road', 15, 10], ['road', 60, 27], ['road', 20]] },
      intro: 'A friend says your wheel cannot climb this slope. He has said it twice, once with a diagram. He is waiting at the top with a stopwatch and a face you would like to change.',
      hint: 'Keep to 11 to 25 km/h. Faster, the motor has no torque left for the slope. Tap → to gain speed, let go to hold it.',
      done: 'Your friend says it was the wind. There was no wind. He is now looking up prices on his phone and pretending to check the weather.' },
    { id: 'rainy-monday', road: 0, title: 'Rainy Monday', distance: 450, wheel: 'cityPlus', skill: [0.6, 30], scene: ['city', 'rain', 'day'], terrain: { roughness: 0.15, water: true, kerbs: true, waterDepth: 0.08 },
      intro: 'It is raining, it is Monday, and the puddles have not been inspected for depth. You own waterproof trousers. They are at home, and quite dry.',
      done: 'You left a trail through the lobby that the cleaner followed all the way to your desk. She would like a word.' },
    { id: 'night-shortcut', title: 'Shortcut through the park', distance: 400, wheel: 'cityPlus', skill: [0.65, 30], scene: ['park', 'clear', 'night'], terrain: { roughness: 0.2, overhead: true, grass: true, track: [['road', 80], ['road', 12, 22], ['road', 10], ['road', 34, -8], ['road', 90], ['road', 10, 30], ['road', 10], ['road', 40, -8]] },
      intro: 'The shortcut saves four minutes. It is dark, and the trees have not been trimmed since they were bushes. The hills are where you left them. The grass has grown over everything else.',
      done: 'Four minutes saved! You spent them picking leaves out of your helmet.' },
    pumptrack('pump-city-plus', 'cityPlus', [0.65, 30], {
      title: 'Pumptrack, bigger wheel',
      intro: 'You are back at the pumptrack, now with suspension. The children remember you. One of them has brought his grandmother, who used to race.',
      hint: 'The same nine waves. The springs swallow what used to throw you off, so about 20 km/h will do. Beat your old time.',
      done: 'Six out of ten, and a nod from the grandmother. The grandmother has never nodded before.' }),
  ] },
  { title: 'It has long travel, darling', missions: [
    { id: 'mountain-park', road: 4, title: 'Mountain park', distance: 450, wheel: 'offroad', buys: true, skill: [0.7, 35], scene: ['mountains', 'clear', 'day'],
      terrain: { ground: 'trail', roughness: 0.25, grass: true, dirt: true, track: [['road', 70], ['stone', 14, 25], ['road', 12], ['road', 40, -10], ['road', 50], ['stone', 12, 30], ['road', 5], ['stone', 10, 30], ['road', 12], ['road', 60, -12], ['road', 50], ['stone', 8, 31]] },
      intro: 'The second wheel was for the city. This one is for "the terrain", and it carries a tent. The camping site is on top of the mountain. So is the only toilet.',
      hint: 'Up to 31 degrees here. The steeper the climb, the slower you should start it.',
      done: 'The tent is up, the sausages are on, and a squirrel is telling its grandchildren about you. The sky is perfectly clear. Remember that.' },
    { id: 'after-camping', road: 0, hasty: false, title: 'After mountain camping', distance: 330, wheel: 'offroad', skill: [0.7, 35], scene: ['mountains', 'fog', 'day'],
      terrain: { ground: 'trail', roughness: 0.1, grass: true, dirt: true, track: [['road', 48], ['stone', 9, 28], ['road', 6, 14], ['mud', 2.5, 16], ['road', 12], ['road', 40, -10], ['road', 30], ['mud', 8], ['road', 14], ['stone', 9, 28], ['road', 6, 14], ['mud', 2.5, 16], ['road', 12], ['road', 40, -10], ['road', 30], ['stone', 9, 28], ['road', 6, 14], ['mud', 2.5, 16], ['road', 20]] },
      intro: 'The road up was fine. Then it rained all night, mostly into your tent. Every slope now has a stretch of mud near the top, and the mud has been waiting for you.',
      hint: 'Mud holds no wheel on a slope: only your run-up carries you over it. Below 18 km/h you slide back, above 30 the motor gives up on the climb. Aim for 23, and let go of → before the mud.',
      done: 'You are back on asphalt, brown from head to toe. A car wash let you in without asking questions.' },
    pumptrack('pump-offroad', 'offroad', [0.7, 35], {
      title: 'Pumptrack, serious wheel',
      intro: 'Third visit. The wheel weighs forty kilograms and still has mountain on it. The children have formed a jury, with a table and numbered cards.',
      hint: 'Long springs and spare torque: the same waves at 22 km/h and more. See what changed since the small wheel.',
      done: 'Nine out of ten. The missing point is for the mud you left on the third wave. You have been asked to clean it.' }),
    { id: 'real-trail', road: 2, title: 'A real trail', distance: 500, wheel: 'offroad', skill: [0.75, 35], scene: ['mountains', 'clouds', 'day'], terrain: { ground: 'trail', roughness: 0.45, dirt: true, grass: true },
      intro: 'You live on the fourth floor of a paved street, but the terrain is out there, waiting. Most of it is waiting in the tall grass, where you cannot see it.',
      done: 'A mountain biker asked what you were riding. You talked for forty minutes. He had only wanted to get past.' },
    { id: 'downhill', hasty: false, title: 'Downhill in the forest', distance: 340, wheel: 'offroad', skill: [0.75, 35], scene: ['forest', 'clear', 'day'],
      terrain: { ground: 'trail', roughness: 0, track: [['road', 25], ['road', 25, -15], ['log', 10, -10, 0.2], ['road', 20, -20], ['roller', 7, -8, 0.4], ['roller', 7, -8, 0.4], ['dirt', 12, -10], ['road', 12, -15], ['rock', 10, -10, 0.3], ['road', 18, -25], ['ramp', 14, -6, 0.3], ['road', 15, -10], ['grass', 14, -8], ['log', 12, -8, 0.3], ['road', 25, -22], ['dirt', 14, -8], ['bumps', 12, -6, 0.3], ['road', 25, -15], ['roller', 8, -5, 0.6], ['roller', 8, -5, 0.6], ['road', 40]] },
      intro: 'Behind a fallen tree you found a downhill track. The sign says "experts only". It does not say experts at what, and you make excellent pancakes.',
      hint: 'Brake with ← early, on firm ground: on dirt the tyre has little grip left for it. Around 25 km/h is quick enough.',
      done: 'You arrived at the bottom before your courage did. Two cyclists clapped. A woodpecker stopped to look.' },
    { id: 'after-storm', road: 138, title: 'After the storm', distance: 500, wheel: 'offroad', skill: [0.8, 35], scene: ['mountains', 'fog', 'day'], terrain: { ground: 'trail', roughness: 0.35, dirt: true, water: true, overhead: true },
      intro: 'The storm has passed and left the trail in the form of soup. The fog is there so that you do not worry about what comes next.',
      done: 'You are mud up to the knees and happy up to the ears. The washing machine has handed in its notice.' },
    { id: 'black-ice', road: 47, title: 'Frosty morning', distance: 400, wheel: 'offroad', skill: [0.85, 40], scene: ['suburb', 'snowfall', 'day'], terrain: { roughness: 0.1, ice: true, iceMu: 0.14, snow: true, snowDepth: 0.1 },
      intro: 'Working from home was an option. You read that e-mail after you had put your helmet on, and a helmet is a commitment. There is ice. Some of it is under the snow, being shy.',
      done: 'You made it to an empty office. The coffee machine was delighted to see you.' },
  ] },
  { title: 'The last wheel, I promise', missions: [
    { id: 'bypass', road: 0, title: 'The bypass', distance: 1000, wheel: 'road', buys: true, skill: [0.9, 50], scene: ['suburb', 'clear', 'sunset'], terrain: { roughness: 0.3, potholes: true },
      intro: 'Eighteen inches, fifty kilograms, and a solemn oath that this is the last one. Take the long way home. Take it briskly.',
      done: 'One kilometre of pure joy. You then carried fifty kilograms up four floors, because the lift was out of order.' },
    { id: 'late', road: 74, title: 'Late for the meeting', distance: 900, wheel: 'road', skill: [0.95, 50], scene: ['city', 'rain', 'day'], terrain: { roughness: 0.3, water: true, kerbs: true, potholes: true, overhead: true },
      intro: 'The meeting started five minutes ago. It is about punctuality. It is raining, the signs hang low, and the city has discovered new kinds of pothole.',
      done: 'You walked in dripping, with a leaf on your shoulder, and said "traffic". Nobody dared to ask.' },
    { id: 'ordinary-day', road: 35, title: 'An ordinary day', distance: 700, wheel: 'road', tread: 'offroad', skill: [1, 50], scene: ['works', 'snowfall', 'night'], terrain: { roughness: 0.25, dirt: true, sand: true, ice: true, snow: true, water: true, kerbs: true, potholes: true, overhead: true, snowDepth: 0.1 },
      intro: 'Snow, ice, road works, darkness, and you promised to bring milk. You have put a winter tyre with knobs on. A year ago this would have been a disaster. Today it is Thursday.',
      done: 'You are home. The milk is intact. Outside, a neighbour is unpacking a small city wheel and says he will learn it in 15 minutes. You go to fetch the folding chair.' },
  ] },
  { title: 'Against all advice', missions: [
    { id: 'no-sleep', road: 21, title: 'No sleep, no excuses', distance: 500, wheel: 'road', tread: 'offroad', skill: [1, 0], limit: 110, scene: ['works', 'rain', 'night'], terrain: { roughness: 0.4, dirt: true, sand: true, ice: true, iceMu: 0.18, snow: true, snowDepth: 0.08, water: true, kerbs: true, potholes: true, overhead: true },
      intro: 'Thirty hours at work, no sleep, and the baby is on the way. The hospital is across every road the city has ever broken. You are looking straight ahead and seeing nothing at all.',
      done: 'You made it. It is a girl, three and a half kilos. The nurse asked if you were all right. You said "nice suspension" and fell asleep standing up.',
      late: 'The taxi with your mother-in-law got there first. She will mention it at every birthday from now on.' },
  ] },
];

/**
 * Difficulty: how far ahead the rider looks by himself, at most, in metres. Simulated on many roads:
 * at 3 m he copes at about two thirds of the usual speed, at 0.7 m at about a third. Beyond that it is up to the player.
 */
export const LEVELS = {
  easy: { name: 'Easy', look: Infinity, note: 'The rider sees everything coming and looks after himself.' },
  normal: { name: 'Normal', look: 3, note: 'He notices things late, and copes at two thirds of the usual speed. Faster is up to you.' },
  hard: { name: 'Hard', look: 0.7, note: 'He notices things at the last moment, and copes at a third of the usual speed.' },
};
/** The level a mission is really ridden at: the last one is always hard. */
export const levelOf = (m, level) => (m.skill[1] ? level : 'hard');

export const MISSIONS = CHAPTERS.flatMap((c, i) => c.missions.map((m) => ({ ...m, chapter: i })));

/** The full setup of a mission. The seed is fixed, so everybody rides the same road. */
export function missionConfig(m, level = 'easy') {
  const [place, weather, time] = m.scene, experience = m.skill[0], awareness = Math.min(m.skill[1], LEVELS[levelOf(m, level)].look);
  const cfg = applyPreset(configure({ scene: { place, weather, time }, terrain: { seed: `${m.id}-${m.road ?? 0}`, ...m.terrain }, rider: { experience, awareness } }, defaults()), m.wheel);
  if (m.tread) cfg.euc.tread = m.tread; // he has fitted another tyre
  return cfg;
}

const REMOUNT = 5; // s it takes to pick up the wheel and get back on

/** Watches one attempt: how far along, how long it took, and whether the finish is reached. */
export class MissionRun {
  constructor(mission) { this.mission = mission; this.started = null; this.time = 0; this.done = false; this.late = false; this.along = 0; this.falls = 0; this.before = 0; }

  /** Finished or out of time: nothing more to win. */
  get over() { return this.done || this.late; }

  /** He fell, kept his feet and gets on again. The clock runs on. Call before stepping the new ride. */
  resume() { this.falls++; this.before = this.time + REMOUNT; this.started = 0; }

  /** Call after every step. Returns true once, at the finish. */
  watch(sim) {
    if (this.done || this.late || sim.fallen) return false;
    const x = sim.wheel.x;
    if (this.started === null && x > 0.5) this.started = sim.t; // the clock starts when he sets off
    this.time = this.started === null ? 0 : this.before + sim.t - this.started;
    this.along = Math.min(1, Math.max(0, x / this.mission.distance));
    if (this.time > this.mission.limit) this.late = true; // no limit: never
    if (this.late || x < this.mission.distance) return false;
    return this.done = true;
  }
}
