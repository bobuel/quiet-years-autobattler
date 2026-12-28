import test from "node:test";
import assert from "node:assert/strict";
import {
  Battle,
  behind,
  barriers,
  coordinating,
  enemyIntel,
  liveIntel,
  head,
  kit,
  living,
  shieldRaised,
  step,
} from "../battle.mjs";
import { equip, offer } from "../campaign.mjs";

function quietRange(orders = []) {
  const game = new Battle(
    undefined,
    5,
    orders.map((order) => ({ order })),
  );
  game.start();
  for (const unit of game.all) unit.cd = unit.skill = 120;
  return game;
}

test("A new formation changes opening cover and the enemy's first centre target without swapping kits", () => {
  for (const lanes of [
    [1, 0, 2],
    [2, 1, 0],
    [0, 2, 1],
    [1, 2, 0],
    [2, 0, 1],
  ]) {
    const game = new Battle(
      undefined,
      0,
      lanes.map((lane) => ({ lane })),
    );
    game.start();
    for (const [i, h] of game.heroes.entries()) {
      assert.equal(h.i, i);
      assert.equal(h.kit.name, kit[i].name);
      assert.equal(h.lane, lanes[i]);
      assert.equal(behind(h), barriers[lanes[i]]);
      h.cd = 120;
    }
    game.foes[1].cd = 0;
    game.tick();
    assert.equal(game.foes[1].mark.target, game.heroes[lanes.indexOf(1)]);
  }
});

test("Corrupt or incomplete assignments revert to the original lanes and unknown orders to Auto", () => {
  for (const lanes of [
    [0, 0, 1],
    [1, 0],
    [-1, 1, 2],
    [0, 1, "2"],
    [0, 1, 4],
  ]) {
    const game = new Battle(
      undefined,
      0,
      lanes.map((lane) => ({ lane, order: "invalid" })),
    );
    assert.deepEqual(
      game.heroes.map((h) => h.lane),
      [0, 1, 2],
    );
    assert.ok(game.heroes.every((h) => h.order === "auto"));
  }
});

test("Support and heavy orders prioritise exposed specialists and return to normal targeting when none remain", () => {
  const game = quietRange(["heavy", "auto", "medic"]);
  const [guard, , scout] = game.heroes;
  const [spotter, gunner, bulwark, rifle] = game.foes;
  game.tick();
  assert.equal(scout.focus, spotter);
  assert.equal(guard.focus, gunner);
  gunner.pinned = spotter.pinned = 1;
  game.tick();
  assert.equal(scout.focus, rifle);
  assert.equal(guard.focus, bulwark);
  game.wave = 3;
  game.deploy();
  game.select(scout);
  game.target(spotter);
  game.tick();
  assert.equal(scout.focus, spotter);
  game.select(null);
  game.tick();
  assert.equal(scout.focus.role, "Medic");
  assert.equal(guard.focus.role, "Warden");
  game.foes.filter((f) => f.role !== "Medic").forEach((f) => (f.hp = 0));
  game.tick();
  assert.equal(guard.focus.role, "Medic");
});

test("Assist follows a living player's retarget, yields on takeover and reverts to Auto when released", () => {
  const game = quietRange(["assist", "assist", "assist"]);
  const [guard, , scout] = game.heroes;
  const [spotter, gunner, , rifle] = game.foes;
  game.select(guard);
  game.target(spotter);
  game.tick();
  assert.equal(scout.focus, spotter);
  game.target(gunner);
  game.tick();
  assert.equal(scout.focus, gunner);
  game.select(scout);
  game.target(rifle);
  game.tick();
  assert.equal(guard.focus, rifle);
  game.select(null);
  game.tick();
  assert.notEqual(guard.focus, rifle);
  assert.equal(guard.order, "assist");
});

test("Briefings match the deployed enemies and each base attack on both difficulties", () => {
  for (const hard of [false, true]) {
    for (let mission = 0; mission < 6; mission++) {
      const game = new Battle(undefined, mission, [], hard);
      for (let wave = 1; wave <= 3; wave++) {
        game.wave = wave;
        game.deploy();
        const intel = enemyIntel(mission, wave, hard);
        assert.equal(intel.length, 4);
        for (const [i, f] of game.foes.entries()) {
          const info = intel[i];
          assert.equal(f.role, info.role);
          assert.equal(f.hp, info.hp);
          f.cd = 0;
          game.raider(f, step);
          const boost = game.foes.some((a) => a !== f && coordinating(a));
          assert.equal(f.mark.duration, info.wind * (boost ? 0.8 : 1));
          assert.equal(f.mark.damage, info.damage);
          assert.equal(f.mark.cover, info.cover);
          assert.equal(f.mark.rounds, info.rounds);
        }
      }
    }
  }
});

test("The Bulwark shields body shots, exposes the torso to aim and raises the shield after firing", () => {
  const game = quietRange();
  const bulwark = game.foes[2];
  const hit = (head = false) => {
    const before = bulwark.hp;
    game.impact({ target: bulwark, damage: 20, head });
    return before - bulwark.hp;
  };
  assert.ok(shieldRaised(bulwark));
  assert.equal(hit(), 8);
  bulwark.cd = 0;
  game.tick();
  assert.ok(!shieldRaised(bulwark));
  assert.equal(hit(), 20);
  for (let i = 0; i < 90; i++) game.tick();
  assert.ok(shieldRaised(bulwark));
  assert.equal(hit(true), 20);
  assert.ok(bulwark.pinned);
});

test("Pinning or killing a Spotter removes the aim bonus only from future allied warnings", () => {
  const game = quietRange();
  const [spotter, gunner, bulwark, rifle] = game.foes;
  const [spotterStats, gunnerStats, bulwarkStats, rifleStats] = enemyIntel(
    5,
    1,
  );
  assert.ok(coordinating(spotter));
  gunner.cd = spotter.cd = 0;
  game.tick();
  assert.equal(spotter.mark.duration, spotterStats.wind);
  assert.equal(gunner.mark.duration, gunnerStats.wind * 0.8);
  game.impact({ target: spotter, head: true, damage: 10 });
  assert.ok(!coordinating(spotter));
  bulwark.cd = 0;
  game.tick();
  assert.equal(bulwark.mark.duration, bulwarkStats.wind);
  assert.equal(gunner.mark.duration, gunnerStats.wind * 0.8);
  for (let i = 0; i < 75; i++) game.tick();
  assert.ok(coordinating(spotter));
  game.impact({ target: spotter, damage: spotter.hp });
  assert.ok(!coordinating(spotter));
  rifle.cd = 0;
  game.tick();
  assert.equal(rifle.mark.duration, rifleStats.wind);
});

for (const hard of [false, true]) {
  test(`Whitecliff Battery can be cleared on ${hard ? "Hard with a level 6 squad" : "Normal with starter equipment"}`, () => {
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
    const game = new Battle(undefined, 5, gear, hard);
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
    assert.equal(breaks, 2);
  });
}

test("Paused intel respects a committed shot, spotter suppression and Warden fury", () => {
  const game = quietRange();
  game.wave = 3;
  game.deploy();
  const [spotter, warden] = game.foes;
  warden.cd = 0;
  game.raider(warden, step);
  const committed = liveIntel(game, warden);
  assert.equal(committed.rounds, 1);
  assert.equal(committed.wind, 1.16 * 0.8);
  spotter.pinned = 1;
  warden.enraged = true;
  assert.deepEqual(liveIntel(game, warden), committed);
  warden.mark = null;
  assert.equal(liveIntel(game, warden).rounds, 5);
  assert.equal(liveIntel(game, warden).wind, 0.94);
});
