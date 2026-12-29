import test from "node:test";
import assert from "node:assert/strict";
import {
  equipCombo,
  equipItem,
  restore,
  setLane,
  setOrder,
  substitute,
  switchPlan,
  rememberPlans,
  undoPlans,
  profileKey,
} from "../progress.mjs";
import { resolveCombo } from "../combos.mjs";

function saveFixture(t, storage = true) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  let raw = JSON.stringify({
    version: 1,
    team: [6, 7, 8],
    hired: [6, 7, 8, 15],
    members: { wren: { xp: 880, weapon: 1, rare: [2] } },
    crests: [0, 0, 0, 1, 0, 0],
  });
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key) => (key === profileKey ? raw : null),
      setItem(key, value) {
        if (!storage) throw new Error("quota");
        assert.equal(key, profileKey);
        raw = value;
      },
    },
  });
  t.after(() =>
    previous
      ? Object.defineProperty(globalThis, "localStorage", previous)
      : delete globalThis.localStorage,
  );
  return restore([]);
}

test("Undo restores lineup, equipment, lanes and combo choices across plans and reload", (t) => {
  const p = saveFixture(t);
  assert(equipCombo(p, "thunderbirds"));
  assert(setLane(p, 6, 2));
  assert(setOrder(p, 7, "assist"));
  const alpha = rememberPlans(p);
  assert(switchPlan(p, 1));
  assert(substitute(p, 6, 15));
  assert.equal(resolveCombo(p.team, p.comboId).name, "Twin Fangs");
  assert.equal(p.members.stag.lane, 2);
  const bravo = rememberPlans(p);
  assert(equipItem(p, 6, "weapon", 0));
  assert(equipCombo(p, "skyfall"));
  assert(undoPlans(p, bravo));
  assert.equal(p.active, 1);
  assert.deepEqual(p.team, [15, 7, 8]);
  assert.equal(p.members.wren.weapon, 1);
  assert(undoPlans(p, alpha));
  const reloaded = restore([]);
  assert.equal(reloaded.active, 0);
  assert.deepEqual(reloaded.team, [6, 7, 8]);
  assert.equal(reloaded.comboId, "thunderbirds");
  assert.equal(reloaded.members.wren.lane, 2);
  assert.equal(reloaded.members.silas.order, "assist");
  assert.equal(reloaded.plans[1], null);
});

test("Undo only restores plan data, including when storage is unavailable", (t) => {
  const p = saveFixture(t, false);
  const before = rememberPlans(p);
  assert(substitute(p, 6, 15));
  assert.equal(p.stored, false);
  p.members.wren.xp += 25;
  p.members.wren.rare.push(1);
  p.hired.push(17);
  p.crests[5] = 3;
  p.hardStars[11] = 3;
  assert(undoPlans(p, before));
  assert.deepEqual(p.team, [6, 7, 8]);
  assert.equal(p.members.wren.xp, 905);
  assert.deepEqual(p.members.wren.rare, [2, 1]);
  assert.equal(p.members.wren.weapon, 1);
  assert(p.hired.includes(17));
  assert.equal(p.crests[5], 3);
  assert.equal(p.hardStars[11], 3);
  assert.equal(p.stored, false);
});
