import { test } from "node:test";
import assert from "node:assert/strict";
import { Battle, step } from "../battle.mjs";
import { combos } from "../combos.mjs";
import { comboDirector, releaseTime } from "../comboMotion.mjs";

function cast(recipe) {
  const director = comboDirector();
  const team = [...recipe.members];
  if (team.length < 3) team.push([0, 1, 2].find((k) => !team.includes(k)));
  const hits = [];
  const game = new Battle(
    (name, effect) => {
      if (name === "combo" || name === "comboHit") {
        director.event(name, effect, game.time);
        if (name === "comboHit")
          hits.push({ time: game.time, targets: effect.targets });
      }
    },
    0,
    team.reverse().map((kind) => ({ kind })),
    false,
    null,
    recipe.id,
  );
  for (const unit of game.all) unit.skill = unit.cd = unit.droneWait = 100;
  game.start();
  game.select(game.heroes[0]);
  game.target(game.foes[0]);
  game.comboCharge = 1;
  assert.equal(game.useCombo(), true);
  return { game, director, hits };
}

test("All team attacks wind up, release in sequence, land on tick 36 and blend out", () => {
  for (const recipe of combos) {
    const { game, director, hits } = cast(recipe);
    const releases = new Set();
    for (const h of game.comboMembers) {
      const at = releaseTime(recipe, h.kind);
      assert.ok(Math.abs(at / step - Math.round(at / step)) < 1e-6);
      assert.ok(at >= 0.25 && at <= 0.46);
      releases.add(at);
    }
    assert.equal(releases.size, recipe.members.length);
    const fired = [];
    for (let n = 0; n < 66; n++) {
      if (n === 10) game.select(game.heroes[2]);
      if (n === 21) game.select(null);
      for (const h of game.heroes) {
        const cue = director.sample(h, game.time);
        if (!n || n >= 62 || !game.comboMembers.includes(h)) {
          assert.equal(cue, null);
          continue;
        }
        assert.equal(cue.id, recipe.id);
        assert.ok(cue.mix > 0 && cue.mix <= 1);
        if (n === 9) assert.equal(cue.drive, 0);
        if (Math.abs(cue.t) < 1e-6) {
          assert.equal(cue.mix, 1);
          assert.equal(cue.load, 1);
          assert.ok(cue.drive > 0.999);
          assert.ok(cue.kick < 1e-6);
          fired.push(h.kind);
        }
      }
      assert.equal(hits.length, n < 36 ? 0 : 1);
      game.tick();
    }
    assert.deepEqual(
      fired,
      [...recipe.members].sort(
        (a, b) => releaseTime(recipe, a) - releaseTime(recipe, b),
      ),
    );
    assert.ok(Math.abs(hits[0].time - 0.6) < 1e-6);
    assert.ok(hits[0].targets.length);
  }
});

test("A dodge, leap or death takes precedence and a broken cast exits early", () => {
  const { game, director, hits } = cast(
    combos.find((c) => c.id === "twin-fangs"),
  );
  const [nell, stag] = game.comboMembers;
  for (let n = 0; n < 12; n++) game.tick();
  for (const action of ["roll", "leap"]) {
    nell[action] = { phase: 0.5 };
    assert.equal(director.sample(nell, game.time), null);
    delete nell[action];
  }
  stag.hp = 0;
  assert.equal(director.sample(stag, game.time), null);
  for (let n = 0; n < 36; n++) game.tick();
  assert.deepEqual(hits[0].targets, []);
  assert.equal(director.sample(nell, game.time), null);
  director.reset();
  assert.equal(director.sample(nell, 0.21), null);
});
