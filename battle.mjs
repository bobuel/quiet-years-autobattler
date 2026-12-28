// Pure fixed-step combat. Telegraphs, tracers and impacts share one immutable aim point.
export const step = 1 / 60;
export const kit = [
  {
    name: "Arthur",
    role: "Guard",
    ability: "Shield",
    hp: 164,
    cooldown: 13,
    weapon: "Carbine",
    damage: 8,
    interval: 0.16,
    mag: 18,
    load: 1.68,
    burst: 4,
    spread: 0.062,
    kick: 0.074,
  },
  {
    name: "Rosie",
    role: "Medic",
    ability: "Heal",
    hp: 112,
    cooldown: 12,
    weapon: "SMG",
    damage: 5,
    interval: 0.09,
    mag: 24,
    load: 1.4,
    burst: 6,
    spread: 0.096,
    kick: 0.062,
  },
  {
    name: "Nathan",
    role: "Scout",
    ability: "Volley",
    hp: 126,
    cooldown: 10,
    weapon: "Marksman",
    damage: 37,
    interval: 0.89,
    mag: 5,
    load: 2.04,
    burst: 1,
    spread: 0.028,
    kick: 0.155,
  },
];
export const barriers = [-3.25, 0, 3.25].map((x) => ({
  x,
  z: x === 0 ? 3.82 : 2.75,
}));
export const living = (list) => list.filter((a) => a.hp > 0);
barriers.push({ x: -5.12, z: 1.1 }, { x: 5.12, z: 1.1 });
export const laneOrder = [3, 0, 1, 2, 4];
export const height = (f) => (f.role === "Captain" ? 1.09 : 1);
export const center = (f) => (1.29 - 0.77 * f.duck) * height(f);
export const head = (f) => (1.67 - 0.82 * f.duck) * height(f);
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
    ammo: kit[i]?.mag,
    reload: 0,
    bloom: 0,
    climb: 0,
    fired: 0,
    roll: null,
    rollCD: 0,
    brace: 0,
    stress: 0,
    pinned: 0,
    resolve: 0,
    think: 0,
    lean: 0,
    pitch: 0,
    volley: 0,
  };
}
export const behind = (a) =>
  barriers.find(
    (b, i) =>
      a.walls?.[i].hp !== 0 &&
      Math.abs(a.x - b.x) < 1.14 &&
      a.z > b.z &&
      a.z - b.z < 1.85,
  );
export const danger = (game, h) =>
  game.foes.some(
    (f) => f.mark?.target === h && Math.abs(f.mark.x - h.x) < 0.44,
  );
// The crosshair and the impact resolver use identical lateral tolerance and cover depth.
export function intercept(shot) {
  const { target: h } = shot;
  if (h.i >= 3) return shot.miss ? "miss" : "hit";
  if (h.roll && h.roll.phase > 0.16 && h.roll.phase < 0.84) return "dodge";
  if (Math.abs(h.x - shot.x) > 0.44) return "dodge";
  const wall = behind(h);
  if (wall && h.duck >= 0.78 && Math.abs(shot.x - wall.x) < 1.16) return wall;
  return "hit";
}
const checkpoint = (a) => ({ x: a.x, z: a.z, y: a.i < 3 ? 1.4 : center(a) });
// Gun handling and sight projection use world units in the enemy firing line.
export function sight(h, point, zoom = false) {
  const k = kit[h.i],
    gain = zoom ? 0.54 : 1;
  const spread = k.spread * gain * (1 + h.bloom * 2.3 + Math.abs(h.speed) * 2);
  return { x: point.x, y: point.y + h.climb * gain, z: -8.45, spread };
}
export function hitZone(f, x, y) {
  const dx = Math.abs(x - f.x) / height(f);
  if (f.duck > 0.65 && y < 0.89) return null;
  if (dx < 0.161 && Math.abs(y - head(f)) < 0.177 * height(f)) return "head";
  if (dx < 0.313 && y > Math.max(0.82, center(f) - 0.55) && y < head(f) - 0.1)
    return "body";
  return null;
}
export class Battle {
  constructor(send = () => {}) {
    this.send = send;
    this.heroes = kit.map((k, i) =>
      unit(i, barriers[i].x, barriers[i].z + 0.8, k.hp),
    );
    this.walls = barriers.map((b) => ({ ...b, hp: 100, max: 100 }));
    this.heroes.forEach((h) => (h.walls = this.walls));
    this.stats = {
      shots: 0,
      hits: 0,
      heads: 0,
      blocks: 0,
      dodges: 0,
      reliefs: 0,
    };
    this.foes = [0, 1, 2, 3].map((j) => unit(3 + j, (j - 1.5) * 3.4, -8.45, 1));
    this.all = this.heroes.concat(this.foes);
    this.player = this.lock = null;
    this.shots = [];
    this.time = this.kills = this.shield = 0;
    this.wave = 1;
    this.mode = "ready";
    this.seed = 127;
    this.ballisticSeed = 818;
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
        [160, 239, 318][this.wave - 1] *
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
    if (a && a !== this.player && this.mode === "play") this.stats.reliefs++;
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
    if (a === this.player && !point.volley) this.stats.shots++;
    a.recoil = 0.14;
    this.send("shot", shot);
  }
  impact(s) {
    const h = s.target;
    if (s.miss) {
      this.send("miss", s);
      return;
    }
    if (!h.hp) return;
    const check = intercept(s);
    if (check === "dodge") {
      this.stats.dodges++;
      this.send("dodge", s);
      return;
    }
    if (check !== "hit") {
      this.stats.blocks++;
      const wall = this.walls[barriers.indexOf(check)];
      wall.hp = Math.max(
        0,
        wall.hp -
          (s.source?.role === "Captain"
            ? 48
            : s.source?.role === "Rifle"
              ? 32
              : 19),
      );
      this.send("block", s, check);
      if (!wall.hp) this.send("breakCover", wall);
      return;
    }
    const amount = Math.min(
      h.hp,
      Math.round(s.damage * (h.i < 3 && this.shield > 0 ? 0.2 : 1)),
    );
    h.hp -= amount;
    h.hit = 0.26;
    this.send("impact", s, amount);
    if (s.manual) {
      this.stats.hits++;
      if (s.head) this.stats.heads++;
    }
    if (h.hp && h.i >= 3 && !h.resolve && !s.volley && !h.pinned) {
      // Concentrated hits interrupt a wind-up and force the shooter below the parapet.
      h.stress += s.head ? 55 : Math.min(amount, 22);
      if (h.stress >= (h.role === "Captain" ? 88 : 50)) {
        h.pinned = 1.13;
        h.resolve = 4.5;
        h.stress = 0;
        h.mark = null;
        h.cd = 1.58;
        this.send("pin", h);
      }
    }
    if (h.hp) return;
    h.mark = null;
    if (h.i >= 3) this.kills++;
    else if (h === this.player) this.select(living(this.heroes)[0] || null);
    this.send("fall", h);
  }
  reload(h) {
    if (!h?.hp || h.reload || h.ammo === kit[h.i].mag || this.mode !== "play")
      return;
    h.reload = kit[h.i].load;
    h.fired = 0;
    this.send("reload", h);
  }
  // Choose an available shoulder at the next station. A moving teammate
  // reserves their destination until arrival, even during a handoff.
  destination(h, dir) {
    const order = dir > 0 ? laneOrder : [...laneOrder].reverse();
    for (const index of order) {
      const w = this.walls[index];
      if (w.hp <= 0 || (w.x - h.x) * dir <= 1.16) continue;
      for (const offset of index >= 3 ? [0] : [0, -0.84 * dir, 0.84 * dir]) {
        const x = w.x + offset,
          z = w.z + 0.8;
        if (
          !this.heroes.some(
            (v) =>
              v !== h &&
              v.hp &&
              Math.hypot((v.roll?.x ?? v.x) - x, (v.roll?.z ?? v.z) - z) < 0.72,
          )
        )
          return { x, z, index };
      }
    }
    return null;
  }
  shift(h, dir) {
    if (!h?.hp || h.roll || h.rollCD > 0 || this.mode !== "play") return false;
    const goal = this.destination(h, dir);
    if (!goal) return false;
    const path = [{ x: h.x, z: h.z }];
    // Keep to the rear side of the taller centre barrier on cross-lane moves.
    const edge = Math.max(4.46, h.z);
    if (h.z < edge) path.push({ x: h.x, z: edge });
    path.push({ x: goal.x, z: edge }, goal);
    let total = 0;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i];
      total += Math.hypot(b.x - a.x, b.z - a.z);
      b.end = total;
    }
    h.roll = {
      ...goal,
      phase: 0,
      path,
      total,
      duration: Math.max(0.62, total / 7.9),
      dir,
    };
    h.rollCD = h.roll.duration + 1.3;
    this.send("roll", h);
    return true;
  }
  traverse(h, dt) {
    const r = h.roll;
    r.phase = Math.min(1, r.phase + dt / r.duration);
    const dist = r.phase * r.total;
    for (let i = 1; i < r.path.length; i++) {
      const b = r.path[i],
        a = r.path[i - 1];
      if (dist > b.end) continue;
      const t = (dist - (a.end || 0)) / Math.max(0.0001, b.end - (a.end || 0));
      h.x = a.x + (b.x - a.x) * t;
      h.z = a.z + (b.z - a.z) * t;
      break;
    }
    h.aim = h.speed = h.duck = h.lean = 0;
    if (r.phase === 1) {
      h.home = h.x = r.x;
      h.start = h.z = r.z;
      h.roll = null;
      h.brace = 0.3;
    }
  }
  move(h, mx, mz, dt) {
    const scale = (dt * 4.25) / Math.max(1, Math.hypot(mx, mz));
    const x = clamp(h.x + scale * mx, -5.43, 5.43),
      z = clamp(h.z + scale * mz, 1.66, 6);
    // Slide along cover and squadmates. All three stations are accessible from the back lane.
    const free = (x, z) =>
      (Math.abs(x) > 4.65 || z >= 3.31) &&
      !this.walls.some(
        (b) => b.hp && Math.abs(b.x - x) < 1.39 && z < b.z + 0.54,
      ) &&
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
    if (!h.ammo && !h.reload) this.reload(h);
    if (h.reload) {
      h.reload = Math.max(0, h.reload - dt);
      if (!h.reload) {
        h.ammo = k.mag;
        this.send("ready", h);
      }
    }
    if (h.roll) {
      this.traverse(h, dt);
      return;
    }
    h.bloom = Math.max(0, h.bloom - dt * 1.35);
    h.climb = Math.max(0, h.climb - dt * 0.29);
    h.lean *= Math.exp(-dt * 9);
    h.pitch = 0;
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
      if (!h.think || !h.focus?.hp || h.focus.pinned) {
        const firepower = (f) =>
          (f.pinned || f.duck > 0.55 ? -200 : 0) +
          (f.mark ? 22 : 0) +
          (f.role === "Rifle" ? 19 : f.role === "Captain" ? 10 : 0) +
          (f.hp < 48 ? 22 : 0) -
          Math.abs(f.x - h.x) * 5 +
          (f === h.focus ? 5 : 0);
        h.focus = living(this.foes).sort(
          (a, b) => firepower(b) - firepower(a),
        )[0];
        h.think = 0.43 + 0.09 * h.i;
      }
      const own = this.walls.find((w) => Math.abs(h.home - w.x) < 1.14);
      // A collapsed position or an exposed flank triggers a real relocation.
      if (
        !h.rollCD &&
        !h.volley &&
        this.elapsed > 2 &&
        (own?.hp === 0 ||
          (h.i === 0 &&
            this.wave === 2 &&
            this.elapsed > 4 &&
            h.home === barriers[0].x &&
            h.reload))
      ) {
        const dir = h.x < 0 ? -1 : 1;
        if (this.shift(h, dir) || this.shift(h, -dir)) return;
      }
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
    const burst = h.volley > 0 && !h.reload;
    const holding = (duck || h.reload) && behind(h) && !burst;
    h.duck = clamp(h.duck + (holding ? 5 : -6) * dt, 0, 1);
    const attack =
      !holding &&
      (burst || (!h.reload && (manual ? input.fire : !h.focus?.pinned))) &&
      h.focus?.hp;
    if (manual && input.point && h.focus)
      h.pitch = Math.atan2(
        input.point.y - 1.3,
        Math.hypot(input.point.x - h.x, h.z + 8.45),
      );
    if (attack && behind(h)) h.lean = Math.sign(h.focus.x - h.x) * 0.45;
    h.aim = clamp(h.aim + (attack || h.recoil > 0 ? 9 : -4) * dt, 0, 1);
    if (!attack || h.aim < 0.82 || h.duck > 0.06) return;
    if (burst) {
      h.volley = 0;
      for (const f of living(this.foes))
        this.shoot(h, { ...checkpoint(f), target: f, volley: true }, 32);
    } else if (!h.cd) {
      h.ammo--;
      h.fired++;
      h.cd = k.interval;
      if (!manual && h.fired % k.burst === 0) h.cd += h.i === 2 ? 0.46 : 0.54;
      const point = sight(
        h,
        (manual && input.point) || checkpoint(h.focus),
        manual && input.zoom,
      );
      const rng = () =>
        (this.ballisticSeed =
          (Math.imul(this.ballisticSeed, 1664525) + 1013904223) >>> 0) /
        4294967296;
      const angle = rng() * Math.PI * 2,
        r = Math.sqrt(rng()) * point.spread;
      const x = point.x + Math.cos(angle) * r,
        y = point.y + Math.sin(angle) * r;
      let zone, victim;
      for (const f of living(this.foes)) {
        zone = hitZone(f, x, y);
        if (zone) {
          victim = f;
          break;
        }
      }
      const head = zone === "head",
        flank = Math.abs(h.x) > 4.65 && h.z < 3.12;
      const damage = Math.round(
        k.damage * (head ? 2 : 1) * (flank ? 1.25 : 1) * (manual ? 1.1 : 1),
      );
      this.shoot(
        h,
        {
          x,
          y,
          z: -8.45,
          target: victim || h.focus,
          head,
          flank,
          manual,
          miss: !victim,
        },
        damage,
      );
      h.bloom = Math.min(1, h.bloom + 0.31);
      h.climb = Math.min(0.34, h.climb + k.kick);
    }
  }
  raider(f, dt) {
    f.stress = Math.max(0, f.stress - dt * 4.5);
    f.duck = clamp(f.duck + (f.pinned ? 5 : -5) * dt, 0, 1);
    if (f.pinned) {
      f.aim = 0;
      f.speed = 0;
      return;
    }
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
          this.wave * 6,
      );
      f.mark = null;
      f.cd =
        (f.role === "Rifle" ? 2.35 : f.role === "Captain" ? 0.85 : 1.13) +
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
      for (const field of [
        "cd",
        "skill",
        "hit",
        "recoil",
        "think",
        "rollCD",
        "pinned",
        "resolve",
      ])
        a[field] = Math.max(0, a[field] - dt);
      if (!a.hp) a.down += dt;
    }
    if (this.mode === "break") {
      for (const a of living(this.heroes)) {
        if (a.roll) this.traverse(a, dt);
        if (!a.reload && a.ammo < kit[a.i].mag) a.reload = kit[a.i].load;
        if (a.reload) {
          a.reload = Math.max(0, a.reload - dt);
          if (!a.reload) a.ammo = kit[a.i].mag;
        }
      }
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
