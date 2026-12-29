import test from "node:test";
import assert from "node:assert/strict";
import { Battle, buildKit, kit, head, living, step } from "../battle.mjs";
import { equip, offer } from "../campaign.mjs";

function range(index, loadout) {
  const log = [];
  const gear = [];
  gear[index] = loadout;
  const game = new Battle(
    (name, subject, n) => log.push({ name, subject, n }),
    0,
    gear,
  );
  game.start();
  const hero = game.heroes[index];
  game.select(hero);
  // Test one shooter at a time with live targets, cover and shot travel.
  for (const unit of game.all) unit.cd = unit.skill = 120;
  hero.cd = hero.skill = 0;
  const tick = (frames, input = {}) => {
    for (let n = 0; n < frames; n++) game.tick(input);
  };
  return {
    game,
    hero,
    foe: game.foes[0],
    tick,
    events: (name) => log.filter((e) => e.name === name),
  };
}

test("Loadouts combine weapon, modification, gear and level without altering starter kits", () => {
  const choices = [
    { weapon: 1, mod: 2, level: 7 },
    { mod: 1, gear: 1, level: 2 },
    { weapon: 1, mod: 2, gear: 1, level: 9, armour: 2 },
  ];
  const game = new Battle(undefined, 0, choices);
  const [a, b, c] = game.heroes;
  assert.deepEqual([a.ammo, b.ammo, c.ammo], [44, 20, 9]);
  assert.deepEqual([a.kit.load, b.kit.load, c.kit.load], [2.65, 0.8, 1.36]);
  assert.equal(c.max, Math.round(126 * 1.16) + 24);
  assert.equal(buildKit(1, { mod: 2 }).load, 1.8);
  assert.equal(buildKit(1, { mod: 2 }).mag, 32);
  assert.ok(buildKit(2, { mod: 1 }).spread < kit[2].spread);
  assert.ok(buildKit(0, { mod: 1 }).spread < kit[0].spread);
  choices[1].mod = 2;
  assert.equal(b.kit.mod, 1);
  assert.deepEqual(
    new Battle().heroes.map((h) => h.ammo),
    [18, 24, 5],
  );
});
test("Assault and Support specialize weapons or cooldown at levels six, eight and ten", () => {
  for (let level = 1; level <= 10; level++) {
    const rank = level >= 10 ? 3 : level >= 8 ? 2 : level >= 6 ? 1 : 0;
    for (const [i, k] of kit.entries()) {
      const a = buildKit(i, { level, path: 1 });
      const b = buildKit(i, { level, path: 2 });
      assert.equal(a.cooldown, k.cooldown);
      assert.ok(Math.abs(a.damage - k.damage * (1 + rank * 0.05)) < 1e-6);
      assert.equal(b.damage, k.damage);
      assert.ok(Math.abs(b.cooldown - k.cooldown * (1 - rank * 0.1)) < 1e-6);
    }
  }
  const { game, events, hero, tick } = range(1, { level: 6, path: 1 });
  const input = { fire: true, zoom: true };
  while (game.stats.shots < 4) tick(1, input);
  assert.equal(
    events("shot").reduce((n, e) => n + e.subject.damage, 0),
    25,
  );
  assert.equal(hero.power, 1);
});
test("Light webbing shortens roll recovery, heavy armour slows walking", () => {
  const light = range(1, { armour: 1 }),
    heavy = range(1, { armour: 2 });
  for (const test of [light, heavy]) {
    assert.ok(test.game.shift(test.hero, 1));
    test.tick(110);
  }
  assert.equal(light.hero.rollCD, 0);
  assert.ok(heavy.hero.rollCD > 0);
  const walk = (test) => {
    const at = test.hero.z;
    test.tick(5, { z: 1 });
    return test.hero.z - at;
  };
  assert.ok(walk(heavy) < walk(light));
});
test("A burst rifle click commits exactly three individually aimed rounds", () => {
  const { hero, tick, events } = range(1, { weapon: 1 });
  tick(6, { fire: true, point: { x: 0, y: 3 } });
  tick(45);
  const shots = events("shot");
  assert.equal(shots.length, 3);
  assert.ok(shots.every((e) => e.subject.miss));
  assert.equal(hero.ammo, 18);
});
test("The alternative guns refill to their equipped capacity on handoff and between waves", () => {
  for (let i = 0; i < 3; i++) {
    const { game, hero, tick } = range(i, { weapon: 1, mod: 2, gear: 1 });
    hero.ammo = 1;
    game.reload(hero);
    game.select(null);
    hero.cd = 120;
    tick(Math.ceil(hero.kit.load / step) + 1);
    assert.equal(hero.ammo, hero.kit.mag);
    hero.ammo = 2;
    for (const f of game.foes) f.hp = 0;
    tick(165);
    assert.equal(game.wave, 2);
    assert.equal(hero.ammo, hero.kit.mag);
  }
});

test("Shield repairs surviving barricades, lasts six seconds and awards XP credit only on an actual hit", () => {
  const { game, hero, foe, tick } = range(0, { gear: 2, perk: 1 });
  game.walls[0].hp = 0;
  game.walls[1].hp = 54;
  game.walls[2].hp = 94;
  game.use(hero);
  assert.deepEqual(
    game.walls.map((w) => w.hp),
    [0, 79, 100, 100, 100],
  );
  assert.equal(game.shield, 6);
  assert.ok(!hero.specialty);
  tick(290);
  game.impact({ source: foe, target: hero, damage: 20, x: hero.x });
  assert.ok(hero.specialty);
  assert.equal(hero.hp, hero.max - 4);
});
test("Shield cooldown benefit triggers once and survives switching", () => {
  const { game, hero, foe } = range(0, { perk: 2 });
  const ally = game.heroes[1];
  ally.skill = 9;
  game.use(hero);
  game.select(ally);
  for (let i = 0; i < 2; i++)
    game.impact({ source: foe, target: ally, x: ally.x, damage: 10 });
  assert.equal(ally.skill, 5);
});
test("The trauma bag favours the weakest living ally and regeneration stops after four pulses", () => {
  const { game, hero, tick } = range(1, { gear: 2, perk: 2 });
  const [a, , c] = game.heroes;
  a.hp = 1;
  hero.hp = 20;
  c.hp = 0;
  game.use(hero);
  assert.deepEqual([a.hp, hero.hp, c.hp], [66, 60, 0]);
  assert.ok(hero.specialty);
  hero.cd = 120;
  game.select(a);
  tick(305);
  assert.deepEqual([a.hp, hero.hp, c.hp], [90, 84, 0]);
});
test("A pin adds one two-second mark only a teammate can spend", () => {
  const { game, hero, foe, events } = range(1, { perk: 1 });
  const hit = (source, tag = false) =>
    game.impact({ target: foe, source, head: tag, damage: 20 });
  hit(hero, true);
  assert.equal(foe.tag, 2);
  hit(hero);
  const ally = game.heroes[2];
  game.select(ally);
  hit(ally);
  hit(ally);
  assert.equal(foe.max - foe.hp, 20 + 20 + 25 + 20);
  assert.equal(events("tagHit").length, 1);
  assert.equal(foe.tag, 0);
});
test("An unused mark expires without granting bonus damage", () => {
  const { game, hero, foe, tick } = range(1, { perk: 1 });
  game.impact({ target: foe, source: hero, head: true, damage: 20 });
  tick(120);
  assert.equal(foe.tag, 0);
  game.impact({ target: foe, source: game.heroes[2], damage: 20 });
  assert.equal(foe.hp, foe.max - 40);
});
test("Deadeye refunds a last round through a handoff, once per magazine", () => {
  const { game, hero, events, tick } = range(2, { perk: 1, weapon: 1 });
  const f = game.lock;
  hero.ammo = 1;
  tick(7, { fire: true, point: { x: f.x, y: head(f) }, zoom: true });
  assert.ok(hero.reload);
  game.select(null);
  hero.cd = 120;
  tick(10);
  assert.equal(hero.ammo, 1);
  assert.equal(hero.reload, 0);
  const hit = () =>
    game.impact({ target: f, source: hero, head: true, damage: 1 });
  hit();
  assert.equal(events("refund").length, 1);
  game.reload(hero);
  tick(104);
  hero.ammo--;
  hit();
  assert.equal(events("refund").length, 2);
  assert.equal(hero.ammo, hero.kit.mag);
});
test("Rangefinder adds damage against an aiming enemy", () => {
  const { game, hero, foe, tick } = range(2, { gear: 2 });
  const hit = () => game.impact({ target: foe, source: hero, damage: 20 });
  hit();
  foe.cd = 0;
  tick(1);
  assert.ok(foe.mark);
  hit();
  assert.equal(foe.max - foe.hp, 44);
});
test("Volley delays a warning and needs two actual hits for specialty credit", () => {
  for (const survivors of [1, 2]) {
    const { game, hero, foe, tick } = range(2, { perk: 2 });
    for (const f of game.foes.slice(survivors)) f.hp = 0;
    foe.cd = 0;
    tick(1);
    const initial = foe.mark.left;
    game.use(hero);
    tick(7);
    assert.equal(hero.specialty, false);
    tick(12);
    assert.equal(hero.specialty, survivors === 2);
    assert.ok(Math.abs(foe.mark.left - initial + 19 * step - 1) < 1e-6);
  }
});

test("Hard increases health and per-round damage while preserving the telegraph", () => {
  const marks = [false, true].map((hard) => {
    const game = new Battle(undefined, 0, [], hard);
    game.start();
    for (const h of game.heroes) h.cd = 100;
    for (let t = 0; t < 40; t++) game.tick();
    return game.foes[1];
  });
  assert.equal(marks[1].max, Math.round(marks[0].max * 1.25));
  assert.equal(marks[1].mark.damage, Math.round(marks[0].mark.damage * 1.2));
  assert.equal(marks[1].mark.duration, marks[0].mark.duration);
});
for (const mission of [3, 4]) {
  for (const hard of [false, true]) {
    test(`Mission ${mission + 1} can be cleared on ${hard ? "Hard with equipment" : "Normal in starter kits"}`, () => {
      const gear = hard
        ? kit.map(() => ({
            level: 6,
            armour: 2,
            gear: 2,
            mod: 1,
            perk: 1,
            path: 1,
          }))
        : [];
      const game = new Battle(undefined, mission, gear, hard);
      game.start();
      let breaks = 0;
      for (let i = 0; i < 90 / step && game.mode !== "won"; i++) {
        if (game.mode === "break" && breaks < game.wave) {
          assert.ok(equip(game, offer(game), 0));
          breaks++;
        }
        if (i % 240 === 0) game.select(game.heroes[(i / 240) % 3]);
        const h = game.player;
        if (
          i % 30 === 29 &&
          (h?.i !== 1 || living(game.heroes).some((a) => a.max - a.hp >= 32))
        )
          game.use(h);
        const zoom = h?.i === 2 && !!game.lock?.hp;
        game.tick({
          fire: true,
          zoom,
          point: zoom ? { x: game.lock.x, y: head(game.lock) } : null,
        });
      }
      assert.equal(game.mode, "won");
      assert.equal(game.kills, 12);
      assert.deepEqual(
        game.foes.map((f) => f.role),
        mission === 4
          ? ["Welder", "Bulwark", "Furnace", "Rifle"]
          : ["Welder", "Captain", "Bulwark", "Gunner"],
      );
    });
  }
}
