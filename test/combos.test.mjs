import test from "node:test";
import assert from "node:assert/strict";
import { Battle, roster, step } from "../battle.mjs";
import { combos, matches, resolveCombo } from "../combos.mjs";
import { equip, offer } from "../campaign.mjs";

const teamFor = ({ members }) =>
  members.length === 3
    ? [...members]
    : [...members, [0, 1, 2].find((k) => !members.includes(k))];

test("Every fighter has two duos and one trio, regardless of deployment order", () => {
  assert.equal(combos.length, 24);
  assert.equal(new Set(combos.map((c) => c.id)).size, combos.length);
  for (const { members, id } of combos) {
    assert.equal(new Set(members).size, members.length);
    assert.ok(members.every((k) => roster[k]));
    assert.equal(resolveCombo([...members].reverse(), id).id, id);
  }
  for (const kind of roster.keys()) {
    assert.deepEqual(
      combos
        .filter((c) => c.members.includes(kind))
        .map((c) => c.members.length),
      [3, 2, 2],
    );
  }
  assert.deepEqual(
    matches([2, 1, 0]).map((c) => c.id),
    ["hold-the-line", "lifeline"],
  );
  assert.equal(resolveCombo([1, 0, 2], "lifeline").id, "lifeline");
  assert.equal(resolveCombo([1, 0, 2], "skyfall").id, "hold-the-line");
  assert.equal(resolveCombo([0, 2, 4], "skyfall"), null);
});

// Freeze all ordinary attacks. Combatants can still take damage, lose an
// ally, pin foes, acquire a new target, make a manual handoff and end a wave.
function range(id, site = 0) {
  const recipe = combos.find((c) => c.id === id);
  const events = [];
  const g = new Battle(
    (name, v) => events.push({ name, v }),
    site,
    teamFor(recipe)
      .reverse()
      .map((kind) => ({ kind })),
    false,
    null,
    id,
  );
  for (const a of g.all) a.skill = a.cd = a.droneWait = 120;
  g.start();
  g.select(g.heroes[0]);
  g.target(g.foes[0]);
  const tick = (n) => {
    for (let i = 0; i < n; i++) g.tick();
  };
  return {
    g,
    tick,
    log: (type) => events.filter((e) => e.name === type).map((e) => e.v),
  };
}

test("Only participating damage starts the meter, including a hacker's redirected shots", () => {
  const none = new Battle(undefined, 0, [
    { kind: 0 },
    { kind: 2 },
    { kind: 4 },
  ]);
  none.start();
  none.specialHit(none.heroes[0], none.foes[0], 30);
  assert.equal(none.combo, null);
  assert.equal(none.comboCharge, 0);
  assert.equal(none.useCombo(), false);

  const { g, tick } = range("ghost-blade");
  const [other, , echo] = g.heroes;
  g.specialHit(other, g.foes[0], 30);
  tick(120);
  assert.equal(g.comboCharge, 0);
  assert.equal(g.useCombo(), false);
  g.impact({ target: g.foes[0], source: g.foes[1], hacker: echo, damage: 20 });
  assert.equal(g.comboCharge, 0.02);
  g.specialHit(echo, g.foes[1], 30);
  assert.equal(g.comboCharge, 0.05);
  tick(60);
  const charge = g.comboCharge;
  assert.ok(charge > 0.05 && charge < 1);
  g.select(echo);
  assert.equal(g.comboCharge, charge);
  tick(600);
  assert.equal(g.comboReady, true);
  assert.equal(g.stats.combos, 0);
});

test("All 24 attacks respect the lock and land at 0.6s after switching without spending personal resources", () => {
  for (const c of combos) {
    const { g, tick, log } = range(c.id);
    const ammo = g.heroes.map((h) => h.ammo);
    for (const h of g.heroes) h.rollCD = 2;
    g.comboCharge = 1;
    assert.equal(g.useCombo(), true, c.id);
    assert.equal(g.comboReady, false);
    assert.equal(g.useCombo(), false);
    const [cast] = log("combo");
    assert.equal(cast.recipe, c);
    assert.deepEqual(
      cast.members.map((h) => h.kind),
      c.members,
      c.id,
    );
    assert.deepEqual(
      cast.targets.map((f) => f.i),
      g.foes.slice(0, c.count).map((f) => f.i),
    );
    g.select(g.heroes[1]);
    g.target(g.foes[3]);
    tick(35);
    assert.equal(log("impact").length, 0, c.id);
    tick(1);
    assert.equal(cast.duration, 36 * step);
    assert.equal(log("comboHit").length, 1);
    assert.equal(log("comboHit")[0], cast);
    assert.equal(log("impact").length, c.count, c.id);
    for (const [i, f] of g.foes.entries()) {
      const expected =
        i >= c.count ? 0 : i === 0 ? c.damage : (c.splash ?? c.damage);
      assert.equal(f.max - f.hp, expected, c.id);
      assert.equal(!!f.pinned, i < (c.pin ?? 0), c.id);
      if (c.delay) {
        const extra = i < c.count ? c.delay : 0;
        assert.ok(Math.abs(f.cd - (119.4 + extra)) < 1e-7, c.id);
      }
    }
    assert.equal(g.abilities.length, 0);
    assert.equal(g.stats.combos, 1);
    assert.equal(g.shield, c.shield ?? 0, c.id);
    assert.equal(g.stats.shots + g.stats.hits + g.stats.heads, 0);
    assert.equal(log("ability").length, 0);
    assert.deepEqual(
      g.heroes.map((h) => h.ammo),
      ammo,
    );
    for (const h of g.heroes) {
      assert.ok(Math.abs(h.skill - (119.4 - (c.charge ?? 0))) < 1e-7, c.id);
      assert.ok(Math.abs(h.rollCD - (c.roll ? 0 : 1.4)) < 1e-7, c.id);
    }
    tick(60);
    assert.equal(log("comboHit").length, 1);
    assert.equal(g.comboCharge, 0);
  }
});

test("Hold the Line heals without overheal and restores only intact cover", () => {
  const { g, tick } = range("hold-the-line");
  g.walls[0].hp = 0;
  g.walls[1].hp = 40;
  g.walls[2].hp = 99;
  g.heroes[0].hp -= 32;
  g.heroes[1].hp--;
  g.comboCharge = 1;
  g.useCombo();
  tick(36);
  assert.deepEqual(
    g.walls.map((w) => w.hp),
    [0, 55, 100, 100, 100],
  );
  assert.deepEqual(
    g.heroes.map((h) => h.max - h.hp),
    [16, 0, 0],
  );
  assert.deepEqual(
    g.foes.map((f) => f.max - f.hp),
    [25, 25, 25, 25],
  );
});

test("Drain uses damage actually dealt and never revives a fallen teammate", () => {
  const { g, tick, log } = range("second-wind");
  const [other, oracle, rosie] = g.heroes;
  g.select(oracle);
  g.target(g.foes[0]);
  other.hp = 0;
  oracle.hp = 21;
  rosie.hp = 70;
  g.foes[0].hp = 6;
  g.comboCharge = 1;
  assert.ok(g.useCombo());
  tick(36);
  assert.equal(oracle.hp, 21 + 6 + 42);
  assert.equal(other.hp, 0);
  assert.equal(rosie.hp, 70);
  assert.equal(log("comboHit")[0].healer, oracle);
});

test("A partner down locks the attack and cancels a wind-up without granting its guard", () => {
  for (const before of [true, false]) {
    const { g, tick, log } = range("breakwater");
    g.comboCharge = 1;
    if (before) g.comboMembers[0].hp = 0;
    assert.equal(g.useCombo(), !before);
    g.comboMembers[0].hp = 0;
    assert.equal(g.comboReady, false);
    tick(36);
    assert.equal(log("impact").length, 0);
    assert.equal(g.shield, 0);
    assert.equal(log("comboHit").length, before ? 0 : 1);
    if (!before) assert.deepEqual(log("comboHit")[0].targets, []);
  }
});

test("Royal Salute hits through a raised shield and preserves stronger active protection", () => {
  const { g, tick } = range("royal-salute", 5);
  const foe = g.foes[2];
  assert.equal(foe.role, "Bulwark");
  g.target(foe);
  g.shield = 4;
  g.shieldTrigger = true;
  g.comboCharge = 1;
  g.useCombo();
  tick(36);
  assert.equal(foe.max - foe.hp, 78);
  assert.ok(g.shield > 3);
  assert.equal(g.shieldTrigger, true);
});

test("A fallen target redirects to the boss, and Deadeye boosts one follow-up shot", () => {
  const { g, tick, log } = range("deadeye", 1);
  g.wave = 3;
  g.deploy();
  const [first, , boss] = g.foes;
  g.target(first);
  g.comboCharge = 1;
  g.useCombo();
  first.hp = 0;
  tick(36);
  assert.equal(log("comboHit")[0].targets[0], boss);
  assert.equal(boss.max - boss.hp, 88);
  g.specialHit(g.heroes[0], boss, 20);
  g.specialHit(g.heroes[0], boss, 20);
  assert.equal(boss.max - boss.hp, 88 + 25 + 20);
});

test("Once per wave, Auto offers a manual window and spends no charge on the next wave", () => {
  const { g, tick, log } = range("overdrive");
  g.select(null);
  g.comboCharge = 1;
  tick(53);
  assert.equal(g.comboReady, true);
  tick(1);
  assert.equal(g.comboUsed, true);
  assert.equal(g.useCombo(), false);
  for (const f of g.foes) f.hp = 0;
  tick(35);
  assert.equal(g.mode, "play");
  tick(1);
  assert.equal(g.mode, "break");
  assert.equal(log("comboHit")[0].targets.length, 0);
  while (g.mode === "break") g.tick();
  assert.equal(g.wave, 2);
  assert.equal(g.comboCharge, 0);
  assert.equal(g.comboUsed, false);
  assert.equal(g.stats.combos, 1);
  assert.ok(g.foes.every((f) => f.hp === f.max));
  g.comboCharge = 1;
  assert.equal(g.useCombo(), true);
  assert.equal(g.stats.combos, 2);
});

test("All 24 choices can land on Auto and finish Millbrook with starter equipment", () => {
  for (const c of combos) {
    let hits = 0;
    const g = new Battle(
      (name, v) => {
        if (name === "comboHit" && v.targets.length) hits++;
      },
      0,
      teamFor(c).map((kind) => ({ kind })),
      false,
      null,
      c.id,
    );
    g.start();
    let breaks = 0;
    for (let i = 0; i < 90 / step && ["play", "break"].includes(g.mode); i++) {
      if (g.mode === "break" && breaks < g.wave) {
        const pack = offer(g);
        equip(g, pack, pack.auto);
        breaks++;
      }
      g.tick();
    }
    assert.equal(g.mode, "won", c.id);
    assert.ok(hits >= 1 && g.stats.combos <= g.waves, c.id);
  }
});
