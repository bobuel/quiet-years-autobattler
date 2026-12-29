import test from "node:test";
import assert from "node:assert/strict";
import {
  regions,
  regionOf,
  bossAt,
  route,
  missions,
  nextSite,
  regionStatus,
  records,
  save,
} from "../campaign.mjs";
import {
  loadouts,
  restore,
  award,
  hasCrest,
  profileKey,
  equipItem,
  setOrder,
  setLane,
  switchPlan,
  persist,
} from "../progress.mjs";
import { Battle } from "../battle.mjs";
function fixture(t, raw) {
  const old = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const db = new Map([
    [profileKey, JSON.stringify(raw)],
    ["the-quiet-years.mission-stars.v1", "[3,2,3,1,2]"],
  ]);
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: (k) => db.get(k), setItem: (k, v) => db.set(k, v) },
  });
  t.after(() =>
    old
      ? Object.defineProperty(globalThis, "localStorage", old)
      : delete globalThis.localStorage,
  );
  return restore(records());
}
test("Regional route includes every location once while preserving the v1.0 record order", (t) => {
  const profile = fixture(t, {
    version: 1,
    hardStars: [2, 1, 3, 2, 3],
    members: { rosie: { mod: 1, xp: 200 } },
  });
  assert.deepEqual(route, [0, 1, 2, 5, 3, 4, 6, 7, 8, 9, 10, 11]);
  assert.equal(new Set(route).size, missions.length);
  assert.equal(nextSite(2), 5);
  assert.equal(nextSite(5), 3);
  assert.equal(nextSite(4), 6);
  assert.equal(nextSite(11), undefined);
  assert.equal(regionOf(5), 1);
  assert.deepEqual(records(), [3, 2, 3, 1, 2, 0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(profile.hardStars, [2, 1, 3, 2, 3, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(profile.members.rosie.mod, 1);
  assert.deepEqual(
    loadouts(profile).map((m) => m.lane),
    [0, 1, 2],
  );
  const scores = records(),
    g = new Battle();
  g.mission = 5;
  g.mode = "won";
  g.stats.heads = 4;
  save(scores, g);
  assert.deepEqual(regionStatus(regions[1], records()), {
    total: 6,
    wins: 2,
    title: "Mastered",
  });
  assert.equal(
    regionStatus(regions[1], profile.hardStars).title,
    "In progress",
  );
  assert.equal(regionStatus(regions[2], records()).title, "Secured");
});
test("A new plan copies the squad, then saves positions, priorities and gear independently", (t) => {
  let p = fixture(t);
  setLane(p, 0, 1);
  setOrder(p, 2, "assist");
  equipItem(p, 1, "weapon", 1);
  const a = loadouts(p);
  assert.deepEqual(
    a.map((h) => h.lane),
    [1, 0, 2],
  );
  assert.equal(switchPlan(p, 1), true);
  assert.deepEqual(loadouts(p), a);
  setLane(p, 0, 2);
  setOrder(p, 2, "medic");
  equipItem(p, 1, "weapon", 0);
  p.members.rosie.xp = 300;
  p.members.arthur.rare = [2];
  persist(p);
  p = restore(records());
  assert.equal(p.active, 1);
  assert.deepEqual(
    loadouts(p).map((h) => h.lane),
    [2, 0, 1],
  );
  assert.equal(loadouts(p)[2].order, "medic");
  assert.equal(loadouts(p)[1].weapon, 0);
  switchPlan(p, 0);
  assert.equal(p.members.rosie.xp, 300);
  assert.deepEqual(p.members.arthur.rare, [2]);
  assert.equal(loadouts(p)[2].order, "assist");
  assert.equal(loadouts(p)[1].weapon, 1);
  assert.equal(switchPlan(p, 3), false);
  assert.equal(setOrder(p, 0, "bad"), false);
  assert.equal(setLane(p, 2, -1), false);
});
test("Broken plans cannot duplicate lanes, grant XP or unlock gear", (t) => {
  const p = fixture(t, {
    version: 1,
    active: -1,
    members: { rosie: { lane: 0 } },
    plans: [
      null,
      [{ lane: 0, order: "bad", perk: 1, xp: 999 }, { lane: 0 }, { lane: 0 }],
    ],
  });
  switchPlan(p, 1);
  assert.deepEqual(
    loadouts(p).map((m) => m.lane),
    [0, 1, 2],
  );
  assert.equal(p.members.arthur.xp, 0);
  assert.equal(p.members.arthur.perk, 0);
  assert.equal(p.members.arthur.order, "auto");
});

test("Crests require actual boss victories and survive reload independently of legacy stars", (t) => {
  const p = fixture(t, {
    version: 1,
    hardStars: Array(6).fill(3),
    crests: [-1, 4, true, 0, null, 99],
  });
  assert.deepEqual(p.crests, Array(6).fill(0));
  for (const [index, region] of regions.entries()) {
    const [first, finale] = region.sites;
    assert.equal(bossAt(first), null);
    assert.equal(bossAt(finale), region.boss);
    const battle = (hard = false) => {
      const game = new Battle(undefined, finale, loadouts(p), hard);
      game.wave = 3;
      game.deploy();
      game.foes.forEach((f) => (f.hp = 0));
      game.mode = "won";
      return game;
    };
    const loss = battle();
    loss.mode = "lost";
    const trial = battle();
    trial.recruit = 7;
    const legacy = battle();
    legacy.foes[2].role = "Warden";
    for (const game of [loss, trial, legacy])
      assert.equal(award(p, game).crest, false);
    assert.equal(hasCrest(p, index, false), false);
    const victory = battle();
    assert.equal(award(p, victory).crest, true);
    assert.equal(award(p, victory).crest, true);
    assert.equal(award(p, battle()).crest, false);
    assert.equal(hasCrest(restore(records()), index, false), true);
    assert.equal(hasCrest(p, index, true), false);
    assert.equal(award(p, battle(true)).crest, true);
  }
  assert.deepEqual(restore(records()).crests, [3, 3, 3, 3, 3, 3]);
  for (const key of ["boss", "faction", "specialist", "emblem"])
    assert.equal(new Set(regions.map((r) => r[key])).size, regions.length);
});
