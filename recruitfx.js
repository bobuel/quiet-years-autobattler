import { center } from "./battle.mjs";
import { flight, rainRelease, slam } from "./abilityMotion.js";
import * as T from "three";

const { sin, cos, PI, abs, min, max, atan2 } = Math;
const TAU = PI * 2;
const V = (...args) => new T.Vector3(...args);
const cap = (x) => max(0, min(x, 1));
const mint = 0x3df5be,
  cyan = 0x54baff,
  gold = 0xffbd54,
  white = 0xfaffff,
  red = 0xff492d,
  pink = 0xff3ea9;
const signals = {
  barrage: 0xff603b,
  harpoon: 0x4af2fc,
  meltdown: 0xff7015,
  hunt: 0x96f955,
  siphon: 0xd685ff,
  edict: 0xffd342,
};
const abilities = new Set([
  ...Object.keys(signals),
  "flock",
  "tempest",
  "rain",
  "rampage",
  "hack",
  "quake",
]);

// Physical transients for the recruits. Elapsed time drives each decay so a
// muted game, a restart or an interrupted fight never leaves sustained sound.
function effectsAudio() {
  let context,
    noise,
    enabled = false;
  const active = new Set();
  function reset() {
    for (const s of active) s.stop();
    active.clear();
  }
  function sound(on) {
    enabled = on && !!window.AudioContext;
    if (!enabled) return reset();
    if (!context) {
      context = new AudioContext();
      noise = context.createBuffer(
        1,
        context.sampleRate * 2,
        context.sampleRate,
      );
      const a = noise.getChannelData(0);
      let n = 87443;
      for (let i = 0; i < a.length; i++) {
        n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
        a[i] = n / 2147483648 - 1;
      }
    }
    context.resume();
  }
  function play(type) {
    if (!enabled || active.size > 26) return;
    const ctx = context;
    function env(
      kind,
      from,
      to,
      duration,
      level,
      start = 0,
      attack = 0.008,
      q = 1,
    ) {
      const t = ctx.currentTime + start;
      const tone = kind === "sine" || kind === "triangle";
      const s = tone ? ctx.createOscillator() : ctx.createBufferSource();
      const f = tone ? s : ctx.createBiquadFilter(),
        g = ctx.createGain();
      if (!tone) {
        s.buffer = noise;
        s.connect(f);
        f.Q.value = q;
      }
      f.type = kind;
      f.frequency.setValueAtTime(from, t);
      f.frequency.exponentialRampToValueAtTime(to, t + duration * 0.82);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level, t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      f.connect(g).connect(ctx.destination);
      active.add(s);
      s.onended = () => {
        active.delete(s);
        s.disconnect();
        f.disconnect();
        g.disconnect();
      };
      s.start(t);
      s.stop(t + duration);
    }
    if (type === "flock") {
      // Wind through feathers and a raspy descending caw.
      for (let i = 0; i < 6; i++)
        env("lowpass", 1200, 330, 0.3, 0.25, 0.11 * i, 0.055);
      for (let i = 0; i < 2; i++) {
        env("bandpass", 1650 + i * 160, 720, 0.5, 0.3, 0.32 * i, 0.06, 6);
        env("triangle", 461 + i * 46, 214, 0.33, 0.029, 0.32 * i, 0.058);
      }
    } else if (type === "tempest") {
      env("bandpass", 470, 6800, 0.48, 0.32, 0, 0.29);
      env("highpass", 4000, 300, 0.48, 0.15, 0.32);
      env("lowpass", 730, 72, 1.3, 0.67, 0.35);
    } else if (type === "rain") {
      for (const t of [0.75, 1.1, 1.45]) {
        env("bandpass", 7600, 940, 0.48, 0.34, t - 0.37, 0.25, 3);
        env("lowpass", 2000, 160, 0.26, 0.45, t);
      }
    } else if (type === "rampage") {
      env("lowpass", 3100, 127, 0.37, 0.54);
      env("highpass", 4600, 1500, 0.22, 0.13, 0.12);
    } else if (type === "hack") {
      env("triangle", 112, 1618, 0.34, 0.073, 0, 0.052);
      for (const t of [0.35, 1.35, 2.35])
        env("bandpass", 5200, 430, 0.25, 0.31, t, 0.007, 2);
    } else if (type === "quake") {
      env("lowpass", 440, 1200, 0.72, 0.33, 0, 0.51);
      env("sine", 156, 25, 1.06, 0.22, 0.71);
      env("lowpass", 2400, 100, 1.2, 0.85, 0.8);
    } else if (type === "barrage" || type === "edict") {
      const edict = type === "edict";
      if (edict) env("triangle", 780, 190, 0.45, 0.04);
      for (let i = 0; i < (edict ? 3 : 6); i++) {
        env("lowpass", 2300, 115, 0.21, 0.43, 0.15 * i + 0.02);
        env("highpass", 3250, 630, 0.1, 0.088, 0.15 * i + 0.02);
      }
    } else if (type === "meltdown") {
      env("lowpass", 220, 2100, 1.35, 0.41, 0, 0.28);
      for (const t of [0.45, 0.9, 1.35]) env("sine", 108, 28, 0.34, 0.18, t);
    } else if (type === "siphon") {
      for (const t of [0, 0.35, 0.7])
        env("bandpass", 480, 3320, 0.59, 0.19, t, 0.17, 5);
    } else if (type === "hunt" || type === "harpoon") {
      const hunt = type === "hunt";
      env("triangle", hunt ? 495 : 185, 65, 0.3, 0.081);
      env("bandpass", 1220, 6300, hunt ? 0.45 : 0.27, 0.3, 0, 0.035, 3);
      if (!hunt) env("bandpass", 1115, 6800, 0.28, 0.31, 0.3, 0.03, 4);
    } else if (type === 7) {
      env("sine", 630, 139, 0.25, 0.062);
      env("bandpass", 4200, 373, 0.42, 0.22);
    } else if (type === 8) {
      env("triangle", 290, 97, 0.14, 0.069);
      env("highpass", 2200, 6600, 0.17, 0.09);
    } else if (type === 10) env("sine", 1080, 175, 0.14, 0.045);
  }
  return { play, reset, sound };
}

// Two hinged flight surfaces per wing. The elbow rises first and the long
// primaries fan behind the wrist. Pieces are shared by every raven.
function ravenPart(outer) {
  const points = [],
    shades = [],
    paint = new T.Color();
  function face(a, b, c, tint) {
    points.push(...a, ...b, ...c);
    paint.setHex(tint);
    for (let i = 0; i < 3; i++) shades.push(paint.r, paint.g, paint.b);
  }
  const dark = 0x081326,
    edge = 0x27877d;
  if (!outer) {
    const a = [0, 0, -0.055],
      b = [0.25, 0.052, -0.13],
      c = [0.25, 0.024, 0.087],
      d = [0, -0.03, 0.169],
      e = [0.12, 0.054, -0.006];
    face(a, b, e, 0x1c535f);
    face(b, c, e, 0x172638);
    face(c, d, e, dark);
    face(d, a, e, 0x0e1a2a);
    face(a, b, [0.24, 0.052, -0.11], edge);
    for (let i = 0; i < 5; i++) {
      const x = 0.05 * i,
        y = 0.19 * x;
      face(
        [x, y, 0.022],
        [x + 0.064, y + 0.01, 0.018],
        [x + 0.056, y - 0.042, 0.2 - 0.2 * x],
        i % 2 ? dark : 0x152639,
      );
    }
  } else {
    const a = [0, 0, -0.13],
      b = [0.285, 0.008, -0.095],
      c = [0.186, -0.006, 0.079],
      d = [0, -0.028, 0.086];
    face(a, b, c, 0x152a3d);
    face(c, d, a, dark);
    face(a, b, [0.238, 0.012, -0.064], edge);
    for (let i = 0; i < 6; i++) {
      const z = -0.121 + 0.034 * i;
      face(
        [0.199 - i * 0.039, 0.005, z],
        [0.251 - i * 0.039, 0.006, z + 0.042],
        [0.383 - 0.046 * i, 0.025 - i * 0.004, -0.052 + 0.054 * i],
        i % 2 ? 0x0f2134 : dark,
      );
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(shades, 3));
  return g;
}

export function createRecruitFX(scene) {
  const audio = effectsAudio(),
    batches = [],
    recent = [];
  const group = new T.Group();
  scene.add(group);
  const basic = new T.MeshBasicMaterial({ fog: false });
  function batch(geometry, capacity, material = basic) {
    const m = new T.InstancedMesh(geometry, material, capacity);
    m.visible = m.frustumCulled = false;
    m.count = 0;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(m);
    batches.push(m);
    return m;
  }
  // A full flock, lightning chain and three overlapping volleys can all
  // be onscreen at the same time. Reuse the pools across casts and resets.
  const fragment = batch(new T.IcosahedronGeometry(0.5), 272);
  const beam = batch(new T.BoxGeometry(), 896);
  const halo = batch(
    new T.RingGeometry(0.475, 0.5, 48),
    30,
    new T.MeshBasicMaterial({ fog: false, side: T.DoubleSide }),
  );
  const feather = new T.MeshBasicMaterial({
    fog: false,
    vertexColors: true,
    side: T.DoubleSide,
  });
  const wing = batch(ravenPart(false), 72, feather),
    tips = batch(ravenPart(true), 72, feather);
  const cv = document.createElement("canvas");
  cv.width = cv.height = 64;
  const brush = cv.getContext("2d"),
    rad = brush.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [p, a] of [
    [0, 1],
    [0.15, 0.82],
    [0.37, 0.39],
    [0.69, 0.094],
    [1, 0],
  ])
    rad.addColorStop(p, "rgba(255,255,255," + a + ")");
  brush.fillStyle = rad;
  brush.fillRect(0, 0, 64, 64);
  const glow = batch(
    new T.PlaneGeometry(),
    352,
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(cv),
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: T.AdditiveBlending,
    }),
  );
  const part = new T.Object3D(),
    model = new T.Object3D(),
    color = new T.Color();
  const up = V(0, 1, 0),
    dir = V(),
    a = V(),
    b = V(),
    c = V(),
    d = V(),
    e = V(),
    f = V();
  let local = false,
    clock = 0,
    cam,
    low,
    reduced;
  function add(mesh, tint, gain = 1) {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    part.updateMatrix();
    if (local) part.matrix.premultiply(model.matrix);
    mesh.setMatrixAt(mesh.count, part.matrix);
    mesh.setColorAt(mesh.count++, color.setHex(tint).multiplyScalar(gain));
  }
  function shape(m, tint, x, y, z, w, h, l, pitch = 0, yaw = 0, roll = 0) {
    part.position.set(x, y, z);
    part.rotation.set(pitch, yaw, roll, "YXZ");
    part.scale.set(w, h, l);
    add(m, tint);
  }
  function line(p, q, width, tint) {
    dir.subVectors(q, p);
    const len = dir.length();
    if (len < 0.0001 || width <= 0) return;
    part.position.lerpVectors(p, q, 0.5);
    part.quaternion.setFromUnitVectors(up, dir.multiplyScalar(1 / len));
    part.scale.set(width, len + width * 0.35, width);
    add(beam, tint);
  }
  function flare(x, y, z, r, tint, gain = 1) {
    if (r <= 0 || gain <= 0) return;
    part.position.set(x, y, z);
    part.scale.set(r, r, 1);
    part.quaternion.copy(cam.quaternion);
    add(glow, tint, reduced ? gain * 0.52 : gain);
  }
  function ring(x, y, z, r, tint) {
    shape(halo, tint, x, y, z, 2 * r, 2 * r, 1, -PI / 2);
  }
  function bird(x, y, z, yaw, pitch, bank, size, beat) {
    model.position.set(x, y, z);
    model.rotation.set(pitch, yaw, bank, "YXZ");
    model.scale.setScalar(size);
    model.updateMatrix();
    local = true;
    shape(fragment, 0x0b182b, 0, 0, 0, 0.153, 0.143, 0.388);
    shape(fragment, 0x081326, 0, 0.043, -0.145, 0.116, 0.119, 0.146);
    shape(fragment, 0x366373, 0, 0.032, -0.219, 0.075, 0.057, 0.127, -0.1);
    shape(fragment, 0x102338, 0, 0.022, 0.19, 0.17, 0.034, 0.259, -0.05);
    for (const s of [-1, 1]) {
      const roll = 0.1 + 0.87 * sin(beat),
        tip = 0.04 + 1.02 * sin(beat - 0.82);
      shape(wing, white, 0, 0, 0, s, 1, 1, 0, 0, s * roll);
      shape(
        tips,
        white,
        s * (0.25 * cos(roll) - 0.052 * sin(roll)),
        0.25 * sin(roll) + 0.052 * cos(roll),
        0,
        s,
        1,
        1,
        0,
        0,
        s * tip,
      );
      if (!low) {
        shape(fragment, mint, s * 0.05, 0.064, -0.176, 0.023, 0.025, 0.032);
        shape(
          fragment,
          0x0a1729,
          s * 0.055,
          0.012,
          0.172,
          0.083,
          0.027,
          0.28,
          0.015,
          0.27 * s,
        );
      }
    }
    local = false;
    flare(x, y, z - 0.16, size * 0.71, mint, 0.29);
  }
  function companions(h) {
    const t = reduced ? 0 : clock;
    for (let i = 0; i < (low ? 1 : 2); i++) {
      const angle = t * 1.34 + i * PI + 0.32;
      const x = h.x + 0.89 * cos(angle),
        z = h.z + 0.45 * sin(angle);
      const y =
        2.1 + 0.15 * sin(angle * 2) + 0.13 * i + 0.22 * (1 - abs(cos(angle)));
      bird(
        x,
        y,
        z,
        PI - angle,
        0.09 * sin(angle * 2),
        0.23,
        0.72 + i * 0.11,
        t * 13 + 2.1 + i * 4,
      );
    }
  }
  function sparks(x, y, z, t, tint, n = 10) {
    if (t < 0 || t > 0.32) return;
    const k = 1 - t / 0.32;
    flare(x, y, z, 1.69 * k, tint, k);
    if (reduced) return;
    for (let i = 0; i < (low ? n / 2 : n); i++) {
      const u = i * 2.39996 + x * 0.34;
      const w = cos(u) * (0.87 + 0.23 * sin(i * 3)),
        h = sin(u) * 0.85 + 0.23;
      a.set(x + w * (1 - k), y + h * (1 - k), z + 0.15);
      b.set(a.x + w * 0.24 * k, a.y + h * 0.24 * k, a.z + 0.07);
      line(a, b, 0.046 * k, i % 3 ? tint : white);
    }
  }
  // Fan out from the cast position, then bank around the original
  // targets. The first bird dives on each of the three damage ticks.
  function flock(hit, t) {
    const { x, z, targets, times, duration } = hit;
    const count = reduced ? 2 : low ? 4 : 7;
    for (let j = 0; j < targets.length; j++) {
      const target = targets[j],
        tx = target.x,
        tz = target.z;
      for (const time of times) sparks(tx, 1.49, tz + 0.35, t - time, mint, 8);
      for (let i = 0; i < count; i++) {
        const id = i + j * 7,
          offset = 0.035 * i + 0.013 * j;
        const age = t - offset;
        if (age < 0 || age > duration + 0.53) continue;
        const phi = id * 2.399963;
        const u = cap(age / times[0]);
        const arc = 4 * u * (1 - u),
          dip = cap((age - duration) / 0.53);
        const after = age - times[0];
        const cycle = (after * TAU) / (times[1] - times[0]);
        const wingbeat = reduced ? phi : age * 13 + phi;
        const bank = cos(phi) > 0 ? 1 : -1;
        const rise = (reduced ? 0.37 : 1) * (cam.aspect < 1 ? 1.92 : 1);
        const xx =
          x + (tx - x) * u + cos(phi) * (0.75 + arc * 1.07) + dip * bank * 2.2;
        const yy =
          2 -
          0.62 * u +
          arc * (1.33 + 0.77 * sin(phi)) * rise +
          dip * 3.6 * rise;
        const zz = z + (tz - z) * u + 0.89 * sin(phi) + dip * 1.7;
        if (age < times[0]) {
          bird(
            xx,
            yy + 0.26 * cos(phi),
            zz,
            atan2(x - tx, z - tz),
            (0.53 - u) * 1.21,
            bank * 0.33,
            1.07 + 0.12 * cos(phi),
            wingbeat,
          );
        } else {
          const sweep = sin(cycle) * bank,
            riseY = (1 - cos(cycle)) * 0.94 * rise;
          bird(
            xx + 0.52 * sweep,
            yy + riseY + 0.2 * cos(phi),
            zz + 0.55 * sin(cycle + phi),
            -bank * (1.3 + cos(cycle)),
            sin(cycle) * 0.84,
            bank * 0.35,
            0.96 + 0.15 * sin(phi),
            wingbeat,
          );
        }
      }
    }
  }
  function bolt(from, to, power, seed, tint) {
    const n = low || reduced ? 6 : 13;
    a.copy(from);
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      b.lerpVectors(from, to, u);
      if (i < n) {
        const k = sin(PI * u);
        b.y += k * (0.23 + 0.44 * sin(i * 71 + seed));
        b.x += k * 0.28 * sin(i * 33 + seed);
        b.z += k * 0.35 * cos(i * 17 - seed);
      }
      line(a, b, (0.081 - 0.032 * u) * power, tint);
      if (!low && !reduced) {
        a.z += 0.039;
        b.z += 0.039;
        line(a, b, 0.029 * power, white);
        a.z -= 0.039;
        b.z -= 0.039;
        if (i % 4 === 0) {
          c.copy(a);
          c.x += sin(i * 37 + seed) * 0.5;
          c.y += 0.49 * cos(i * 9);
          c.z += 0.43;
          line(a, c, 0.023 * power, tint);
        }
      }
      flare(b.x, b.y, b.z, 0.86, tint, 0.63 * power);
      a.copy(b);
    }
  }
  function tempest(hit, t) {
    const { x, z, targets, times } = hit;
    const u = cap(t / times[0]),
      k = cap((hit.duration + 0.29 - t) * 4);
    const phase = reduced ? 0 : t * 2;
    if (k > 0) {
      const y = 0.14;
      const radius = (0.68 + u * 0.53) * k;
      ring(x, y, z, radius, gold);
      ring(x, y, z, radius * 0.83, cyan);
      for (let j = 0; j < 8; j++) {
        const phi = phase + (j * TAU) / 8;
        a.set(x + radius * cos(phi), y, z + radius * sin(phi));
        b.set(
          x + radius * cos(phi + PI * 0.75),
          y,
          z + radius * sin(phi + PI * 0.75),
        );
        line(a, b, 0.023 * k, cyan);
        shape(fragment, white, a.x, a.y, a.z, 0.076 * k, 0.36 * k, 0.076 * k);
        flare(a.x, a.y, a.z, 0.54, cyan, 0.67 * k);
      }
      if (hit.origin)
        flare(hit.origin.x, hit.origin.y, hit.origin.z, 1.31, cyan, k);
    }
    const seed = (reduced ? 0 : Math.floor(t * 17)) * 0.76;
    for (let i = 0; i < targets.length; i++) {
      const target = targets[i];
      const age = t - times[i];
      if (age < -0.11 || age > 0.42) continue;
      const life = cap((0.42 - age) / 0.31);
      const previous = targets[i - 1];
      if (previous) d.set(previous.x, 1.58, previous.z + 0.47);
      else if (hit.origin) d.copy(hit.origin);
      else d.set(x, 1.61, z - 0.26);
      e.set(target.x, 1.56, target.z + 0.38);
      f.lerpVectors(d, e, cap(1 + age / 0.11));
      bolt(d, f, life, seed + i, cyan);
      if (age < 0) continue;
      sparks(e.x, e.y, e.z, age, cyan);
      if (i === 0 || (!low && i === targets.length - 1)) {
        d.set(e.x - 0.71, 6.2, e.z + 0.09);
        bolt(d, e, 0.82 * life, seed + 4, 0xaad9ff);
      }
      flare(e.x, e.y, e.z + 0.23, 1.94, cyan, life);
    }
  }
  // Arrow uses a dark shaft, bright bodkin and two red vanes. Both bow
  // shots and rain use the actual 3D travel vector for the shaft direction.
  function arrow(p, v, size, tint) {
    c.copy(p).addScaledVector(v, -size);
    line(c, p, 0.055 * size, 0x391c12);
    d.copy(p).addScaledVector(v, -0.94 * size);
    e.copy(p).addScaledVector(v, -0.71 * size);
    line(d, e, 0.133 * size, tint);
    d.x += size * 0.072;
    line(d, e, 0.076 * size, tint);
    d.x -= size * 0.144;
    line(d, e, 0.076 * size, tint);
    d.copy(p).addScaledVector(v, -0.142 * size);
    line(d, p, 0.106 * size, 0xfffed3);
    flare(p.x, p.y, p.z, 0.61 * size, gold, 1.86);
  }
  function rain(hit, t, rig) {
    // A single high shot starts the salvo before the shafts rain down.
    const lift = t - rainRelease;
    if (rig && !reduced && lift >= 0 && lift < 0.24 && cam.fov >= 30) {
      if (!hit.axis) {
        hit.origin = rig.muzzle.getWorldPosition(V());
        hit.axis = rig.arms.getWorldDirection(V()).negate();
      }
      a.copy(hit.origin).addScaledVector(hit.axis, lift * 27);
      arrow(a, hit.axis, 1.12, red);
      line(hit.origin, a, 0.028, gold);
    }
    for (const target of hit.targets)
      for (const time of hit.times) {
        const age = t - time;
        if (age < -0.51 || age > 0.55) continue;
        const { x, z } = target;
        sparks(x, 1.25, z + 0.4, age, gold);
        const n = reduced ? 2 : low ? 3 : 5;
        for (let i = 0; i < n; i++) {
          const seed = i * 2.39996 + x;
          const u = cap(1 + (age - 0.022 * i) / 0.46);
          const y = (i ? 0.09 : 1.27) + 6.8 * (1 - u * u);
          const tx = x + (i ? 1.28 * sin(seed) : 0);
          const tz = z + (i ? 1.22 * cos(seed) + 0.73 : 0.35);
          a.set(tx - (1 - u) * 2.68, y, tz + (1 - u) * 1.32);
          b.set(2.68, -13.6 * u, -1.32).normalize();
          if (u === 1 && age > 0.44) continue;
          const scale = 1.17 * cap((0.44 - age) * 7);
          arrow(a, b, scale, red);
          if (!reduced && u < 1) {
            c.copy(a).addScaledVector(b, -1);
            d.copy(c).addScaledVector(b, -0.82);
            line(c, d, 0.04, gold);
            flare(c.x, c.y, c.z, 0.53, red, 0.53);
          }
        }
      }
  }
  function rampage(h) {
    const t = reduced ? 0 : clock;
    const intensity = cap(h.rampage * 3);
    const x = h.x,
      y = 0.15,
      z = h.z;
    ring(x, y, z, 0.68, gold);
    ring(x, y, z, 0.81, red);
    const n = low ? 8 : 14;
    for (let i = 0; i < n; i++) {
      const angle = i * 2.39996 + t * 2;
      const q = (i / n + t * 1.1) % 1;
      const px = x + 0.78 * cos(angle),
        pz = z + 0.78 * sin(angle);
      const py = y + 0.92 * q;
      a.set(px, py, pz);
      b.set(px, py + 0.22 * (1 - q), pz);
      line(a, b, 0.042 * intensity * (1 - q), gold);
      flare(px, py, pz, 0.49, red, intensity * (1 - q));
    }
  }
  function casing(shot, t, seed) {
    if (reduced || !shot.origin || cam.fov < 30) return;
    const p = shot.origin;
    const x = p.x + 0.62 + 1.38 * t + t * 0.49 * sin(seed * 43);
    const z = p.z + 0.41 + 1.52 * t;
    const y = p.y + 0.03 + (2.7 + 0.94 * cos(seed * 34)) * t - 9.8 * t * t;
    if (y < 0) return;
    const roll = seed * 34 + 13 * t;
    shape(beam, 0xffbf44, x, y, z, 0.049, 0.135, 0.049, t * 6, seed * 21, roll);
    flare(x, y, z, 0.21, 0xff720e, 0.64);
    if (t < 0.095) {
      const u = cap(1 - t / 0.095);
      flare(p.x, p.y, p.z, 0.92, 0xff6014, u * 0.78);
      for (let i = 0; i < 3; i++) {
        const phi = (i * TAU) / 3 + seed * 72;
        a.set(p.x, p.y, p.z);
        b.set(p.x + 0.27 * u * cos(phi), p.y + 0.25 * u * sin(phi), p.z - 0.14);
        line(a, b, 0.061 * u, gold);
      }
    }
  }
  function hack(hit, t) {
    const target = hit.target;
    if (!target.hp) return;
    const { x, z } = target;
    const v = reduced ? 0 : t * 4,
      u = cap(t / hit.times[0]),
      k = cap((hit.duration - t) * 5);
    if (hit.origin) d.copy(hit.origin);
    else d.set(hit.x, 1.5, hit.z - 0.45);
    e.set(x, 1.68, z + 0.47);
    f.lerpVectors(d, e, u);
    if (t <= 0.68)
      bolt(d, f, cap((0.68 - t) * 3), reduced ? 1 : Math.floor(t * 14), pink);
    // Four corners lock inwards. A sweeping bar and squares make this
    // distinguishable from the lightning attack even with colour removed.
    const radius = 0.61 + 0.79 * (1 - u);
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        const xx = x + i * radius,
          yy = 1.39 + j * radius;
        shape(beam, pink, xx - i * 0.12, yy, z + 0.43, 0.27, 0.062, 0.06);
        shape(beam, pink, xx, yy - j * 0.12, z + 0.43, 0.062, 0.27, 0.06);
        flare(xx, yy, z + 0.44, 0.42, pink, 0.72);
      }
    const scan = 1.35 + 0.44 * sin(v * 2);
    shape(beam, 0xffaad8, x, scan, z + 0.42, 1.11, 0.027, 0.025);
    for (let i = 0; i < (low ? 4 : 12); i++) {
      const theta = i * 2.4 + v;
      const q = (i * 0.618 + v * 0.19) % 1;
      const w = 0.094 * k * (1 - q);
      shape(
        beam,
        pink,
        x + 0.83 * sin(theta),
        0.72 + q * 1.46,
        z + 0.39 * cos(theta),
        w,
        w,
        w,
      );
    }
    flare(x, scan, z + 0.42, 1.44, pink, 0.39 * k);
    for (const time of hit.times) sparks(x, 1.34, z + 0.33, t - time, pink, 6);
  }
  function quake(hit, t) {
    const { x, z, targets } = hit;
    const age = t - hit.times[0];
    if (t < slam) return;
    if (age < 0.45) {
      const u = cap((t - slam) / (hit.times[0] - slam));
      const power = cap(1 - age / 0.45);
      const n = low ? 8 : 17;
      for (const { x: tx, z: tz } of targets) {
        a.set(x, 0.12, z - 0.4);

        const seed = tx * 3;
        for (let i = 1; i <= n; i++) {
          // Each fracture stays fixed after the shock front reaches it.
          const q = min(u, i / n);
          const xx = x + (tx - x) * q + 0.39 * sin(seed + q * 31) * sin(PI * q);
          const zz = z - 0.4 + (tz - z + 0.4) * q;
          b.set(xx, 0.12, zz);
          const depth = power * (0.77 + 0.32 * sin(q * 24 + seed));
          line(a, b, 0.15 * depth, 0xf35a14);
          a.y += 0.083;
          b.y += 0.083;
          line(a, b, 0.064 * depth, 0xffef91);
          a.y -= 0.083;
          b.y -= 0.083;
          if (i % 3 === 0 && !low) {
            c.set(xx + 0.59 * sin(q * 22), 0.125, zz - 0.33);
            line(b, c, 0.067 * depth, gold);
          }
          flare(xx, 0.17, zz, 0.71, 0xff720d, 0.62 * depth);
          a.copy(b);
          if (q === u) break;
        }
        if (!reduced && age < 0) {
          shape(
            fragment,
            0xff8c17,
            a.x,
            0.25,
            a.z,
            0.35,
            0.5,
            0.42,
            0.3,
            0.7,
            0.3,
          );
          flare(a.x, 0.31, a.z, 1.62, gold, 1);
        }
      }
      if (!reduced && age < 0) ring(x, 0.11, z, 1.29 + u * 12, 0xfa772b);
      if (age < 0) return;
    }
    for (const target of targets) {
      const { x: tx, z: tz } = target;
      sparks(tx, 1.07, tz + 0.51, age, gold);
      const life = cap(1 - age / 0.72);
      if (age < 0.36) ring(tx, 0.21, tz, 1.69 * (1 - life * life), 0xff8b19);
      const n = reduced ? 4 : low ? 6 : 13;
      for (let i = 0; i < n; i++) {
        const phi = 2.39996 * i + tx;
        const r = 0.33 + 1.41 * (1 - life);
        const xx = tx + cos(phi) * r,
          zz = tz + 0.81 + sin(phi) * r;
        const y =
          0.21 +
          age *
            (6.74 + 3.18 * sin(i * 21 + tx) - 11.78 * age) *
            (reduced ? 0.48 : 1);
        if (y <= 0) continue;
        const w = (0.29 + 0.135 * sin(phi * 4)) * life;
        const angle = reduced ? phi : phi + age * 9;
        shape(fragment, 0x453935, xx, y, zz, w, w * 1.42, w, angle, 0, angle);
        shape(
          fragment,
          0xff9335,
          xx,
          y - 0.052,
          zz + 0.014,
          w * 0.86,
          w * 0.84,
          w,
          0.23 + angle,
          0,
          angle,
        );
        flare(xx, y, zz, 0.61, 0xff862a, 0.61 * life);
      }
    }
  }
  // A cast telegraphs the projectile. Confirmed impacts use the actual recipient,
  // including retargeted Barrage rounds and a different shooter for each Edict.
  const muzzle = V(),
    victim = V(),
    point = V(),
    trail = V(),
    edge = V(),
    prev = V(),
    axis = V();
  function volley(hit, t, heroes, rigs) {
    const { type, times, targets, origin, duration, launches } = hit;
    const tint = signals[type];
    if (type === "edict" && t < duration + 0.35) {
      for (const h of heroes) {
        if (!h.hp) continue;
        const radius = 0.77 + min(0.36, t);
        ring(h.x, 0.06, h.z, radius, tint);
        for (let j = -3; j <= 3; j++) {
          const a = j * 0.4;
          const x = h.x + sin(a) * radius,
            z = h.z - cos(a) * radius;
          line(
            point.set(x, 0.08, z),
            edge.set(
              x,
              0.16 + (0.6 + cos(j * PI) * 0.27) * cap(1.6 - 2 * t),
              z,
            ),
            0.04,
            tint,
          );
        }
      }
    }
    if (t >= duration || !origin) return;
    if (type === "meltdown") {
      for (const f of targets.slice(0, 2)) {
        if (!f.hp) continue;
        ring(f.x, 0.04, f.z, 1.05 - (0.26 * (t % 0.45)) / 0.45, tint);
      }
    }
    for (const [i, when] of times.entries()) {
      const u = 1 - (when - t) / flight[type];
      if (u < 0 || u > 1) continue;
      const shooter = type === "edict" ? heroes[i] : hit.source;
      // Only Edict requires its shooter to survive until that pulse.
      if (type === "edict" && !shooter?.hp) continue;
      // Record each shot individually. The harpoon's cable alone remains
      // attached to the weapon while its head travels toward the target.
      const rig = shooter.hp ? rigs?.[shooter.i] : null;
      if (!launches[i])
        launches[i] = rig ? rig.muzzle.getWorldPosition(V()) : origin;
      muzzle.copy(launches[i]);
      const target =
        type === "harpoon" || type === "siphon"
          ? targets[i]
          : type === "edict" || type === "barrage"
            ? targets.find((f) => f.hp)
            : targets[0];
      if (!target?.hp) continue;
      victim.set(target.x, center(target), target.z);
      point.lerpVectors(muzzle, victim, u);
      const arc =
        type === "meltdown"
          ? 2.5
          : type === "siphon"
            ? 1.25
            : type === "hunt"
              ? 0.55
              : 0.14;
      point.y += arc * 4 * u * (1 - u);
      axis.subVectors(victim, muzzle);
      axis.y += 4 * arc * (1 - 2 * u);
      axis.normalize();
      flare(muzzle.x, muzzle.y, muzzle.z, 1.28 * (1 - u), tint, 1.3);
      if (type === "hunt" || type === "harpoon") {
        arrow(point, axis, 1.63, tint);
        if (type === "harpoon") {
          if (rig) rig.muzzle.getWorldPosition(muzzle);
          line(muzzle, point, 0.028, tint);
          for (const side of [-1, 1]) {
            edge.copy(point).addScaledVector(axis, -0.36);
            edge.x += side * 0.2;
            line(point, edge, 0.074, tint);
          }
        } else {
          for (const side of [-1, 1]) {
            edge.copy(point).addScaledVector(axis, -1.55);
            edge.x += side * 0.34;
            line(point, edge, 0.05, tint);
          }
        }
      }
      if (type === "meltdown" || type === "siphon") {
        const radius = type === "meltdown" ? 0.46 : 0.28;
        shape(
          fragment,
          type === "meltdown" ? 0xffdd75 : 0x652191,
          point.x,
          point.y,
          point.z,
          radius,
          radius,
          radius,
          t * 8,
          i,
          t * 5,
        );
        for (let j = 1; j <= (low ? 4 : 10); j++) {
          const k = max(0, u - 0.024 * j);
          trail.lerpVectors(muzzle, victim, k);
          trail.y += arc * 4 * k * (1 - k);
          flare(trail.x, trail.y, trail.z, radius * 4, tint, 0.8 - 0.052 * j);
        }
      } else {
        trail.copy(point).addScaledVector(axis, -min(1.9, u * 10));
        line(point, trail, 0.052, tint);
      }
      flare(point.x, point.y, point.z, 1.21, tint, 1.22);
    }
  }
  function strike(hit, t) {
    const { type, origin, x, y, z, healer } = hit,
      tint = signals[type];
    const life = cap(1 - t / 0.48);
    sparks(x, y, z + 0.2, t, tint, 12);
    if (type === "siphon" && healer?.hp) {
      const u = cap(t / 0.47);
      victim.set(x, y, z);
      muzzle.set(healer.x, 1.25 - 0.64 * healer.duck, healer.z);
      for (let j = 0; j <= (low ? 7 : 18); j++) {
        const k = max(0, u - j * (low ? 0.05 : 0.02));
        point.lerpVectors(victim, muzzle, k);
        point.y += sin(k * PI) * 1.35;
        point.x += sin(k * PI * 4) * 0.22;
        if (j)
          line(prev, point, 0.042 * (1 - j * 0.04), k > 0.67 ? mint : tint);
        flare(
          point.x,
          point.y,
          point.z,
          j ? 0.43 : 1.28,
          k > 0.67 ? mint : tint,
          j ? 0.38 : 1.15,
        );
        prev.copy(point);
      }
    } else if (type === "meltdown") {
      ring(x, 0.078, z, 1.33 * (1 - life) + 0.13, tint);
      for (let j = 0; j < (low ? 4 : 9); j++) {
        const r = (1 - life) * 0.79;
        const size = life * (0.2 + 0.1 * cos(j * 6 + t * 14));
        const h = 0.6 + (0.9 + sin(j * 13.1) * 0.51) * (1 - life);
        const X = x + cos(j * 2.4) * r,
          Z = z + sin(j * 2.4) * r;
        shape(
          fragment,
          j % 2 ? tint : 0xffd442,
          X,
          h,
          Z,
          size,
          size * 2,
          size,
          j,
          t,
          j * 0.2,
        );
        flare(X, h, Z, size * 6, tint, life);
      }
    } else if (type === "hunt") {
      const r = 1.06 - 0.61 * t;
      for (let j = 0; j < 4; j++) {
        const k = (j * PI) / 2 + PI / 4;
        point.set(x + r * cos(k), y + r * sin(k), z + 0.28);
        trail.set(x + 0.34 * cos(k), y + 0.34 * sin(k), z + 0.28);
        line(point, trail, 0.062 * life, tint);
      }
    } else if (t < 0.14 && origin) {
      point.set(x, y, z);
      trail.lerpVectors(origin, point, t / 0.14);
      line(trail, point, 0.035 * life, tint);
    }
  }
  function projectile(shot) {
    const { x, y, z, origin, source, hacker } = shot;
    const kind = source.kind;
    if (
      !origin ||
      !(hacker || shot.rampage || [7, 8, 10, 13, 14, 15, 16].includes(kind))
    )
      return;
    const u = cap(1 - shot.left / 0.15);
    a.set(x, y, z);
    b.subVectors(a, origin).normalize();
    a.lerpVectors(origin, a, u);
    if (kind === 8 || kind === 15 || kind === 13) {
      arrow(
        a,
        b,
        kind === 13 ? 1.15 : 0.94,
        kind === 15 ? signals.hunt : kind === 13 ? signals.harpoon : red,
      );
      return;
    }
    const tint =
      kind === 14
        ? signals.meltdown
        : kind === 16
          ? signals.siphon
          : hacker || kind === 10
            ? pink
            : kind === 7
              ? cyan
              : gold;
    const size = [7, 14, 16].includes(kind)
      ? 0.17
      : shot.rampage
        ? 0.045
        : 0.088;
    shape(fragment, white, a.x, a.y, a.z, size, size, size);
    flare(a.x, a.y, a.z, size * 7.6, tint, 1.26);
    c.lerpVectors(origin, a, 0.64);
    line(c, a, size * 0.74, tint);
    flare(origin.x, origin.y, origin.z, 0.67, tint, (1 - u) * 0.97);
    if (!low && !reduced && kind === 7)
      for (let i = 1; i < 6; i++) {
        e.lerpVectors(a, c, i / 6);
        e.x += sin(i * 2 + u * 7) * 0.075;
        e.y += cos(i * 2 + u * 7) * 0.075;
        flare(e.x, e.y, e.z, 0.49, tint, 0.75 - i * 0.09);
      }
  }
  function event(type, v, n, time = clock) {
    // Keep the cast long enough for recovery animation after the final
    // damage tick. All motion samples game.time, including paused replays.
    if (type === "signatureHit") {
      recent.push({
        type,
        hit: { ...v, x: v.target.x, y: center(v.target), z: v.target.z },
        time,
        life: 0.48,
      });
    } else if (abilities.has(type)) {
      if (type !== "rampage")
        recent.push({
          type,
          hit: { ...v, origin: v.origin?.clone(), launches: [] },
          time,
          life: v.duration + 0.88,
        });
      audio.play(type);
    } else if (type === "shot") {
      if (v.rampage) recent.push({ type, hit: v, time, life: 0.57 });
      if ([7, 8, 10, 15, 16].includes(v.source.kind))
        audio.play(
          v.source.kind === 15 ? 8 : v.source.kind === 16 ? 7 : v.source.kind,
        );
    } else if (type === "impact") {
      const kind = v.source?.kind;
      if (v.hacker || kind === 7 || kind === 8 || kind === 10) {
        recent.push({ type, hit: v, time, life: 0.33 });
      }
    }
  }
  function update(game, camera, dt, lowQuality, reducedMotion, rigs) {
    cam = camera;
    clock = game.time;
    low = lowQuality;
    reduced = reducedMotion;
    for (const mesh of batches) mesh.count = 0;
    for (const h of game.heroes) {
      if (!h.hp || cam.fov < 30) continue;
      if (
        h.kind === 6 &&
        !recent.some(
          (r) => r.type === "flock" && clock - r.time < r.hit.duration + 0.41,
        )
      )
        companions(h);
      if (h.rampage > 0) rampage(h);
    }
    for (const shot of game.shots) projectile(shot);
    for (let i = recent.length - 1; i >= 0; i--) {
      const { hit, type, time, life } = recent[i],
        age = clock - time;
      if (age > life || age < 0) {
        recent.splice(i, 1);
        continue;
      }
      const rig = rigs?.[hit.source?.i];
      if (rig && hit.source.hp && (type === "tempest" || type === "hack")) {
        const anchor = type === "hack" ? rig.support : rig.muzzle;
        hit.origin = anchor.getWorldPosition(hit.origin ?? V());
      }
      if (Object.hasOwn(signals, type)) volley(hit, age, game.heroes, rigs);
      else if (type === "signatureHit") strike(hit, age);
      else if (type === "flock") flock(hit, age);
      else if (type === "tempest") tempest(hit, age);
      else if (type === "rain") rain(hit, age, rig);
      else if (type === "hack") hack(hit, age);
      else if (type === "quake") quake(hit, age);
      else if (type === "shot") casing(hit, age, time);
      else if (type === "impact") {
        const kind = hit.source.kind;
        sparks(
          hit.x,
          hit.y,
          hit.z + 0.15,
          age,
          kind === 7 ? cyan : kind === 8 ? gold : pink,
          4,
        );
      }
    }
    for (const mesh of batches) {
      mesh.visible = mesh.count > 0;
      if (mesh.visible)
        mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    }
  }
  function reset() {
    clock = 0;
    recent.length = 0;
    for (const mesh of batches) mesh.visible = false;
    audio.reset();
  }
  return { event, update, sound: audio.sound, reset };
}
