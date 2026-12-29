import test from "node:test";
import assert from "node:assert/strict";
import { combos, resolveCombo } from "../combos.mjs";
import {
  comboTeam,
  deployTeam,
  equipCombo,
  equipItem,
  ids,
  loadouts,
  profileKey,
  restore,
  setLane,
  setOrder,
  substitute,
  switchPlan,
  trialLoadouts,
} from "../progress.mjs";

function fixture(t, save) {
  const old = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const writes = [];
  let raw = JSON.stringify(save);
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key) => (key === profileKey ? raw : null),
      setItem(key, value) {
        assert.equal(key, profileKey);
        raw = value;
        writes.push(JSON.parse(value));
      },
    },
  });
  t.after(() =>
    old
      ? Object.defineProperty(globalThis, "localStorage", old)
      : delete globalThis.localStorage,
  );
  return { p: restore([]), writes };
}
const lanes = (p) => loadouts(p).map((b) => b.lane);

test("Every combo fields the previewed team in one save, preserving slots, lanes and equipment", (t) => {
  const { p, writes } = fixture(t, {
    version: 1,
    hired: ids.slice(6).map((_, i) => i + 6),
  });
  setLane(p, 0, 2);
  setOrder(p, 4, "heavy");
  equipItem(p, 4, "weapon", 1);
  for (const recipe of combos) {
    const original = [...p.team];
    const team = comboTeam(p, recipe);
    const before = writes.length;
    assert.ok(equipCombo(p, recipe.id));
    assert.equal(writes.length, before + 1);
    assert.deepEqual(writes.at(-1).team, team);
    assert.equal(writes.at(-1).comboId, recipe.id);
    assert.deepEqual(p.team, team);
    assert.deepEqual(lanes(p), [2, 1, 0]);
    for (const i of recipe.members) {
      assert.ok(team.includes(i));
      if (original.includes(i))
        assert.equal(team.indexOf(i), original.indexOf(i));
    }
    if (recipe.members.length === 2) {
      const spare = original.findIndex((i) => !recipe.members.includes(i));
      assert.equal(team[spare], original[spare]);
    }
    assert.equal(p.members.priya.order, "heavy");
    assert.equal(p.members.priya.weapon, 1);
    assert.equal(restore([]).comboId, recipe.id);
  }
});

test("Duo overrides survive reorders and lane changes until a different fighter joins", (t) => {
  const { p } = fixture(t);
  assert.equal(p.comboId, null);
  assert.ok(equipCombo(p, "lifeline"));
  assert.equal(resolveCombo(p.team, p.comboId).id, "lifeline");
  setLane(p, 2, 0);
  deployTeam(p, [2, 0, 1]);
  assert.equal(restore([]).comboId, "lifeline");
  substitute(p, 2, 4);
  assert.equal(p.comboId, null);
  substitute(p, 4, 2);
  assert.equal(restore([]).comboId, null);
  assert.equal(resolveCombo(p.team, p.comboId).id, "hold-the-line");
});

test("Alpha, Bravo and Charlie save separate lineups and combo choices", (t) => {
  const { p } = fixture(t);
  equipCombo(p, "lifeline");
  switchPlan(p, 1);
  equipCombo(p, "skyfall");
  switchPlan(p, 2);
  equipCombo(p, "carpet-bomb");
  const again = restore([]);
  assert.equal(again.active, 2);
  assert.equal(again.comboId, "carpet-bomb");
  assert.deepEqual(again.team, [3, 4, 5]);
  switchPlan(again, 0);
  assert.equal(again.comboId, "lifeline");
  assert.deepEqual(again.team, [0, 1, 2]);
  switchPlan(again, 1);
  assert.equal(again.comboId, "skyfall");
  assert.deepEqual(again.team, [3, 4, 5]);
});

test("Locked previews and guest appearances never change the saved combo or deploy locked fighters", (t) => {
  const { p, writes } = fixture(t);
  equipCombo(p, "lifeline");
  const before = structuredClone(p);
  const count = writes.length;
  const locked = combos.find((recipe) => recipe.id === "second-wind");
  assert.deepEqual(comboTeam(p, locked), [0, 1, 16]);
  assert.equal(equipCombo(p, locked.id), false);
  assert.equal(equipCombo(p, "missing"), false);
  assert.equal(deployTeam(p, [0, 1, 16]), false);
  const trial = trialLoadouts(p, 13).map((b) => b.kind);
  assert.deepEqual(trial, [0, 13, 2]);
  assert.equal(resolveCombo(trial, p.comboId).id, "breakwater");
  assert.deepEqual(p, before);
  assert.equal(writes.length, count);
});

test("Legacy and incompatible saved choices return to automatic selection without losing plans", (t) => {
  const { p } = fixture(t, {
    version: 1,
    team: [0, 1, 2],
    members: { arthur: { xp: 550 } },
    plans: [
      null,
      { items: Array(12).fill({}), team: [3, 4, 5], comboId: "lifeline" },
      { items: Array(18).fill({}), team: [0, 1, 2], comboId: "obsolete" },
    ],
  });
  assert.equal(p.comboId, null);
  switchPlan(p, 1);
  assert.equal(p.comboId, null);
  assert.deepEqual(p.team, [3, 4, 5]);
  switchPlan(p, 2);
  assert.equal(p.comboId, null);
  assert.equal(p.members.arthur.xp, 550);
});
