import test from "node:test";
import assert from "node:assert/strict";
import { Battle, buildKit, kit, roster, living, step } from "../battle.mjs";
import { offer, equip } from "../campaign.mjs";

function range(kind, loadout = {}, mission = 0) {
  const log = [];
  const game = new Battle((type, data) => log.push({ type, data }), mission, [
    { kind, ...loadout },
    { kind: 1 },
    { kind: 2 },
  ]);
  game.start();
  const [h] = game.heroes;
  game.select(h);
  game.target(game.foes[1]);
  // Immobilize weapon timers, leaving the actual movement and skill simulation intact.
  for (const a of game.all) a.skill = a.cd = 120;
  h.skill = 0;
  const tick = (n, input = {}) => {
    for (let j = 0; j < n; j++) game.tick(input);
  };
  return {
    game,
    h,
    tick,
    events: (type) => log.filter((e) => e.type === type).map((e) => e.data),
    damage: () => game.foes.map((f) => f.max - f.hp),
  };
}

const arrangements = [];
for (const a of roster.keys())
  for (const b of roster.keys())
    for (const c of roster.keys()) {
      if (new Set([a, b, c]).size === 3) arrangements.push([a, b, c]);
    }

test("Every three-person lineup keeps slots, lane assignments and combat identities separate", () => {
  assert.equal(kit.length, 3);
  assert.equal(arrangements.length, 18 * 17 * 16);
  for (const ids of arrangements) {
    const game = new Battle(
      undefined,
      0,
      ids.map((kind, i) => ({ kind, lane: [2, 0, 1][i], weapon: 1 })),
    );
    game.start();
    assert.deepEqual(
      game.all.map((a) => a.i),
      [0, 1, 2, 3, 4, 5, 6],
    );
    assert.deepEqual(
      game.heroes.map((h) => h.kind),
      ids,
    );
    assert.deepEqual(
      game.heroes.map((h) => h.lane),
      [2, 0, 1],
    );
    for (const h of game.heroes) {
      game.select(h);
      assert.equal(game.player, h);
      assert.equal(h.kit.name, roster[h.kind].name);
      assert.notEqual(h.kit.weapon, roster[h.kind].weapon);
      assert.equal(h.ammo, h.kit.mag);
    }
    game.tick({ fire: true });
  }
});

test("Shield, Heal and Volley credit their casters when all three change slots", () => {
  const game = new Battle(undefined, 0, [
    { kind: 2 },
    { kind: 0 },
    { kind: 1 },
  ]);
  game.start();
  const [nathan, arthur, rosie] = game.heroes;
  game.use(arthur);
  game.impact({
    source: game.foes[0],
    target: nathan,
    x: nathan.x,
    damage: 40,
  });
  assert.equal(nathan.hp, nathan.max - 8);
  assert.deepEqual(
    game.heroes.map((h) => h.specialty),
    [false, true, false],
  );
  game.use(rosie);
  assert.equal(nathan.hp, nathan.max);
  assert.deepEqual(
    game.heroes.map((h) => h.specialty),
    [false, true, true],
  );
  game.use(nathan);
  for (let i = 0; i < 20; i++) game.tick();
  assert.ok(nathan.specialty);
});

test("New weapon options and modifications use each mercenary's own magazine and reload", () => {
  assert.deepEqual(
    [3, 4, 5].map((i) => buildKit(i, { weapon: 1, mod: 2 }).mag),
    [16, 36, 20],
  );
  assert.deepEqual(
    [3, 4, 5].map((i) => buildKit(i, { mod: 1 }).load),
    [1.92, 1.62, 0.8],
  );
  for (const i of [3, 4])
    assert.equal(buildKit(i, { mod: 1 }).spread, roster[i].spread * 0.65);
  for (const weapon of [0, 1]) {
    const { h, tick, events } = range(4, { weapon });
    h.cd = 0;
    tick(6, { fire: true });
    tick(30);
    assert.equal(events("shot").length, weapon ? 1 : 3);
  }
});

test("Grenade travels to a fixed target for 45 ticks and splashes neighbours even after a handoff", () => {
  const { game, h, tick, events, damage } = range(3);
  const x = game.lock.x;
  game.use(h);
  game.use(h);
  assert.equal(game.abilities.length, 1);
  assert.equal(game.abilities[0], events("grenade")[0]);
  game.select(game.heroes[1]);
  game.target(game.foes[3]);
  tick(44);
  assert.ok(game.abilities[0].phase > 0.97);
  assert.deepEqual(damage(), [0, 0, 0, 0]);
  tick(1);
  assert.equal(game.abilities.length, 0);
  assert.equal(events("blast").length, 1);
  assert.equal(events("blast")[0].x, x);
  assert.deepEqual(damage(), [42, 75, 42, 0]);
  assert.deepEqual(
    game.heroes.map((a) => a.specialty),
    [true, false, false],
  );
  assert.equal(game.stats.hits, 0);
});

test("Blast pouch extends radius, Shrapnel adds splash and Shockwave delays live warnings", () => {
  for (const gear of [0, 2]) {
    const { game, h, tick, damage } = range(3, { gear, perk: 1 });
    game.use(h);
    tick(45);
    assert.deepEqual(damage(), [62, 75, 62, gear ? 62 : 0]);
  }
  const { game, h, tick } = range(3, { perk: 2 });
  const foe = game.lock;
  foe.cd = 0;
  tick(1);
  const duration = foe.mark.duration;
  game.use(h);
  tick(45);
  assert.equal(foe.mark.duration, duration + 1);
  assert.ok(Math.abs(foe.mark.left - (duration + 1 - 45 * step)) < 1e-6);
});

test("Airstrike lands on each living enemy at 90 ticks even when the caller falls", () => {
  const { game, h, tick, events, damage } = range(4, { perk: 2 });
  game.use(h);
  assert.equal(events("airstrike")[0].target, game.lock);
  game.impact({ source: game.foes[0], target: h, x: h.x, damage: 200 });
  assert.equal(game.player, game.heroes[1]);
  tick(89);
  assert.equal(events("blast").length, 0);
  tick(1);
  assert.equal(events("blast").length, 4);
  assert.ok(
    events("blast").every((e) => e.kind === "airstrike" && e.source === h),
  );
  assert.deepEqual(damage(), [50, 75, 50, 50]);
  assert.equal(events("drone").length, 0);
  assert.ok(h.specialty);
});

test("Drone operates independently of the gun, follows target changes and respects its own upgrades", () => {
  for (const gear of [0, 2]) {
    const { game, h, tick, events, damage } = range(4, {
      gear,
      perk: gear ? 1 : 0,
    });
    const amount = gear ? 18 : 9;
    tick(47);
    assert.equal(events("drone").length, 0);
    tick(1);
    assert.deepEqual(damage(), [0, amount, 0, 0]);
    game.target(game.foes[3]);
    tick((gear ? 60 : 96) - 1);
    assert.equal(events("drone").length, 1);
    tick(1);
    assert.deepEqual(damage(), [0, amount, 0, amount]);
    assert.equal(events("drone")[1].target, game.lock);
    assert.equal(h.ammo, h.kit.mag);
    assert.equal(h.skill, 0);
    assert.equal(game.stats.shots, 0);
    assert.equal(game.stats.hits, 0);
  }
});

test("Leap evades incoming fire, pierces a Bulwark once at its apex and returns to the launch point", () => {
  const { game, h, tick, events } = range(5, { gear: 2, perk: 1 }, 5);
  const enemy = game.foes[2];
  const input = { x: 1, z: 1, fire: true };
  h.cd = 0;
  h.hp -= 25;
  tick(3, { x: 1, z: 1 });
  const origin = [h.x, h.z];
  game.target(enemy);
  game.use(h);
  assert.equal(h.leap.target, enemy);
  assert.equal(game.shift(h, 1), false);
  tick(35, input);
  assert.equal(enemy.hp, enemy.max);
  game.impact({ target: h, source: enemy, x: h.x, damage: 60 });
  assert.equal(game.stats.dodges, 1);
  assert.equal(h.hp, h.max - 25);
  game.select(game.heroes[1]);
  game.target(game.foes[0]);
  tick(1);
  assert.equal(h.leap.phase, 0.5);
  assert.equal(h.leap.x, enemy.x);
  assert.equal(enemy.hp, enemy.max - 155);
  assert.equal(h.hp, h.max - 7);
  tick(35);
  assert.ok(h.leap);
  tick(1);
  assert.equal(h.leap, null);
  assert.deepEqual([h.x, h.z], origin);
  assert.equal(events("slash").length, 1);
  assert.equal(events("shot").length, 0);
  assert.ok(h.specialty);
});

test("A vanished Leap target gives no free skill credit or heal, and Quickdraw still reloads on landing", () => {
  const { game, h, tick } = range(5, { perk: 2, gear: 2 });
  h.ammo = 1;
  h.hp -= 20;
  game.use(h);
  game.reload(h);
  assert.equal(h.reload, 0);
  for (const f of game.foes) f.hp = 0;
  tick(71);
  assert.equal(game.mode, "play");
  assert.equal(h.ammo, 1);
  tick(1);
  assert.equal(h.ammo, h.kit.mag);
  assert.equal(h.hp, h.max - 20);
  assert.equal(h.specialty, false);
  tick(1);
  assert.equal(game.mode, "break");
});

test("Leap cannot cancel a cover roll or spend its cooldown during one", () => {
  const { game, h } = range(5);
  assert.ok(game.shift(h, 1));
  game.use(h);
  assert.equal(h.leap, null);
  assert.equal(h.skill, 0);
});

test("All twenty starter squads can auto-clear the opening mission with survivors", () => {
  const trios = arrangements.filter(([a, b, c]) => a < b && b < c && c < 6);
  for (const ids of trios) {
    const used = new Set();
    const game = new Battle(
      (name) => used.add(name),
      0,
      ids.map((kind) => ({ kind })),
    );
    game.start();
    let breaks = 0;
    for (
      let i = 0;
      i < 75 / step && game.mode !== "won" && game.mode !== "lost";
      i++
    ) {
      if (game.mode === "break" && breaks < game.wave) {
        const p = offer(game);
        equip(game, p, p.auto);
        breaks++;
      }
      game.tick();
    }
    assert.equal(game.mode, "won", ids.join("/"));
    assert.equal(game.kills, 12);
    assert.ok(living(game.heroes).length);
    if (ids[0] === 3) {
      for (const name of ["grenade", "airstrike", "drone", "slash"])
        assert.ok(used.has(name), name);
    }
  }
});

test("New mercenaries apply support, heavy and assist orders to their autonomous abilities", () => {
  for (const kind of [3, 4, 5])
    for (const order of ["medic", "heavy", "assist"]) {
      const { game, h, tick, events } = range(kind, { order }, 5);
      game.select(order === "assist" ? game.heroes[1] : null);
      if (game.player) game.target(game.foes[3]);
      const target = game.foes[{ medic: 0, heavy: 1, assist: 3 }[order]];
      game.elapsed = 5;
      h.droneWait = 0;
      tick(1);
      assert.equal(h.focus, target);
      const ability = h.leap ?? game.abilities[0];
      assert.equal(ability.target, target);
      if (kind === 4) assert.equal(events("drone")[0].target, target);
    }
});

test("An already-committed strike cannot carry damage across a wave boundary", () => {
  const { game, h, tick } = range(4);
  game.use(h);
  for (const f of game.foes) f.hp = 0;
  tick(89);
  assert.equal(game.mode, "play");
  tick(1);
  assert.equal(game.mode, "break");
  assert.equal(game.abilities.length, 0);
  assert.equal(h.specialty, false);
  tick(160);
  assert.equal(game.wave, 2);
  assert.ok(game.foes.every((f) => f.hp === f.max));
});

test("Switching among the new mercenaries can clear Cinder Works on Normal and Hard", () => {
  for (const hard of [false, true]) {
    const gear = hard
      ? { level: 6, armour: 2, gear: 2, mod: 1, perk: 1, path: 1 }
      : {};
    const game = new Battle(
      undefined,
      4,
      [3, 4, 5].map((kind) => ({ kind, ...gear })),
      hard,
    );
    game.start();
    let breaks = 0;
    for (
      let n = 0;
      n < 90 / step && game.mode !== "lost" && game.mode !== "won";
      n++
    ) {
      if (game.mode === "break" && breaks < game.wave) {
        assert.ok(equip(game, offer(game), 0));
        breaks++;
      }
      if (n % 240 === 0) game.select(game.heroes[(n / 240) % 3]);
      if (n % 30 === 29) game.use(game.player);
      game.tick({ fire: true });
    }
    assert.equal(game.mode, "won");
    assert.equal(game.kills, 12);
    assert.equal(breaks, 2);
    assert.ok(game.stats.reliefs >= 3);
  }
});
