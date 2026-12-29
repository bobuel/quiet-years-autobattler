import { living, bossRoles, specialistRoles } from "./battle.mjs";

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
    tip: "Roll away from Rook’s barrage. He doubles the burst at half health.",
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
    level: "Foundry siege",
    tip: "Shoot Furnace’s glowing core while he aims.",
  },
  {
    name: "Whitecliff Battery",
    short: "Whitecliff",
    level: "Coastal assault",
    tip: "Harpoons pierce cover. Roll sideways when Kraken aims.",
  },
  {
    name: "Briar Hollow",
    short: "Briar",
    level: "Ambush",
    tip: "Hunters stand still to aim. Use that moment for a headshot.",
  },
  {
    name: "Hartwood Keep",
    short: "Hartwood",
    level: "Siege",
    tip: "Pin Stag to stop his dash. Watch for a faster second phase.",
  },
  {
    name: "Reedwater",
    short: "Reedwater",
    level: "Marsh patrol",
    tip: "Deny the Hexers healing by ducking behind cover.",
  },
  {
    name: "Drowned Abbey",
    short: "Abbey",
    level: "Ritual",
    tip: "Oracle heals on every hit. Duck for the whole burst.",
  },
  {
    name: "Clocktower Row",
    short: "Clocktower",
    level: "City assault",
    tip: "Headshots bypass the Sentinels’ guard.",
  },
  {
    name: "Crown Palace",
    short: "Palace",
    level: "Finale",
    tip: "Take down the escort to break Regent’s guard.",
  },
];

// Preserve the original mission IDs, regardless of route order.
export const regions = [
  {
    name: "The Lowlands",
    sites: [0, 1],
    faction: "Red Jacks",
    emblem: "jack",
    color: "#ff8061",
    story: "The Red Jacks have cut the rail line. Drive them out of Ashford.",
  },
  {
    name: "Channel Coast",
    sites: [2, 5],
    faction: "Undertow",
    emblem: "trident",
    color: "#58e8ed",
    story:
      "Undertow divers hold the coastal guns. Take the battery before high tide.",
  },
  {
    name: "Iron North",
    sites: [3, 4],
    faction: "Ironclads",
    emblem: "anvil",
    color: "#ffab48",
    story: "The Ironclads are forging a new army. Shut down the foundry.",
  },
  {
    name: "The Weald",
    sites: [6, 7],
    faction: "Thorn Court",
    emblem: "antlers",
    color: "#92e68b",
    story:
      "The Thorn Court hunts travellers after dusk. Follow the lanterns to the keep.",
  },
  {
    name: "The Fens",
    sites: [8, 9],
    faction: "The Veil",
    emblem: "veil",
    color: "#d6a1ff",
    story:
      "The Veil has rung the abbey bells for three nights. Silence the ritual.",
  },
  {
    name: "Crown District",
    sites: [10, 11],
    faction: "Crown Guard",
    emblem: "crown",
    color: "#ffdb6e",
    story:
      "The Crown Guard has sealed off London. Fight through to the palace.",
  },
].map((region, i) => ({
  ...region,
  boss: bossRoles[i],
  specialist: specialistRoles[i],
}));
export function bossAt(site) {
  const region = regions[regionOf(site)];
  return region && region.sites[1] === site ? region.boss : null;
}
export const route = regions.flatMap((r) => r.sites);
export const regionOf = (i) => regions.findIndex((r) => r.sites.includes(i));
export const nextSite = (i) => route[route.indexOf(i) + 1];
export function regionStatus(region, stars) {
  const counts = region.sites.map((i) => stars[i] || 0),
    total = counts[0] + counts[1],
    wins = counts.filter(Boolean).length;
  return {
    total,
    wins,
    title:
      total === 6
        ? "Mastered"
        : wins === 2
          ? "Secured"
          : wins === 1
            ? "In progress"
            : "Uncleared",
  };
}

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
  if (game.recruit != null) return;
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
