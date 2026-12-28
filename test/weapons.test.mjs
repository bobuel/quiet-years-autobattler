import test from "node:test";
import assert from "node:assert/strict";
import {
  Battle,
  barriers,
  behind,
  center,
  head,
  intercept,
  kit,
  sight,
  step,
} from "../battle.mjs";

// Keep the whole squad in the arena so movement and possession still have to
// respect teammates. Only the weapon under test can fire until we lift a timer.
function range(index = 0) {
  const log = [];
  const battle = new Battle((type, data) => {
    log.push({ type, data, time: battle.time });
  });
  const hero = battle.heroes[index];
  for (const unit of battle.all) unit.skill = unit.cd = 120;
  hero.cd = 0;
  battle.start();
  battle.select(hero);
  function until(check, input = {}, timeout = 5) {
    for (let n = 0; n < Math.ceil(timeout / step); n++) {
      if (check()) return;
      battle.tick(input);
    }
    assert.ok(check(), `Condition not met after ${timeout}s`);
  }
  return { battle, hero, until, log };
}

for (const [i, weapon] of kit.entries()) {
  test(`${weapon.weapon} spends one round per shot and obeys its fire interval`, () => {
    const { battle, hero, until, log } = range(i);
    const aim = { fire: true, point: { x: 0, y: 3 } };
    until(() => battle.stats.shots === 2, aim);
    const [first, second] = log.filter((event) => event.type === "shot");
    const elapsed = second.time - first.time;
    assert.ok(elapsed >= weapon.interval - 1e-6);
    assert.ok(elapsed <= weapon.interval + step + 1e-6);
    assert.equal(hero.ammo, weapon.mag - 2);
    assert.equal(battle.stats.hits, 0);
  });
}

test("a partially used magazine reloads once across a handoff and returns full", () => {
  const { battle, hero, until, log } = range();
  battle.reload(hero);
  assert.equal(hero.reload, 0, "a full magazine stays ready");
  until(() => hero.ammo < kit[0].mag, { fire: true });
  const start = battle.time;
  battle.reload(hero);
  battle.select(battle.heroes[1]);
  until(() => hero.duck >= 0.8);
  assert.ok(hero.reload > 0 && hero.reload < kit[0].load);
  battle.select(hero);
  const remaining = hero.reload;
  battle.reload(hero);
  assert.equal(hero.reload, remaining, "second press cannot restart the timer");
  until(() => !hero.reload);
  assert.equal(hero.ammo, kit[0].mag);
  assert.ok(Math.abs(battle.time - start - kit[0].load) <= step + 1e-6);
  for (const type of ["shot", "reload", "ready"]) {
    assert.equal(log.filter((e) => e.type === type).length, 1, type);
  }
});

test("empty magazine starts a covered reload with no shots until ready", () => {
  const { battle, hero, until, log } = range(1);
  const fire = { fire: true, point: { x: 0, y: 3 } };
  until(() => hero.ammo === 0, fire);
  until(() => hero.reload > 0, fire, 0.1);
  until(() => hero.duck >= 0.8, fire);
  until(() => !hero.reload, fire);
  assert.equal(battle.stats.shots, kit[1].mag);
  until(() => battle.stats.shots === kit[1].mag + 1, fire);
  assert.equal(hero.ammo, kit[1].mag - 1);
  const ready = log.find((event) => event.type === "ready");
  assert.ok(ready.time <= log.findLast((event) => event.type === "shot").time);
});

test("free aim can miss or strike a different enemy in the body or head", () => {
  function tryShot(zone) {
    const { battle, hero, until } = range(2);
    const enemy = battle.foes[0];
    const lock = battle.lock;
    assert.notEqual(lock, enemy);
    const point = {
      x: enemy.x,
      y: zone === "head" ? head(enemy) : zone === "body" ? center(enemy) : 3,
    };
    until(() => battle.stats.shots, { fire: true, point, zoom: true });
    assert.equal(enemy.hp, enemy.max, "damage waits for projectile travel");
    battle.select(null);
    hero.cd = 120;
    until(() => battle.shots.length === 0);
    assert.equal(lock.hp, lock.max);
    assert.equal(battle.stats.hits, Number(zone !== "miss"));
    assert.equal(battle.stats.heads, Number(zone === "head"));
    return enemy.max - enemy.hp;
  }
  const body = tryShot("body");
  assert.ok(body > 0);
  assert.ok(
    Math.abs(tryShot("head") - 2 * body) <= 1,
    "double damage within integer rounding",
  );
  assert.equal(tryShot("miss"), 0);
});

test("sustained fire opens the sight, zoom tightens it, rest settles recoil", () => {
  const { battle, hero, until } = range(1);
  const point = { x: 0, y: 1.3 };
  const resting = sight(hero, point);
  until(() => battle.stats.shots >= 4, { fire: true, point });
  const burst = sight(hero, point);
  const scoped = sight(hero, point, true);
  assert.ok(burst.spread > resting.spread && burst.y > resting.y);
  assert.ok(scoped.spread < burst.spread && scoped.y < burst.y);
  battle.tick({ x: 1 });
  assert.ok(sight(hero, point).spread > burst.spread);
  until(() => !hero.bloom && !hero.climb);
  assert.deepEqual(sight(hero, point), resting);
});

test("a headshot interrupts the sniper's current attack without killing the sniper", () => {
  const { battle, hero, until, log } = range(2);
  const enemy = battle.foes.find((f) => f.role === "Rifle");
  enemy.cd = 0;
  until(() => enemy.mark);
  const deadline = battle.time + enemy.mark.left;
  until(() => hero.ammo < kit[2].mag, {
    fire: true,
    zoom: true,
    point: { x: enemy.x, y: head(enemy) },
  });
  until(() => enemy.pinned);
  assert.equal(enemy.mark, null);
  assert.ok(enemy.hp > 0);
  until(() => enemy.duck >= 0.8);
  until(() => battle.time > deadline);
  assert.ok(!log.some((e) => e.type === "shot" && e.data.source === enemy));
  until(() => enemy.mark);
});

test("the last block breaks cover and the next shot reaches the crouching survivor", () => {
  const { battle, hero, until, log } = range(1);
  until(() => hero.duck === 1, { duck: true });
  const wall = battle.walls[1];
  const shot = { source: battle.foes[0], target: hero, damage: 10, x: hero.x };
  while (wall.hp > 0) {
    const before = wall.hp;
    battle.impact(shot);
    assert.ok(wall.hp < before);
    assert.equal(hero.hp, hero.max);
  }
  assert.equal(wall.hp, 0);
  assert.equal(behind(hero), undefined);
  assert.equal(log.filter((e) => e.type === "breakCover").length, 1);
  battle.impact(shot);
  assert.equal(hero.hp, hero.max - shot.damage);
  assert.equal(
    new Battle().walls[1].hp,
    wall.max,
    "a restart restores the station",
  );
});

for (const dir of [-1, 1]) {
  test(`roll ${dir < 0 ? "left" : "right"} keeps its destination through a handoff`, () => {
    const { battle, hero, until } = range(1);
    const start = hero.x;
    assert.ok(battle.shift(hero, dir));
    const { x, z, index } = hero.roll;
    assert.ok((x - start) * dir > 0);
    assert.ok(!battle.shift(hero, -dir));
    battle.select(battle.heroes[0]);
    until(() => hero.roll?.phase >= 0.4);
    assert.equal(intercept({ target: hero, x: hero.x }), "dodge");
    until(() => !hero.roll);
    assert.equal(hero.x, x);
    assert.equal(hero.z, z);
    assert.equal(hero.home, x);
    assert.equal(behind(hero), barriers[index]);
    assert.ok(!battle.shift(hero, -dir), "the roll is still cooling down");
    for (const ally of battle.heroes.filter((a) => a !== hero)) {
      assert.ok(Math.hypot(ally.x - hero.x, ally.z - hero.z) >= 0.63);
    }
  });
}

test("forward flank gains 25 percent damage at the same target", () => {
  function damage(flank) {
    const { battle, hero, until } = range();
    if (flank) {
      assert.ok(battle.shift(hero, -1));
      until(() => !hero.roll);
    }
    const enemy = battle.foes[1];
    battle.target(enemy);
    until(() => battle.shots.length, { fire: true });
    const shot = battle.shots[0];
    assert.equal(shot.flank, flank);
    assert.equal(shot.target, enemy);
    assert.ok(!shot.head && !shot.miss);
    return shot.damage;
  }
  assert.ok(Math.abs(damage(true) - damage(false) * 1.25) <= 1);
});

test("Auto changes target under suppression and abandons destroyed cover", () => {
  const { battle, hero, until } = range();
  battle.select(null);
  const first = hero.focus;
  first.pinned = 1;
  until(() => hero.focus !== first, {}, 0.5);
  assert.ok(hero.focus?.hp);
  const wall = battle.walls[0];
  wall.hp = 0;
  until(() => hero.roll);
  until(() => !hero.roll);
  assert.ok(behind(hero));
  assert.notEqual(behind(hero), barriers[0]);
});

test("a roll moves the survivor without stopping the reload clock", () => {
  const { battle, hero, until } = range();
  hero.ammo--;
  battle.reload(hero);
  const start = battle.time;
  assert.ok(battle.shift(hero, -1));
  until(() => hero.roll?.phase >= 0.5);
  assert.ok(hero.reload > 0);
  const remaining = kit[hero.i].load - (battle.time - start);
  assert.ok(Math.abs(hero.reload - remaining) < step + 1e-6);
  until(() => !hero.reload);
  assert.equal(hero.ammo, kit[hero.i].mag);
  assert.ok(Math.abs(battle.time - start - kit[hero.i].load) <= step + 1e-6);
});

test("a queued Volley waits for reload even when the marksman returns to Auto", () => {
  const { battle, hero, until, log } = range(2);
  hero.skill = 0;
  hero.ammo = 0;
  battle.reload(hero);
  battle.use(hero);
  battle.select(battle.heroes[1]);
  until(() => log.some((e) => e.type === "shot"));
  const firstShot = log.findIndex((e) => e.type === "shot");
  const ready = log.findIndex((e) => e.type === "ready" && e.data === hero);
  assert.ok(
    ready >= 0 && ready < firstShot,
    "the magazine must be ready before the volley",
  );
  const volley = log.filter((e) => e.type === "shot" && e.data.volley);
  assert.equal(volley.length, battle.foes.length);
  assert.ok(volley.every((e) => e.data.source === hero));
  assert.equal(log.filter((e) => e.type === "ability").length, 1);
});
