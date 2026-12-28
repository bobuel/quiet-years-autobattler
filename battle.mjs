// Pure fixed-step combat. Telegraphs, tracers and impacts share one immutable aim point.
export const step = 1 / 60;
export const kit = [
  {
    name: "Arthur",
    role: "Guard",
    ability: "Shield",
    hp: 164,
    cooldown: 13,
    damage: 9,
    interval: 0.46,
  },
  {
    name: "Rosie",
    role: "Medic",
    ability: "Heal",
    hp: 112,
    cooldown: 12,
    damage: 7,
    interval: 0.38,
  },
  {
    name: "Nathan",
    role: "Scout",
    ability: "Volley",
    hp: 126,
    cooldown: 10,
    damage: 24,
    interval: 1.05,
  },
];
export const barriers = [-3.25, 0, 3.25].map((x) => ({
  x,
  z: x === 0 ? 3.82 : 2.75,
}));
export const living = (list) => list.filter((a) => a.hp > 0);
const clamp = (v, l, h) => Math.max(l, Math.min(h, v));
function unit(i, x, z, max) {
  return {
    i,
    x,
    z,
    home: x,
    start: z,
    max,
    hp: max,
    cd: 0,
    skill: 0,
    recoil: 0,
    hit: 0,
    duck: 0,
    speed: 0,
    aim: 0,
    down: 0,
    mark: null,
    focus: null,
  };
}
export const behind = (a) =>
  barriers.find(
    (b) => Math.abs(a.x - b.x) < 1.14 && a.z > b.z && a.z - b.z < 1.85,
  );
export const danger = (game, h) =>
  game.foes.some(
    (f) => f.mark?.target === h && Math.abs(f.mark.x - h.x) < 0.44,
  );
// The crosshair and the impact resolver use identical lateral tolerance and cover depth.
export function intercept(shot) {
  const { target: h } = shot;
  if (h.i >= 3) return "hit";
  if (Math.abs(h.x - shot.x) > 0.44) return "dodge";
  const wall = behind(h);
  if (wall && h.duck >= 0.78 && Math.abs(shot.x - wall.x) < 1.16) return wall;
  return "hit";
}
const checkpoint = (a) => ({ x: a.x, z: a.z, y: 1.4 });
export class Battle {
  constructor(send = () => {}) {
    this.send = send;
    this.heroes = kit.map((k, i) =>
      unit(i, barriers[i].x, barriers[i].z + 0.8, k.hp),
    );
    this.foes = [0, 1, 2, 3].map((j) => unit(3 + j, (j - 1.5) * 3.4, -8.45, 1));
    this.all = this.heroes.concat(this.foes);
    this.player = this.lock = null;
    this.shots = [];
    this.time = this.kills = this.shield = 0;
    this.wave = 1;
    this.mode = "ready";
    this.seed = 127;
    this.deploy();
  }
  random() {
    return (
      (this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0) /
      4294967296
    );
  }
  deploy() {
    this.elapsed = 0;
    this.foes.forEach((f, j) => {
      const role = [
        ["Raider", "Raider", "Rifle", "Raider"],
        ["Rifle", "Raider", "Raider", "Rifle"],
        ["Raider", "Rifle", "Captain", "Raider"],
      ][this.wave - 1][j];
      const max =
        [160, 220, 250][this.wave - 1] *
        (role === "Captain" ? 1.65 : role === "Rifle" ? 0.82 : 1);
      Object.assign(f, unit(f.i, f.home, f.start, Math.round(max)), {
        role,
        cd: [1.55, 0.55, 2.12, 1.04][j],
        turn: 0,
      });
    });
    this.heroes.forEach((h) => {
      h.focus = this.preferred(h);
    });
    this.lock = this.player?.focus || null;
  }
  preferred(h) {
    return living(this.foes).sort(
      (a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x),
    )[0];
  }
  start() {
    if (this.mode === "ready") this.mode = "play";
  }
  select(a) {
    if (a && !a.hp) return;
    this.player = a;
    this.lock = a ? this.preferred(a) : null;
    if (a) a.focus = this.lock;
    this.send("switch", a);
  }
  target(a) {
    if (!this.player || !a?.hp) return;
    this.player.focus = this.lock = a;
  }
  cycle() {
    const choices = living(this.foes);
    this.target(choices[(choices.indexOf(this.lock) + 1) % choices.length]);
  }
  use(h) {
    if (
      !h?.hp ||
      h.skill > 0 ||
      this.mode !== "play" ||
      !living(this.foes).length
    )
      return;
    h.skill = kit[h.i].cooldown;
    if (h.i === 0) this.shield = 4;
    if (h.i === 1)
      for (const a of living(this.heroes)) {
        const gain = Math.min(40, a.max - a.hp);
        a.hp += gain;
        if (gain) this.send("heal", a, gain);
      }
    if (h.i === 2) h.volley = 0.4;
    this.send("ability", h);
  }
  shoot(a, point, damage) {
    const shot = { ...point, source: a, damage, left: 0.15 };
    this.shots.push(shot);
    a.recoil = 0.14;
    this.send("shot", shot);
  }
  impact(s) {
    const h = s.target;
    if (!h.hp) return;
    const check = intercept(s);
    if (check === "dodge") {
      this.send("dodge", s);
      return;
    }
    if (check !== "hit") {
      this.send("block", s, check);
      return;
    }
    const amount = Math.min(
      h.hp,
      Math.round(s.damage * (h.i < 3 && this.shield > 0 ? 0.2 : 1)),
    );
    h.hp -= amount;
    h.hit = 0.26;
    this.send("impact", s, amount);
    if (h.hp) return;
    h.mark = null;
    if (h.i >= 3) this.kills++;
    else if (h === this.player) this.select(living(this.heroes)[0] || null);
    this.send("fall", h);
  }
  move(h, mx, mz, dt) {
    const scale = (dt * 4.25) / Math.max(1, Math.hypot(mx, mz));
    const x = clamp(h.x + scale * mx, -5.43, 5.43),
      z = clamp(h.z + scale * mz, 3.31, 6);
    // Slide along cover and squadmates. All three stations are accessible from the back lane.
    const free = (x, z) =>
      !barriers.some((b) => Math.abs(b.x - x) < 1.39 && z < b.z + 0.54) &&
      !this.heroes.some(
        (v) => v !== h && v.hp && Math.hypot(v.x - x, v.z - z) < 0.63,
      );
    const old = h.x,
      oldZ = h.z;
    if (free(x, h.z)) h.x = x;
    if (free(h.x, z)) h.z = z;
    h.speed = (h.x - old || h.z - oldZ) / (4.25 * dt);
  }
  survivor(h, dt, input) {
    const manual = h === this.player,
      k = kit[h.i];
    const threatened = danger(this, h);
    let duck = false;
    if (manual) {
      this.move(h, input.x || 0, input.z || 0, dt);
      duck = input.duck;
      if (!this.lock?.hp) this.lock = this.preferred(h);
      h.focus = this.lock;
    } else {
      const dx = h.home - h.x,
        dz = h.start - h.z;
      this.move(
        h,
        clamp(dx * 3, -1, 1),
        Math.abs(dx) > 0.15
          ? clamp((4.85 - h.z) * 3, -1, 1)
          : clamp(dz * 3, -1, 1),
        dt,
      );
      if (!h.focus?.hp) h.focus = this.preferred(h);
      if (!h.skill && this.elapsed > 2.3) {
        if (h.i === 1 && living(this.heroes).some((a) => a.max - a.hp >= 39))
          this.use(h);
        if (
          h.i === 0 &&
          this.foes.some((a) => a.mark?.target.hp && a.mark.left < 0.3) &&
          this.elapsed > 4
        )
          this.use(h);
        if (h.i === 2 && living(this.foes).length >= 3 && this.elapsed > 3.6)
          this.use(h);
      }
      // AI prioritises the lethal marksman and takes cover against some ordinary shots.
      if (
        threatened &&
        this.foes.some(
          (f) => f.mark?.target === h && f.mark.left < 0.55 && f.mark.guard,
        )
      )
        h.brace = 0.8;
      h.brace = Math.max(0, (h.brace || 0) - dt);
      duck = h.brace > 0;
    }
    const burst = h.volley > 0;
    const holding = duck && behind(h) && !burst;
    h.duck = clamp(h.duck + (holding ? 5 : -6) * dt, 0, 1);
    const attack = !holding && (burst || !manual || input.fire) && h.focus?.hp;
    h.aim = clamp(h.aim + (attack || h.recoil > 0 ? 9 : -4) * dt, 0, 1);
    if (!attack || h.aim < 0.82 || h.duck > 0.06) return;
    if (burst) {
      h.volley = 0;
      for (const f of living(this.foes))
        this.shoot(h, { ...checkpoint(f), target: f }, 32);
    } else if (!h.cd) {
      h.cd = k.interval;
      this.shoot(
        h,
        { ...checkpoint(h.focus), target: h.focus },
        k.damage * (manual ? 1.55 : 1),
      );
    }
  }
  raider(f, dt) {
    if (f.mark && !f.mark.target.hp) {
      f.mark = null;
      f.cd = 0.3;
    }
    if (f.mark) {
      f.mark.left -= dt;
      f.aim = Math.min(1, f.aim + dt * 6);
      if (f.mark.left > 0) return;
      this.shoot(
        f,
        f.mark,
        (f.role === "Rifle" ? 23 : f.role === "Captain" ? 20 : 12) +
          this.wave * 4,
      );
      f.mark = null;
      f.cd =
        (f.role === "Rifle" ? 2.35 : f.role === "Captain" ? 0.85 : 1.27) +
        this.random() * 0.38;
      return;
    }
    f.aim = Math.max(0, f.aim - dt * 2);
    const old = f.x;
    f.x +=
      (f.home +
        Math.sin(this.elapsed * (1 + f.i * 0.2) + f.i) * (0.22 * this.wave) -
        f.x) *
      dt *
      3;
    f.speed = (f.x - old) / (dt * 2);
    if (f.cd > 0) return;
    const choices = living(this.heroes);
    const target = !f.turn && f.i === 4 ? this.heroes[1] : null;
    const h = target?.hp
      ? target
      : choices[Math.floor(this.random() * choices.length)];
    const duration =
      f.role === "Rifle" ? 1.36 : f.role === "Captain" ? 0.85 : 1;
    f.mark = {
      ...checkpoint(h),
      target: h,
      duration,
      left: duration,
      guard: f.role === "Rifle" || this.random() < 0.27,
    };
    f.focus = f.mark;
    f.turn++;
    this.send("warning", f);
  }
  tick(input = {}) {
    if (this.mode !== "play" && this.mode !== "break") return;
    const dt = step;
    this.time += dt;
    this.elapsed += dt;
    this.shield = Math.max(0, this.shield - dt);
    for (const a of this.all) {
      for (const field of ["cd", "skill", "hit", "recoil"])
        a[field] = Math.max(0, a[field] - dt);
      if (!a.hp) a.down += dt;
    }
    if (this.mode === "break") {
      if ((this.rest -= dt) <= 0) {
        this.wave++;
        this.deploy();
        this.mode = "play";
        this.send("wave", this.wave);
      }
      return;
    }
    for (let j = this.shots.length - 1; j >= 0; j--) {
      const s = this.shots[j];
      s.left -= dt;
      if (s.left < 1e-6) {
        this.shots.splice(j, 1);
        this.impact(s);
      }
    }
    if (!living(this.heroes).length) this.mode = "lost";
    else if (!living(this.foes).length && !this.shots.length) {
      this.mode = this.wave === 3 ? "won" : "break";
      this.rest = 2.65;
      this.heroes.forEach((a) => {
        a.aim = a.speed = a.duck = a.volley = 0;
      });
    } else {
      for (const f of living(this.foes)) this.raider(f, dt);
      for (const h of living(this.heroes)) this.survivor(h, dt, input);
    }
  }
}
