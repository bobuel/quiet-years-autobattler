import test from "node:test";
import assert from "node:assert/strict";
import { Battle, head, hitZone, living, step } from "../battle.mjs";
import { offer, equip, score } from "../campaign.mjs";

function until(battle, check, input = {}, timeout = 5) {
  for (let i = 0; i < timeout / step && !check(); i++) battle.tick(input);
  assert.ok(check(), `Timed out in wave ${battle.wave} at ${battle.time}s`);
}

// Let just one opponent act. Keep live squadmates, the real firing line, all
// barricades and projectiles so the tests can exercise the whole attack.
function isolate(role) {
  const log = [];
  const battle = new Battle(
    (type, data, value) => {
      log.push({ type, data, value, time: battle.time });
    },
    role === "Gunner" ? 1 : 2,
  );
  if (role === "Warden") {
    battle.wave = 3;
    battle.deploy();
  }
  const foe = battle.foes.find((a) => a.role === role);
  for (const unit of battle.all) unit.cd = unit.skill = 120;
  foe.cd = foe.skill = 0;
  battle.start();
  const hero = battle.heroes[1];
  battle.select(hero);
  const events = (kind) => log.filter((e) => e.type === kind);
  return { battle, hero, foe, events };
}

for (const action of ["block", "dodge"]) {
  test(`Gunner locks one position for all three rounds · ${action}`, () => {
    const { battle, hero, foe, events } = isolate("Gunner");
    until(battle, () => foe.mark);
    const { x, z } = foe.mark;
    assert.equal(foe.mark.target, hero);
    const input = action === "block" ? { duck: true } : { x: 1 };
    until(battle, () => !foe.mark && !battle.shots.length, input);
    assert.equal(events("warning").length, 1);
    const shots = events("shot");
    assert.equal(shots.length, 3);
    for (const [i, shot] of shots.entries()) {
      assert.equal(shot.data.x, x);
      assert.equal(shot.data.z, z);
      assert.equal(shot.data.target, hero);
      if (i > 0) assert.ok(shot.time - shots[i - 1].time > 0.15);
    }
    assert.equal(events(action).length, 3);
    assert.equal(hero.hp, hero.max);
    assert.equal(battle.walls[1].hp, action === "block" ? 61 : 100);
  });
}

test("A pin cancels the rest of a burst but preserves the round in flight", () => {
  const { battle, hero, foe, events } = isolate("Gunner");
  until(battle, () => battle.shots.length);
  battle.impact({ target: foe, head: true, damage: 20 });
  assert.ok(foe.pinned && !foe.mark);
  until(battle, () => !foe.pinned);
  assert.equal(events("shot").length, 1);
  assert.equal(hero.max - hero.hp, events("shot")[0].data.damage);
});

test("Medic heals the most wounded living ally, then fires during cooldown", () => {
  const { battle, foe, events } = isolate("Medic");
  const [patient, other] = battle.foes;
  patient.hp -= 45;
  other.hp -= 35;
  battle.tick();
  assert.equal(foe.aid.target, patient);
  until(battle, () => foe.aid.left < 0.1);
  assert.equal(patient.max - patient.hp, 45);
  until(battle, () => !foe.aid);
  assert.equal(patient.max, patient.hp);
  assert.equal(other.max - other.hp, 35);
  assert.equal(events("enemyHeal").length, 1);
  assert.equal(events("enemyHeal")[0].value, 45);
  assert.equal(events("enemyHeal")[0].data, patient);
  until(battle, () => events("shot").length);
  assert.equal(events("shot")[0].data.source, foe);
});

for (const action of ["pin", "patient down", "medic down"]) {
  test(`Medic cancels a pending heal · ${action}`, () => {
    const { battle, foe, events } = isolate("Medic");
    const patient = battle.foes[0];
    patient.hp -= 80;
    battle.tick();
    assert.equal(foe.aid.target, patient);
    battle.impact({
      target: action === "patient down" ? patient : foe,
      head: true,
      damage: action === "pin" ? 20 : 500,
    });
    until(battle, () => battle.time > 2);
    assert.equal(foe.aid, null);
    assert.equal(events("enemyHeal").length, 0);
    assert.equal(patient.hp, action === "patient down" ? 0 : patient.max - 80);
  });
}

test("Warden armour reduces body damage and leaves the raised head exposed", () => {
  const { battle, foe } = isolate("Warden");
  battle.impact({ target: foe, damage: 40 });
  assert.equal(foe.max - foe.hp, 24);
  assert.equal(hitZone(foe, foe.x, head(foe)), "head");
  battle.impact({ target: foe, damage: 40, head: true });
  assert.equal(foe.max - foe.hp, 64);
});

test("Warden finishes the marked shot and switches to five-round bursts at half health", () => {
  const { battle, foe, events } = isolate("Warden");
  battle.tick();
  assert.equal(foe.mark.rounds, 1);
  const heavy = foe.mark.damage;
  battle.impact({ target: foe, damage: Math.ceil(foe.max / 2), head: true });
  assert.equal(foe.enraged, true);
  assert.equal(foe.mark.rounds, 1);
  until(battle, () => events("shot").length === 1);
  assert.equal(events("shot")[0].data.damage, heavy);
  until(battle, () => foe.mark);
  assert.equal(foe.mark.rounds, 5);
  until(battle, () => !foe.mark);
  assert.equal(events("shot").length, 6);
  assert.equal(events("warning").length, 2);
  assert.equal(events("rage").length, 1);
});

test("Weapon upgrades carry across waves and a new battle restores base damage", () => {
  const { battle, hero } = isolate("Gunner");
  for (const foe of battle.foes) foe.hp = 0;
  battle.tick();
  assert.ok(equip(battle, offer(battle), 0));
  until(battle, () => battle.wave === 2);
  hero.cd = 0;
  until(battle, () => battle.shots.length, { fire: true });
  assert.equal(battle.shots[0].source, hero);
  assert.equal(battle.shots[0].damage, Math.round(5 * 1.2 * 1.1));
  assert.equal(new Battle().heroes[hero.i].power, 1);
});

for (const mission of [1, 2]) {
  test(`Mission ${mission + 1} allows a three-star clear with upgrades, handoffs and scoped shots`, () => {
    const battle = new Battle(undefined, mission);
    battle.start();
    let perks = 0;
    for (let i = 0; i < 90 / step && battle.mode !== "won"; i++) {
      if (battle.mode === "break" && perks < battle.wave) {
        assert.ok(equip(battle, offer(battle), 0));
        perks++;
      }
      if (i % 240 === 0) {
        battle.select(battle.heroes[(i / 240) % 3]);
      }
      const h = battle.player;
      if (
        i % 30 === 29 &&
        (h?.i !== 1 || living(battle.heroes).some((a) => a.max - a.hp >= 32))
      )
        battle.use(h);
      const lock = battle.lock;
      const zoom = h?.i === 2 && !!lock?.hp;
      battle.tick({
        fire: true,
        zoom,
        point: zoom ? { x: lock.x, y: head(lock) } : null,
      });
    }
    assert.equal(battle.mode, "won");
    assert.equal(battle.kills, 12);
    assert.equal(perks, 2);
    assert.equal(living(battle.heroes).length, 3);
    assert.equal(score(battle), 3);
  });
}
