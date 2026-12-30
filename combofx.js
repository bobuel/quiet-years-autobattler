import * as T from "three";
import { center } from "./battle.mjs";
import { releaseTime } from "./comboMotion.mjs";

const { sin, cos, PI, min, max } = Math;
const tau = PI * 2;
const clamp = (n) => min(1, max(0, n));
const V = (...args) => new T.Vector3(...args);
const white = 0xfffbe4,
  mint = 0x4bffb3;
const styles = {
  guard: 0xffbd3c,
  salvo: 0xff9325,
  storm: 0x22d8ff,
  hunt: 0x7ffe40,
  fire: 0xff4718,
  drain: 0xb455ff,
};

// Payload by roster ID. The same arrowhead follows its archer from duo
// to trio, while the combination determines the shared impact and spread.
const payload = [
  "slug",
  "aid",
  "rifle",
  "bomb",
  "missile",
  "slash",
  "raven",
  "bolt",
  "arrow",
  "burst",
  "arc",
  "rail",
  "slug",
  "hook",
  "cinder",
  "antler",
  "soul",
  "sun",
];
const gold = 0xffaf19,
  blue = 0x30cfff,
  frost = 0x89fffd;
const accents = {
  aid: mint,
  bomb: 0xff6116,
  missile: gold,
  cinder: 0xff3c0e,
  arc: blue,
  bolt: 0x74bdff,
  rail: frost,
  hook: 0x16e8d8,
  sun: 0xffd444,
  slash: 0xe693ff,
  soul: 0xcc64ff,
  arrow: 0xff7544,
  antler: 0x89ff3c,
  rifle: 0xffd765,
  burst: 0xff9221,
};

// Share the weapon mixer clock. A rising rush when the team links up, then
// a short pressure wave only on confirmed impact, even if play is paused.
function comboAudio() {
  let ctx, noise;
  const active = new Set();
  function reset() {
    for (const s of active) s.stop();
    active.clear();
  }
  function sound(on, context) {
    ctx = on && context;
    if (!ctx) return reset();
    if (noise) return;
    noise = ctx.createBuffer(
      1,
      Math.ceil(0.75 * ctx.sampleRate),
      ctx.sampleRate,
    );
    const data = noise.getChannelData(0);
    let seed = 2917;
    for (let i = 0; i < data.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      data[i] = seed / 2147483648 - 1;
    }
  }
  function pulse(from, to, duration, attack, gain, thud = false) {
    const t = ctx.currentTime;
    const src = thud ? ctx.createOscillator() : ctx.createBufferSource();
    const f = thud ? src : ctx.createBiquadFilter(),
      env = ctx.createGain();
    if (!thud) {
      src.buffer = noise;
      src.connect(f);
      f.type = "bandpass";
      f.Q.value = 1.3;
    }
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + duration * 0.86);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(gain, t + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    f.connect(env).connect(ctx.destination);
    src.onended = () => {
      active.delete(src);
      if (f !== src) f.disconnect();
      src.disconnect();
      env.disconnect();
    };
    active.add(src);
    src.start(t);
    src.stop(t + duration);
  }
  function play(style, hit) {
    if (!ctx) return;
    const crack = style === "storm" || style === "salvo";
    if (hit) {
      pulse(crack ? 4600 : 2100, 140, crack ? 0.31 : 0.48, 0.008, 0.45);
      pulse(style === "fire" ? 164 : 125, 37, 0.34, 0.014, 0.12, true);
    } else {
      pulse(260, crack ? 5700 : 3100, 0.56, 0.31, 0.26);
      pulse(69, 224, 0.44, 0.11, 0.053, true);
    }
  }
  return { play, reset, sound };
}

// Two persistent batches. Both use the same soft edge falloff, so even
// hairline tracers remain visible without a bloom or screen-space pass.
function batch(scene, capacity, streak) {
  const image = document.createElement("canvas");
  image.width = image.height = 64;
  const pen = image.getContext("2d");
  const gradient = streak
    ? pen.createLinearGradient(0, 32, 64, 32)
    : pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [r, f] of [
    [0, 1],
    [0.13, 0.94],
    [0.25, 0.5],
    [0.56, 0.12],
    [1, 0],
  ]) {
    const col = "rgba(255,255,255," + f + ")";
    gradient.addColorStop(streak ? 0.5 + r * 0.5 : r, col);
    if (streak && r) gradient.addColorStop(0.5 - r * 0.5, col);
  }
  pen.fillStyle = gradient;
  pen.fillRect(0, 0, 64, 64);
  const m = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(image),
      fog: false,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    }),
    capacity,
  );
  m.visible = m.frustumCulled = false;
  m.count = 0;
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(m);
  return m;
}

export function createComboFX(scene) {
  const audio = comboAudio(),
    strips = batch(scene, 768, true),
    lights = batch(scene, 160, false),
    solids = new T.InstancedMesh(
      new T.OctahedronGeometry(0.5),
      new T.MeshBasicMaterial({ fog: false }),
      160,
    ),
    batches = [strips, lights, solids];
  solids.frustumCulled = solids.visible = false;
  solids.count = 0;
  solids.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(solids);
  const matrix = new T.Matrix4(),
    color = new T.Color();
  const right = V(),
    up = V(),
    view = V(),
    side = V(),
    along = V(),
    mid = V(),
    normal = V(),
    wing = V();
  const a = V(),
    b = V(),
    c = V(),
    d = V(),
    dir = V(),
    tip = V(),
    path = V(),
    foot = V();
  let cast, low, calm, scoped, tint, strokeScale;
  function put(m, x, y, z, p, col, strength) {
    if (strength <= 0 || m.count >= m.instanceMatrix.count) return;
    matrix.makeBasis(x, y, z).setPosition(p);
    m.setMatrixAt(m.count, matrix);
    m.setColorAt(
      m.count++,
      color.setHex(col).multiplyScalar(strength * strength),
    );
  }
  function flare(p, size, col, gain, width = 1) {
    put(
      lights,
      side.copy(right).multiplyScalar(size * width),
      along.copy(up).multiplyScalar(size),
      view,
      p,
      col,
      gain,
    );
  }
  function line(p, q, width, col, gain = 1) {
    along.subVectors(q, p);
    if (along.lengthSq() < 1e-8) return;
    side.crossVectors(along, view).setLength(width * strokeScale);
    // Overlap the soft ends enough to avoid seams round a tight bend.
    along.multiplyScalar(1 + min(0.16, (0.055 * width) / along.length()));
    put(strips, side, along, view, mid.lerpVectors(p, q, 0.5), col, gain);
  }
  // Broken circles keep the new team mark separate from the HUD's solid
  // selection ring. All links sit just clear of the ground and move with a roll.
  function circle(p, r, width, col, gain, sweep = tau, angle = 0) {
    const n = Math.ceil(sweep * (low ? 3 : 6));
    for (let j = 0; j <= n; j++) {
      const turn = angle + (sweep * j) / n;
      a.set(p.x + r * cos(turn), p.y, p.z + r * sin(turn));
      if (j) line(a, b, width, col, gain);
      b.copy(a);
    }
  }
  function links(members, charge, fade) {
    for (let i = 0; i < members.length; i++) {
      const h = members[i];
      foot.set(h.x, 0.065, h.z);
      const r = 0.69 + 0.14 * charge;
      if (calm) circle(foot, r, 0.11, tint, fade);
      else
        for (let k = 0; k < 3; k++)
          circle(
            foot,
            r,
            0.14,
            tint,
            fade,
            1.68,
            (k * tau) / 3 + charge * 1.18,
          );
      if (i) {
        const j = members[i - 1];
        a.set(j.x, 0.065, j.z);
        line(a, foot, 0.11, tint, fade * 0.7);
        if (!calm) flare(b.lerpVectors(a, foot, charge), 0.55, tint, fade);
      }
      if (!calm && !low) {
        for (let k = 0; k < 9; k++) {
          const u = (k * 0.372 + charge * 0.8) % 1,
            v = k * 2.4 + charge * 0.61;
          a.set(h.x + r * sin(v), 0.09 + u * 0.91, h.z + r * cos(v));
          b.copy(a);
          b.y += 0.08;
          line(a, b, 0.075, tint, fade * sin(u * PI));
        }
      }
    }
  }
  function shield(h, fade) {
    // Each panel curves around the fighter, leaving the aiming lane open.
    for (const s of [-1, 1]) {
      for (let j = 0; j <= 6; j++) {
        const t = (j * PI) / 3;
        a.set(
          h.x + s * (0.66 + sin(t) * 0.34),
          0.98 - 0.46 * h.duck + 0.55 * cos(t),
          h.z - 0.27 + sin(t) * 0.31,
        );
        if (j) line(a, b, 0.12, tint, fade);
        b.copy(a);
      }
    }
  }
  // One opaque batch gives the moving points a silhouette against bright
  // sky and fire. Faceted vanes, tails and wing joints share the same mesh.
  function shard(p, q, width, col) {
    along.subVectors(q, p);
    if (along.lengthSq() < 1e-8 || width < 0.001) return;
    side.crossVectors(along, view).setLength(width);
    normal.crossVectors(side, along).setLength(width * 0.84);
    put(solids, side, along, normal, mid.lerpVectors(p, q, 0.5), col, 1);
  }
  function stroke(p, q, w, col, strength) {
    line(p, q, w, col, strength);
    line(p, q, w * 0.29, white, 0.88 * strength);
  }
  // A camera-facing slash with tapered ends. Drawn at the moving blade
  // and again, larger and faster, as it splits the target.
  function cut(p, slope, r, col, gain) {
    const steps = low ? 7 : 13;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps,
        x = 2 * t - 1;
      a.copy(p)
        .addScaledVector(right, x * r)
        .addScaledVector(up, (x * slope - 0.42 * x * x) * r);
      if (k) stroke(a, b, (0.05 + 0.29 * sin(PI * t)) * r, col, gain);
      b.copy(a);
    }
  }
  function arrow(p, axis, col, hook) {
    const s = hook ? 1.65 : 1.48;
    a.copy(p).addScaledVector(axis, -s);
    shard(a, p, 0.086, hook ? 0x123553 : 0x532814);
    b.copy(p).addScaledVector(axis, -0.25 * s);
    shard(p, b, 0.205, white);
    // Broad swept barbs on the harpoon, narrow feathered nock on arrows.
    for (const sign of [-1, 1]) {
      a.copy(p).addScaledVector(axis, hook ? -0.38 : -s);
      b.copy(p).addScaledVector(axis, hook ? -0.05 : -s * 0.64);
      a.addScaledVector(right, sign * (hook ? 0.26 : 0.13));
      shard(a, b, hook ? 0.132 : 0.14, col);
      if (!hook) {
        a.addScaledVector(axis, 0.21).addScaledVector(right, -0.042 * sign);
        line(a, b, 0.075, white, 0.9);
      }
    }
  }
  function bird(p, beat, s, col) {
    const ink = 0x10152e;
    a.copy(p).addScaledVector(up, 0.12 * s);
    b.copy(p).addScaledVector(up, -0.25 * s);
    shard(a, b, 0.19 * s, ink);
    for (const sign of [-1, 1]) {
      const flap = sin(beat),
        wrist = sin(beat - 0.88);
      a.copy(p)
        .addScaledVector(right, sign * 0.34 * s)
        .addScaledVector(up, s * (0.105 + 0.19 * flap));
      b.copy(a)
        .addScaledVector(right, sign * 0.39 * s)
        .addScaledVector(up, s * (-0.12 + 0.27 * wrist));
      shard(p, a, 0.215 * s, ink);
      shard(a, b, 0.18 * s, ink);
      line(a, b, 0.073 * s, col, 0.86);
      if (!low)
        for (let j = 1; j <= 3; j++) {
          c.lerpVectors(a, b, 0.15 * j)
            .addScaledVector(up, -0.2 * s)
            .addScaledVector(right, 0.18 * s * sign);
          shard(a, c, 0.09 * s, 0x162a44);
        }
    }
  }
  // Shape once in world space, then sample both the projectile's tangent
  // and its wake. The trailing path cannot be dragged by recoil or by a roll.
  function point(p, start, end, t, shot, i) {
    p.lerpVectors(start, end, t);
    const h = t * (1 - t) * 4,
      sign = i % 2 ? 1 : -1;
    let rise = 0.16,
      bend = 0;
    if (shot === "bomb" || shot === "missile") {
      rise = shot === "missile" ? 1.57 : 1.25;
      bend = (i < 2 ? sign : -sign) * (1.16 + 0.16 * i);
    } else if (shot === "arrow" || shot === "antler") {
      // Bank into the target. Crossing to the far lane needs extra
      // clearance so perspective doesn't collapse the final descent.
      rise = (shot === "arrow" ? 1.21 : 0.94) + (1 - end.y) * 0.45;
      bend =
        Math.abs(start.x - end.x) > 1.6
          ? Math.sign(start.x - end.x) * 1.02
          : sign * 0.79;
    } else if (shot === "return") {
      // A drained soul clears the enemy cover then sweeps low through
      // the open ground, separate from the numbers over the target.
      rise = 0.86 * Math.max(0, 1 - 3 * t) - 0.28;
      bend = sign * (0.68 + 0.26 * i);
    } else if (shot === "soul" || shot === "aid") {
      rise = 0.55 + 0.26 * cos(t * tau + i);
      bend = sign * (0.58 + 0.21 * sin(t * tau + i));
    } else if (shot === "raven") {
      rise = 1.19 + 0.3 * sin(t * tau + i);
      bend = sign * 1.24;
    } else if (shot === "slash") {
      rise = 0.58;
      bend = sign * 1.69;
    } else if (shot === "sun" || shot === "cinder") {
      rise = 0.91;
      bend = sign * 0.52;
    }
    p.x += bend * h;
    p.y += rise * h;
    return p;
  }
  function lightning(start, end, gain, col, seed) {
    const steps = low ? 9 : 16;
    a.copy(start);
    // Fixed knots keep the discharge coherent while it grows. Alternate
    // branch direction so even a foreshortened bolt reads from behind.
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const v = seed + k * 2.4;
      b.lerpVectors(start, end, t);
      if (k !== steps) {
        b.x += 0.177 * sin(v * 2.65);
        b.y += 0.152 * cos(v);
      }
      stroke(a, b, 0.155, col, gain);
      if (k % 5 === 3) {
        c.copy(b);
        c.x += k % 2 ? 0.69 : -0.69;
        c.y += 0.26 * sin(v);
        c.z -= 0.49;
        line(b, c, 0.095, col, gain * 0.74);
      }
      a.copy(b);
    }
  }
  function flight(start, end, shot, i, u, fade) {
    const col = accents[shot] ?? (shot === "return" ? mint : tint);
    const bow = shot === "arrow" || shot === "antler",
      hook = shot === "hook";
    const rocket = shot === "missile" || shot === "bomb",
      hot = rocket || shot === "cinder";
    const spell = shot === "soul" || shot === "return";
    if (bow || rocket) u *= 0.6 + 0.4 * u;
    point(tip, start, end, u, shot, i);
    dir
      .subVectors(tip, point(path, start, end, max(0, u - 0.025), shot, i))
      .normalize();
    if (shot === "arc" || shot === "bolt") {
      lightning(start, tip, fade, col, 3 * i);
    } else {
      const tail =
        hook || shot === "rail"
          ? 1
          : bow
            ? 0.87
            : hot
              ? 0.64
              : shot === "burst"
                ? 0.34
                : 0.54;
      const width = hot ? 0.37 : bow ? 0.31 : hook ? 0.147 : 0.227;
      const steps = low ? 7 : 13;
      a.copy(tip);
      for (let k = 1; k <= steps; k++) {
        const f = k / steps,
          t = max(0, u - f * tail);
        point(b, start, end, t, shot, i);
        const alpha = fade * (1 - (bow || hot ? 0.7 : 0.84) * f);
        if (shot === "rail" || spell) {
          const phase = t * 3 * tau + i;
          b.x += sin(phase) * 0.22 * sin(PI * f);
          b.y += cos(phase) * 0.19 * sin(PI * f);
          line(a, b, 0.16, col, alpha);
        } else stroke(a, b, width * (1 - 0.63 * f), col, alpha);
        if (hot && !(k % 2)) flare(b, 0.91 * (1 - f), col, alpha * 0.74);
        if (bow && k % 3 === 1) flare(b, 0.46, col, alpha * 0.7);
        a.copy(b);
        if (!t) break;
      }
      if (shot === "rail") stroke(start, tip, 0.265, col, fade);
      if (shot === "burst" || shot === "slug") {
        for (let j = 1; j <= (shot === "burst" ? 3 : 1); j++) {
          const t = u - j * 0.103;
          if (t <= 0) break;
          a.lerpVectors(start, end, t);
          b.lerpVectors(start, end, max(0, t - 0.12));
          a.x += j % 2 ? 0.17 : -0.16;
          b.x = a.x + (b.x - a.x) * 0.84;
          a.y += 0.13 * j;
          b.y += 0.13 * j;
          stroke(a, b, 0.105, col, fade);
        }
      }
    }
    if (u < 1) {
      if (bow || hook) arrow(tip, dir, col, hook);
      if (shot === "slash") cut(tip, 0.63, 0.94, col, fade);
      if (shot === "raven") {
        const beat = u * 10 + i;
        bird(tip, beat, 1, col);
        if (!low || cast.effect.recipe.id === "black-sky") {
          for (const sign of [-1, 1]) {
            wing
              .copy(tip)
              .addScaledVector(dir, -0.97)
              .addScaledVector(right, 0.52 * sign);
            wing.y += 0.15 * sign;
            bird(wing, beat + sign, 0.63, col);
          }
        }
      }
      if (rocket) {
        a.copy(tip).addScaledVector(dir, -0.96);
        shard(a, tip, 0.38, 0x302131);
        b.copy(tip).addScaledVector(dir, -0.36);
        shard(tip, b, 0.23, col);
        flare(a, 0.84, gold, 0.97);
      }
    }
    flare(tip, hot ? 1.36 : shot === "raven" ? 0.7 : 1.02, col, fade * 0.92);
    flare(tip, hot ? 0.52 : 0.24, white, fade);
  }
  // Split rings frame the target, leaving their face and damage text clear.
  function sight(p, r, gain, col) {
    for (let k = 0; k < 4; k++) {
      for (let j = 0; j <= 4; j++) {
        const theta = (k * PI) / 2 + 0.22 + j * 0.28;
        a.copy(p)
          .addScaledVector(right, cos(theta) * r)
          .addScaledVector(up, sin(theta) * r);
        if (j) line(a, b, 0.111, col, gain);
        b.copy(a);
      }
      const axis = k % 2 ? up : right;
      const s = k > 1 ? 1 : -1;
      a.copy(p).addScaledVector(axis, s * r * 1.12);
      b.copy(p).addScaledVector(axis, s * r * 0.62);
      line(a, b, 0.114, white, gain);
    }
  }
  function crest(p, r, gain) {
    for (let k = -2; k <= 2; k++) {
      const s = k / 2;
      a.copy(p)
        .addScaledVector(right, r * s)
        .addScaledVector(up, (1 - 0.6 * (k & 1)) * r);
      if (k > -2) stroke(a, b, 0.146, gold, gain);
      flare(a, 0.32, white, gain);
      b.copy(a);
    }
  }
  // Heat and dust travel in falling arcs. Keep contact local to each
  // actual target, with a single larger burst at the lead strike.
  function sparks(p, index, t, heat, col, fade) {
    const n = index ? (low ? 4 : 8) : low ? 9 : 16;
    const size = index ? 0.84 : 1.16;
    for (let k = 0; k < n; k++) {
      const theta = k * 2.4 + index;
      const speed = (0.78 + 0.41 * sin(1.7 * k + index)) * size;
      const r = speed * (0.17 + 1.64 * t);
      const lift = speed * (heat ? 4.18 : 2.78);
      a.set(
        p.x + r * cos(theta),
        p.y + t * (lift - 3.24 * t),
        p.z + 0.3 + r * sin(theta),
      );
      if (a.y < 0.075) continue;
      b.copy(a);
      b.x -= cos(theta) * 0.14 * speed;
      b.y -= 0.09 * (lift - 6.48 * t);
      b.z -= sin(theta) * 0.14 * speed;
      line(a, b, heat ? 0.17 : 0.136, k % 3 ? col : white, fade);
      if (heat && !low) flare(a, 0.49, gold, fade * 0.76);
    }
  }
  function impact(p, i, t, fade) {
    const { id, style } = cast.effect.recipe;
    const heat = style === "fire",
      col = accents[cast.shots[i]] ?? tint;
    const pulse = clamp(1 - 2.8 * t),
      kick = 1 - pulse;
    const gain = clamp(1 - t * 1.34);
    const size = i ? 0.86 : 1.16;
    if (calm) {
      flare(p, scoped ? 0.91 : 1.34, tint, 0.63 * fade);
      return;
    }
    flare(p, (heat ? 3.54 : 2.54) * size, col, fade * (0.46 + 0.69 * pulse));
    flare(p, 0.85 * size, white, pulse);
    foot.set(p.x, 0.09, p.z);
    if (heat || style === "guard" || id === "overdrive")
      circle(foot, 0.39 + 1.34 * kick, 0.19, tint, 0.8 * gain);
    // A ducking fighter's centre lies below the 0.82 m firing lip.
    // Leave the projectile endpoint there, but let sparks clear the lip.
    const fountain = path.copy(p);
    fountain.y += Math.max(0, 0.97 - p.y) * clamp(0.57 + 5 * t);
    if (p.y < 0.82) flare(fountain, 1.61, col, gain);
    sparks(fountain, i, t, heat, col, fade);
    if (!gain) return;
    const r = 0.48 + 0.85 * kick;
    if (id === "deadeye") {
      sight(p, 0.65 + 0.35 * kick, gain, col);
    } else if (
      id === "ghost-blade" ||
      id === "shadowstep" ||
      (id === "skyfall" && !i)
    ) {
      // Centre the crescent on the visible armour surface. Slicing at
      // the torso centre loses the flash inside the model's depth.
      const contact = path.copy(p).addScaledVector(view, 0.44);
      const length = 0.86 + 0.64 * kick;
      cut(contact, 0.66, length, tint, gain);
      if (id === "ghost-blade")
        cut(contact, -0.76, length, accents.slash, gain);
    } else if (id === "twin-fangs") {
      // A mirrored pair of glints rises from the two punctures.
      const reach = 0.92 + 0.86 * kick;
      a.copy(p)
        .addScaledVector(right, (i ? -1 : 1) * reach * 0.67)
        .addScaledVector(up, reach * 0.84);
      b.copy(p).lerp(a, -0.42);
      stroke(a, b, 0.265, col, gain);
    } else if (id === "overdrive" || id === "power-surge") {
      if (!i) sight(p, r, gain, blue);
      flare(p, 0.19, white, gain, 10);
    } else if (
      id === "storm-of-wings" ||
      id === "thunderbirds" ||
      id === "soul-storm"
    ) {
      if (!i) {
        path.set(p.x + 0.85, p.y + 3.6, p.z - 0.11);
        lightning(path, p, gain, tint, 17);
      }
    } else if (id === "crownfire" || id === "royal-salute") {
      if (!i) crest(p, r, gain);
    } else if (id === "undertow" || id === "breakwater") {
      for (let j = 0; j < 2; j++)
        circle(
          foot,
          r * (1 - 0.32 * j),
          0.146,
          accents.hook,
          gain,
          4.46,
          5 * t + PI * j,
        );
    } else if (id === "black-sky") {
      for (const sign of [-1, 1]) {
        wing.copy(p).addScaledVector(right, sign * r);
        wing.y += 0.19 + 1.6 * t;
        bird(wing, t * 14 + sign, gain * 0.82, tint);
      }
    } else if (id === "double-tap" || id === "crossfire") {
      for (const sign of [-1, 1]) {
        a.copy(p).addScaledVector(
          right,
          sign * (id === "double-tap" ? 0.24 : r),
        );
        b.copy(a);
        a.y += 0.56 * r;
        b.y -= 0.44 * r;
        if (id === "crossfire") b.x -= 1.6 * r * sign;
        stroke(a, b, 0.17, gold, gain);
      }
    } else if (id === "flashpoint" || id === "carpet-bomb") {
      flare(p, 0.26, gold, pulse, 10);
      for (let j = -1; j <= 1; j++) {
        a.copy(p);
        a.y = 0.11;
        b.copy(p);
        b.y += kick * (1.12 - 0.74 * Math.abs(j));
        b.x += r * 0.54 * j;
        stroke(a, b, 0.31, accents.cinder, gain);
      }
    }
  }
  function support(game, recipe, recovery, fade) {
    if (recipe.repair) {
      for (const wall of game.walls) {
        if (!wall.hp) continue;
        const r = calm ? 1.09 : min(1.09, 0.28 + recovery * 2.7);
        a.set(wall.x - r, 1.025, wall.z + 0.075);
        b.set(wall.x + r, a.y, a.z);
        line(a, b, 0.091, mint, fade);
        if (!calm) {
          flare(a, 0.38, mint, 0.9 * fade);
          flare(b, 0.38, mint, 0.9 * fade);
        }
      }
    }
    for (const h of game.heroes) {
      if (!h.hp) continue;
      if (recipe.shield) shield(h, fade);
      // Show who receives a roll refresh or a shorter ability timer.
      // A rising pair of chevrons stays clear of the weapon silhouette.
      if ((recipe.roll || recipe.charge) && !calm) {
        const col = recipe.roll ? tint : frost;
        for (let j = 0; j < 2; j++) {
          a.set(h.x - 0.69, 0.31 + recovery * 0.89 + j * 0.175, h.z + 0.21);
          for (const s of [-1, 1]) {
            b.copy(a);
            b.x += 0.136 * s;
            b.y -= 0.087;
            line(a, b, 0.101, col, fade);
          }
        }
      }
      if (recipe.heal || cast.effect.healer === h) {
        a.set(
          h.x + 0.66,
          1.23 - 0.54 * h.duck + (calm ? 0 : recovery * 0.41),
          h.z + 0.22,
        );
        b.copy(a);
        b.y -= 0.19;
        a.y += 0.19;
        line(a, b, 0.2, mint, fade);
        a.y -= 0.19;
        b.y += 0.19;
        a.x -= 0.16;
        b.x += 0.16;
        line(a, b, 0.2, mint, fade);
      }
    }
  }
  function chargeAt(p, shot, pre, gain) {
    const col = accents[shot] ?? tint;
    flare(p, 0.27 + 0.83 * pre, col, 0.89 * gain);
    if (calm) return;
    flare(p, 0.29 * pre, white, gain);
    // A contracting fan flows into each weapon in launch order.
    for (let k = 0; k < 3; k++) {
      const theta = (k * tau) / 3 + pre * 1.94;
      const x = cos(theta),
        y = sin(theta);
      const r = 0.065 + 0.51 * (1 - pre);
      a.copy(p)
        .addScaledVector(right, x * r)
        .addScaledVector(up, y * r);
      b.copy(a)
        .addScaledVector(right, x * 0.14)
        .addScaledVector(up, y * 0.14);
      line(a, b, 0.076, col, gain);
    }
  }
  function event(type, v, n, clock) {
    if (type === "combo") {
      // Excess targets get a secondary round from the lead weapon,
      // except the two volleys where the aerial/forge partner fans out.
      const shots = v.members.map((h) => payload[h.kind]);
      const sources = v.members.map((h, i) => i);
      while (sources.length < v.recipe.count) {
        const i =
          v.recipe.id === "skyfall" || v.recipe.id === "crownfire"
            ? 1
            : sources.length % v.members.length;
        sources.push(i);
        shots.push(shots[i]);
      }
      cast = {
        effect: v,
        started: clock,
        hit: null,
        shots,
        formation: v.members.slice().sort((a, b) => a.x - b.x),
        launches: v.members.map((member) => ({
          at: releaseTime(v.recipe, member.kind),
          fired: false,
          start: V(),
        })),
        sources,
      };
      audio.play(v.recipe.style, false);
    } else if (type === "comboHit" && cast?.effect === v) {
      if (!v.targets.length) {
        cast = null;
        audio.reset();
        return;
      }
      cast.hit = clock;
      cast.points = v.targets.map((f) => V(f.x, center(f), f.z));
      audio.play(v.recipe.style, true);
    }
  }
  function reset() {
    for (const m of batches) m.visible = false;
    cast = null;
    audio.reset();
  }
  // Capture even if the renderer skips this tick. Hero roots and weapon
  // sockets are local to the scene so this needs no camera or render pass.
  function capture(now, rigs, position) {
    if (!cast || cast.hit !== null) return;
    const age = now - cast.started;
    for (let i = 0; i < cast.launches.length; i++) {
      const shot = cast.launches[i];
      if (shot.fired || Math.abs(age - shot.at) >= 1e-6) continue;
      const member = cast.effect.members[i];
      if (!member.hp) continue;
      position(member, 0);
      const rig = rigs[member.i];
      (rig.comboTip || rig.muzzle).getWorldPosition(shot.start);
      shot.fired = true;
    }
  }
  function update(game, cam, rigs, lowQuality, reduced) {
    if (!cast) {
      for (const m of batches) m.visible = false;
      return;
    }
    const { recipe, members, targets, duration } = cast.effect;
    const { shots, launches } = cast;
    const age = game.time - cast.started,
      hit = cast.hit !== null;
    const recovery = hit ? (game.time - cast.hit) / 0.62 : 0;
    if (age < 0 || recovery >= 1 || (!hit && members.some((m) => !m.hp))) {
      reset();
      return;
    }
    tint = styles[recipe.style];
    low = lowQuality;
    // A distant portrait camera compresses tracers to subpixel widths.
    strokeScale = cam.aspect < 1 ? 1.26 : 1;
    scoped = cam.fov < 30 || cam.position.z < (game.player?.z ?? 0) + 1;
    calm = reduced || scoped;
    right.setFromMatrixColumn(cam.matrixWorld, 0);
    up.setFromMatrixColumn(cam.matrixWorld, 1);
    view.setFromMatrixColumn(cam.matrixWorld, 2);
    for (const m of batches) m.count = 0;
    const fade = clamp(age / 0.09) * (1 - recovery);
    if (!scoped)
      links(
        cast.formation,
        calm ? 1 : clamp(age / 0.31),
        fade * clamp(1.4 - age),
      );
    for (let i = 0; i < members.length; i++) {
      const rig = rigs[members[i].i];
      const shot = launches[i];
      // Follow the muzzle during wind-up. The first post-cue draw is
      // also a fallback for viewers without the fixed-step capture hook.
      if (!shot.fired) {
        (rig.comboTip || rig.muzzle).getWorldPosition(shot.start);
        shot.fired = age >= shot.at;
      }
      if (!scoped && age < shot.at + 0.092)
        chargeAt(
          shot.start,
          shots[i],
          calm ? 0.44 : clamp(age / shot.at),
          fade * clamp(1 - (age - shot.at) / 0.092),
        );
    }
    // Track the committed target, falling back to the exact simulation
    // rule if it dies before contact. Never invent a point after a miss.
    const aimed =
      !hit && targets.some((f) => !f.hp)
        ? game.comboTargets(targets[0])
        : targets;
    const strikes = hit ? cast.points.length : aimed.length;
    if (!calm && strikes) {
      const count = max(members.length, strikes);
      if (recovery < 0.29)
        for (let j = 0; j < count; j++) {
          const { at, start } = launches[cast.sources[j]];
          const n = j % strikes;
          const foe = aimed[n];
          const target = hit
            ? cast.points[n]
            : d.set(foe.x, center(foe), foe.z);
          if (recipe.tag && !hit && !j)
            sight(target, 1.23 - 0.67 * clamp(age / 0.48), fade, tint);
          if (age < at + 1e-6) continue;
          const u = hit ? 1 : clamp((age - at) / (duration - at));
          flight(start, target, shots[j], j, u, clamp(1 - recovery / 0.29));
        }
      const patient = cast.effect.healer;
      if (hit && patient?.hp && recovery > 0.09 && recovery < 0.91) {
        const point = d.copy(rigs[patient.i].p);
        point.y += center(patient);
        const u = (recovery - 0.09) / 0.82;
        for (let i = 0; i < strikes; i++)
          flight(cast.points[i], point, "return", i, u, clamp((1 - u) * 3));
      }
      if (
        hit &&
        (recipe.style === "storm" || recipe.id === "soul-storm") &&
        recovery < 0.43
      ) {
        for (let j = 1; j < strikes; j++)
          lightning(
            cast.points[j - 1],
            cast.points[j],
            clamp(1 - recovery / 0.43),
            tint,
            j * 3,
          );
      }
    }
    if (hit) {
      for (let i = 0; i < strikes; i++)
        impact(cast.points[i], i, recovery, fade);
      if (!scoped) support(game, recipe, recovery, fade);
    }
    for (const mesh of batches) {
      mesh.visible = mesh.count > 0;
      if (mesh.visible) {
        for (const attr of [mesh.instanceMatrix, mesh.instanceColor]) {
          attr.clearUpdateRanges();
          attr.addUpdateRange(0, mesh.count * attr.itemSize);
          attr.needsUpdate = true;
        }
      }
    }
  }
  return { event, reset, capture, update, sound: audio.sound };
}
