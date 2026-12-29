import test from "node:test";
import assert from "node:assert/strict";
import { Battle } from "../battle.mjs";
import {
  ids,
  restore,
  profileKey,
  equipItem,
  loadouts,
  memberLoadout,
  switchPlan,
  setLane,
  setOrder,
  deployTeam,
  substitute,
  award,
} from "../progress.mjs";

function fixture(t, data) {
  const prev = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const store = new Map([[profileKey, JSON.stringify(data)]]);
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: (k) => store.get(k), setItem: (k, v) => store.set(k, v) },
  });
  t.after(() =>
    prev
      ? Object.defineProperty(globalThis, "localStorage", prev)
      : delete globalThis.localStorage,
  );
  return restore([3, 2, 1]);
}
test("The v1.1 team and all saved plans migrate, leaving new mercenaries ready at level one", (t) => {
  const old = [
    { lane: 1, weapon: 1 },
    { lane: 0, order: "medic" },
    { lane: 2, gear: 2 },
  ];
  let p = fixture(t, {
    version: 1,
    members: { arthur: { xp: 420 }, rosie: { xp: 200 }, nathan: { xp: 300 } },
    active: 0,
    plans: [null, old, null],
  });
  assert.deepEqual(p.team, [0, 1, 2]);
  assert.equal(ids.length, 18);
  assert.equal(memberLoadout(p, 4).level, 1);
  switchPlan(p, 1);
  assert.deepEqual(
    loadouts(p).map((k) => k.lane),
    [1, 0, 2],
  );
  assert.deepEqual(
    loadouts(p).map((k) => k.order),
    ["auto", "medic", "auto"],
  );
  assert.equal(memberLoadout(p, 2).gear, 2);
  assert.equal(memberLoadout(p, 0).weapon, 1);
  assert.ok(substitute(p, 1, 5));
  p = restore([]);
  assert.deepEqual(p.team, [0, 5, 2]);
  assert.equal(memberLoadout(p, 5).lane, 0);
  assert.equal(p.active, 1);
  switchPlan(p, 0);
  assert.deepEqual(p.team, [0, 1, 2]);
  assert.equal(memberLoadout(p, 0).weapon, 0);
  assert.equal(p.members.rosie.xp, 200);
});
test("All 20 teams support substitutions with no duplicate deployment and no lane collisions", (t) => {
  let p = fixture(t);
  let count = 0;
  for (let i = 0; i < 4; i++)
    for (let j = i + 1; j < 5; j++)
      for (let k = j + 1; k < 6; k++) {
        const team = [i, j, k];
        assert.ok(deployTeam(p, team));
        count++;
        assert.ok(setLane(p, k, 0));
        assert.deepEqual(
          loadouts(p).map((b) => b.kind),
          team,
        );
        assert.deepEqual(
          loadouts(p)
            .map((b) => b.lane)
            .sort(),
          [0, 1, 2],
        );
        p = restore([]);
        assert.equal(loadouts(p)[2].lane, 0);
      }
  assert.equal(count, 20);
  assert.ok(!substitute(p, 3, 4));
  assert.ok(!deployTeam(p, [3, 3, 5]));
  assert.ok(!substitute(p, 4, -1));
  assert.ok(!setLane(p, 0, 1));
  assert.deepEqual(p.team, [3, 4, 5]);
});
test("Training and cosmetics follow the three deployed people even after a plan change", (t) => {
  const p = fixture(t, { version: 1 });
  switchPlan(p, 2);
  deployTeam(p, [5, 3, 4]);
  setOrder(p, 3, "heavy");
  equipItem(p, 3, "weapon", 1);
  const game = new Battle(undefined, 0, loadouts(p));
  game.mode = "won";
  game.wave = 3;
  game.heroes[0].specialty = true;
  switchPlan(p, 0);
  const report = award(p, game, () => 0);
  assert.deepEqual(
    report.members.map((m) => m.kind),
    [5, 3, 4],
  );
  assert.equal(report.loot.i, 5);
  assert.deepEqual(
    ids.map((id) => p.members[id].xp),
    [0, 0, 0, 100, 100, 110, ...Array(ids.length - 6).fill(0)],
  );
  assert.equal(memberLoadout(p, 3).weapon, 0);
  switchPlan(p, 2);
  assert.equal(memberLoadout(p, 3).weapon, 1);
  assert.ok(substitute(p, 3, 0));
  assert.ok(substitute(p, 0, 3));
  assert.equal(memberLoadout(p, 3).order, "heavy");
  assert.deepEqual(p.members.rei.rare, [1]);
  assert.deepEqual(
    loadouts(restore([])).map((b) => b.kind),
    [5, 3, 4],
  );
});
test("An invalid lineup falls back to the original team without erasing the recruits' earned gear", (t) => {
  const p = fixture(t, {
    version: 1,
    team: [5, 5, 55],
    members: { malik: { xp: 230, mod: 1 } },
  });
  assert.deepEqual(p.team, [0, 1, 2]);
  assert.equal(memberLoadout(p, 3).mod, 1);
});
