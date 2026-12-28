// Persistent rewards are separate from each battle's temporary supplies.
import { missions, score } from "./campaign.mjs";
export const ids = ["arthur", "rosie", "nathan"];
export const thresholds = [0, 100, 200, 300, 420, 550, 700, 870, 1060, 1270];
export const slots = {
  weapon: [1, 1],
  mod: [1, 2, 4],
  armour: [1, 1, 4],
  gear: [1, 3, 3],
  perk: [1, 5, 5],
  path: [1, 6, 6],
  finish: [1, 7, 9],
};
export const levelOf = (xp) => thresholds.filter((t) => xp >= t).length;
export const pathTier = (level) =>
  level >= 10 ? 3 : level >= 8 ? 2 : level >= 6 ? 1 : 0;
export const profileKey = "the-quiet-years.squad.v1";
const integer = (n, cap = 1000000) =>
  Number.isSafeInteger(n) && n >= 0 ? Math.min(n, cap) : 0;
const victories = new WeakMap();

import { orders, validLanes } from "./battle.mjs";
function cleanPlan(raw, members) {
  if (!Array.isArray(raw) || raw.length !== ids.length) return null;
  const lanes = raw.map((x) => x?.lane);
  return ids.map((id, i) => {
    const opts = raw[i];
    const plan = {
      lane: validLanes(lanes) ? lanes[i] : i,
      order: orders.includes(opts?.order) ? opts.order : "auto",
    };
    for (const slot of Object.keys(slots))
      plan[slot] = unlocked(members[id], slot, opts?.[slot]) ? opts[slot] : 0;
    return plan;
  });
}
function applyPlan(profile, plan) {
  ids.forEach((id, i) => Object.assign(profile.members[id], plan[i]));
}
function snapshot(profile) {
  return cleanPlan(
    ids.map((id) => profile.members[id]),
    profile.members,
  );
}
// Only positions, orders and equipped items are per-plan. Experience and
// earned cosmetics are shared by the same survivor across all three.
export function switchPlan(profile, index) {
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index > 2 ||
    index === profile.active
  )
    return false;
  const current = snapshot(profile);
  profile.plans[profile.active] = current;
  profile.active = index;
  applyPlan(profile, profile.plans[index] ?? current);
  persist(profile);
  return true;
}
export function setLane(profile, i, lane) {
  const member = profile.members[ids[i]],
    other = ids.map((id) => profile.members[id]).find((m) => m.lane === lane);
  if (!member || !other) return false;
  other.lane = member.lane;
  member.lane = lane;
  persist(profile);
  return true;
}
export function setOrder(profile, i, order) {
  const member = profile.members[ids[i]];
  if (!member || !orders.includes(order)) return false;
  member.order = order;
  persist(profile);
  return true;
}

export function unlocked(member, slot, n) {
  return (
    Number.isInteger(n) &&
    n >= 0 &&
    n < slots[slot].length &&
    (levelOf(member.xp) >= slots[slot][n] ||
      (slot === "finish" && member.rare.includes(n)))
  );
}
function cleanMember(raw, credit) {
  const member = {
    xp: integer(raw?.xp ?? credit, thresholds.at(-1)),
    rare: [1, 2].filter(
      (n) => Array.isArray(raw?.rare) && raw.rare.includes(n),
    ),
  };
  for (const slot of Object.keys(slots)) {
    const v = raw?.[slot];
    member[slot] = unlocked(member, slot, v) ? v : 0;
  }
  return member;
}
export function restore(stars) {
  let data = null,
    stored = true;
  try {
    const raw = localStorage.getItem(profileKey);
    if (raw) data = JSON.parse(raw);
  } catch {
    stored = false;
  }
  const valid = data?.version === 1;
  // A returning player receives the value of a win for each legacy map cleared.
  const credit = valid ? 0 : stars.slice(0, 3).filter(Boolean).length * 100;
  const profile = {
    version: 1,
    members: Object.fromEntries(
      ids.map((id) => [
        id,
        cleanMember(valid ? data.members?.[id] : null, credit),
      ]),
    ),
    hardStars: missions.map((_, i) =>
      valid ? integer(data.hardStars?.[i], 3) : 0,
    ),
    wins: valid ? integer(data.wins) : 0,
    dry: valid ? integer(data.dry, 2) : 0,
    stored,
  };
  profile.active = valid && [0, 1, 2].includes(data.active) ? data.active : 0;
  profile.plans = [0, 1, 2].map((i) =>
    valid ? cleanPlan(data.plans?.[i], profile.members) : null,
  );
  // The current member equipment is authoritative for legacy v1.0 saves.
  const saved = ids.map((id) => (valid ? data.members?.[id] : null));
  const current = cleanPlan(saved, profile.members);
  applyPlan(profile, current);
  profile.plans[profile.active] = current;
  if (!valid) persist(profile);
  return profile;
}
export function persist(profile) {
  try {
    const { version, members, hardStars, wins, dry, active, plans } = profile;
    plans[active] = snapshot(profile);
    localStorage.setItem(
      profileKey,
      JSON.stringify({ version, members, hardStars, wins, dry, active, plans }),
    );
    profile.stored = true;
  } catch {
    profile.stored = false;
  }
  return profile.stored;
}
export function loadouts(profile) {
  return ids.map((id) => {
    const member = profile.members[id];
    return {
      lane: member.lane,
      order: member.order,
      level: levelOf(member.xp),
      ...Object.fromEntries(Object.keys(slots).map((s) => [s, member[s]])),
    };
  });
}
export function equipItem(profile, i, slot, n) {
  const member = profile.members[ids[i]];
  if (!member || !Object.hasOwn(slots, slot) || !unlocked(member, slot, n))
    return false;
  member[slot] = n;
  persist(profile);
  return true;
}
export function restoreStock(profile, i) {
  const member = profile.members[ids[i]];
  for (const slot of Object.keys(slots)) member[slot] = 0;
  persist(profile);
}
export function progress(member) {
  const level = levelOf(member.xp),
    start = thresholds[level - 1],
    next = thresholds[level];
  return {
    level,
    xp: member.xp - start,
    need: next - start || 0,
    fill: next ? (member.xp - start) / (next - start) : 1,
  };
}
const rewards = [
  "",
  "",
  "Weapon mod",
  "Field gear",
  "Mod & armour",
  "Signature perks",
  "Skill paths",
  "Copper finish",
  "Skill rank II",
  "Glacier finish",
  "Skill rank III",
];
export const nextReward = (level) => rewards[level] || "";
export function award(profile, game, rng = Math.random) {
  if (!["won", "lost"].includes(game.mode)) return null;
  if (victories.has(game)) return victories.get(game);
  const won = game.mode === "won",
    waves = won ? 3 : game.wave - 1;
  const members = ids.map((id, i) => {
    const member = profile.members[id],
      before = levelOf(member.xp);
    const specialty = !!game.heroes[i].specialty;
    const gained =
      (waves * 20 + (won ? 40 : 0) + (specialty ? 10 : 0)) *
      (game.hard ? 1.5 : 1);
    const old = member.xp;
    member.xp = Math.min(thresholds.at(-1), member.xp + gained);
    return { gained: member.xp - old, specialty, before, ...progress(member) };
  });
  let loot = null;
  if (won) {
    if (game.hard)
      profile.hardStars[game.mission] = Math.max(
        score(game),
        profile.hardStars[game.mission],
      );
    profile.wins++;
    profile.dry++;
    // A first clear and every Hard win guarantee a new finish while any remain.
    const pool = ids.flatMap((id, i) =>
      [1, 2]
        .filter((index) => !unlocked(profile.members[id], "finish", index))
        .map((index) => ({ i, index })),
    );
    if (
      pool.length &&
      (profile.wins === 1 || game.hard || profile.dry >= 3 || rng() < 0.33)
    ) {
      loot = pool[Math.floor(rng() * pool.length)];
      profile.members[ids[loot.i]].rare.push(loot.index);
      profile.dry = 0;
    }
  }
  const report = { members, loot, waves, won };
  victories.set(game, report);
  persist(profile);
  return report;
}
