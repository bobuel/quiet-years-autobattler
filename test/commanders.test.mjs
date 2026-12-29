import assert from "node:assert/strict";
import test from "node:test";
import {
  Battle,
  bossRoles,
  center,
  head,
  height,
  hitZone,
  isBoss,
  step,
} from "../battle.mjs";
import { regions } from "../campaign.mjs";

// A live third wave without ordinary gunfire. The default target has no
// armour, while the Docks have a Warden for testing piercing and lifesteal.
function range(kind, options = {}, site = 0, slot = 0) {
  const events = [];
  const g = new Battle(
    (type, payload, value) => events.push({ type, payload, value }),
    site,
    [{ kind, ...options }, { kind: 1 }, { kind: 2 }],
  );
  g.wave = 3;
  g.deploy();
  g.start();
  const [h] = g.heroes,
    foe = g.foes[slot];
  g.select(h);
  g.target(foe);
  for (const a of g.all) a.skill = a.cd = 120;
  h.skill = 0;
  const advance = (n) => {
    for (let j = 0; j < n; j++) g.tick();
  };
  const log = (name) => events.filter((e) => e.type === name);
  return { g, h, foe, advance, log };
}

test("Recruited commanders stay hero-sized and can fight their enemy counterpart without activating its phase", () => {
  for (const [index, name] of bossRoles.entries()) {
    const { g, h, foe, log } = range(
      12 + index,
      {},
      regions[index].sites[1],
      2,
    );
    assert.equal(h.kit.name, name);
    assert.equal(foe.role, name);
    assert.ok(isBoss(foe));
    assert.equal(isBoss(h), false);
    assert.equal(height(h), 1);
    g.impact({ source: foe, target: h, x: h.x, damage: Math.ceil(h.max / 2) });
    assert.equal(h.hp, Math.floor(h.max / 2));
    assert.equal(h.enraged, false);
    assert.equal(log("bossPhase").length, 0);
  }
});

test("Rook's six shots retarget after a kill, follow through a handoff and never count as manual shots", () => {
  const { g, h, foe, log, advance } = range(12, { gear: 2, perk: 1 });
  foe.hp = 29;
  const ammo = h.ammo;
  g.use(h);
  g.use(h);
  g.select(g.heroes[1]);
  g.target(g.foes[3]);
  advance(8);
  assert.equal(log("impact").length, 0);
  advance(1);
  assert.equal(g.kills, 1);
  advance(45);
  const impacts = log("impact");
  assert.deepEqual(
    impacts.map(({ value }) => value),
    [29, 29, 29, 29, 29, 74],
  );
  assert.deepEqual(
    impacts.map((e) => e.payload.target.i),
    [3, 4, 4, 4, 4, 4],
  );
  assert.equal(log("barrage").length, 1);
  assert.equal(log("signatureHit").length, 6);
  assert.ok(
    impacts.every(
      (e, i) => e.payload.signature === "barrage" && e.payload.index === i,
    ),
  );
  assert.equal(h.ammo, ammo);
  assert.equal(g.stats.shots, 0);
  assert.equal(g.stats.hits, 0);
  assert.ok(h.specialty);
  const piercing = range(12, { perk: 2 }, 2, 1);
  piercing.g.use(piercing.h);
  piercing.advance(9);
  assert.equal(piercing.foe.max - piercing.foe.hp, 24);
});

test("Kraken skewers two separate targets through armour and delays or interrupts their attacks", () => {
  const { g, h, foe, log, advance } = range(13, { gear: 2, perk: 2 }, 2, 1);
  foe.cd = 0;
  g.raider(foe, step);
  const old = foe.mark.duration;
  g.use(h);
  advance(18);
  assert.equal(foe.hp, foe.max - 90);
  assert.equal(foe.mark.duration, old + 2);
  advance(18);
  const pulses = log("signatureHit");
  assert.equal(pulses.length, 2);
  assert.notEqual(pulses[0].payload.target, pulses[1].payload.target);
  const pin = range(13, { perk: 1 });
  pin.g.use(pin.h);
  pin.advance(36);
  assert.equal(pin.g.foes.filter((f) => f.pinned).length, 2);
});

test("Furnace pins two targets and pulses three times, emitting a distinct effect for each burn", () => {
  const { g, h, advance, log } = range(14, { gear: 2, perk: 1 });
  g.use(h);
  advance(26);
  assert.equal(log("pin").length, 0);
  advance(1);
  assert.ok(g.foes[0].pinned && g.foes[1].pinned);
  advance(54);
  assert.deepEqual(
    g.foes.map((f) => f.max - f.hp),
    [150, 84, 0, 0],
  );
  assert.deepEqual(
    log("signatureHit").map((e) => e.payload.index),
    [0, 0, 1, 1, 2, 2],
  );
  const piercing = range(14, { perk: 2 }, 2, 1);
  piercing.g.use(piercing.h);
  piercing.advance(27);
  assert.equal(piercing.foe.max - piercing.foe.hp, 32);
});

test("Stag readies a roll and places one piercing Hunt mark that even Rosie can consume", () => {
  const { g, h, foe, log, advance } = range(15, { gear: 2, perk: 1 }, 2, 1);
  h.rollCD = 2;
  g.use(h);
  assert.equal(h.rollCD, 0);
  advance(29);
  assert.equal(foe.max - foe.hp, 160);
  assert.equal(foe.tag, 4);
  for (let n = 0; n < 2; n++)
    g.impact({ source: g.heroes[1], target: foe, damage: 20, pierce: true });
  assert.equal(foe.max - foe.hp, 160 + 30 + 20);
  assert.equal(foe.tag, 0);
  assert.deepEqual(
    log("tagHit").map((e) => e.value),
    [50],
  );
  const pin = range(15, { perk: 2 });
  pin.g.use(pin.h);
  pin.advance(29);
  assert.ok(pin.foe.pinned);
  assert.equal(pin.foe.huntBonus, 25);
});

test("Oracle heals from actual damage and selects the weakest living ally on each pulse", () => {
  const { g, h, foe, log, advance } = range(16, { gear: 2, perk: 1 });
  const [, a, b] = g.heroes;
  a.hp = 10;
  b.hp = 22;
  foe.hp = 9;
  g.use(h);
  advance(21);
  assert.equal(a.hp, 17);
  advance(21);
  assert.equal(a.hp, 53);
  advance(21);
  assert.equal(b.hp, 58);
  assert.deepEqual(
    log("signatureHit").map((e) => e.payload.healer.i),
    [1, 1, 2],
  );
  const piercing = range(16, { perk: 2 }, 2, 1);
  piercing.g.heroes[2].hp = 0;
  piercing.h.hp -= 40;
  piercing.g.use(piercing.h);
  piercing.advance(21);
  assert.equal(piercing.h.hp, piercing.h.max - 21);
  assert.equal(piercing.g.heroes[2].hp, 0);
});

test("Regent's Edict protects the squad, skips fallen shooters and preserves Arthur's longer shield", () => {
  const { g, h, foe, log, advance } = range(17, { gear: 2, perk: 1 });
  g.use(h);
  assert.equal(g.shield, 3);
  g.impact({ source: foe, target: h, x: h.x, damage: 40 });
  assert.equal(h.hp, h.max - 8);
  advance(12);
  g.heroes[1].hp = 0;
  advance(18);
  assert.equal(foe.max - foe.hp, 110);
  assert.deepEqual(
    log("signatureHit").map((e) => e.payload.source.i),
    [0, 2],
  );
  assert.ok(h.specialty);
  const piercing = range(17, { perk: 2 }, 2, 1);
  piercing.g.shield = 4;
  piercing.g.shieldOwner = piercing.g.heroes[1];
  piercing.g.shieldTrigger = true;
  piercing.g.use(piercing.h);
  assert.equal(piercing.g.shield, 4);
  assert.equal(piercing.g.shieldOwner, piercing.g.heroes[1]);
  assert.ok(piercing.g.shieldTrigger);
  piercing.advance(30);
  assert.equal(piercing.foe.max - piercing.foe.hp, 129);
});

test("Pinned Hunters and Stag stop moving and cannot be shot through the parapet", () => {
  const { g, advance } = range(15, {}, 7);
  for (const foe of [g.foes[0], g.foes[2]]) {
    const x = foe.x;
    assert.equal(hitZone(foe, x, center(foe)), "body");
    g.pin(foe);
    advance(20);
    assert.equal(foe.duck, 1);
    assert.equal(foe.x, x);
    assert.equal(hitZone(foe, x, center(foe)), null);
    assert.equal(hitZone(foe, x, head(foe)), head(foe) < 0.89 ? null : "head");
    advance(65);
    assert.equal(foe.duck, 0);
    assert.equal(hitZone(foe, foe.x, head(foe)), "head");
  }
});
