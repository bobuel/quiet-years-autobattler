import test from "node:test";
import assert from "node:assert/strict";
import { Battle } from "../battle.mjs";
import { records, save, offer, equip } from "../campaign.mjs";
import {
  award,
  equipItem,
  ids,
  levelOf,
  loadouts,
  nextReward,
  pathTier,
  persist,
  profileKey,
  progress,
  restore,
  restoreStock,
  slots,
  thresholds,
  unlocked,
} from "../progress.mjs";

// Keep the campaign and squad keys independent and restore the environment
// after each test, even with Node's shared-process test runner.
function storage(t) {
  const old = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const values = new Map();
  const store = {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, "localStorage", {
    value: store,
    configurable: true,
  });
  t.after(() =>
    old
      ? Object.defineProperty(globalThis, "localStorage", old)
      : delete globalThis.localStorage,
  );
  return store;
}

const xp = (profile) => profile.team.map((i) => profile.members[ids[i]].xp);
function result(mission = 0, hard = false) {
  const game = new Battle(undefined, mission, [], hard);
  game.mode = "won";
  game.wave = 3;
  return game;
}

test("Legacy clears credit all survivors once per map and retain the original star record", (t) => {
  const store = storage(t);
  const oldKey = "the-quiet-years.mission-stars.v1";
  store.setItem(oldKey, "[3,0,1]");
  const profile = restore(records());
  assert.deepEqual(records(), [3, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(xp(profile), [200, 200, 200]);
  assert.deepEqual(
    loadouts(profile).map((k) => k.level),
    [3, 3, 3],
  );
  assert.deepEqual(profile.hardStars, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.ok(equipItem(profile, 1, "gear", 2));
  store.setItem(oldKey, "[3,3,1,2,2]");
  const again = restore(records());
  assert.deepEqual(xp(again), [200, 200, 200]);
  assert.equal(again.members.rosie.gear, 2);
  assert.equal(JSON.parse(store.getItem(profileKey)).version, 1);
});

test("Level bars, rank changes and unlock gates agree at every XP threshold", () => {
  assert.deepEqual(
    thresholds,
    [0, 100, 200, 300, 420, 550, 700, 870, 1060, 1270],
  );
  for (const [i, value] of thresholds.entries()) {
    assert.equal(levelOf(value), i + 1);
    if (i > 0) assert.equal(levelOf(value - 1), i);
    const p = progress({ xp: value });
    assert.equal(p.level, i + 1);
    assert.equal(p.xp, 0);
    assert.equal(p.need, i === 9 ? 0 : thresholds[i + 1] - value);
    assert.equal(p.fill, i === 9 ? 1 : 0);
    assert.equal(pathTier(p.level), [0, 0, 0, 0, 0, 1, 1, 2, 2, 3][i]);
  }
  assert.deepEqual(slots, {
    weapon: [1, 1],
    mod: [1, 2, 4],
    armour: [1, 1, 4],
    gear: [1, 3, 3],
    perk: [1, 5, 5],
    path: [1, 6, 6],
    finish: [1, 7, 9],
  });
  for (const [slot, levels] of Object.entries(slots)) {
    levels.forEach((level, n) => {
      const xp = thresholds[level - 1];
      assert.ok(unlocked({ xp, rare: [] }, slot, n));
      if (level > 1) assert.ok(!unlocked({ xp: xp - 1, rare: [] }, slot, n));
    });
  }
  assert.equal(progress({ xp: 50 }).fill, 0.5);
  assert.equal(nextReward(2), "Weapon mod");
  assert.equal(nextReward(10), "Skill rank III");
});

test("A real Auto win banks team XP exactly once, including individual specialties", (t) => {
  storage(t);
  const profile = restore(records()),
    stars = records();
  const game = new Battle(undefined, 0, loadouts(profile));
  assert.equal(award(profile, game), null);
  game.start();
  let breaks = 0;
  for (let n = 0; n < 60 * 90 && game.mode !== "won"; n++) {
    if (game.mode === "break" && game.wave > breaks) {
      const pack = offer(game);
      assert.ok(equip(game, pack, pack.auto));
      breaks++;
    }
    game.tick();
    if (n === 0 || game.mode === "break")
      assert.equal(award(profile, game), null);
  }
  assert.deepEqual(xp(profile), [0, 0, 0]);
  assert.equal(game.mode, "won");
  assert.equal(breaks, 2);
  const report = award(profile, game, () => 0);
  assert.ok(report.won);
  assert.equal(report.waves, 3);
  const gains = game.heroes.map((h) => 100 + (h.specialty ? 10 : 0));
  assert.deepEqual(
    report.members.map((m) => m.gained),
    gains,
  );
  assert.ok(report.members.every((m) => m.before === 1 && m.level === 2));
  assert.equal(award(profile, game), report);
  assert.equal(profile.wins, 1);
  save(stars, game);
  const loaded = restore(records());
  assert.deepEqual(xp(loaded), gains);
  assert.equal(records()[0], 2);
  assert.equal(loaded.wins, 1);
});

test("Defeat rewards cleared waves and each survivor's own contribution, including fallen teammates", (t) => {
  storage(t);
  const profile = restore(records());
  for (let wave = 1; wave <= 3; wave++) {
    const game = result();
    game.mode = "lost";
    game.wave = wave;
    for (const h of game.heroes) h.hp = 0;
    game.heroes[1].specialty = true;
    const report = award(profile, game);
    const reward = (wave - 1) * 20;
    assert.equal(report.waves, wave - 1);
    assert.deepEqual(
      report.members.map((m) => m.gained),
      [reward, reward + 10, reward],
    );
    assert.equal(report.loot, null);
    assert.equal(award(profile, game), report);
  }
  const loaded = restore(records());
  assert.deepEqual(xp(loaded), [60, 90, 60]);
  assert.equal(loaded.wins, 0);
  assert.equal(loaded.dry, 0);
});

test("Hard grants 50% extra XP and keeps only the highest Hard rating for each mission", (t) => {
  storage(t);
  const profile = restore(records());
  const game = result(4, true);
  game.stats.heads = 3;
  game.heroes[0].specialty = true;
  award(profile, game, () => 0);
  assert.deepEqual(xp(profile), [165, 150, 150]);
  const replay = result(4, true);
  replay.heroes[0].hp = 0;
  award(profile, replay, () => 0);
  const loaded = restore(records());
  assert.deepEqual(loaded.hardStars, [0, 0, 0, 0, 3, 0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(records(), [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(xp(loaded), [315, 300, 300]);
});

test("Rare finishes unlock early for one owner, avoid duplicates and guarantee a drop after two dry runs", (t) => {
  storage(t);
  const profile = restore(records());
  const play = (rng = 0.98, hard = false) =>
    award(profile, result(0, hard), () => rng).loot;
  assert.deepEqual(play(), { i: 2, index: 2 });
  assert.equal(equipItem(profile, 0, "finish", 2), false);
  assert.equal(equipItem(profile, 2, "finish", 2), true);
  assert.equal(play(), null);
  assert.equal(play(), null);
  assert.equal(restore(records()).dry, 2);
  assert.deepEqual(play(), { i: 2, index: 1 });
  assert.equal(profile.dry, 0);
  assert.deepEqual(play(0.01), { i: 0, index: 1 });
  assert.deepEqual(play(0.99, true), { i: 1, index: 2 });
  const again = restore(records());
  assert.deepEqual(again.members.nathan.rare, [1, 2]);
  assert.equal(again.members.nathan.finish, 2);
});

test("Max-level players retain earned equipment without XP overflow or duplicate loot", (t) => {
  storage(t);
  const profile = restore(records());
  for (const member of Object.values(profile.members)) member.xp = 1265;
  const last = award(profile, result());
  assert.ok(
    last.members.every((m) => m.gained === 5 && m.level === 10 && m.fill === 1),
  );
  assert.ok(equipItem(profile, 2, "finish", 2));
  const report = award(profile, result(0, true));
  assert.equal(report.loot, null);
  assert.ok(report.members.every((m) => m.gained === 0));
  assert.deepEqual(xp(restore(records())), [1270, 1270, 1270]);
  assert.equal(restore(records()).members.nathan.finish, 2);
});

test("Equipment is a battle snapshot, temporary supplies and spent ammunition stay out of saves", (t) => {
  storage(t);
  const profile = restore(records());
  award(profile, result(), () => 0);
  for (const [slot, index] of [
    ["mod", 2],
    ["gear", 1],
    ["perk", 1],
    ["mod", 1.5],
    ["mod", -1],
    ["armour", 3],
    ["unknown", 0],
  ]) {
    assert.equal(equipItem(profile, 1, slot, index), false);
  }
  assert.ok(equipItem(profile, 1, "mod", 1));
  const game = new Battle(undefined, 0, loadouts(profile));
  game.start();
  for (const f of game.foes) f.hp = 0;
  game.tick();
  assert.ok(equip(game, offer(game), 0));
  const rosie = game.heroes[1];
  rosie.ammo = 7;
  rosie.hp = 1;
  assert.equal(rosie.kit.mag, 20);
  assert.equal(rosie.power, 1.2);
  const fresh = new Battle(undefined, 0, loadouts(restore(records())))
    .heroes[1];
  assert.equal(fresh.ammo, 20);
  assert.equal(fresh.hp, fresh.max);
  assert.equal(fresh.power, 1);
  assert.ok(equipItem(profile, 1, "weapon", 1));
  assert.equal(rosie.kit.weapon, "SMG");
  assert.ok(equipItem(profile, 0, "finish", 1));
  restoreStock(profile, 0);
  const after = restore(records());
  assert.deepEqual(after.members.arthur.rare, [1]);
  assert.equal(after.members.arthur.finish, 0);
  assert.equal(after.members.arthur.xp, 100);
  assert.equal(after.members.rosie.weapon, 1);
  assert.equal(after.members.rosie.mod, 1);
});

test("Malformed profile values never equip invalid or locked items", (t) => {
  const store = storage(t);
  store.setItem(profileKey, "broken");
  assert.deepEqual(xp(restore(records())), [0, 0, 0]);
  store.setItem(
    profileKey,
    JSON.stringify({
      version: 1,
      members: {
        arthur: { xp: -99, rare: [1, 1, 0, "2"], mod: 2, finish: 1 },
        rosie: { xp: 122345, weapon: 9, path: 2 },
        nathan: { xp: 0.5, armour: 2, gear: 1, rare: true },
      },
      hardStars: ["3", 42, -90],
      wins: -1,
      dry: -1,
    }),
  );
  const profile = restore(records());
  assert.deepEqual(xp(profile), [0, 1270, 0]);
  assert.deepEqual(profile.members.arthur.rare, [1]);
  assert.equal(profile.members.arthur.mod, 0);
  assert.equal(profile.members.arthur.finish, 1);
  assert.equal(profile.members.rosie.weapon, 0);
  assert.equal(profile.members.rosie.path, 2);
  assert.equal(profile.members.nathan.armour, 0);
  assert.equal(profile.members.nathan.gear, 0);
  assert.deepEqual(profile.hardStars, [0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
});

test("Unavailable storage keeps session progress, a later successful write restores persistence", (t) => {
  const store = storage(t);
  const set = store.setItem,
    get = store.getItem;
  store.setItem = store.getItem = () => {
    throw new Error("storage disabled");
  };
  const profile = restore(records());
  assert.equal(profile.stored, false);
  award(profile, result(), () => 0);
  assert.ok(equipItem(profile, 0, "weapon", 1));
  assert.equal(profile.stored, false);
  assert.equal(profile.members.arthur.xp, 100);
  store.setItem = set;
  store.getItem = get;
  assert.ok(persist(profile));
  assert.equal(profile.stored, true);
  const again = restore(records());
  assert.equal(again.members.arthur.weapon, 1);
  assert.equal(again.members.arthur.xp, 100);
});
