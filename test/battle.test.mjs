import test from "node:test";
import assert from "node:assert/strict";
import {
  Battle,
  barriers,
  behind,
  danger,
  kit,
  living,
  step,
} from "../battle.mjs";

function advance(battle, seconds, input) {
  for (let i = 0; i < Math.ceil(seconds / step); i++) battle.tick(input);
}

function until(battle, predicate, seconds, input) {
  for (let i = 0; i < Math.ceil(seconds / step); i++) {
    if (predicate()) return;
    battle.tick(input);
  }
  assert.ok(
    predicate(),
    `Timed out after ${seconds}s in ${battle.mode}, wave ${battle.wave}`,
  );
}

// Isolate a single attack without bypassing targeting, warning or impact logic.
function range() {
  const events = [];
  const battle = new Battle((type, data, amount) => {
    events.push({ type, data, amount, time: battle.time });
  });
  for (const a of battle.all) a.cd = a.skill = 180;
  const hero = battle.heroes[1];
  const foe = battle.foes[1];
  battle.start();
  battle.select(hero);
  return { battle, hero, foe, events };
}

test("seeded Auto replays the same events and finishes the battle", () => {
  function run() {
    const timeline = [];
    const battle = new Battle((type, data) => {
      timeline.push([
        battle.time,
        type,
        data?.i ?? data?.source?.i,
        data?.target?.i ?? data?.mark?.target?.i,
      ]);
    });
    battle.start();
    until(battle, () => ["won", "lost"].includes(battle.mode), 180);
    assert.equal(battle.player, null);
    assert.equal(battle.mode, "won");
    assert.equal(battle.kills, battle.wave * battle.foes.length);
    assert.equal(battle.wave, 3);
    assert.equal(living(battle.foes).length, 0);
    assert.ok(living(battle.heroes).length);
    const time = battle.time;
    advance(battle, 1);
    assert.equal(battle.time, time);
    return { timeline, hp: battle.heroes.map((a) => a.hp) };
  }
  assert.deepEqual(run(), run());
});

for (const action of ["stand", "dodge", "duck", "duck outside cover"]) {
  test(`warning, locked shot, resolution after reaction delay — ${action}`, () => {
    const { battle, hero, foe, events } = range();
    if (action === "duck outside cover") {
      until(battle, () => !behind(hero), 1, { x: 1 });
    }
    foe.cd = 0;
    until(battle, () => foe.mark, 1);
    assert.equal(foe.mark.target, hero);
    assert.ok(danger(battle, hero));
    const { x, z, duration } = foe.mark;
    const hp = hero.hp;
    // Allow for a human reaction before the first movement or duck input.
    advance(battle, 0.25);
    assert.ok(foe.mark, "warning should still be visible after 250 ms");
    const input =
      action === "dodge" ? { x: 1 } : { duck: action.startsWith("duck") };
    advance(battle, 0.23, input);
    assert.equal(hero.hp, hp);
    assert.equal(danger(battle, hero), action !== "dodge");
    until(battle, () => events.some((e) => e.type === "shot"), 3, {
      duck: input.duck,
    });
    const warning = events.find((e) => e.type === "warning");
    const shot = events.find((e) => e.type === "shot");
    assert.equal(shot.data.target, hero);
    assert.equal(shot.data.x, x);
    assert.equal(shot.data.z, z);
    assert.ok(Math.abs(shot.time - warning.time - duration) <= step + 1e-6);
    assert.equal(hero.hp, hp, "firing alone must not deal damage");
    until(battle, () => !battle.shots.length, 1, { duck: input.duck });
    const results = events.filter((e) =>
      ["block", "dodge", "impact"].includes(e.type),
    );
    assert.equal(results.length, 1);
    const outcome = results[0];
    assert.ok(outcome.time > shot.time);
    const expected =
      action === "duck" ? "block" : action === "dodge" ? "dodge" : "impact";
    assert.equal(outcome.type, expected);
    assert.equal(hp - hero.hp, expected === "impact" ? shot.data.damage : 0);
    if (expected === "block") assert.equal(outcome.amount, behind(hero));
  });
}

test("a ducking survivor cannot fire until they stand again", () => {
  const { battle, hero } = range();
  hero.cd = 0;
  advance(battle, 0.5, { duck: true, fire: true });
  assert.ok(hero.duck > 0.8);
  assert.equal(battle.shots.length, 0);
  until(battle, () => battle.shots.length, 1, { fire: true });
  assert.equal(battle.shots[0].source, hero);
  assert.ok(hero.duck < 0.1);
});

test("shield mitigates impacts, expires before recharge, and survives switching", () => {
  const { battle, hero, events } = range();
  const guard = battle.heroes[0];
  guard.skill = 0;
  battle.select(guard);
  battle.use(guard);
  const duration = battle.shield;
  assert.ok(duration > 0 && duration < kit[0].cooldown);
  battle.select(hero);
  const shot = { x: hero.x, damage: 20, target: hero };
  battle.impact(shot);
  const mitigated = hero.max - hero.hp;
  assert.ok(mitigated > 0 && mitigated < shot.damage);
  advance(battle, duration + step);
  assert.equal(battle.shield, 0);
  const before = hero.hp;
  battle.impact(shot);
  assert.equal(before - hero.hp, shot.damage);
  battle.select(guard);
  battle.use(guard);
  assert.equal(battle.shield, 0);
  until(battle, () => !guard.skill, kit[0].cooldown);
  battle.use(guard);
  assert.equal(events.filter((e) => e.type === "ability").length, 2);
});

test("healing caps at maximum health and leaves casualties down", () => {
  const { battle, hero } = range();
  hero.hp -= 1;
  hero.skill = 0;
  battle.heroes[2].hp = 0;
  battle.use(hero);
  assert.equal(hero.hp, hero.max);
  assert.equal(battle.heroes[2].hp, 0);
});

test("pending Volley follows Nathan through handoff and hits each living foe once", () => {
  const { battle, hero, events } = range();
  const scout = battle.heroes[2];
  scout.skill = 0;
  battle.foes[0].hp = 0;
  const targets = living(battle.foes);
  battle.select(scout);
  battle.use(scout);
  assert.equal(battle.shots.length, 0);
  battle.select(hero);
  until(battle, () => battle.shots.length, 1);
  assert.equal(battle.player, hero);
  assert.ok(battle.shots.every((s) => s.source === scout));
  assert.deepEqual(
    battle.shots.map((s) => s.target.i).sort(),
    targets.map((t) => t.i).sort(),
  );
  battle.select(scout);
  battle.use(scout);
  battle.select(null);
  advance(battle, 0.6);
  assert.equal(events.filter((e) => e.type === "ability").length, 1);
  assert.equal(
    events.filter((e) => e.type === "impact").length,
    targets.length,
  );
  assert.equal(events.filter((e) => e.type === "shot").length, targets.length);
  assert.ok(scout.skill > 0 && scout.skill < kit[2].cooldown);
});

test("duplicate lethal hits count once and a dead target cannot be reselected", () => {
  const { battle, hero, foe, events } = range();
  battle.target(foe);
  const point = { target: foe, x: foe.x, z: foe.z };
  for (let i = 0; i < 2; i++) battle.shoot(hero, point, foe.hp);
  until(battle, () => !battle.shots.length, 1);
  assert.equal(battle.kills, 1);
  assert.equal(events.filter((e) => e.type === "fall").length, 1);
  assert.ok(battle.lock.hp);
  const next = battle.lock;
  battle.target(foe);
  assert.equal(battle.lock, next);
  assert.equal(hero.focus, battle.lock);
  battle.cycle();
  assert.notEqual(battle.lock, next);
  assert.ok(battle.lock.hp);
});

test("mobility respects concrete, allows changing lanes, and stops at squadmates", () => {
  const { battle, hero } = range();
  const wall = behind(hero);
  advance(battle, 1, { z: -1 });
  assert.ok(hero.z > wall.z);
  assert.equal(behind(hero), wall);
  advance(battle, 1, { z: 1 });
  const distance = barriers[2].x - hero.x;
  until(battle, () => hero.x >= distance, 2, { x: 1 });
  advance(battle, 1, { z: -1 });
  const other = battle.heroes[2];
  assert.ok(hero.z > other.z);
  assert.ok(Math.hypot(other.x - hero.x, other.z - hero.z) > 0.5);
  assert.equal(behind(hero), barriers[2]);
});

test("a fallen player hands off, final defeat freezes time, fresh battle clears state", () => {
  const { battle, hero } = range();
  const drop = (a) => battle.impact({ target: a, x: a.x, damage: 10000 });
  drop(hero);
  const replacement = battle.player;
  assert.ok(replacement?.hp);
  battle.select(hero);
  assert.equal(battle.player, replacement);
  drop(battle.foes[0]);
  assert.equal(battle.kills, 1);
  for (const a of living(battle.heroes)) drop(a);
  battle.tick();
  assert.equal(battle.mode, "lost");
  assert.equal(battle.player, null);
  const stopped = battle.time;
  advance(battle, 1, { fire: true });
  assert.equal(battle.time, stopped);
  const fresh = new Battle();
  fresh.tick({ fire: true });
  assert.equal(fresh.mode, "ready");
  assert.equal(fresh.time, 0);
  assert.equal(fresh.wave, 1);
  assert.equal(fresh.kills, 0);
  assert.equal(fresh.player, null);
  assert.equal(fresh.lock, null);
  assert.equal(fresh.shield, 0);
  assert.equal(fresh.shots.length, 0);
  assert.ok(fresh.all.every((a) => a.hp === a.max && !a.mark && !a.skill));
  fresh.start();
  fresh.tick();
  assert.equal(fresh.mode, "play");
});
