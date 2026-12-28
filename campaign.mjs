import { living } from "./battle.mjs";

export const missions = [
  {
    name: "Millbrook Services",
    short: "Millbrook",
    level: "Standard",
    tip: "Take cover when a sniper locks on.",
  },
  {
    name: "Ashford Yard",
    short: "Ashford",
    level: "Veteran",
    tip: "Pin the medic before he heals a gunner.",
  },
  {
    name: "Blackwater Docks",
    short: "Blackwater",
    level: "Elite",
    tip: "Aim for the Warden’s visor to bypass armour.",
  },
  {
    name: "Northfell",
    short: "Northfell",
    level: "Siege",
    tip: "Keep a spare barrier for the final wave.",
  },
  {
    name: "Cinder Works",
    short: "Cinder",
    level: "Finale",
    tip: "Focus on one Warden at a time.",
  },
];

export const supplies = [
  { name: "Hot rounds", detail: "+20% squad damage", icon: "fire" },
  { name: "First aid", detail: "+35 HP per survivor", icon: "Heal" },
  { name: "Rally", detail: "Refresh all abilities", icon: "Volley" },
];
export const decisionTime = 6;

export function offer(game) {
  const missing = living(game.heroes).reduce((n, h) => n + h.max - h.hp, 0);
  return { wave: game.wave, left: decisionTime, auto: missing >= 65 ? 1 : 0 };
}

// All changes apply to this battle only. Picking a supply leaves the simulation's
// normal rest duration intact so a fast choice can't cost reload time.
export function equip(game, pack, choice) {
  if (
    !pack ||
    pack.used ||
    pack.wave !== game.wave ||
    game.mode !== "break" ||
    !supplies[choice]
  )
    return false;
  pack.used = true;
  for (const h of living(game.heroes)) {
    if (choice === 0) h.power += 0.2;
    if (choice === 1) {
      const gain = Math.min(35, h.max - h.hp);
      h.hp += gain;
      if (gain) game.send("heal", h, gain);
    }
    if (choice === 2) h.skill = 0;
  }
  return true;
}

export function score(game) {
  if (game.mode !== "won") return 0;
  return (
    1 +
    (living(game.heroes).length === 3 ? 1 : 0) +
    (game.stats.heads >= 3 ? 1 : 0)
  );
}
const saveKey = "the-quiet-years.mission-stars.v1";
export function records() {
  let values;
  try {
    values = JSON.parse(localStorage.getItem(saveKey));
  } catch {
    /* Storage may be unavailable offline. */
  }
  return missions.map((_, i) =>
    [1, 2, 3].includes(values?.[i]) ? values[i] : 0,
  );
}
export function save(stars, game) {
  const best = records();
  for (let i = 0; i < stars.length; i++)
    stars[i] = Math.max(
      best[i],
      stars[i],
      i === game.mission ? score(game) : 0,
    );
  try {
    localStorage.setItem(saveKey, JSON.stringify(stars));
  } catch {
    /* Keep the in-memory score. */
  }
}
