import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Vector3 } from "three";
import {
  Battle,
  barriers,
  living,
  warningOrder,
  intercept,
} from "../battle.mjs";
import { squadFrame } from "../framing.mjs";
import { offer, equip, score, save, records } from "../campaign.mjs";

function rest() {
  const game = new Battle();
  game.start();
  for (const f of game.foes) f.hp = 0;
  game.tick();
  assert.equal(game.mode, "break");
  return game;
}
test("First aid tops up living survivors without reviving casualties", () => {
  const game = rest();
  const [a, b, c] = game.heroes;
  a.hp -= 64;
  b.hp -= 1;
  c.hp = 0;
  const pack = offer(game);
  assert.equal(pack.auto, 1);
  assert.ok(equip(game, pack, 1));
  assert.deepEqual([a.hp, b.hp, c.hp], [a.max - 29, b.max, 0]);
  assert.ok(!equip(game, pack, 1));
  assert.equal(a.hp, a.max - 29);
});
test("Rally resets abilities and an expired choice cannot carry into the next wave", () => {
  const game = rest();
  game.heroes.forEach((h) => (h.skill = 10));
  const expired = offer(game);
  assert.equal(expired.auto, 0);
  assert.ok(equip(game, offer(game), 2));
  assert.ok(game.heroes.every((h) => !h.skill));
  for (let i = 0; i < 170; i++) game.tick();
  assert.ok(!equip(game, expired, 0));
});
test("Campaign stores best star ratings locally and ignores invalid saves", (t) => {
  let data = "broken";
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem() {
        return data;
      },
      setItem(key, v) {
        data = v;
      },
    },
  });
  t.after(() =>
    original
      ? Object.defineProperty(globalThis, "localStorage", original)
      : delete globalThis.localStorage,
  );
  const game = new Battle(undefined, 1);
  const stars = records();
  assert.deepEqual(stars, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  game.mode = "won";
  game.stats.heads = 3;
  save(stars, game);
  assert.equal(score(game), 3);
  game.heroes[0].hp = 0;
  game.stats.heads = 0;
  assert.equal(score(game), 1);
  save(stars, game);
  assert.deepEqual(records(), [0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  game.mode = "lost";
  assert.equal(score(game), 0);
  data = "[17,-5,2]";
  assert.deepEqual(records(), [0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
});

for (const [w, h] of [
  [320, 650],
  [390, 844],
  [667, 375],
  [768, 1024],
  [844, 390],
  [1280, 720],
  [1920, 800],
]) {
  test(`Squad frame keeps both flanks and the four target positions on screen at ${w} × ${h}`, () => {
    const game = new Battle();
    const camera = new PerspectiveCamera(45, w / h, 0.07, 175);
    for (const layout of ["start", "forward", "rear"]) {
      if (layout === "forward")
        for (const [i, j] of [
          [0, 3],
          [2, 4],
        ]) {
          game.heroes[i].x = barriers[j].x;
          game.heroes[i].z = barriers[j].z + 0.8;
        }
      if (layout === "rear") for (const a of game.heroes) a.z = 6;
      for (const hnd of [null, ...game.heroes])
        for (const reduced of [false, true]) {
          game.select(hnd);
          const { x, y, z, tx, ty, tz, fov } = squadFrame(game, w, h, reduced);
          camera.fov = fov;
          camera.position.set(x, y, z);
          camera.lookAt(tx, ty, tz);
          camera.updateProjectionMatrix();
          camera.updateMatrixWorld();
          for (const a of living(game.all))
            for (const sx of [-0.42, 0.42])
              for (const sy of [0, 1.95]) {
                const p = new Vector3(a.x + sx, sy, a.z).project(camera);
                assert.ok(
                  Math.abs(p.x) < 0.96 && p.y > -0.7 && p.y < 0.78,
                  `${layout} ${hnd?.i} subject ${a.i} projects at ${p.x}, ${p.y}`,
                );
              }
        }
    }
  });
}

test("An incoming round outranks a dodged burst in the scope and on the squad HUD", () => {
  const game = new Battle(undefined, 2);
  game.start();
  game.select(game.heroes[1]);
  for (let n = 0; n < 134; n++)
    game.tick({ fire: true, zoom: true, x: n < 24 ? 1 : n >= 120 ? -1 : 0 });
  const foes = living(game.foes).filter((f) => f.mark?.target === game.player);
  foes.sort((a, b) => a.mark.left - b.mark.left);
  assert.equal(intercept(foes[0].mark), "dodge");
  foes.sort(warningOrder);
  assert.equal(intercept(foes[0].mark), "hit");
});
