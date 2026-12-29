import test from "node:test";
import assert from "node:assert/strict";
import {
  Battle,
  buildKit,
  coordinating,
  enemyIntel,
  living,
  roster,
  step,
} from "../battle.mjs";
import { equip, offer, regions, route } from "../campaign.mjs";

const kinds = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
// Keep guns silent so partial effects and travel times can be observed exactly.
function scene(kind, options = {}, site = 0) {
  const events = [];
  const g = new Battle(
    (type, data, n) => events.push({ type, data, n }),
    site,
    [{ kind, ...options }, { kind: 1 }, { kind: 2 }],
  );
  const [h] = g.heroes;
  g.select(h);
  g.start();
  g.target(g.foes[1]);
  for (const unit of g.all) unit.cd = unit.skill = 90;
  h.skill = 0;
  return {
    g,
    h,
    advance: (frames, input = {}) => {
      for (let i = 0; i < frames; i++) g.tick(input);
    },
    damage: () => g.foes.map((f) => f.max - f.hp),
    log: (name) => events.filter((e) => e.type === name).map((e) => e.data),
  };
}

test("Each recruit has distinct weapons, both mod slots, a signature pack and ranked skills", () => {
  for (const kind of kinds) {
    for (const weapon of [0, 1]) {
      const base = buildKit(kind, { weapon });
      const modified = (options) => buildKit(kind, { weapon, ...options });
      assert.ok(
        base.mag > 0 && base.damage > 0 && base.load > 0 && base.interval > 0,
      );
      assert.equal(base.weapon !== roster[kind].weapon, weapon === 1);
      assert.equal(
        modified({ gear: 1 }).load,
        Math.round(base.load * 0.8 * 100) / 100,
      );
      assert.equal(
        modified({ path: 2, level: 10 }).cooldown,
        Math.round(base.cooldown * 7) / 10,
      );
      assert.equal(modified({ path: 1, level: 6 }).damage, base.damage * 1.05);
      const first = modified({ mod: 1 }),
        second = modified({ mod: 2 });
      if ([7, 8, 13, 15, 16].includes(kind)) {
        assert.equal(first.spread, base.spread * 0.55);
        assert.equal(second.interval, base.interval * 0.8);
        assert.equal(second.spread, base.spread * 1.25);
      } else if (kind === 9) {
        assert.equal(first.mag, base.mag - 4);
        assert.equal(first.load, Math.round((base.load - 0.4) * 100) / 100);
        assert.equal(second.mag, base.mag + 8);
      } else {
        assert.equal(first.spread, base.spread * 0.65);
        assert.equal(
          second.mag,
          base.mag + (kind === 11 || kind === 14 ? 4 : 8),
        );
      }
      if (kind === 8) assert.equal(modified({ gear: 2 }).mag, base.mag + 3);
    }
  }
});

test("Flock pins the line, returns twice and stays with Wren's original target after a switch", () => {
  const { g, h, advance, damage, log } = scene(6, { gear: 2, perk: 2 });
  g.foes[0].cd = 0;
  g.use(h);
  g.use(h);
  g.select(g.heroes[1]);
  g.target(g.foes[3]);
  advance(35);
  assert.ok(g.foes[0].mark);
  assert.deepEqual(damage(), [0, 0, 0, 0]);
  advance(1);
  assert.ok(g.foes.every((f) => f.pinned && !f.mark));
  assert.deepEqual(damage(), [10, 20, 10, 10]);
  advance(36);
  assert.deepEqual(damage(), [20, 40, 20, 20]);
  advance(36);
  assert.equal(log("flock").length, 1);
  assert.equal(log("pin").length, 8);
  assert.deepEqual(damage(), [30, 60, 30, 30]);
  assert.equal(g.abilities.length, 0);
  assert.equal(g.stats.shots, 0);
  assert.ok(h.specialty);
  const other = scene(6, { perk: 1 });
  other.g.use(other.h);
  other.advance(108);
  assert.deepEqual(other.damage(), [45, 45, 45, 45]);
});

test("Tempest starts at the selected Bulwark, pierces its shield and chains to each neighbour once", () => {
  const { g, h, advance, damage, log } = scene(7, { gear: 2, perk: 2 }, 5);
  h.hp -= 40;
  g.target(g.foes[2]);
  g.use(h);
  const targets = log("tempest")[0].targets;
  assert.equal(targets[0], g.foes[2]);
  assert.equal(new Set(targets).size, 4);
  advance(20);
  assert.deepEqual(damage(), [0, 0, 0, 0]);
  advance(1);
  assert.deepEqual(damage(), [0, 0, 85, 0]);
  advance(6);
  assert.equal(targets[1].max - targets[1].hp, 45);
  advance(12);
  assert.deepEqual(
    targets.map((f) => f.max - f.hp),
    [85, 45, 35, 25],
  );
  assert.equal(h.hp, h.max - 8);
  const solo = scene(7, { perk: 1 });
  for (const f of solo.g.foes) if (f !== solo.g.lock) f.hp = 0;
  solo.g.use(solo.h);
  solo.advance(21);
  assert.equal(solo.damage()[1], 75);
  assert.equal(solo.g.abilities.length, 0);
});

test("Nell's Arrow rain hits on three separate ticks and can be upgraded to pierce armour", () => {
  for (const perk of [0, 1, 2]) {
    const { g, h, advance, damage } = scene(8, { perk }, 5);
    g.use(h);
    advance(44);
    const arrow = perk === 1 ? 19 : 14;
    const perHit = [
      arrow,
      arrow + 6,
      perk === 2 ? arrow : Math.round(arrow * 0.4),
      arrow,
    ];
    assert.deepEqual(damage(), [0, 0, 0, 0]);
    for (let n = 1; n <= 3; n++) {
      advance(n === 1 ? 1 : 21);
      assert.deepEqual(
        damage(),
        perHit.map((d) => d * n),
      );
    }
    assert.ok(h.specialty);
  }
});

test("Rampage interrupts a reload, fires automatically at double speed and winds down on Auto", () => {
  const { g, h, advance, log } = scene(9, { perk: 2, gear: 2 });
  h.ammo = 1;
  g.reload(h);
  g.use(h);
  assert.equal(h.ammo, h.kit.mag);
  assert.equal(h.reload, 0);
  assert.equal(h.rampage, 4);
  advance(6);
  assert.equal(h.ammo, h.kit.mag - 1);
  assert.equal(h.cd, h.kit.interval / 2);
  assert.equal(log("shot")[0].damage, 10);
  g.impact({ source: g.foes[0], target: h, x: h.x, damage: 40 });
  assert.equal(h.hp, h.max - 20);
  advance(3);
  assert.equal(h.ammo, h.kit.mag - 2);
  g.select(g.heroes[1]);
  advance(231);
  assert.equal(h.rampage, 0);
  assert.ok(h.specialty);
  const v = scene(9, { perk: 1 });
  v.g.use(v.h);
  v.advance(6);
  assert.equal(v.log("shot")[0].damage, 13);
});

test("Hack interrupts an active warning and redirects three shots into different enemies", () => {
  const { g, h, advance, log, damage } = scene(10, { gear: 2, perk: 1 }, 5);
  const spotter = g.foes[0];
  spotter.cd = 0;
  advance(1);
  assert.ok(spotter.mark);
  g.target(spotter);
  g.use(h);
  assert.equal(spotter.mark, null);
  assert.ok(!coordinating(spotter));
  g.select(g.heroes[1]);
  advance(20);
  assert.equal(log("shot").length, 0);
  advance(1);
  assert.deepEqual(damage(), [15, 0, 0, 0]);
  advance(9);
  assert.deepEqual(damage(), [15, 42, 0, 0]);
  advance(120);
  assert.deepEqual(damage(), [45, 42, 17, 42]);
  assert.equal(log("shot").length, 3);
  assert.ok(log("shot").every((s) => s.source === spotter && s.hacker === h));
  assert.ok(coordinating(spotter));
  assert.ok(h.specialty);
  assert.equal(g.stats.shots, 0);
  assert.equal(g.stats.hits, 0);
  assert.ok(g.heroes.every((a) => a.hp === a.max));
});

test("The last hacked enemy overloads and Override bypasses even a raised shield", () => {
  const { g, h, advance, log } = scene(10, { perk: 2 }, 5);
  const enemy = g.foes[2];
  g.target(enemy);
  for (const f of g.foes) if (f !== enemy) f.hp = 0;
  g.use(h);
  advance(150);
  assert.equal(enemy.hp, enemy.max - 96);
  assert.ok(log("shot").every((s) => s.target === s.source));
  assert.equal(g.abilities.length, 0);
});

test("Atlas staggers a whole wave and repairs only intact barriers", () => {
  const { g, h, advance, damage } = scene(11, { gear: 2, perk: 2 });
  h.hp -= 50;
  g.walls[0].hp = 0;
  g.walls[1].hp = 35;
  g.walls[2].hp = 93;
  g.use(h);
  advance(47);
  assert.deepEqual(damage(), [0, 0, 0, 0]);
  advance(1);
  assert.deepEqual(damage(), [45, 70, 45, 45]);
  assert.ok(g.foes.every((f) => f.pinned > 0));
  assert.deepEqual(
    g.walls.map((w) => w.hp),
    [0, 60, 100, 100, 100],
  );
  assert.equal(h.hp, h.max - 10);
  const alt = scene(11, { perk: 1 });
  alt.g.use(alt.h);
  alt.advance(48);
  assert.deepEqual(alt.damage(), [60, 85, 60, 60]);
});

test("A stalled signature cannot spill over to the next wave or earn credit for dead targets", () => {
  for (const kind of kinds) {
    const { g, h, advance } = scene(kind);
    g.use(h);
    for (const f of g.foes) f.hp = 0;
    advance(125);
    assert.equal(g.mode, "break");
    assert.equal(g.abilities.length, 0);
    assert.equal(h.rampage, 0);
    assert.equal(h.specialty, false);
    while (g.mode === "break") g.tick();
    assert.equal(g.wave, 2);
    assert.ok(g.foes.every((f) => f.hp === f.max && !f.hacked && !f.pinned));
  }
});

test("Each trial has a unique two-wave briefing and can be cleared on Auto or with handoffs", () => {
  const trials = new Set();
  for (const kind of kinds) {
    const site = kind < 12 ? route[kind - 6] : regions[kind - 12].sites[1];
    assert.equal(new Battle(undefined, site).waves, 3);
    trials.add(
      JSON.stringify(
        [1, 2].map((w) => enemyIntel(site, w, false, kind).map((f) => f.role)),
      ),
    );
    for (const hard of [false, true]) {
      const g = new Battle(
        undefined,
        site,
        [{ kind: 0 }, { kind }, { kind: 2 }],
        hard,
        kind,
      );
      assert.equal(g.waves, 2);
      assert.equal(g.recruit, kind);
      g.start();
      let prev = 0,
        breaks = 0;
      for (
        let t = 0;
        t < 90 / step && g.mode !== "lost" && g.mode !== "won";
        t++
      ) {
        if (prev !== g.wave) {
          prev = g.wave;
          assert.deepEqual(
            g.foes.map((f) => [f.role, f.max]),
            enemyIntel(site, prev, hard, kind).map((f) => [f.role, f.hp]),
          );
        }
        if (g.mode === "break" && breaks < g.wave) {
          const pack = offer(g);
          equip(g, pack, hard ? 0 : pack.auto);
          breaks++;
        }
        if (hard) {
          if (t % 220 === 0) g.select(g.heroes[(t / 220) % 3]);
          if (t % 30 === 29) g.use(g.player);
        }
        g.tick({ fire: hard });
      }
      assert.equal(g.mode, "won", roster[kind].name);
      assert.equal(g.kills, 8);
      assert.equal(breaks, 1);
      assert.ok(living(g.heroes).length);
      assert.ok(g.heroes[1].specialty);
    }
  }
  assert.equal(trials.size, kinds.length);
});
