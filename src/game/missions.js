import { configure, defaults } from '../sim/config.js';
import { applyPreset } from '../sim/presets.js';

/**
 * The story of a commuter and his wheels. Display text lives in the language packs.
 * wheel: a preset; skill: [experience 0..1, metres he looks ahead], which grows along the way;
 * road: number of the road, part of the seed, chosen so that a careful and a hasty rider can both finish;
 * a look under 10 metres means he judges no hill by himself. With 0 metres he is too tired to react to anything, and the player has to brake, duck and jump. limit: seconds to the finish;
 * hasty: false if racing through is meant to fail;
 * scene and terrain: overrides of the default setup; distance: metres to the finish; buys: he has just bought this wheel.
 */
export const CHAPTERS = [
  {
    "missions": [
      {
        "id": "first-metres",
        "distance": 100,
        "wheel": "city",
        "buys": true,
        "skill": [
          0,
          20
        ],
        "scene": [
          "park",
          "clear",
          "day"
        ],
        "terrain": {
          "roughness": 0,
          "track": [
            [
              "road",
              40
            ],
            [
              "road",
              7,
              15
            ],
            [
              "road",
              8
            ],
            [
              "road",
              14,
              -8
            ]
          ]
        }
      },
      {
        "id": "second-lesson",
        "hasty": false,
        "distance": 188,
        "wheel": "city",
        "skill": [
          0.05,
          20
        ],
        "scene": [
          "park",
          "clouds",
          "day"
        ],
        "terrain": {
          "roughness": 0.05,
          "obstacles": false,
          "sandMu": 0.4,
          "track": [
            [
              "road",
              30
            ],
            [
              "road",
              10,
              10
            ],
            [
              "road",
              8
            ],
            [
              "road",
              14,
              -6
            ],
            [
              "cobbles",
              10
            ],
            [
              "road",
              16
            ],
            [
              "road",
              10,
              20
            ],
            [
              "road",
              8
            ],
            [
              "road",
              24,
              -7
            ],
            [
              "road",
              8
            ],
            [
              "sand",
              7
            ],
            [
              "road",
              20
            ],
            [
              "road",
              9,
              30
            ]
          ]
        }
      },
      {
        "id": "to-work",
        "road": 23,
        "distance": 250,
        "wheel": "city",
        "skill": [
          0.15,
          25
        ],
        "scene": [
          "city",
          "clear",
          "day"
        ],
        "terrain": {
          "roughness": 0.1,
          "kerbs": true
        }
      },
      {
        "id": "way-home",
        "road": 19,
        "distance": 300,
        "wheel": "city",
        "skill": [
          0.25,
          25
        ],
        "scene": [
          "city",
          "clear",
          "sunset"
        ],
        "terrain": {
          "roughness": 0.08,
          "dirt": true
        }
      },
      {
        "id": "pump-city",
        "hasty": false,
        "distance": 105,
        "wheel": "city",
        "skill": [
          0.3,
          25
        ],
        "scene": [
          "park",
          "clear",
          "day"
        ],
        "terrain": {
          "roughness": 0,
          "track": [
            [
              "road",
              20
            ],
            [
              "roller",
              6,
              0,
              0.3
            ],
            [
              "roller",
              6,
              0,
              0.3
            ],
            [
              "roller",
              6,
              0,
              0.3
            ],
            [
              "road",
              4
            ],
            [
              "roller",
              7,
              0,
              0.5
            ],
            [
              "roller",
              7,
              0,
              0.5
            ],
            [
              "roller",
              7,
              0,
              0.5
            ],
            [
              "road",
              4
            ],
            [
              "roller",
              9,
              0,
              0.75
            ],
            [
              "roller",
              9,
              0,
              0.75
            ],
            [
              "roller",
              9,
              0,
              0.75
            ],
            [
              "road",
              11
            ]
          ]
        }
      }
    ]
  },
  {
    "missions": [
      {
        "id": "sudden-snow",
        "road": 0,
        "distance": 350,
        "wheel": "cityPlus",
        "buys": true,
        "skill": [
          0.4,
          30
        ],
        "scene": [
          "city",
          "snowfall",
          "sunset"
        ],
        "terrain": {
          "roughness": 0.1,
          "snow": true,
          "snowDepth": 0.18,
          "kerbs": true
        }
      },
      {
        "id": "road-works",
        "road": 24,
        "distance": 400,
        "wheel": "cityPlus",
        "skill": [
          0.55,
          30
        ],
        "scene": [
          "works",
          "clear",
          "day"
        ],
        "terrain": {
          "ground": "gravel",
          "roughness": 0.2,
          "dirt": true,
          "sand": true,
          "potholes": true
        }
      },
      {
        "id": "uphill",
        "hasty": false,
        "distance": 124,
        "wheel": "cityPlus",
        "skill": [
          0.55,
          8
        ],
        "scene": [
          "hills",
          "clouds",
          "day"
        ],
        "terrain": {
          "ground": "stone",
          "roughness": 0,
          "track": [
            [
              "road",
              16
            ],
            [
              "road",
              100,
              30
            ],
            [
              "road",
              12
            ]
          ]
        }
      },
      {
        "id": "rainy-monday",
        "road": 0,
        "distance": 450,
        "wheel": "cityPlus",
        "skill": [
          0.6,
          30
        ],
        "scene": [
          "city",
          "rain",
          "day"
        ],
        "terrain": {
          "roughness": 0.15,
          "water": true,
          "kerbs": true,
          "waterDepth": 0.08
        }
      },
      {
        "id": "night-shortcut",
        "distance": 400,
        "wheel": "cityPlus",
        "skill": [
          0.65,
          30
        ],
        "scene": [
          "park",
          "clear",
          "night"
        ],
        "terrain": {
          "roughness": 0.2,
          "overhead": true,
          "grass": true,
          "track": [
            [
              "road",
              80
            ],
            [
              "road",
              12,
              22
            ],
            [
              "road",
              10
            ],
            [
              "road",
              34,
              -8
            ],
            [
              "road",
              90
            ],
            [
              "road",
              10,
              30
            ],
            [
              "road",
              10
            ],
            [
              "road",
              40,
              -8
            ]
          ]
        }
      },
      {
        "id": "pump-city-plus",
        "hasty": false,
        "distance": 105,
        "wheel": "cityPlus",
        "skill": [
          0.65,
          30
        ],
        "scene": [
          "park",
          "clear",
          "day"
        ],
        "terrain": {
          "roughness": 0,
          "track": [
            [
              "road",
              20
            ],
            [
              "roller",
              6,
              0,
              0.3
            ],
            [
              "roller",
              6,
              0,
              0.3
            ],
            [
              "roller",
              6,
              0,
              0.3
            ],
            [
              "road",
              4
            ],
            [
              "roller",
              7,
              0,
              0.5
            ],
            [
              "roller",
              7,
              0,
              0.5
            ],
            [
              "roller",
              7,
              0,
              0.5
            ],
            [
              "road",
              4
            ],
            [
              "roller",
              9,
              0,
              0.75
            ],
            [
              "roller",
              9,
              0,
              0.75
            ],
            [
              "roller",
              9,
              0,
              0.75
            ],
            [
              "road",
              11
            ]
          ]
        }
      }
    ]
  },
  {
    "missions": [
      {
        "id": "mountain-park",
        "road": 4,
        "distance": 450,
        "wheel": "offroad",
        "buys": true,
        "skill": [
          0.7,
          35
        ],
        "scene": [
          "mountains",
          "clear",
          "day"
        ],
        "terrain": {
          "ground": "trail",
          "roughness": 0.25,
          "grass": true,
          "dirt": true,
          "track": [
            [
              "road",
              70
            ],
            [
              "stone",
              14,
              25
            ],
            [
              "road",
              12
            ],
            [
              "road",
              40,
              -10
            ],
            [
              "road",
              50
            ],
            [
              "stone",
              12,
              30
            ],
            [
              "road",
              5
            ],
            [
              "stone",
              10,
              30
            ],
            [
              "road",
              12
            ],
            [
              "road",
              60,
              -12
            ],
            [
              "road",
              50
            ],
            [
              "stone",
              8,
              31
            ]
          ]
        }
      },
      {
        "id": "after-camping",
        "road": 0,
        "hasty": false,
        "distance": 330,
        "wheel": "offroad",
        "skill": [
          0.7,
          35
        ],
        "scene": [
          "mountains",
          "fog",
          "day"
        ],
        "terrain": {
          "ground": "trail",
          "roughness": 0.1,
          "grass": true,
          "dirt": true,
          "track": [
            [
              "road",
              48
            ],
            [
              "stone",
              9,
              28
            ],
            [
              "road",
              6,
              14
            ],
            [
              "mud",
              2.5,
              16
            ],
            [
              "road",
              12
            ],
            [
              "road",
              40,
              -10
            ],
            [
              "road",
              30
            ],
            [
              "mud",
              8
            ],
            [
              "road",
              14
            ],
            [
              "stone",
              9,
              28
            ],
            [
              "road",
              6,
              14
            ],
            [
              "mud",
              2.5,
              16
            ],
            [
              "road",
              12
            ],
            [
              "road",
              40,
              -10
            ],
            [
              "road",
              30
            ],
            [
              "stone",
              9,
              28
            ],
            [
              "road",
              6,
              14
            ],
            [
              "mud",
              2.5,
              16
            ],
            [
              "road",
              20
            ]
          ]
        }
      },
      {
        "id": "pump-offroad",
        "hasty": false,
        "distance": 105,
        "wheel": "offroad",
        "skill": [
          0.7,
          35
        ],
        "scene": [
          "park",
          "clear",
          "day"
        ],
        "terrain": {
          "roughness": 0,
          "track": [
            [
              "road",
              20
            ],
            [
              "roller",
              6,
              0,
              0.3
            ],
            [
              "roller",
              6,
              0,
              0.3
            ],
            [
              "roller",
              6,
              0,
              0.3
            ],
            [
              "road",
              4
            ],
            [
              "roller",
              7,
              0,
              0.5
            ],
            [
              "roller",
              7,
              0,
              0.5
            ],
            [
              "roller",
              7,
              0,
              0.5
            ],
            [
              "road",
              4
            ],
            [
              "roller",
              9,
              0,
              0.75
            ],
            [
              "roller",
              9,
              0,
              0.75
            ],
            [
              "roller",
              9,
              0,
              0.75
            ],
            [
              "road",
              11
            ]
          ]
        }
      },
      {
        "id": "real-trail",
        "road": 2,
        "distance": 500,
        "wheel": "offroad",
        "skill": [
          0.75,
          35
        ],
        "scene": [
          "mountains",
          "clouds",
          "day"
        ],
        "terrain": {
          "ground": "trail",
          "roughness": 0.45,
          "dirt": true,
          "grass": true
        }
      },
      {
        "id": "downhill",
        "hasty": false,
        "distance": 340,
        "wheel": "offroad",
        "skill": [
          0.75,
          35
        ],
        "scene": [
          "forest",
          "clear",
          "day"
        ],
        "terrain": {
          "ground": "trail",
          "roughness": 0,
          "track": [
            [
              "road",
              25
            ],
            [
              "road",
              25,
              -15
            ],
            [
              "log",
              10,
              -10,
              0.2
            ],
            [
              "road",
              20,
              -20
            ],
            [
              "roller",
              7,
              -8,
              0.4
            ],
            [
              "roller",
              7,
              -8,
              0.4
            ],
            [
              "dirt",
              12,
              -10
            ],
            [
              "road",
              12,
              -15
            ],
            [
              "rock",
              10,
              -10,
              0.3
            ],
            [
              "road",
              18,
              -25
            ],
            [
              "ramp",
              14,
              -6,
              0.3
            ],
            [
              "road",
              15,
              -10
            ],
            [
              "grass",
              14,
              -8
            ],
            [
              "log",
              12,
              -8,
              0.3
            ],
            [
              "road",
              25,
              -22
            ],
            [
              "dirt",
              14,
              -8
            ],
            [
              "bumps",
              12,
              -6,
              0.3
            ],
            [
              "road",
              25,
              -15
            ],
            [
              "roller",
              8,
              -5,
              0.6
            ],
            [
              "roller",
              8,
              -5,
              0.6
            ],
            [
              "road",
              40
            ]
          ]
        }
      },
      {
        "id": "after-storm",
        "road": 30,
        "distance": 500,
        "wheel": "offroad",
        "skill": [
          0.8,
          35
        ],
        "scene": [
          "mountains",
          "fog",
          "day"
        ],
        "terrain": {
          "ground": "trail",
          "roughness": 0.35,
          "dirt": true,
          "water": true,
          "overhead": true
        }
      },
      {
        "id": "black-ice",
        "road": 47,
        "distance": 400,
        "wheel": "offroad",
        "skill": [
          0.85,
          40
        ],
        "scene": [
          "suburb",
          "snowfall",
          "day"
        ],
        "terrain": {
          "roughness": 0.1,
          "ice": true,
          "iceMu": 0.14,
          "snow": true,
          "snowDepth": 0.1
        }
      }
    ]
  },
  {
    "missions": [
      {
        "id": "bypass",
        "road": 0,
        "distance": 1000,
        "wheel": "road",
        "buys": true,
        "skill": [
          0.9,
          50
        ],
        "scene": [
          "suburb",
          "clear",
          "sunset"
        ],
        "terrain": {
          "roughness": 0.3,
          "potholes": true
        }
      },
      {
        "id": "late",
        "road": 1,
        "distance": 900,
        "wheel": "road",
        "skill": [
          0.95,
          50
        ],
        "scene": [
          "city",
          "rain",
          "day"
        ],
        "terrain": {
          "roughness": 0.3,
          "water": true,
          "kerbs": true,
          "potholes": true,
          "overhead": true
        }
      },
      {
        "id": "ordinary-day",
        "road": 10,
        "distance": 700,
        "wheel": "road",
        "tread": "offroad",
        "skill": [
          1,
          50
        ],
        "scene": [
          "works",
          "snowfall",
          "night"
        ],
        "terrain": {
          "roughness": 0.25,
          "dirt": true,
          "sand": true,
          "ice": true,
          "snow": true,
          "water": true,
          "kerbs": true,
          "potholes": true,
          "overhead": true,
          "snowDepth": 0.1
        }
      }
    ]
  },
  {
    "missions": [
      {
        "id": "no-sleep",
        "road": 21,
        "distance": 500,
        "wheel": "road",
        "tread": "offroad",
        "skill": [
          1,
          0
        ],
        "limit": 110,
        "scene": [
          "works",
          "rain",
          "night"
        ],
        "terrain": {
          "roughness": 0.4,
          "dirt": true,
          "sand": true,
          "ice": true,
          "iceMu": 0.18,
          "snow": true,
          "snowDepth": 0.08,
          "water": true,
          "kerbs": true,
          "potholes": true,
          "overhead": true
        }
      }
    ]
  }
];

/**
 * Difficulty: how far ahead the rider looks by himself, at most, in metres.
 */
export const LEVELS = {
  easy: { look: Infinity },
  normal: { look: 3 },
  hard: { look: 0.7 },
};
/** The level a mission is really ridden at: the last one is always hard. */
export const levelOf = (m, level) => (m.skill[1] ? level : 'hard');

export const MISSIONS = CHAPTERS.flatMap((c, i) => c.missions.map((m) => ({ ...m, chapter: i })));

/** The full setup of a mission. The seed is fixed, so everybody rides the same road. wheel: a preset he already owns; the story wheel by default. */
export function missionConfig(m, level = 'easy', wheel = m.wheel) {
  const [place, weather, time] = m.scene, experience = m.skill[0], awareness = Math.min(m.skill[1], LEVELS[levelOf(m, level)].look);
  const cfg = applyPreset(configure({ scene: { place, weather, time }, terrain: { seed: `${m.id}-${m.road ?? 0}`, ...m.terrain }, rider: { experience, awareness } }, defaults()), wheel);
  if (m.tread && wheel === m.wheel) cfg.euc.tread = m.tread; // he has fitted another tyre
  return cfg;
}

/** Wheels he has already bought: a buy mission that is open, or any mission already done, counts. */
export function ownedWheels(progress) {
  const owned = [];
  for (const m of MISSIONS) {
    if (!progress.open(m.id)) break;
    if (m.buys && !owned.includes(m.wheel)) owned.push(m.wheel);
  }
  return owned;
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
