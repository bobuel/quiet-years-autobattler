import test from "node:test";
import assert from "node:assert/strict";
import { Battle, roster } from "../battle.mjs";
import { save, route, records, regions } from "../campaign.mjs";
import { contracts, atSite, canPlay, nextRecruit } from "../contracts.mjs";
import {
  restore,
  profileKey,
  award,
  trialLoadouts,
  available,
  ids,
  deployTeam,
  loadouts,
  setLane,
  substitute,
  switchPlan,
  equipItem,
} from "../progress.mjs";

function setup(t, data, stars = Array(route.length).fill(0)) {
  const prev = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const store = new Map(data ? [[profileKey, JSON.stringify(data)]] : []);
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
    },
  });
  t.after(() =>
    prev
      ? Object.defineProperty(globalThis, "localStorage", prev)
      : delete globalThis.localStorage,
  );
  return restore(stars);
}
function trial(profile, c, hard = false) {
  return new Battle(
    undefined,
    c.site,
    trialLoadouts(profile, c.kind),
    hard,
    c.kind,
  );
}
test("Each original campaign location offers exactly one new recruit for a win on either difficulty", (t) => {
  const stars = Array(route.length).fill(0),
    p = setup(t);
  assert.deepEqual(
    contracts.map((c) => c.site),
    route.slice(0, 6),
  );
  for (const region of regions.slice(0, 3))
    assert.equal(
      contracts.filter((c) => region.sites.includes(c.site)).length,
      2,
    );
  for (const { kind, site } of contracts) {
    assert.equal(ids[kind], roster[kind].name.toLowerCase());
    assert.equal(canPlay(atSite(site), p, stars), false);
    stars[site] = 1;
    assert.equal(nextRecruit(site, p, stars).kind, kind);
    assert.equal(canPlay(atSite(site), p, stars), true);
    stars[site] = 0;
    p.hardStars[site] = 2;
    assert.equal(canPlay(atSite(site), p, stars), true);
    assert.equal(available(p, kind), false);
    assert.equal(substitute(p, 1, kind), false);
    assert.equal(equipItem(p, kind, "weapon", 1), false);
  }
});
test("The guest replaces the centre fighter for two waves without changing any saved orders, items or lanes", (t) => {
  const p = setup(t);
  deployTeam(p, [5, 1, 3]);
  setLane(p, 5, 1);
  equipItem(p, 5, "weapon", 1);
  const saved = loadouts(p),
    c = contracts[2],
    g = trial(p, c);
  assert.deepEqual(
    g.heroes.map((h) => h.kind),
    [8, 1, 3],
  );
  assert.equal(g.heroes[0].lane, 1);
  assert.equal(g.waves, 2);
  assert.deepEqual(loadouts(p), saved);
  g.mode = "lost";
  g.wave = 2;
  assert.equal(award(p, g).recruited, false);
  assert.equal(available(p, 8), false);
  assert.deepEqual(loadouts(restore([])), saved);
  assert.equal(p.members.rei.xp, 0);
});
test("A victory recruits the guest once across plans and replays without granting campaign stars", (t) => {
  const p = setup(t);
  const stars = Array(route.length).fill(0);
  for (const c of contracts) {
    for (const hard of [true, false]) {
      const g = trial(p, c, hard);
      g.mode = "won";
      g.wave = 2;
      const report = award(p, g, () => 0);
      assert.equal(report.waves, 2);
      assert.equal(report.recruited, hard);
      assert.equal(award(p, g), report);
      assert.ok(available(p, c.kind));
      assert.ok(canPlay(c, p, stars));
      save(stars, g);
    }
  }
  assert.deepEqual(records(), stars);
  assert.deepEqual(p.hardStars, stars);
  const q = restore([]);
  assert.equal(q.hired.length, 6);
  switchPlan(q, 1);
  assert.ok(deployTeam(q, [9, 8, 7]));
  assert.ok(equipItem(q, 9, "weapon", 1));
  assert.deepEqual(trialLoadouts(q, 7), loadouts(q));
  switchPlan(q, 0);
  assert.deepEqual(q.team, [0, 1, 2]);
  assert.ok(available(q, 9));
  const saved = restore([]);
  switchPlan(saved, 1);
  assert.deepEqual(saved.team, [9, 8, 7]);
  assert.equal(saved.members.vince.weapon, 1);
});
test("Previous six-person plans, XP and stars survive. Locked guests cannot leak in through invalid lineups", (t) => {
  const members = {
    malik: { xp: 400, weapon: 1, lane: 2 },
    priya: { xp: 204, lane: 1 },
    rei: { lane: 0, xp: 105 },
  };
  const plan = {
    team: [5, 3, 1],
    items: [
      {},
      { lane: 1 },
      {},
      { lane: 0, gear: 2, order: "heavy" },
      {},
      { lane: 2, mod: 1 },
    ],
  };
  const p = setup(t, {
    version: 1,
    team: [3, 4, 5],
    members,
    plans: [null, plan, { ...plan, team: [6, 8, 10] }],
    hardStars: [0, 0, 3],
    hired: [66, -2, null, 7, 7],
  });
  assert.deepEqual(p.team, [3, 4, 5]);
  assert.equal(p.members.malik.xp, 400);
  assert.ok(canPlay(atSite(2), p, []));
  assert.deepEqual(p.hired, [7]);
  switchPlan(p, 1);
  assert.deepEqual(p.team, [5, 3, 1]);
  assert.equal(loadouts(p)[1].order, "heavy");
  assert.equal(loadouts(p)[1].gear, 2);
  assert.equal(loadouts(p)[0].mod, 1);
  switchPlan(p, 2);
  assert.deepEqual(p.team, [0, 1, 2]);
});

test("New regions keep all trials accessible without attaching another to the wrong site", (t) => {
  const stars = Array(route.length).fill(0),
    p = setup(t);
  for (const site of route.slice(6)) {
    assert.equal(atSite(site), undefined);
    assert.equal(nextRecruit(site, p, stars), contracts[0]);
  }
  stars[5] = 1;
  assert.equal(nextRecruit(11, p, stars), atSite(5));
});
