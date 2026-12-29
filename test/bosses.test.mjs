import test from "node:test";
import assert from "node:assert/strict";
import {
  Battle,
  bossRoles,
  specialistRoles,
  center,
  head,
  height,
  hitZone,
  enemyIntel,
  liveIntel,
  guarded,
  intercept,
  isBoss,
  step,
} from "../battle.mjs";
import { equip, offer, regions } from "../campaign.mjs";

function encounter(site, wave = 3) {
  const log = [];
  const game = new Battle((...args) => log.push(args), site);
  game.wave = wave;
  game.deploy();
  game.start();
  for (const a of game.all) a.cd = 120;
  function aim(foe) {
    foe.cd = 0;
    game.raider(foe, step);
    return foe.mark;
  }
  return {
    game,
    aim,
    boss: game.foes[2],
    events: (name) => log.filter(([e]) => e === name),
  };
}

function damage(game, target, head = false) {
  const before = target.hp;
  game.impact({ source: game.heroes[0], target, damage: 20, head });
  return before - target.hp;
}

test("Each faction brings its specialist to both sites and its boss only to the last fight", () => {
  assert.equal(new Set([...bossRoles, ...specialistRoles]).size, 12);
  for (const { sites, specialist, boss } of regions) {
    for (const site of sites) {
      const waves = [1, 2, 3].map((wave) => enemyIntel(site, wave));
      assert.ok(waves.every((w) => w.length === 4));
      assert.ok(waves.flat().some((f) => f.role === specialist));
      assert.deepEqual(
        waves
          .flat()
          .filter(isBoss)
          .map((f) => f.role),
        site === sites[1] ? [boss] : [],
      );
      if (site === sites[1]) assert.equal(waves[2][2].role, boss);
    }
  }
});

for (const [index, region] of regions.entries()) {
  test(
    region.boss + " changes phase once and honours the attack already marked",
    () => {
      const { game, boss, aim, events } = encounter(region.sites[1]);
      assert.equal(height(boss), 1.28);
      assert.equal(hitZone(boss, boss.x, head(boss)), "head");
      assert.equal(hitZone(boss, boss.x, center(boss)), "body");
      const mark = aim(boss);
      assert.equal(
        mark.move,
        ["Barrage", "Harpoon", "Meltdown", "Hunt", "Siphon", "Edict"][index],
      );
      const intel = liveIntel(game, boss);
      boss.hp = Math.floor(boss.max / 2) + 1;
      damage(game, boss, true);
      assert.ok(boss.enraged);
      assert.deepEqual(liveIntel(game, boss), intel);
      for (let i = 0; i < 3 / step && boss.mark; i++) game.raider(boss, step);
      assert.equal(game.shots.length, intel.rounds);
      for (const shot of game.shots) {
        assert.equal(shot.damage, intel.damage);
        assert.equal(shot.x, mark.x);
        assert.equal(shot.move, mark.move);
        assert.equal(shot.pierceCover, mark.pierceCover);
      }
      const next = liveIntel(game, boss);
      assert.ok(next.wind < intel.wind);
      assert.equal(next.rounds, [6, 2, 1, 1, 3, 5][index]);
      if (region.boss === "Furnace") assert.ok(next.damage > intel.damage);
      aim(boss);
      assert.deepEqual(liveIntel(game, boss), next);
      boss.hp = boss.max;
      game.impact({
        target: boss,
        source: game.heroes[0],
        damage: Math.ceil(boss.max / 2),
        head: true,
      });
      assert.equal(events("bossPhase").length, 1);
      assert.equal(events("bossPhase")[0][1], boss);
    },
  );
}

test("Scorcher burns cover and an enraged Rook breaks a fresh wall before the burst ends", () => {
  const { game, aim, boss } = encounter(1);
  const shot = { ...aim(game.foes[1]), source: game.foes[1] };
  shot.target.duck = 1;
  game.impact(shot);
  assert.equal(game.walls[shot.target.lane].hp, 35);
  boss.enraged = true;
  const burst = { ...aim(boss), source: boss };
  const h = burst.target;
  game.walls[h.lane].hp = 100;
  h.duck = 1;
  for (let n = 0; n < burst.rounds; n++) game.impact(burst);
  assert.equal(game.walls[h.lane].hp, 0);
  assert.ok(h.hp < h.max);
});

test("Kraken and Harpooners pierce a crouched target's wall, but Auto rolls out of their line", () => {
  for (const [site, wave] of [
    [5, 3],
    [2, 2],
  ]) {
    const { game, aim, boss } = encounter(site, wave);
    game.elapsed = 1.5;
    const mark = aim(boss);
    const h = mark.target;
    h.duck = 1;
    assert.ok(mark.pierceCover);
    assert.equal(intercept(mark), "hit");
    mark.left = 0.5;
    game.survivor(h, step, {});
    assert.ok(h.roll);
    for (let i = 0; i < 30; i++) game.traverse(h, step);
    assert.equal(intercept(mark), "dodge");
  }
});

test("Furnace exposes a vulnerable core when aiming, and Meltdown demolishes cover", () => {
  const { game, aim, boss } = encounter(4);
  assert.equal(damage(game, boss), 7);
  assert.equal(damage(game, boss, true), 20);
  const mark = aim(boss);
  assert.equal(damage(game, boss), 20);
  boss.enraged = true;
  assert.equal(damage(game, boss), 30);
  mark.target.duck = 1;
  game.impact({ ...mark, source: boss });
  assert.equal(game.walls[mark.target.lane].hp, 0);
  assert.equal(mark.target.hp, mark.target.max);
});

test("Welder prioritises damaged heavy allies over a more severely wounded rifleman", () => {
  const { game, aim, boss } = encounter(4);
  const [welder, , , rifle] = game.foes;
  rifle.hp -= 180;
  boss.hp -= 120;
  aim(welder);
  assert.equal(welder.aid.target, boss);
  for (let i = 0; i < 95 && welder.aid; i++) game.raider(welder, step);
  assert.equal(boss.hp, boss.max - 20);
  assert.equal(rifle.hp, rifle.max - 180);
});

test("Hunters and Stag move across the firing line, then stand still to aim", () => {
  const { game, aim, boss } = encounter(7);
  for (const foe of [game.foes[0], boss]) {
    let max = 0;
    for (let i = 0; i < 100; i++) {
      game.elapsed += step;
      game.raider(foe, step);
      max = Math.max(max, Math.abs(foe.x - foe.home));
    }
    assert.ok(max > 1);
    aim(foe);
    const x = foe.x;
    for (let i = 0; i < 20; i++) {
      game.elapsed += step;
      game.raider(foe, step);
    }
    assert.equal(foe.x, x);
    assert.equal(foe.speed, 0);
  }
});

test("Oracle and Hexers drain only damage actually inflicted and cannot revive after firing", () => {
  const { game, aim, boss } = encounter(9);
  for (const foe of [game.foes[1], boss]) {
    foe.hp -= 100;
    const shot = { ...aim(foe), source: foe };
    const h = shot.target;
    h.duck = 1;
    game.impact(shot);
    assert.equal(foe.hp, foe.max - 100);
    h.duck = 0;
    game.shield = 1;
    const before = h.hp;
    game.impact(shot);
    assert.equal(foe.hp, foe.max - 100 + before - h.hp);
    assert.ok(foe.hp > foe.max - 100);
    foe.hp = 0;
    game.impact(shot);
    assert.equal(foe.hp, 0);
  }
});

test("Sentinel and Regent lose their body armour with the last escort", () => {
  for (const slot of [1, 2]) {
    const { game } = encounter(11);
    const foe = game.foes[slot];
    assert.ok(guarded(foe, game.foes));
    assert.equal(damage(game, foe), 10);
    assert.equal(damage(game, foe, true), 20);
    for (const f of game.foes) if (f !== foe) f.hp = 0;
    assert.equal(guarded(foe, game.foes), false);
    assert.equal(damage(game, foe), 20);
  }
});

test("The equipped original squad can win all six finales on Auto on both difficulties", () => {
  for (const { sites, boss } of regions)
    for (const hard of [false, true]) {
      const gear = [0, 1, 2].map((kind) => ({
        kind,
        level: 6,
        armour: 2,
        gear: 2,
        mod: 1,
        perk: 1,
        path: 1,
      }));
      let phase = 0,
        attacks = 0,
        last = -1,
        enragedShots = 0;
      const game = new Battle(
        (event, subject) => {
          if (event === "bossPhase") phase++;
          if (event === "shot" && isBoss(subject.source)) {
            // Consecutive burst rounds share a single warning.
            if (game.time - last > 0.5) attacks++;
            last = game.time;
            if (subject.source.enraged) enragedShots++;
          }
        },
        sites[1],
        gear,
        hard,
      );
      game.start();
      let breaks = 0;
      for (
        let i = 0;
        i < 120 / step && ["play", "break"].includes(game.mode);
        i++
      ) {
        if (game.mode === "break" && breaks < game.wave) {
          const pack = offer(game);
          equip(game, pack, pack.auto);
          breaks++;
        }
        game.tick();
      }
      const id = boss + (hard ? " Hard" : " Normal");
      assert.equal(game.mode, "won", id);
      assert.equal(game.kills, 12, id);
      assert.equal(phase, 1, id);
      assert.ok(attacks >= 2, id);
      assert.ok(enragedShots > 0, id);
    }
});
