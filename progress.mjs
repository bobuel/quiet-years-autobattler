// Persistent rewards are separate from each battle's temporary supplies.
import { missions, score, regions, bossAt, regionOf } from "./campaign.mjs";
import { orders, validLanes } from "./battle.mjs";
import { contracts, forKind, canPlay, isBossTrial } from "./contracts.mjs";
import { combos, matches } from "./combos.mjs";
export const ids = [
  "arthur",
  "rosie",
  "nathan",
  "malik",
  "priya",
  "rei",
  "wren",
  "silas",
  "nell",
  "vince",
  "echo",
  "atlas",
  "rook",
  "kraken",
  "furnace",
  "stag",
  "oracle",
  "regent",
];
export const available = (profile, kind) =>
  Number.isInteger(kind) &&
  kind >= 0 &&
  kind < ids.length &&
  (kind < 6 || profile.hired.includes(kind));
const starters = [0, 1, 2];
const validTeam = (list, profile) =>
  Array.isArray(list) &&
  list.length === 3 &&
  new Set(list).size === 3 &&
  list.every((i) => available(profile, i));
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

// Migrate each older roster size without invalidating unequipped reserves.
function cleanPlan(raw, profile) {
  const { members } = profile;
  const items = Array.isArray(raw) ? raw : raw?.items;
  if (!Array.isArray(items) || ![3, 6, 12, ids.length].includes(items.length))
    return null;
  const validLineup = validTeam(raw?.team, profile);
  const team = validLineup ? [...raw.team] : [...starters];
  const lanes = team.map((i) => items[i]?.lane);
  const valid = validLanes(lanes);
  return {
    team,
    comboId:
      validLineup &&
      raw.comboId &&
      matches(team).some((c) => c.id === raw.comboId)
        ? raw.comboId
        : null,
    items: ids.map((id, i) => {
      const opts = items[i],
        active = team.indexOf(i);
      const plan = {
        lane: active >= 0 ? (valid ? lanes[active] : active) : i % 3,
        order: orders.includes(opts?.order) ? opts.order : "auto",
      };
      for (const slot of Object.keys(slots))
        plan[slot] = unlocked(members[id], slot, opts?.[slot]) ? opts[slot] : 0;
      return plan;
    }),
  };
}
function applyPlan(profile, plan) {
  profile.team = [...plan.team];
  profile.comboId = plan.comboId;
  ids.forEach((id, i) => Object.assign(profile.members[id], plan.items[i]));
}
function snapshot(profile) {
  return cleanPlan(
    {
      team: profile.team,
      comboId: profile.comboId,
      items: ids.map((id) => profile.members[id]),
    },
    profile,
  );
}
// A reserve replaces one slot and inherits its opening position. Gear and
// targeting orders stay with the individual, including while in reserve.
function fieldTeam(profile, team, recipe) {
  if (!validTeam(team, profile)) return false;
  const lanes = profile.team.map((i) => profile.members[ids[i]].lane);
  if (recipe) profile.comboId = recipe.id;
  else if (team.some((i) => !profile.team.includes(i))) profile.comboId = null;
  profile.team = [...team];
  team.forEach((i, j) => (profile.members[ids[i]].lane = lanes[j]));
  persist(profile);
  return true;
}
export function deployTeam(profile, team) {
  return fieldTeam(profile, team);
}
// Previewing locked partners is safe. Keep each partner already in the squad
// and leave the first free slot in place as the third fighter for a duo.
export function comboTeam({ team }, { members }) {
  const missing = members.filter((i) => !team.includes(i));
  const spare =
    members.length === 2 ? team.find((i) => !members.includes(i)) : null;
  return team.map((i) =>
    members.includes(i) || i === spare ? i : missing.shift(),
  );
}
export function equipCombo(profile, id) {
  const recipe = combos.find((c) => c.id === id);
  return recipe
    ? fieldTeam(profile, comboTeam(profile, recipe), recipe)
    : false;
}
export function substitute(profile, outgoing, incoming) {
  if (!profile.team.includes(outgoing) || profile.team.includes(incoming))
    return false;
  return deployTeam(
    profile,
    profile.team.map((i) => (i === outgoing ? incoming : i)),
  );
}
// Lineups, combos, positions, orders and equipment belong to each plan.
// Experience and earned cosmetics follow the fighter across all three.
// Only squad configuration goes on the undo stack. Experience, inventory,
// rewards and unlocks always remain on the profile, outside these snapshots.
export function rememberPlans(profile) {
  const plans = profile.plans.slice();
  plans[profile.active] = snapshot(profile);
  return { active: profile.active, plans };
}
export function undoPlans(profile, saved) {
  const plans = saved.plans.map((plan) => cleanPlan(plan, profile));
  if (!plans[saved.active]) return false;
  profile.active = saved.active;
  profile.plans = plans;
  applyPlan(profile, plans[profile.active]);
  persist(profile);
  return true;
}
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
    other = profile.team
      .map((kind) => profile.members[ids[kind]])
      .find((m) => m.lane === lane);
  if (!profile.team.includes(i) || !member || !other) return false;
  other.lane = member.lane;
  member.lane = lane;
  persist(profile);
  return true;
}
export function setOrder(profile, i, order) {
  const member = profile.members[ids[i]];
  if (!available(profile, i) || !member || !orders.includes(order))
    return false;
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
    hired: contracts
      .filter(
        (c) =>
          valid && Array.isArray(data.hired) && data.hired.includes(c.kind),
      )
      .map((c) => c.kind),
    members: Object.fromEntries(
      ids.map((id, i) => [
        id,
        cleanMember(valid ? data.members?.[id] : null, i < 3 ? credit : 0),
      ]),
    ),
    // Each bit records a boss victory on Normal (1) or Hard (2).
    crests: regions.map((_, i) =>
      valid && [1, 2, 3].includes(data.crests?.[i]) ? data.crests[i] : 0,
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
    valid ? cleanPlan(data.plans?.[i], profile) : null,
  );
  // The current member equipment is authoritative for legacy v1.0 saves.
  const saved = ids.map((id) => (valid ? data.members?.[id] : null));
  const current = cleanPlan(
    { team: valid ? data.team : null, comboId: data?.comboId, items: saved },
    profile,
  );
  applyPlan(profile, current);
  profile.plans[profile.active] = current;
  if (!valid) persist(profile);
  return profile;
}
export function persist(profile) {
  try {
    const { version, members, hardStars, wins, dry, active, plans, team } =
      profile;
    plans[active] = snapshot(profile);
    localStorage.setItem(
      profileKey,
      JSON.stringify({
        version,
        members,
        hardStars,
        hired: profile.hired,
        crests: profile.crests,
        wins,
        dry,
        active,
        plans,
        team,
        comboId: plans[active].comboId,
      }),
    );
    profile.stored = true;
  } catch {
    profile.stored = false;
  }
  return profile.stored;
}
export function loadouts(profile) {
  return profile.team.map((kind) => memberLoadout(profile, kind));
}
// A trial borrows the centre lane. No changes to orders, saved lineups or gear.
export function trialLoadouts(profile, kind) {
  const team = loadouts(profile);
  if (!forKind(kind) || profile.team.includes(kind)) return team;
  return team.map((b) =>
    b.lane === 1 ? { ...memberLoadout(profile, kind), lane: 1 } : b,
  );
}
export function memberLoadout(profile, kind) {
  const member = profile.members[ids[kind]];
  return {
    kind,
    lane: member.lane,
    order: member.order,
    level: levelOf(member.xp),
    ...Object.fromEntries(Object.keys(slots).map((s) => [s, member[s]])),
  };
}
export function equipItem(profile, i, slot, n) {
  const member = profile.members[ids[i]];
  if (
    !available(profile, i) ||
    !member ||
    !Object.hasOwn(slots, slot) ||
    !unlocked(member, slot, n)
  )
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
    waves = won ? (game.waves ?? 3) : game.wave - 1;
  const contract = forKind(game.recruit);
  const recruited = !!(
    won &&
    contract &&
    contract.site === game.mission &&
    (!isBossTrial(contract) ||
      (game.waves === 2 &&
        game.wave === 2 &&
        canPlay(contract, profile, []))) &&
    game.heroes.some((h) => h.kind === contract.kind) &&
    !profile.hired.includes(contract.kind)
  );
  if (recruited) profile.hired.push(contract.kind);
  // A result always belongs to the people in the actual battle snapshot.
  const members = game.heroes.map((hero) => {
    const kind = hero.kind ?? hero.i;
    const member = profile.members[ids[kind]],
      before = levelOf(member.xp);
    const specialty = !!hero.specialty;
    const gained =
      (waves * 20 + (won ? 40 : 0) + (specialty ? 10 : 0)) *
      (game.hard ? 1.5 : 1);
    const old = member.xp;
    member.xp = Math.min(thresholds.at(-1), member.xp + gained);
    return {
      kind,
      gained: member.xp - old,
      specialty,
      before,
      ...progress(member),
    };
  });
  let loot = null,
    crest = false;
  if (won) {
    const boss = bossAt(game.mission);
    if (
      game.recruit == null &&
      boss &&
      game.foes?.some((f) => f.role === boss && f.hp === 0)
    ) {
      const i = regionOf(game.mission),
        bit = game.hard ? 2 : 1;
      crest = !hasCrest(profile, i, game.hard);
      profile.crests[i] |= bit;
    }
    if (game.hard && !contract)
      profile.hardStars[game.mission] = Math.max(
        score(game),
        profile.hardStars[game.mission],
      );
    profile.wins++;
    profile.dry++;
    // A first clear and every Hard win guarantee a new finish while any remain.
    const pool = members.flatMap(({ kind: i }) =>
      [1, 2]
        .filter((index) => !unlocked(profile.members[ids[i]], "finish", index))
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
  const report = { members, loot, waves, won, recruited, crest };
  victories.set(game, report);
  persist(profile);
  return report;
}

export const hasCrest = (profile, i, hard) =>
  !!(profile.crests[i] & (hard ? 2 : 1));
