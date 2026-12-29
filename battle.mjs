// Pure fixed-step combat. Telegraphs, tracers and impacts share one immutable aim point.
import { resolveCombo } from "./combos.mjs";

export const step = 1 / 60;
export const kit = [
  {
    name: "Arthur",
    role: "Guard",
    ability: "Shield",
    hp: 164,
    cooldown: 13,
    weapon: "Carbine",
    damage: 8,
    interval: 0.16,
    mag: 18,
    load: 1.68,
    burst: 4,
    spread: 0.062,
    kick: 0.074,
  },
  {
    name: "Rosie",
    role: "Medic",
    ability: "Heal",
    hp: 112,
    cooldown: 12,
    weapon: "SMG",
    damage: 5,
    interval: 0.09,
    mag: 24,
    load: 1.4,
    burst: 6,
    spread: 0.096,
    kick: 0.062,
  },
  {
    name: "Nathan",
    role: "Scout",
    ability: "Volley",
    hp: 126,
    cooldown: 10,
    weapon: "Marksman",
    damage: 37,
    interval: 0.89,
    mag: 5,
    load: 2.04,
    burst: 1,
    spread: 0.028,
    kick: 0.155,
  },
];
// Roster IDs identify people. Combat indices 0–2 identify the three active
// slots, followed by four enemies. Existing saves default to the original trio.
export const roster = [
  ...kit,
  {
    name: "Malik",
    role: "Sapper",
    ability: "Grenade",
    hp: 148,
    cooldown: 10,
    weapon: "Breach gun",
    damage: 28,
    interval: 0.68,
    mag: 6,
    load: 1.92,
    burst: 2,
    spread: 0.094,
    kick: 0.147,
  },
  {
    name: "Priya",
    role: "Operator",
    ability: "Airstrike",
    hp: 108,
    cooldown: 14,
    weapon: "Pulse rifle",
    damage: 8,
    interval: 0.1,
    mag: 21,
    load: 1.62,
    burst: 3,
    burstPause: 0.39,
    spread: 0.056,
    kick: 0.063,
  },
  {
    name: "Rei",
    role: "Ninja",
    ability: "Leap",
    hp: 118,
    cooldown: 9,
    weapon: "Machine pistol",
    damage: 6,
    interval: 0.1,
    mag: 16,
    load: 1.2,
    burst: 5,
    spread: 0.091,
    kick: 0.065,
  },

  {
    name: "Wren",
    role: "Keeper",
    ability: "Flock",
    hp: 119,
    cooldown: 12,
    weapon: "Rook carbine",
    damage: 10,
    interval: 0.19,
    mag: 20,
    load: 1.68,
    burst: 4,
    spread: 0.059,
    kick: 0.074,
  },
  {
    name: "Silas",
    role: "Wizard",
    ability: "Tempest",
    hp: 102,
    cooldown: 12,
    weapon: "Storm staff",
    damage: 27,
    interval: 0.59,
    mag: 8,
    load: 1.74,
    burst: 2,
    spread: 0.052,
    kick: 0.12,
  },
  {
    name: "Nell",
    role: "Archer",
    ability: "Arrow rain",
    hp: 118,
    cooldown: 13,
    weapon: "Longbow",
    damage: 45,
    interval: 1.02,
    mag: 6,
    load: 1.86,
    burst: 1,
    spread: 0.021,
    kick: 0.1,
  },
  {
    name: "Vince",
    role: "Gangster",
    ability: "Rampage",
    hp: 128,
    cooldown: 11,
    weapon: "Tommy gun",
    damage: 6,
    interval: 0.099,
    mag: 32,
    load: 1.95,
    burst: 7,
    spread: 0.104,
    kick: 0.072,
  },
  {
    name: "Echo",
    role: "Cyborg",
    ability: "Hack",
    hp: 125,
    cooldown: 12,
    weapon: "Plasma rifle",
    damage: 13,
    interval: 0.25,
    mag: 16,
    load: 1.72,
    burst: 3,
    spread: 0.06,
    kick: 0.091,
  },
  {
    name: "Atlas",
    role: "Mech",
    ability: "Quake",
    hp: 194,
    cooldown: 15,
    weapon: "Arm cannon",
    damage: 31,
    interval: 0.76,
    mag: 8,
    load: 2.25,
    burst: 2,
    spread: 0.098,
    kick: 0.15,
  },

  {
    name: "Rook",
    role: "Outlaw",
    ability: "Barrage",
    hp: 137,
    cooldown: 10,
    weapon: "Repeater",
    damage: 9,
    interval: 0.16,
    mag: 24,
    load: 1.86,
    burst: 5,
    spread: 0.069,
    kick: 0.075,
  },
  {
    name: "Kraken",
    role: "Diver",
    ability: "Harpoon",
    hp: 146,
    cooldown: 11,
    weapon: "Harpoon gun",
    damage: 40,
    interval: 0.9,
    mag: 6,
    load: 1.97,
    burst: 1,
    spread: 0.028,
    kick: 0.145,
  },
  {
    name: "Furnace",
    role: "Smith",
    ability: "Meltdown",
    hp: 172,
    cooldown: 12,
    weapon: "Forge cannon",
    damage: 33,
    interval: 0.76,
    mag: 8,
    load: 2.16,
    burst: 2,
    spread: 0.082,
    kick: 0.154,
  },
  {
    name: "Stag",
    role: "Huntsman",
    ability: "Hunt",
    hp: 121,
    cooldown: 10,
    weapon: "Greatbow",
    damage: 54,
    interval: 1.08,
    mag: 7,
    load: 1.98,
    burst: 1,
    spread: 0.019,
    kick: 0.107,
  },
  {
    name: "Oracle",
    role: "Seer",
    ability: "Siphon",
    hp: 105,
    cooldown: 12,
    weapon: "Veil staff",
    damage: 24,
    interval: 0.52,
    mag: 10,
    load: 1.7,
    burst: 2,
    spread: 0.048,
    kick: 0.101,
  },
  {
    name: "Regent",
    role: "Sovereign",
    ability: "Edict",
    hp: 159,
    cooldown: 14,
    weapon: "Royal rifle",
    damage: 14,
    interval: 0.28,
    mag: 18,
    load: 1.9,
    burst: 3,
    spread: 0.056,
    kick: 0.087,
  },
];
// Equipment is resolved once per combatant. Never mutate the shared starter
// definitions or a saved loadout when a mission or an upgrade begins.
const alternate = [
  {
    weapon: "Drum LMG",
    damage: 6,
    interval: 0.115,
    mag: 36,
    load: 2.3,
    burst: 7,
    spread: 0.098,
    kick: 0.066,
  },
  {
    weapon: "Burst rifle",
    damage: 9,
    interval: 0.08,
    mag: 21,
    load: 1.62,
    burst: 3,
    spread: 0.059,
    kick: 0.068,
    burstPause: 0.46,
  },
  {
    weapon: "Lever rifle",
    damage: 22,
    interval: 0.52,
    mag: 9,
    load: 1.7,
    burst: 2,
    spread: 0.05,
    kick: 0.12,
  },
  {
    weapon: "Drum cannon",
    damage: 14,
    interval: 0.31,
    mag: 12,
    load: 2.32,
    burst: 4,
    spread: 0.108,
    kick: 0.091,
  },
  {
    weapon: "Compact SMG",
    damage: 4,
    interval: 0.08,
    mag: 28,
    load: 1.55,
    burst: 6,
    burstPause: 0,
    spread: 0.108,
    kick: 0.066,
  },
  {
    weapon: "Silent carbine",
    damage: 11,
    interval: 0.23,
    mag: 12,
    load: 1.58,
    burst: 3,
    spread: 0.044,
    kick: 0.052,
  },

  {
    weapon: "Twilight SMG",
    damage: 5,
    interval: 0.09,
    mag: 26,
    load: 1.47,
    burst: 6,
    spread: 0.098,
    kick: 0.064,
  },
  {
    weapon: "Ember staff",
    damage: 14,
    interval: 0.32,
    mag: 14,
    load: 1.52,
    burst: 3,
    spread: 0.078,
    kick: 0.089,
  },
  {
    weapon: "Shortbow",
    damage: 23,
    interval: 0.54,
    mag: 9,
    load: 1.68,
    burst: 2,
    spread: 0.048,
    kick: 0.108,
  },
  {
    weapon: "Trench SMG",
    damage: 9,
    interval: 0.16,
    mag: 20,
    load: 1.66,
    burst: 5,
    spread: 0.072,
    kick: 0.078,
  },
  {
    weapon: "Ion repeater",
    damage: 8,
    interval: 0.15,
    mag: 24,
    load: 1.85,
    burst: 5,
    spread: 0.092,
    kick: 0.082,
  },
  {
    weapon: "Gatling gun",
    damage: 6,
    interval: 0.115,
    mag: 38,
    load: 2.64,
    burst: 8,
    spread: 0.122,
    kick: 0.068,
  },

  {
    weapon: "Drum rifle",
    damage: 6,
    interval: 0.105,
    mag: 40,
    load: 2.32,
    burst: 8,
    spread: 0.091,
    kick: 0.066,
  },
  {
    weapon: "Twin spears",
    damage: 23,
    interval: 0.49,
    mag: 10,
    load: 1.8,
    burst: 2,
    spread: 0.055,
    kick: 0.104,
  },
  {
    weapon: "Slag launcher",
    damage: 19,
    interval: 0.41,
    mag: 12,
    load: 1.98,
    burst: 3,
    spread: 0.104,
    kick: 0.105,
  },
  {
    weapon: "Crossbow",
    damage: 29,
    interval: 0.61,
    mag: 10,
    load: 1.82,
    burst: 2,
    spread: 0.042,
    kick: 0.093,
  },
  {
    weapon: "Spirit wand",
    damage: 13,
    interval: 0.25,
    mag: 16,
    load: 1.6,
    burst: 3,
    spread: 0.069,
    kick: 0.082,
  },
  {
    weapon: "Gilded SMG",
    damage: 7,
    interval: 0.12,
    mag: 30,
    load: 1.72,
    burst: 6,
    spread: 0.09,
    kick: 0.065,
  },
];
export function buildKit(i, loadout = {}) {
  const level = Math.min(10, Math.max(1, Math.floor(loadout.level) || 1));
  const {
    weapon = 0,
    mod = 0,
    armour = 0,
    gear = 0,
    perk = 0,
    finish = 0,
    path = 0,
  } = loadout;
  const k = {
    ...roster[i],
    ...(weapon === 1 ? alternate[i] : {}),
    level,
    mod,
    armour,
    gear,
    perk,
    finish,
    path,
    weaponId: weapon,
  };
  // Shared mod families. The quiver changes the base capacity before reloads.
  if (i === 8 && gear === 2) k.mag += 3;
  const braced = [0, 3, 4, 6, 10, 11, 12, 14, 17].includes(i),
    quick = [1, 5, 9].includes(i),
    precision = [2, 7, 8, 13, 15, 16].includes(i);
  if (mod === 1) {
    if (braced) k.spread *= 0.65;
    if (quick) {
      k.mag -= 4;
      k.load -= 0.4;
    }
    if (precision) k.spread *= 0.55;
  }
  if (mod === 2) {
    if (braced) {
      k.mag += i === 3 || i === 11 || i === 14 ? 4 : 8;
      k.load += 0.35;
    }
    if (quick) {
      k.mag += 8;
      k.load += 0.4;
    }
    if (precision) {
      k.interval *= 0.8;
      k.spread *= 1.25;
    }
  }
  k.hp = Math.round(k.hp * (1 + (level - 1) * 0.02)) + (armour === 2 ? 24 : 0);
  k.moveSpeed = 4.25 * (armour === 2 ? 0.85 : 1);
  k.rollWait = armour === 1 ? 0.7 : 1.3;
  k.load = Math.round(k.load * (gear === 1 ? 0.8 : 1) * 100) / 100;
  const rank = Math.max(0, Math.floor((level - 4) / 2));
  k.baseDamage = k.damage;
  k.damage *= 1 + (path === 1 ? rank * 0.05 : 0);
  k.cooldown =
    Math.round(k.cooldown * (path === 2 ? 1 - rank * 0.1 : 1) * 10) / 10;
  return k;
}

export const barriers = [-3.25, 0, 3.25].map((x) => ({
  x,
  z: x === 0 ? 3.82 : 2.75,
}));
export const living = (list) => list.filter((a) => a.hp > 0);
barriers.push({ x: -5.12, z: 1.1 }, { x: 5.12, z: 1.1 });
export const laneOrder = [3, 0, 1, 2, 4];
// Each entry is the wave's base health and four positions from left to right.
const encounters = [
  [
    [160, "Raider", "Raider", "Rifle", "Raider"],
    [239, "Rifle", "Raider", "Raider", "Rifle"],
    [318, "Scorcher", "Rifle", "Captain", "Raider"],
  ],
  [
    [185, "Raider", "Gunner", "Raider", "Rifle"],
    [255, "Medic", "Scorcher", "Gunner", "Raider"],
    [320, "Gunner", "Scorcher", "Rook", "Medic"],
  ],
  [
    [230, "Gunner", "Raider", "Medic", "Gunner"],
    [300, "Rifle", "Gunner", "Harpooner", "Rifle"],
    [342, "Medic", "Warden", "Raider", "Gunner"],
  ],
  [
    [233, "Rifle", "Captain", "Gunner", "Rifle"],
    [278, "Welder", "Gunner", "Captain", "Medic"],
    [331, "Welder", "Captain", "Bulwark", "Gunner"],
  ],
  [
    [239, "Gunner", "Medic", "Gunner", "Rifle"],
    [269, "Bulwark", "Rifle", "Medic", "Warden"],
    [315, "Welder", "Bulwark", "Furnace", "Rifle"],
  ],
  [
    [260, "Spotter", "Gunner", "Bulwark", "Rifle"],
    [285, "Harpooner", "Medic", "Captain", "Gunner"],
    [335, "Spotter", "Warden", "Kraken", "Medic"],
  ],
  [
    [250, "Hunter", "Rifle", "Hunter", "Raider"],
    [302, "Spotter", "Gunner", "Captain", "Hunter"],
    [350, "Hunter", "Warden", "Medic", "Hunter"],
  ],
  [
    [260, "Rifle", "Hunter", "Bulwark", "Rifle"],
    [305, "Hunter", "Gunner", "Hunter", "Medic"],
    [348, "Hunter", "Rifle", "Stag", "Hunter"],
  ],
  [
    [265, "Hexer", "Rifle", "Gunner", "Hexer"],
    [315, "Medic", "Captain", "Hexer", "Rifle"],
    [355, "Hexer", "Warden", "Hexer", "Spotter"],
  ],
  [
    [270, "Medic", "Gunner", "Hexer", "Rifle"],
    [318, "Hexer", "Bulwark", "Captain", "Hexer"],
    [358, "Rifle", "Hexer", "Oracle", "Gunner"],
  ],
  [
    [274, "Rifle", "Sentinel", "Medic", "Gunner"],
    [320, "Spotter", "Captain", "Sentinel", "Rifle"],
    [360, "Sentinel", "Warden", "Medic", "Sentinel"],
  ],
  [
    [275, "Gunner", "Sentinel", "Captain", "Rifle"],
    [328, "Sentinel", "Spotter", "Warden", "Medic"],
    [365, "Spotter", "Sentinel", "Regent", "Medic"],
  ],
];
// Each recruit's trial tests their speciality. The key is a roster ID,
// independent of campaign ordering and of the terrain used for the fight.
const trials = {
  6: [
    [165, "Rifle", "Raider", "Spotter", "Rifle"],
    [222, "Rifle", "Gunner", "Gunner", "Rifle"],
  ],
  7: [
    [172, "Raider", "Bulwark", "Bulwark", "Raider"],
    [211, "Bulwark", "Warden", "Rifle", "Bulwark"],
  ],
  8: [
    [183, "Medic", "Gunner", "Raider", "Medic"],
    [244, "Spotter", "Medic", "Captain", "Medic"],
  ],
  9: [
    [198, "Spotter", "Raider", "Gunner", "Spotter"],
    [249, "Gunner", "Captain", "Rifle", "Gunner"],
  ],
  10: [
    [205, "Captain", "Rifle", "Gunner", "Rifle"],
    [247, "Spotter", "Warden", "Gunner", "Medic"],
  ],
  11: [
    [214, "Gunner", "Bulwark", "Captain", "Rifle"],
    [260, "Gunner", "Warden", "Captain", "Gunner"],
  ],
  // Recruited commanders fight against their former faction in their trials.
  12: [
    [185, "Raider", "Scorcher", "Raider", "Rifle"],
    [243, "Gunner", "Scorcher", "Medic", "Raider"],
  ],
  13: [
    [193, "Harpooner", "Bulwark", "Rifle", "Raider"],
    [246, "Spotter", "Bulwark", "Harpooner", "Rifle"],
  ],
  14: [
    [200, "Welder", "Gunner", "Rifle", "Raider"],
    [250, "Welder", "Bulwark", "Captain", "Rifle"],
  ],
  15: [
    [193, "Hunter", "Rifle", "Raider", "Hunter"],
    [253, "Hunter", "Captain", "Spotter", "Hunter"],
  ],
  16: [
    [205, "Hexer", "Raider", "Rifle", "Hexer"],
    [254, "Medic", "Gunner", "Hexer", "Rifle"],
  ],
  17: [
    [206, "Sentinel", "Rifle", "Raider", "Gunner"],
    [256, "Spotter", "Sentinel", "Rifle", "Medic"],
  ],
};
// Keep both lists in region order, independent of the mission IDs.
export const specialistRoles = [
  "Scorcher",
  "Harpooner",
  "Welder",
  "Hunter",
  "Hexer",
  "Sentinel",
];
const firstCommander = 12;
export const bossRoles = roster
  .slice(firstCommander, firstCommander + specialistRoles.length)
  .map((k) => k.name);
// A recruited commander has a hero slot and kit. Only hostiles get a
// boss health bar, enlarged hit zones and a second combat phase.
export const isBoss = (f) =>
  bossRoles.includes(f?.role) && (f.i == null || f.i >= 3);
export const guarded = (f, foes) =>
  (f.role === "Sentinel" || f.role === "Regent") &&
  f.hp > 0 &&
  foes.some((ally) => ally !== f && ally.hp > 0);
const troops = {
  Scorcher: {
    hp: 1,
    wind: 1,
    damage: 12,
    cover: 65,
    delay: 1.13,
    move: "Scorch",
  },
  Harpooner: {
    hp: 0.94,
    wind: 1.3,
    damage: 18,
    cover: 0,
    delay: 1.43,
    move: "Harpoon",
    pierceCover: true,
  },
  Welder: {
    hp: 0.8,
    wind: 1.15,
    damage: 10,
    cover: 28,
    delay: 1.23,
    move: "Slag",
  },
  Hunter: {
    hp: 0.98,
    wind: 0.94,
    damage: 15,
    cover: 24,
    delay: 1.18,
    move: "Hunt",
  },
  Hexer: {
    hp: 0.92,
    wind: 1.2,
    damage: 17,
    cover: 20,
    delay: 1.25,
    move: "Siphon",
  },
  Sentinel: {
    hp: 1.13,
    wind: 1.1,
    damage: 10,
    cover: 16,
    delay: 1.35,
    rounds: 2,
    move: "Edict",
  },
  Rook: {
    hp: 2.55,
    wind: 1.07,
    damage: 7,
    cover: 25,
    delay: 1.14,
    rounds: 3,
    move: "Barrage",
  },
  Kraken: {
    hp: 2.55,
    wind: 1.43,
    damage: 24,
    cover: 0,
    delay: 1.17,
    move: "Harpoon",
    pierceCover: true,
  },
  Furnace: {
    hp: 2.68,
    wind: 1.35,
    damage: 30,
    cover: 100,
    delay: 1.12,
    move: "Meltdown",
  },
  Stag: {
    hp: 2.96,
    wind: 1.1,
    damage: 25,
    cover: 36,
    delay: 0.95,
    move: "Hunt",
  },
  Oracle: {
    hp: 2.8,
    wind: 1.3,
    damage: 23,
    cover: 22,
    delay: 0.92,
    move: "Siphon",
  },
  Regent: {
    hp: 2.9,
    wind: 1.18,
    damage: 10,
    cover: 15,
    delay: 1.02,
    rounds: 3,
    move: "Edict",
  },
  Spotter: { hp: 0.86, wind: 1.2, damage: 10, cover: 18, delay: 1.38 },
  Bulwark: { hp: 1.17, wind: 1.14, damage: 17, cover: 40, delay: 1.12 },
  Raider: { hp: 1, wind: 1, damage: 12, cover: 19, delay: 1.13 },
  Rifle: { hp: 0.82, wind: 1.36, damage: 23, cover: 32, delay: 2.35 },
  Captain: { hp: 1.65, wind: 0.85, damage: 20, cover: 48, delay: 0.85 },
  Medic: { hp: 0.86, wind: 1, damage: 8, cover: 14, delay: 1.15 },
  Gunner: {
    hp: 1.15,
    wind: 1.1,
    damage: 10,
    cover: 13,
    delay: 1.36,
    rounds: 3,
  },
  Warden: { hp: 2.05, wind: 1.16, damage: 22, cover: 55, delay: 0.9 },
};
const phaseTwo = {
  Warden: { wind: 0.94, damage: 4, cover: 13, delay: 0.7, rounds: 5 },
  Rook: { ...troops.Rook, wind: 0.91, damage: 5, rounds: 6 },
  Kraken: { ...troops.Kraken, wind: 1.12, damage: 19, rounds: 2 },
  Furnace: { ...troops.Furnace, wind: 1.05, damage: 47, delay: 0.76 },
  Stag: { ...troops.Stag, wind: 0.67, delay: 0.66 },
  Oracle: { ...troops.Oracle, wind: 1.08, damage: 13, rounds: 3 },
  Regent: { ...troops.Regent, wind: 0.92, rounds: 5, delay: 0.84 },
};
const pattern = (f) => (f.enraged ? phaseTwo[f.role] : troops[f.role]);
export const shieldRaised = (f) => f.role === "Bulwark" && f.hp > 0 && !f.mark;
export const coordinating = (f) =>
  f.role === "Spotter" && f.hp > 0 && !f.pinned && !f.hacked;

// Single shots gain six damage per wave. Bursts gain two per round.
function attackStats(spec, wave, hard) {
  return {
    damage: Math.round(
      (spec.damage + wave * (spec.rounds ? 2 : 6)) * (hard ? 1.2 : 1),
    ),
    wind: spec.wind,
    rounds: spec.rounds ?? 1,
    cover: spec.cover,
  };
}
// The briefing and deployment share the same wave and difficulty scaling.
// Wind-up times here exclude live changes from Spotters, rage and Disruptor.
export function enemyIntel(mission, wave, hard = false, recruit = null) {
  const [health, ...roles] = (trials[recruit] ?? encounters[mission])[wave - 1];
  return roles.map((role) => ({
    role,
    hp: Math.round(health * troops[role].hp * (hard ? 1.25 : 1)),
    ...attackStats(troops[role], wave, hard),
  }));
}

// While paused, show the attack already committed (including remaining
// rounds), or the next attack given the current support and rage states.
export function liveIntel(game, f) {
  if (f.mark) {
    const { damage, rounds, cover, duration } = f.mark;
    return { damage, rounds, cover, wind: duration };
  }
  const next = attackStats(pattern(f), game.wave, game.hard);
  if (game.foes.some((a) => a !== f && coordinating(a))) next.wind *= 0.8;
  return next;
}
const priorities = {
  medic: ["Medic", "Spotter", "Welder", "Hexer"],
  heavy: ["Captain", "Warden", "Gunner", "Bulwark", "Sentinel", ...bossRoles],
};
export const orders = ["auto", ...Object.keys(priorities), "assist"];
export const validLanes = (lanes) =>
  Array.isArray(lanes) &&
  lanes.length === kit.length &&
  kit.every((_, i) => lanes.includes(i));
export const height = (f) =>
  isBoss(f)
    ? 1.28
    : f.role === "Warden"
      ? 1.14
      : f.role === "Captain"
        ? 1.09
        : 1;
export const center = (f) => (1.29 - 0.77 * f.duck) * height(f);
export const head = (f) => (1.67 - 0.82 * f.duck) * height(f);
const clamp = (v, l, h) => Math.max(l, Math.min(h, v));
function unit(i, x, z, max) {
  return {
    i,
    x,
    z,
    home: x,
    start: z,
    max,
    hp: max,
    power: 1,
    cd: 0,
    skill: 0,
    recoil: 0,
    hit: 0,
    duck: 0,
    speed: 0,
    aim: 0,
    down: 0,
    mark: null,
    tag: 0,
    huntBonus: 0,
    aid: null,
    enraged: false,
    focus: null,
    reload: 0,
    bloom: 0,
    climb: 0,
    fired: 0,
    roll: null,
    rollCD: 0,
    brace: 0,
    stress: 0,
    pinned: 0,
    resolve: 0,
    think: 0,
    lean: 0,
    pitch: 0,
    volley: 0,
    hacked: 0,
    rampage: 0,
  };
}
export const behind = (a) =>
  barriers.find(
    (b, i) =>
      a.walls?.[i].hp !== 0 &&
      Math.abs(a.x - b.x) < 1.14 &&
      a.z > b.z &&
      a.z - b.z < 1.85,
  );
export const danger = (game, h) =>
  game.foes.some(
    (f) => f.mark?.target === h && Math.abs(f.mark.x - h.x) < 0.44,
  );
// The crosshair and the impact resolver use identical lateral tolerance and cover depth.
export function intercept(shot) {
  const { target: h } = shot;
  if (h.i >= 3) return shot.miss ? "miss" : "hit";
  if (h.leap) return "dodge";
  if (h.roll && h.roll.phase > 0.16 && h.roll.phase < 0.84) return "dodge";
  if (Math.abs(h.x - shot.x) > 0.44) return "dodge";
  if (shot.pierceCover) return "hit";
  const wall = behind(h);
  if (wall && h.duck >= 0.78 && Math.abs(shot.x - wall.x) < 1.16) return wall;
  return "hit";
}
// Only one ring (or scoped warning) is drawn per victim. Show live threats
// before blocked or dodged shots, even if the safe round arrives first.
export function warningOrder(a, b) {
  const x = a.mark,
    y = b.mark;
  if (!x || !y) return Number(!!y) - Number(!!x);
  return (
    Number(intercept(y) === "hit") - Number(intercept(x) === "hit") ||
    x.left - y.left
  );
}
const checkpoint = (a) => ({ x: a.x, z: a.z, y: a.i < 3 ? 1.4 : center(a) });
// Gun handling and sight projection use world units in the enemy firing line.
export function sight(h, point, zoom = false) {
  const k = h.kit,
    gain = zoom ? 0.54 : 1;
  const spread = k.spread * gain * (1 + h.bloom * 2.3 + Math.abs(h.speed) * 2);
  return { x: point.x, y: point.y + h.climb * gain, z: -8.45, spread };
}
export function hitZone(f, x, y) {
  const dx = Math.abs(x - f.x) / height(f);
  if (f.duck > 0.65 && y < 0.89) return null;
  if (dx < 0.161 && Math.abs(y - head(f)) < 0.177 * height(f)) return "head";
  if (dx < 0.313 && y > Math.max(0.82, center(f) - 0.55) && y < head(f) - 0.1)
    return "body";
  return null;
}
// Times are relative to casting. Effects share this schedule with the renderer.
// Vince is a personal buff. It has no delayed damage to drain at wave end.
const signatures = {
  6: { type: "flock", times: [0.6, 1.2, 1.8] },
  7: { type: "tempest", times: [0.35, 0.45, 0.55, 0.65] },
  8: { type: "rain", times: [0.75, 1.1, 1.45] },
  10: { type: "hack", times: [0.35, 1.35, 2.35] },
  11: { type: "quake", times: [0.8] },
  12: { type: "barrage", times: [0.15, 0.3, 0.45, 0.6, 0.75, 0.9] },
  13: { type: "harpoon", times: [0.3, 0.6] },
  14: { type: "meltdown", times: [0.45, 0.9, 1.35] },
  15: { type: "hunt", times: [0.48] },
  16: { type: "siphon", times: [0.35, 0.7, 1.05] },
  17: { type: "edict", times: [0.2, 0.35, 0.5] },
};
// Lock a chain to the selected foe, then hop to the closest unvisited foe.
function chainFrom(first, foes) {
  const rest = living(foes).filter((f) => f !== first);
  const route = [first];
  while (rest.length) {
    const prev = route.at(-1);
    rest.sort((a, b) => Math.abs(a.x - prev.x) - Math.abs(b.x - prev.x));
    route.push(rest.shift());
  }
  return route;
}
export class Battle {
  constructor(
    send = () => {},
    mission = 0,
    loadouts = [],
    hard = false,
    recruit = null,
    preferredComboId = null,
  ) {
    this.send = send;
    this.mission = mission;
    this.hard = hard;
    this.recruit =
      Number.isInteger(recruit) && trials[recruit] ? recruit : null;
    this.waves = (trials[this.recruit] ?? encounters[mission]).length;
    // Lane assignments change the opening formation, never survivor identity.
    const lanes = kit.map((_, i) => loadouts[i]?.lane);
    const valid = validLanes(lanes);
    this.heroes = kit.map((_, i) => {
      const id = loadouts[i]?.kind;
      const kind = Number.isInteger(id) && roster[id] ? id : i;
      const k = buildKit(kind, loadouts[i] ?? {});
      const lane = valid ? lanes[i] : i;
      const { x, z } = barriers[lane];
      const order = loadouts[i]?.order;
      return {
        ...unit(i, x, z + 0.8, k.hp),
        lane,
        kind,
        leap: null,
        droneWait: 0.8,
        order: orders.includes(order) ? order : "auto",
        kit: k,
        ammo: k.mag,
        specialty: false,
        chain: 0,
        chainAim: null,
        refunded: false,
        damageCredit: 0,
        regen: 0,
        regenWait: 0,
      };
    });
    this.combo = resolveCombo(
      this.heroes.map((h) => h.kind),
      preferredComboId,
    );
    this.comboMembers = this.combo
      ? this.combo.members.map((kind) =>
          this.heroes.find((h) => h.kind === kind),
        )
      : [];
    this.shieldTrigger = false;
    this.walls = barriers.map((b) => ({ ...b, hp: 100, max: 100 }));
    this.heroes.forEach((h) => (h.walls = this.walls));
    this.stats = {
      shots: 0,
      hits: 0,
      heads: 0,
      blocks: 0,
      dodges: 0,
      reliefs: 0,
      combos: 0,
    };
    this.foes = [0, 1, 2, 3].map((j) => unit(3 + j, (j - 1.5) * 3.4, -8.45, 1));
    this.all = this.heroes.concat(this.foes);
    this.player = this.lock = null;
    this.shots = [];
    this.abilities = [];
    this.time = this.kills = this.shield = 0;
    this.wave = 1;
    this.mode = "ready";
    this.seed = 127;
    this.ballisticSeed = 818;
    this.deploy();
  }
  random() {
    return (
      (this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0) /
      4294967296
    );
  }
  deploy() {
    this.comboUsed = false;
    this.comboCharge = 0;
    this.comboAutoWait = 0.9;
    this.elapsed = 0;
    const intel = enemyIntel(this.mission, this.wave, this.hard, this.recruit);
    this.foes.forEach((f, j) => {
      const { role, hp } = intel[j];
      Object.assign(f, unit(f.i, f.home, f.start, hp), {
        role,
        cd: bossRoles.includes(role) ? 0.8 : [1.55, 0.55, 2.12, 1.04][j],
        turn: 0,
      });
    });
    this.heroes.forEach((h) => {
      h.focus = this.preferred(h);
    });
    this.lock = this.player?.focus || null;
  }
  preferred(h) {
    return living(this.foes).sort(
      (a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x),
    )[0];
  }
  start() {
    if (this.mode === "ready") this.mode = "play";
  }
  select(a) {
    if (a && !a.hp) return;
    if (a && a !== this.player && this.mode === "play") this.stats.reliefs++;
    this.player = a;
    for (const h of this.heroes) if (h.order !== "auto") h.think = 0;
    this.lock = a ? this.preferred(a) : null;
    if (a) a.focus = this.lock;
    this.send("switch", a);
  }
  target(a) {
    if (!this.player || !a?.hp) return;
    this.player.focus = this.lock = a;
  }
  cycle() {
    const choices = living(this.foes);
    this.target(choices[(choices.indexOf(this.lock) + 1) % choices.length]);
  }
  get comboReady() {
    return (
      this.mode === "play" &&
      !!this.combo &&
      !this.comboUsed &&
      this.comboCharge >= 1 &&
      this.comboMembers.every((h) => h.hp) &&
      this.foes.some((f) => f.hp)
    );
  }
  // Hit damage charges the meter, so a slow marksman contributes as much as
  // an automatic weapon. The steady part only begins once a partner connects.
  chargeCombo(dt) {
    if (
      !this.combo ||
      this.comboUsed ||
      !this.comboCharge ||
      !this.comboMembers.every((h) => h.hp)
    )
      return;
    if (this.comboCharge < 1) {
      this.comboCharge = Math.min(1, this.comboCharge + dt / 7.5);
    } else {
      this.comboAutoWait = Math.max(0, this.comboAutoWait - dt);
      if (!this.player && this.comboAutoWait <= 1e-8) this.useCombo();
    }
  }
  comboTargets(primary) {
    const foes = living(this.foes);
    const threat = (f) => Number(isBoss(f)) * 2 + Number(!!(f.mark || f.aid));
    if (!foes.includes(primary)) {
      primary = foes.sort((a, b) => threat(b) - threat(a) || b.hp - a.hp)[0];
    }
    if (!primary) return [];
    const distance = (f) => Math.abs(primary.x - f.x);
    const neighbours = foes
      .filter((f) => f !== primary)
      .sort((a, b) => distance(a) - distance(b));
    return [primary, ...neighbours].slice(0, this.combo.count);
  }
  useCombo() {
    if (!this.comboReady) return false;
    this.comboUsed = true;
    this.comboCharge = 0;
    this.stats.combos++;
    const effect = {
      type: "combo",
      recipe: this.combo,
      members: this.comboMembers,
      targets: this.comboTargets(this.lock),
      phase: 0,
      duration: 0.6,
    };
    this.abilities.push(effect);
    this.send("combo", effect);
    return true;
  }
  comboHit(effect) {
    const { recipe, members } = effect;
    // Keep an attack committed to its original target through a handoff.
    // If a foe fell during the wind-up, fill its place from the live line.
    effect.targets = members.every((h) => h.hp)
      ? this.comboTargets(effect.targets[0])
      : [];
    if (!effect.targets.length) {
      this.send("comboHit", effect);
      return;
    }
    const source = members[0];
    let dealt = 0;
    effect.targets.forEach((foe, index) => {
      const before = foe.hp;
      const damage = index ? (recipe.splash ?? recipe.damage) : recipe.damage;
      this.specialHit(source, foe, damage, recipe.pierce, {
        signature: "combo",
        index,
      });
      dealt += before - foe.hp;
      if (!foe.hp) return;
      if (recipe.pin && index < recipe.pin) this.pin(foe);
      if (recipe.delay) this.delayAttack(foe, recipe.delay);
      if (recipe.tag && !index) {
        foe.tag = 4;
        foe.huntBonus = Math.max(25, foe.huntBonus);
      }
    });

    const allies = living(this.heroes);
    for (const ally of allies) {
      if (recipe.heal) this.restore(ally, recipe.heal);
      if (recipe.roll) ally.rollCD = 0;
      if (recipe.charge) ally.skill = Math.max(0, ally.skill - recipe.charge);
    }
    if (recipe.drain) {
      const weakest = allies.sort((a, b) => a.hp / a.max - b.hp / b.max)[0];
      effect.healer = weakest;
      this.restore(weakest, Math.round(dealt * recipe.drain));
    }
    if (recipe.repair) {
      for (const wall of this.walls) {
        if (wall.hp) wall.hp = Math.min(wall.max, wall.hp + recipe.repair);
      }
    }
    if (recipe.shield > this.shield) {
      // Never reset an existing shield's perk or grant personal credit
      // for a shared shield cast after an old one has expired.
      if (!this.shield) {
        this.shieldOwner = null;
        this.shieldTrigger = false;
      }
      this.shield = recipe.shield;
    }
    this.send("comboHit", effect);
  }
  use(h) {
    if (
      !h?.hp ||
      h.skill > 0 ||
      h.leap ||
      (h.kind === 5 && h.roll) ||
      this.mode !== "play" ||
      !living(this.foes).length
    )
      return;
    h.skill = h.kit.cooldown;
    if (h.kind === 0) {
      this.shieldOwner = h;
      this.shield = h.kit.perk === 1 ? 6 : 4;
      this.shieldTrigger = h.kit.perk === 2;
      if (h.kit.gear === 2)
        for (const wall of this.walls)
          if (wall.hp) wall.hp = Math.min(wall.hp + 25, wall.max);
    }
    if (h.kind === 1) {
      const allies = living(this.heroes);
      const weakest = allies.reduce((a, b) =>
        a.hp / a.max <= b.hp / b.max ? a : b,
      );
      for (const a of allies) {
        this.restore(a, h.kit.gear === 2 && a === weakest ? 65 : 40, h);
        if (h.kit.perk === 2) {
          a.healer = h;
          a.regen = 4;
          a.regenWait = 1;
        }
      }
    }
    if (h.kind === 2) h.volley = 0.4;
    if (h.kind >= 3) {
      const target = h.focus?.hp ? h.focus : this.preferred(h);
      if (h.kind >= 6) this.cast(h, target);
      else if (h.kind === 5) {
        h.leap = { target, x: target.x, z: target.z, phase: 0, duration: 1.2 };
        h.duck = h.aim = h.pitch = h.lean = h.speed = h.chain = 0;
      } else {
        const grenade = h.kind === 3;
        const effect = {
          type: grenade ? "grenade" : "airstrike",
          source: h,
          target,
          x: target.x,
          y: 0.6,
          z: target.z,
          phase: 0,
          duration: grenade ? 0.75 : 1.5,
          radius: grenade ? (h.kit.gear === 2 ? 7 : 4.4) : 1.8,
        };
        this.abilities.push(effect);
        this.send(effect.type, effect);
      }
    }
    this.send("ability", h);
  }
  cast(source, target) {
    const k = source.kit,
      targets = chainFrom(target, this.foes);
    const origin = { source, target, targets, x: source.x, z: source.z };
    if (source.kind === 9) {
      source.ammo = k.mag;
      source.reload =
        source.cd =
        source.fired =
        source.bloom =
        source.climb =
          0;
      source.rampage = k.gear === 2 ? 4 : 3;
      this.send("rampage", {
        ...origin,
        type: "rampage",
        duration: source.rampage,
      });
      return;
    }
    const { type, times } = signatures[source.kind];
    const chain = type === "tempest" || type === "harpoon" || type === "siphon";
    const schedule = chain ? times.slice(0, targets.length) : times;
    const effect = {
      ...origin,
      type,
      times: schedule,
      duration: schedule.at(-1),
      phase: 0,
      next: 0,
    };
    if (type === "hunt") source.rollCD = 0;
    if (type === "edict") {
      const protection = k.perk === 1 ? 3 : 2;
      // Preserve Arthur's longer shield and never resurrect a spent trigger.
      if (!this.shield) this.shieldTrigger = false;
      if (this.shield < protection) {
        this.shield = protection;
        this.shieldOwner = source;
      }
    }
    if (type === "hack") {
      // Erase the warning immediately. Rounds already fired keep their original aim.
      target.mark = target.aid = null;
      target.hacked = effect.duration;
      target.pinned = target.duck = target.stress = 0;
      target.resolve = Math.max(target.resolve, effect.duration);
      target.cd = effect.duration + 0.7;
      target.focus = targets[1] ?? target;
    }
    this.abilities.push(effect);
    this.send(type, effect);
  }
  pin(foe) {
    if (!foe.hp || foe.hacked || foe.pinned) return;
    foe.pinned = 1.13;
    foe.resolve = 4.5;
    foe.stress = 0;
    foe.mark = foe.aid = null;
    foe.cd = 1.58;
    this.send("pin", foe);
  }
  pulse(effect, index) {
    const { type, source, target, targets } = effect;
    const { gear, perk } = source.kit;
    if (source.kind >= firstCommander)
      return this.commanderPulse(effect, index);
    if (type === "hack") {
      if (!target.hp) return;
      // Aim for a new victim on each shot, falling back to an overload if
      // no allies remain. These are real projectiles, with the same flight
      // time as hostile fire and separate credit from the player's accuracy.
      const others = targets.slice(1).filter((f) => f.hp);
      const victim = others.length ? others[index % others.length] : target;
      const damage = 32 + (gear === 2 ? 10 : 0);
      target.focus = victim;
      this.shoot(
        target,
        {
          ...checkpoint(victim),
          target: victim,
          hacker: source,
          pierce: perk === 2,
        },
        Math.round(damage * source.power),
      );
      if (perk === 1) this.specialHit(source, target, 15);
      return;
    }
    if (type === "tempest") {
      const foe = targets[index];
      if (!foe.hp) return;
      const damage =
        [65, 45, 35, 25][index] +
        (gear === 2 && !index ? 20 : 0) +
        (perk === 1 ? 10 : 0);
      this.specialHit(source, foe, damage, true);
      if (perk === 2) this.restore(source, 8, source);
      source.specialty = true;
      return;
    }
    if (type === "quake" && gear === 2)
      for (const wall of this.walls)
        if (wall.hp) wall.hp = Math.min(wall.max, wall.hp + 25);
    for (const foe of targets) {
      if (!foe.hp) continue;
      const main = foe === target;
      if (type === "flock") {
        this.specialHit(
          source,
          foe,
          10 + (gear === 2 && main ? 10 : 0) + (perk === 1 ? 5 : 0),
        );
        if (!index || (index === 2 && perk === 2)) this.pin(foe);
      } else if (type === "rain") {
        this.specialHit(
          source,
          foe,
          14 + (main ? 6 : 0) + (perk === 1 ? 5 : 0),
          perk === 2,
        );
      } else if (type === "quake") {
        this.specialHit(source, foe, (main ? 70 : 45) + (perk === 1 ? 15 : 0));
        this.pin(foe);
        if (perk === 2) this.restore(source, 10, source);
      }
      source.specialty = true;
    }
  }
  commanderPulse(effect, index) {
    const { type, source, targets } = effect;
    const { gear, perk } = source.kit;
    // Only Barrage and Edict retarget. Other attacks keep their cast order
    // so enemies that fall between pulses cannot be struck or drained twice.
    const hit = (target, damage, pierce = false, shooter = source) => {
      if (!target?.hp) return;
      const before = target.hp;
      this.specialHit(shooter, target, damage, pierce, {
        signature: type,
        index,
      });
      source.specialty = true;
      const pulse = { type, source: shooter, target, index };
      if (type === "siphon") {
        const ally = living(this.heroes).sort(
          (a, b) => a.hp / a.max - b.hp / b.max,
        )[0];
        if (ally) {
          const drain = Math.round(
            (before - target.hp) * (perk === 1 ? 0.75 : 0.5),
          );
          this.restore(ally, drain, source);
          pulse.healer = ally;
        }
      }
      this.send("signatureHit", pulse);
    };
    switch (type) {
      case "barrage":
        hit(
          targets.find((f) => f.hp),
          24 + (gear === 2 ? 5 : 0) + (index === 5 && perk === 1 ? 45 : 0),
          perk === 2,
        );
        break;
      case "harpoon": {
        const foe = targets[index];
        hit(foe, gear === 2 ? 90 : 70, true);
        if (foe.hp) {
          if (perk === 1) this.pin(foe);
          else this.delayAttack(foe, perk === 2 ? 2 : 1);
        }
        break;
      }
      case "meltdown":
        for (const foe of targets.slice(0, 2)) {
          const burn = foe === targets[0] ? 32 + (gear === 2 ? 10 : 0) : 20;
          hit(foe, burn + (perk === 1 ? 8 : 0), perk === 2);
          if (!index) this.pin(foe);
        }
        break;
      case "hunt": {
        const foe = targets[0];
        hit(foe, gear === 2 ? 160 : 130, true);
        if (foe.hp) {
          foe.tag = 4;
          foe.huntBonus = perk === 1 ? 50 : 25;
          if (perk === 2) this.pin(foe);
        }
        break;
      }
      case "siphon":
        hit(targets[index], gear === 2 ? 48 : 38, perk === 2);
        break;
      case "edict": {
        const shooter = this.heroes[index];
        if (shooter.hp)
          hit(
            targets.find((f) => f.hp),
            gear === 2 ? 55 : 43,
            perk === 2,
            shooter,
          );
        break;
      }
    }
  }
  // Specials use the existing damage resolver. They don't spend ammunition
  // or inflate weapon accuracy, kills or headshot counts on a handoff.
  specialHit(source, target, damage, pierce = false, signature) {
    this.impact({
      ...checkpoint(target),
      ...signature,
      source,
      target,
      damage: Math.round(damage * source.power),
      pierce,
    });
  }
  delayAttack(f, seconds = 1) {
    if (f.mark) {
      f.mark.left += seconds;
      f.mark.duration += seconds;
    } else if (f.aid) f.aid.delay = (f.aid.delay || 0) + seconds;
    else f.cd += seconds;
  }
  detonate(effect) {
    const { source, target, type, x, y, z, radius } = effect;
    const grenade = type === "grenade";
    const blast = (x, z) =>
      this.send("blast", { source, x, y, z, radius, kind: type });
    // Grenades travel to one fixed point. Air support tracks the firing
    // line and lands on each surviving enemy once, even if the caller fell.
    if (grenade) blast(x, z);
    let hits = 0;
    for (const foe of living(this.foes)) {
      if (grenade && Math.hypot(x - foe.x, z - foe.z) > radius) continue;
      if (!grenade) blast(foe.x, foe.z);
      const direct = foe === target;
      const damage = grenade
        ? direct
          ? 75
          : 42 + (source.kit.perk === 1 ? 20 : 0)
        : 35 + (direct ? 25 : 0) + (source.kit.perk === 2 ? 15 : 0);
      this.specialHit(source, foe, damage);
      if (foe.hp && grenade && source.kit.perk === 2) this.delayAttack(foe);
      hits++;
    }
    if (hits >= 2) source.specialty = true;
  }
  drone(h, dt) {
    h.droneWait -= dt;
    if (h.droneWait > 1e-8) return;
    const target = h.focus?.hp ? h.focus : this.preferred(h);
    if (!target) return;
    h.droneWait = h.kit.gear === 2 ? 1 : 1.6;
    this.send("drone", { ...checkpoint(target), source: h, target });
    this.specialHit(h, target, h.kit.perk === 1 ? 18 : 9);
  }
  advanceLeap(h, dt) {
    const jump = h.leap;
    const old = jump.phase;
    jump.phase = Math.min(1, old + dt / jump.duration);
    if (old < 0.5) {
      const target = jump.target;
      jump.x = target.x;
      jump.z = target.z;
      if (jump.phase >= 0.5 - 1e-8) {
        jump.phase = 0.5;
        this.send("slash", { ...checkpoint(target), source: h, target });
        if (target.hp) {
          this.specialHit(h, target, h.kit.perk === 1 ? 155 : 120, true);
          h.specialty = true;
          if (h.kit.gear === 2) this.restore(h, 18, h);
        }
      }
    }
    if (jump.phase >= 1 - 1e-8) {
      h.leap = null;
      if (h.kit.perk === 2) {
        h.reload = 0;
        h.ammo = h.kit.mag;
        h.fired = 0;
        this.send("ready", h);
      }
    }
  }
  restore(a, amount, healer) {
    const gain = Math.min(amount, a.max - a.hp);
    if (!a.hp || !gain) return;
    if (healer) healer.specialty = true;
    a.hp += gain;
    this.send("heal", a, gain);
  }
  shoot(a, point, damage) {
    const shot = { ...point, source: a, damage, left: 0.15 };
    this.shots.push(shot);
    if (a === this.player && !point.volley) this.stats.shots++;
    a.recoil = 0.14;
    this.send("shot", shot);
  }
  impact(s) {
    const h = s.target;
    if (s.miss) {
      this.send("miss", s);
      return;
    }
    if (!h.hp) return;
    const check = intercept(s);
    if (check === "dodge") {
      this.stats.dodges++;
      this.send("dodge", s);
      return;
    }
    if (check !== "hit") {
      this.stats.blocks++;
      const wall = this.walls[barriers.indexOf(check)];
      const chip = s.cover ?? troops[s.source?.role]?.cover ?? 19;
      wall.hp = Math.max(0, wall.hp - chip);
      this.send("block", s, check);
      if (!wall.hp) this.send("breakCover", wall);
      return;
    }
    let defence = h.i < 3 && this.shield > 0 ? 0.2 : 1;
    if (h.i >= 3 && !s.head && !s.pierce && !s.slash) {
      if (shieldRaised(h)) defence = 0.4;
      if (h.role === "Warden") defence = 0.6;
      if (guarded(h, this.foes)) defence = 0.5;
      if (h.role === "Furnace") defence = !h.mark ? 0.35 : h.enraged ? 1.5 : 1;
    }
    let damage = h.rampage && h.kit.perk === 2 ? s.damage * 0.5 : s.damage;
    if (s.hacker) s.hacker.specialty = true;
    if (s.rampage) s.source.specialty = true;
    if (h.i < 3 && this.shield > 0) {
      if (this.shieldOwner) this.shieldOwner.specialty = true;
      if (this.shieldTrigger) {
        h.skill = Math.max(0, h.skill - 4);
        this.shieldTrigger = false;
      }
    }
    if (h.i >= 3 && s.source?.i < 3) {
      const shooter = s.source;
      if (h.tag > 0 && (h.huntBonus || shooter.kind !== 1)) {
        const bonus = h.huntBonus || 25;
        h.tag = h.huntBonus = 0;
        damage *= 1 + bonus / 100;
        this.send("tagHit", h, bonus);
      }
      if (shooter.kind === 2 && !s.signature) {
        if (s.volley) {
          if (s.salvo && ++s.salvo.hits >= 2) shooter.specialty = true;
          if (shooter.kit.perk === 2) {
            // Preserve elapsed warning progress and defer the actual shot.
            this.delayAttack(h);
          }
        } else {
          if (shooter.kit.gear === 2 && h.mark) damage *= 1.2;
          if (
            s.head &&
            shooter.kit.perk === 1 &&
            !shooter.refunded &&
            shooter.ammo < shooter.kit.mag
          ) {
            // The last round can land just after an empty reload starts.
            if (!shooter.ammo) shooter.reload = 0;
            shooter.refunded = true;
            shooter.ammo++;
            this.send("refund", shooter);
          }
        }
      }
    }
    const amount = Math.min(h.hp, Math.round(damage * defence));
    h.hp -= amount;
    if (
      h.i >= 3 &&
      this.combo &&
      !this.comboUsed &&
      this.comboMembers.includes(s.hacker ?? s.source) &&
      this.comboMembers.every((a) => a.hp) &&
      this.mode === "play"
    ) {
      this.comboCharge = Math.min(1, this.comboCharge + amount / 1000);
    }
    h.hit = 0.26;
    this.send("impact", s, amount);
    if (s.manual) {
      this.stats.hits++;
      if (s.head) this.stats.heads++;
    }
    if (s.move === "Siphon" && s.source.hp && h.i < 3) {
      const gain = Math.min(s.source.max - s.source.hp, amount);
      if (gain) {
        s.source.hp += gain;
        this.send("enemyHeal", s.source, gain);
      }
    }
    if (
      (h.role === "Warden" || isBoss(h)) &&
      h.hp &&
      h.hp <= h.max / 2 &&
      !h.enraged
    ) {
      h.enraged = true;
      if (isBoss(h)) h.resolve = Math.max(h.resolve, 2.25);
      this.send(isBoss(h) ? "bossPhase" : "rage", h);
    }
    if (h.hp && h.i >= 3 && !h.resolve && !s.volley && !h.pinned) {
      // Concentrated hits interrupt a wind-up and force the shooter below the parapet.
      h.stress += s.head ? 55 : Math.min(amount, 22);
      const threshold = isBoss(h)
        ? 120
        : h.role === "Warden"
          ? 98
          : h.role === "Captain"
            ? 88
            : 50;
      if (h.stress >= threshold) {
        if (s.source?.kind === 1 && s.source.kit.perk === 1 && !s.signature) {
          h.tag = 2;
          h.huntBonus = 0;
        }
        this.pin(h);
      }
    }
    if (h.hp) return;
    h.mark = h.aid = null;
    h.hacked = h.rampage = 0;
    if (h.i >= 3) this.kills++;
    else if (h === this.player) this.select(living(this.heroes)[0] || null);
    this.send("fall", h);
  }
  reload(h) {
    if (
      !h?.hp ||
      h.leap ||
      h.reload ||
      h.ammo === h.kit.mag ||
      this.mode !== "play"
    )
      return;
    h.reload = h.kit.load;
    h.chain = 0;
    h.fired = 0;
    this.send("reload", h);
  }
  // Choose an available shoulder at the next station. A moving teammate
  // reserves their destination until arrival, even during a handoff.
  destination(h, dir) {
    const order = dir > 0 ? laneOrder : [...laneOrder].reverse();
    for (const index of order) {
      const w = this.walls[index];
      if (w.hp <= 0 || (w.x - h.x) * dir <= 1.16) continue;
      for (const offset of index >= 3 ? [0] : [0, -0.84 * dir, 0.84 * dir]) {
        const x = w.x + offset,
          z = w.z + 0.8;
        if (
          !this.heroes.some(
            (v) =>
              v !== h &&
              v.hp &&
              Math.hypot((v.roll?.x ?? v.x) - x, (v.roll?.z ?? v.z) - z) < 0.72,
          )
        )
          return { x, z, index };
      }
    }
    return null;
  }
  shift(h, dir) {
    if (!h?.hp || h.leap || h.roll || h.rollCD > 0 || this.mode !== "play")
      return false;
    const goal = this.destination(h, dir);
    if (!goal) return false;
    const path = [{ x: h.x, z: h.z }];
    // Keep to the rear side of the taller centre barrier on cross-lane moves.
    const edge = Math.max(4.46, h.z);
    if (h.z < edge) path.push({ x: h.x, z: edge });
    path.push({ x: goal.x, z: edge }, goal);
    let total = 0;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i];
      total += Math.hypot(b.x - a.x, b.z - a.z);
      b.end = total;
    }
    h.roll = {
      ...goal,
      phase: 0,
      path,
      total,
      duration: Math.max(0.62, total / 7.9),
      dir,
    };
    h.chain = 0;
    h.rollCD = h.roll.duration + h.kit.rollWait;
    this.send("roll", h);
    return true;
  }
  traverse(h, dt) {
    const r = h.roll;
    r.phase = Math.min(1, r.phase + dt / r.duration);
    const dist = r.phase * r.total;
    for (let i = 1; i < r.path.length; i++) {
      const b = r.path[i],
        a = r.path[i - 1];
      if (dist > b.end) continue;
      const t = (dist - (a.end || 0)) / Math.max(0.0001, b.end - (a.end || 0));
      h.x = a.x + (b.x - a.x) * t;
      h.z = a.z + (b.z - a.z) * t;
      break;
    }
    h.aim = h.speed = h.duck = h.lean = 0;
    if (r.phase === 1) {
      h.home = h.x = r.x;
      h.start = h.z = r.z;
      h.roll = null;
      h.brace = 0.3;
    }
  }
  move(h, mx, mz, dt) {
    const scale = (dt * h.kit.moveSpeed) / Math.max(1, Math.hypot(mx, mz));
    const x = clamp(h.x + scale * mx, -5.43, 5.43),
      z = clamp(h.z + scale * mz, 1.66, 6);
    // Slide along cover and squadmates. All three stations are accessible from the back lane.
    const free = (x, z) =>
      (Math.abs(x) > 4.65 || z >= 3.31) &&
      !this.walls.some(
        (b) => b.hp && Math.abs(b.x - x) < 1.39 && z < b.z + 0.54,
      ) &&
      !this.heroes.some(
        (v) => v !== h && v.hp && Math.hypot(v.x - x, v.z - z) < 0.63,
      );
    const old = h.x,
      oldZ = h.z;
    if (free(x, h.z)) h.x = x;
    if (free(h.x, z)) h.z = z;
    h.speed = (h.x - old || h.z - oldZ) / (4.25 * dt);
  }
  survivor(h, dt, input) {
    const manual = h === this.player,
      k = h.kit;
    const threatened = danger(this, h);
    if (!h.ammo && !h.reload) this.reload(h);
    if (h.reload) {
      h.reload = Math.max(0, h.reload - dt);
      if (!h.reload) {
        h.ammo = k.mag;
        h.refunded = false;
        this.send("ready", h);
      }
    }
    if (h.leap) {
      this.advanceLeap(h, dt);
      return;
    }
    // While on Auto, wait for this tick’s orders before the drone fires.
    if (h.kind === 4 && (manual || h.roll)) this.drone(h, dt);
    if (h.roll) {
      this.traverse(h, dt);
      return;
    }
    h.bloom = Math.max(0, h.bloom - dt * 1.35);
    h.climb = Math.max(0, h.climb - dt * 0.29);
    h.lean *= Math.exp(-dt * 9);
    h.pitch = 0;
    let duck = false;
    if (manual) {
      this.move(h, input.x || 0, input.z || 0, dt);
      duck = input.duck;
      if (!this.lock?.hp) this.lock = this.preferred(h);
      h.focus = this.lock;
    } else {
      const dx = h.home - h.x,
        dz = h.start - h.z;
      this.move(
        h,
        clamp(dx * 3, -1, 1),
        Math.abs(dx) > 0.15
          ? clamp((4.85 - h.z) * 3, -1, 1)
          : clamp(dz * 3, -1, 1),
        dt,
      );
      // Assist tracks a live manual retarget immediately. Other orders narrow
      // the normal threat assessment to exposed targets in that category.
      const assist = h.order === "assist" && this.player && this.lock;
      if (assist?.hp && !assist.pinned && assist.duck <= 0.55) {
        h.focus = assist;
        h.think = 0;
      } else if (!h.think || !h.focus?.hp || h.focus.pinned) {
        const choices = living(this.foes);
        const roles = priorities[h.order];
        const preferred =
          roles &&
          choices.filter(
            (f) => !f.pinned && f.duck <= 0.55 && roles.includes(f.role),
          );
        const firepower = (f) =>
          (f.pinned || f.duck > 0.55 ? -200 : 0) +
          (f.mark ? 22 : 0) +
          (f.tag && h.kind !== 1 ? 45 : 0) +
          (f.aid ? 18 : 0) +
          (guarded(f, choices) ? -32 : 0) +
          (f.role === "Rifle" ? 19 : f.role === "Captain" ? 10 : 0) +
          (f.hp < 48 ? 22 : 0) -
          Math.abs(f.x - h.x) * 5 +
          (f === h.focus ? 5 : 0);
        h.focus = (preferred?.length ? preferred : choices).sort(
          (a, b) => firepower(b) - firepower(a),
        )[0];
        h.think = 0.43 + 0.09 * h.i;
      }
      if (h.kind === 4) this.drone(h, dt);
      const own = this.walls.find((w) => Math.abs(h.home - w.x) < 1.14);
      // Dodge a harpoon before it fires, even on the opening cast. Other
      // relocations wait for a collapsed position or an exposed flank.
      if (
        !h.rollCD &&
        !h.volley &&
        (this.foes.some(
          (f) =>
            f.mark?.target === h &&
            f.mark.pierceCover &&
            f.mark.left < 0.52 &&
            Math.abs(f.mark.x - h.x) < 0.44,
        ) ||
          (this.elapsed > 2 && own?.hp === 0) ||
          (h.kind === 0 &&
            this.wave === 2 &&
            this.elapsed > 4 &&
            h.home === barriers[0].x &&
            h.reload))
      ) {
        const dir = h.x < 0 ? -1 : 1;
        if (this.shift(h, dir) || this.shift(h, -dir)) return;
      }
      if (!h.skill && this.elapsed > 2.3) {
        if (h.kind === 1 && living(this.heroes).some((a) => a.max - a.hp >= 39))
          this.use(h);
        if (
          h.kind === 0 &&
          this.foes.some((a) => a.mark?.target.hp && a.mark.left < 0.3) &&
          this.elapsed > 4
        )
          this.use(h);
        if (h.kind === 2 && living(this.foes).length >= 3 && this.elapsed > 3.6)
          this.use(h);
        // Stagger the three mercenaries so Auto does not spend every
        // special on the same half-empty target at once.
        if (h.focus?.hp) {
          if (
            h.kind >= 6 &&
            this.elapsed > 2.32 + h.i * 0.64 &&
            (h.focus.hp >= 40 || living(this.foes).length > 1)
          )
            this.use(h);
          if (
            h.kind === 3 &&
            (living(this.foes).length > 1 || h.focus.hp >= 65)
          )
            this.use(h);
          if (
            h.kind === 4 &&
            this.elapsed > 3.3 &&
            living(this.foes).length >= 2
          )
            this.use(h);
          if (
            h.kind === 5 &&
            (threatened || this.elapsed > 4.1) &&
            (h.focus.hp >= 45 || threatened)
          ) {
            this.use(h);
            if (h.leap) return;
          }
        }
      }
      // AI prioritises the lethal marksman and takes cover against some ordinary shots.
      if (
        threatened &&
        this.foes.some(
          (f) => f.mark?.target === h && f.mark.left < 0.55 && f.mark.guard,
        )
      )
        h.brace = 0.8;
      h.brace = Math.max(0, (h.brace || 0) - dt);
      duck = h.brace > 0;
    }
    const burst = h.volley > 0 && !h.reload;
    const holding = (duck || h.reload) && behind(h) && !burst;
    h.duck = clamp(h.duck + (holding ? 5 : -6) * dt, 0, 1);
    if (holding) h.chain = 0;
    const rampage = h.rampage > 0;
    const attack =
      !holding &&
      (burst ||
        (!h.reload &&
          (h.chain || rampage || (manual ? input.fire : !h.focus?.pinned)))) &&
      h.focus?.hp;
    if (manual && input.point && h.focus)
      h.pitch = Math.atan2(
        input.point.y - 1.3,
        Math.hypot(input.point.x - h.x, h.z + 8.45),
      );
    if (attack && behind(h)) h.lean = Math.sign(h.focus.x - h.x) * 0.45;
    h.aim = clamp(h.aim + (attack || h.recoil > 0 ? 9 : -4) * dt, 0, 1);
    if (!attack || h.aim < 0.82 || h.duck > 0.06) return;
    if (burst) {
      h.volley = 0;
      const salvo = { hits: 0 };
      for (const f of living(this.foes))
        this.shoot(
          h,
          { ...checkpoint(f), target: f, volley: true, salvo },
          Math.round(32 * h.power),
        );
    } else if (!h.cd) {
      h.ammo--;
      h.fired++;
      h.cd = rampage ? k.interval * 0.5 : k.interval;
      let aim = manual && input.point;
      if (k.burstPause) {
        // Each trigger commits three shots. Keep a released click on its
        // original point until the burst ends or the shooter takes cover.
        if (!h.chain) {
          h.chain = Math.min(k.burst, h.ammo + 1);
          h.chainAim = aim;
        }
        if (manual) aim = aim || h.chainAim;
        if (!--h.chain) h.cd = manual ? k.burstPause : k.burstPause + 0.16;
      } else if (!manual && !rampage && h.fired % k.burst === 0)
        h.cd += h.kind === 2 ? 0.46 : 0.54;
      const point = sight(h, aim || checkpoint(h.focus), manual && input.zoom);
      const rng = () =>
        (this.ballisticSeed =
          (Math.imul(this.ballisticSeed, 1664525) + 1013904223) >>> 0) /
        4294967296;
      const angle = rng() * Math.PI * 2,
        r = Math.sqrt(rng()) * point.spread;
      const x = point.x + Math.cos(angle) * r,
        y = point.y + Math.sin(angle) * r;
      let zone, victim;
      for (const f of living(this.foes)) {
        zone = hitZone(f, x, y);
        if (zone) {
          victim = f;
          break;
        }
      }
      const head = zone === "head",
        flank = Math.abs(h.x) > 4.65 && h.z < 3.12;
      const multiplier =
        h.power *
        (rampage ? (k.perk === 1 ? 2 : 1.5) : 1) *
        (head ? 2 : 1) *
        (flank ? 1.25 : 1) *
        (manual ? 1.1 : 1);
      // Carry fractional Assault bonuses between hits so even low-damage
      // weapons benefit from the first 5% instead of rounding it to zero.
      let damage = Math.round(k.baseDamage * multiplier);
      if (victim && k.damage > k.baseDamage) {
        h.damageCredit += (k.damage - k.baseDamage) * multiplier;
        const bonus = Math.floor(h.damageCredit + 1e-8);
        h.damageCredit -= bonus;
        damage += bonus;
      }
      this.shoot(
        h,
        {
          x,
          y,
          z: -8.45,
          target: victim || h.focus,
          head,
          flank,
          rampage,
          manual,
          miss: !victim,
        },
        damage,
      );
      h.bloom = Math.min(1, h.bloom + 0.31);
      h.climb = Math.min(0.34, h.climb + k.kick);
    }
  }
  raider(f, dt) {
    f.stress = Math.max(0, f.stress - dt * 4.5);
    f.duck = clamp(f.duck + (f.pinned ? 5 : -5) * dt, 0, 1);
    if (f.hacked) {
      f.aim = 1;
      f.speed = 0;
      return;
    }
    if (f.pinned) {
      f.aim = 0;
      f.speed = 0;
      return;
    }
    if (f.aid) {
      const { target } = f.aid;
      if (target.hp && (f.aid.left -= dt) > 0) return;
      if (target.hp) {
        const gain = Math.min(
          target.max - target.hp,
          f.role === "Welder" ? 100 : 68,
        );
        target.hp += gain;
        this.send("enemyHeal", target, gain);
      }
      f.cd = 0.55 + (f.aid.delay || 0);
      f.aid = f.focus = null;
      return;
    }
    if (f.mark && !f.mark.target.hp) {
      f.mark = null;
      f.cd = 0.3;
    }
    if (f.mark) {
      f.mark.left -= dt;
      f.aim = Math.min(1, f.aim + dt * 6);
      if (f.mark.left > 0) return;
      const m = f.mark;
      this.shoot(f, m, m.damage);
      if (--m.rounds > 0) {
        // Keep one aim point and one warning through the entire burst.
        m.left = 10 * step;
        return;
      }
      f.mark = null;
      f.cd = m.delay + this.random() * 0.38;
      return;
    }
    f.aim = Math.max(0, f.aim - dt * 2);
    const old = f.x;
    const hunting = f.role === "Hunter" || f.role === "Stag";
    const pace = hunting ? (f.enraged ? 6 : 3) : 1 + f.i * 0.2;
    const range = hunting ? 1.25 : 0.22 * this.wave;
    const destination = f.home + Math.sin(this.elapsed * pace + f.i) * range;
    f.x += (destination - f.x) * dt * (hunting ? 8 : 3);
    f.speed = (f.x - old) / (dt * 2);
    if (hunting) f.speed = clamp(f.speed, -1, 1);
    if (f.cd > 0) return;
    const welding = f.role === "Welder";
    if ((welding || f.role === "Medic") && !f.skill) {
      const wounded = living(this.foes)
        .filter(
          (a) =>
            a !== f &&
            a.max - a.hp >= 32 &&
            (!welding || priorities.heavy.includes(a.role)),
        )
        .sort((a, b) => b.max - b.hp - (a.max - a.hp))[0];
      if (wounded) {
        f.aid = { target: wounded, duration: 1.5, left: 1.5 };
        f.focus = wounded;
        f.skill = 5.5;
        f.aim = f.speed = 0;
        return;
      }
    }
    const choices = living(this.heroes);
    const target =
      !f.turn && f.i === 4 ? this.heroes.find((h) => h.lane === 1) : null;
    const h = target?.hp
      ? target
      : choices[Math.floor(this.random() * choices.length)];
    // Snapshot the attack so crossing a phase threshold never changes
    // a warning or the damage of a round already in flight.
    const spec = pattern(f);
    const attack = attackStats(spec, this.wave, this.hard);
    const supported = this.foes.some(
      (ally) => ally !== f && coordinating(ally),
    );
    const duration = attack.wind * (supported ? 0.8 : 1);
    f.mark = {
      ...checkpoint(h),
      target: h,
      duration,
      left: duration,
      damage: attack.damage,
      rounds: attack.rounds,
      cover: attack.cover,
      delay: spec.delay,
      move: spec.move,
      pierceCover: !!spec.pierceCover,
      guard:
        isBoss(f) ||
        f.role === "Rifle" ||
        f.role === "Warden" ||
        this.random() < 0.27,
    };
    if (hunting) f.speed = 0;
    f.focus = f.mark;
    f.turn++;
    this.send("warning", f);
  }
  tick(input = {}) {
    if (this.mode !== "play" && this.mode !== "break") return;
    const dt = step;
    this.time += dt;
    this.elapsed += dt;
    this.shield = Math.max(0, this.shield - dt);
    for (const a of this.all) {
      for (const field of [
        "cd",
        "skill",
        "hit",
        "recoil",
        "think",
        "rollCD",
        "pinned",
        "resolve",
      ])
        a[field] = Math.max(0, a[field] - dt);
      if (a.hacked) a.hacked = a.hacked <= dt + 1e-8 ? 0 : a.hacked - dt;
      if (a.rampage) a.rampage = a.rampage <= dt + 1e-8 ? 0 : a.rampage - dt;
      if (a.tag) {
        a.tag = a.tag <= dt + 1e-8 ? 0 : a.tag - dt;
        if (!a.tag) a.huntBonus = 0;
      }
      if (!a.hp) a.down += dt;
      else if (a.regen && (a.regenWait -= dt) <= 1e-8) {
        this.restore(a, 6, a.healer);
        a.regen--;
        a.regenWait = 1;
      }
    }
    if (this.mode === "break") {
      for (const a of living(this.heroes)) {
        if (a.roll) this.traverse(a, dt);
        if (!a.reload && a.ammo < a.kit.mag) {
          a.reload = a.kit.load;
        }
        if (a.reload) {
          a.reload = Math.max(0, a.reload - dt);
          if (!a.reload) {
            a.ammo = a.kit.mag;
            a.refunded = false;
          }
        }
      }
      if ((this.rest -= dt) <= 0) {
        this.wave++;
        this.deploy();
        this.mode = "play";
        this.send("wave", this.wave);
      }
      return;
    }
    for (let j = this.shots.length - 1; j >= 0; j--) {
      const s = this.shots[j];
      s.left -= dt;
      if (s.left < 1e-6) {
        this.shots.splice(j, 1);
        this.impact(s);
      }
    }
    for (let j = this.abilities.length - 1; j >= 0; j--) {
      const effect = this.abilities[j];
      effect.phase += dt / effect.duration;
      if (effect.times) {
        if (effect.type === "hack" && !effect.target.hp) {
          this.abilities.splice(j, 1);
          continue;
        }
        const age = effect.phase * effect.duration;
        if (age + 1e-8 >= effect.times[effect.next])
          this.pulse(effect, effect.next++);
      }
      if (effect.phase >= 1 - 1e-8) {
        effect.phase = 1;
        this.abilities.splice(j, 1);
        if (effect.type === "combo") this.comboHit(effect);
        else if (!effect.times) this.detonate(effect);
      }
    }
    if (!living(this.heroes).length) this.mode = "lost";
    else if (
      !living(this.foes).length &&
      !this.shots.length &&
      !this.abilities.length &&
      !this.heroes.some((h) => h.leap)
    ) {
      this.mode = this.wave === this.waves ? "won" : "break";
      this.rest = 2.65;
      this.heroes.forEach((a) => {
        a.aim = a.speed = a.duck = a.volley = a.chain = a.rampage = 0;
      });
    } else {
      this.chargeCombo(dt);
      for (const f of living(this.foes)) this.raider(f, dt);
      for (const h of living(this.heroes)) this.survivor(h, dt, input);
    }
  }
}
