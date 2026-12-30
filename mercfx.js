import * as T from "three";
import { toss } from "./abilityMotion.js";

const { sin, cos, PI, exp } = Math,
  tau = PI * 2;
const vec = (...v) => new T.Vector3(...v);
const sat = (x) => Math.max(0, Math.min(1, x));

// Both the articulated fighter and the trailing ribbon sample this path.
// Keep the attack one sword-length in front of the target. Leap and return
// both follow ballistic arcs, with a little lateral separation in flight.
export function leapPoint(out, h, phase = h.leap.phase) {
  const u = 1 - Math.abs(2 * sat(phase) - 1);
  const dx = h.leap.x - h.x,
    dz = h.leap.z - h.z,
    d = Math.hypot(dx, dz) || 1;
  const advance = (u * Math.max(0, d - 1.03)) / d;
  const side = (sin(phase * tau) * 0.58) / d;
  return out.set(
    h.x + dx * advance - dz * side,
    0.6 * u + 7 * u * (1 - u),
    h.z + dz * advance + dx * side,
  );
}

// Short, original foley envelopes. The unmute gesture creates the buffer once.
function sounds() {
  let ctx,
    noise,
    output,
    enabled = false;
  const voices = new Set();
  function reset() {
    for (const s of voices) s.stop();
    voices.clear();
  }
  function sound(on) {
    enabled = on && !!window.AudioContext;
    if (!enabled) {
      reset();
      return;
    }
    if (!ctx) {
      ctx = new AudioContext();
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const samples = noise.getChannelData(0);
      let seed = 213;
      for (let i = 0; i < samples.length; i++)
        samples[i] =
          (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 -
          1;
      output = ctx.createGain();
      output.gain.value = 0.55;
      output.connect(ctx.destination);
    }
    ctx.resume();
  }
  function play(type) {
    if (!enabled || voices.size > 18) return;
    const t = ctx.currentTime;
    function voice(kind, hz, end, life, peak, rise = 0.005) {
      const tone = kind === "sine",
        source = tone ? ctx.createOscillator() : ctx.createBufferSource();
      const gain = ctx.createGain();
      let freq;
      if (tone) {
        freq = source.frequency;
        source.connect(gain);
      } else {
        const filter = ctx.createBiquadFilter();
        filter.type = kind;
        filter.Q.value = 1.4;
        freq = filter.frequency;
        source.buffer = noise;
        source.connect(filter).connect(gain);
      }
      freq.setValueAtTime(hz, t);
      freq.exponentialRampToValueAtTime(end, t + life * 0.72);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(peak, t + rise);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + life);
      gain.connect(output);
      source.onended = () => voices.delete(source);
      voices.add(source);
      source.start(t);
      source.stop(t + life);
    }
    if (type === "blast") {
      voice("sine", 98, 30, 0.63, 0.43);
      voice("lowpass", 3500, 99, 1.12, 0.92);
    }
    if (type === "grenade") {
      voice("sine", 210, 63, 0.19, 0.27);
      voice("bandpass", 1800, 220, 0.14, 0.27);
    }
    if (type === "slash") {
      voice("bandpass", 7700, 490, 0.32, 0.57, 0.025);
      voice("sine", 2230, 1740, 0.23, 0.07);
    }
    if (type === "leap") voice("bandpass", 240, 3100, 0.36, 0.6, 0.125);
    if (type === "drone") {
      voice("bandpass", 5800, 900, 0.17, 0.27);
      voice("sine", 700, 180, 0.11, 0.13);
    }
    if (type === "airstrike") {
      voice("lowpass", 2600, 510, 1.6, 0.58, 0.63);
      voice("bandpass", 700, 82, 1.68, 1.2, 0.71);
    }
  }
  return { reset, sound, play };
}

// Keep the same small set of draw calls for one explosion or the whole
// enemy line. Local-space vehicle components and world particles share pools.
export function createMercFX(scene) {
  const audio = sounds(),
    recent = [],
    batches = [];
  const root = new T.Group();
  scene.add(root);
  const basic = new T.MeshBasicMaterial({ fog: false }),
    paint = new T.MeshLambertMaterial({ flatShading: true });
  function batch(geo, mat, n = 128) {
    const m = new T.InstancedMesh(geo, mat, n);
    m.visible = false;
    m.frustumCulled = false;
    m.count = 0;
    batches.push(m);
    root.add(m);
    return m;
  }
  const box = batch(new T.BoxGeometry(), paint);
  const bulb = batch(new T.IcosahedronGeometry(0.5, 1), paint);
  const metal = batch(new T.CylinderGeometry(0.5, 0.5, 1, 10), paint);
  const hot = batch(new T.BoxGeometry(), basic, 224);
  const fire = batch(new T.IcosahedronGeometry(0.5, 0), basic);
  const ring = batch(
    new T.RingGeometry(0.455, 0.5, 40),
    new T.MeshBasicMaterial({ fog: false, side: T.DoubleSide }),
  );
  const cv = document.createElement("canvas");
  cv.width = cv.height = 64;
  const brush = cv.getContext("2d"),
    gradient = brush.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [pos, alpha] of [
    [0, 1],
    [0.13, 0.87],
    [0.31, 0.48],
    [0.65, 0.11],
    [1, 0],
  ])
    gradient.addColorStop(pos, "rgba(255,255,255," + alpha + ")");
  brush.fillStyle = gradient;
  brush.fillRect(0, 0, 64, 64);
  const texture = new T.CanvasTexture(cv);
  const glow = batch(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: texture,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
    224,
  );
  const smoke = batch(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: texture,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
    75,
  );
  const shade = batch(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: texture,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
    20,
  );
  const blade = batch(
    new T.CircleGeometry(0.5, 22),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  const part = new T.Object3D(),
    color = new T.Color(),
    vehicle = new T.Object3D(),
    ref = vec(),
    a = vec(),
    b = vec(),
    c = vec(),
    d = vec(),
    up = vec(0, 1, 0);
  let parent,
    camera,
    low = false,
    reduced = false,
    clock = 0,
    lastBlast = -1;
  function put(m, tint, gain = 1) {
    if (m.count >= m.instanceMatrix.count) return;
    part.updateMatrix();
    if (parent) part.matrix.premultiply(parent);
    m.setMatrixAt(m.count, part.matrix);
    m.setColorAt(m.count++, color.setHex(tint).multiplyScalar(gain));
  }
  function piece(m, tint, x, y, z, w, h, wz, pitch = 0, yaw = 0, roll = 0) {
    part.position.set(x, y, z);
    part.rotation.set(pitch, yaw, roll);
    part.scale.set(w, h, wz);
    put(m, tint);
  }
  function flare(x, y, z, size, tint, brightness = 1) {
    part.position.set(x, y, z);
    if (parent) part.position.applyMatrix4(parent);
    part.scale.set(size, size, 1);
    part.quaternion.copy(camera.quaternion);
    const save = parent;
    parent = null;
    put(glow, tint, brightness);
    parent = save;
  }
  function line(from, to, width, tint, m = hot) {
    ref.subVectors(to, from);
    const length = ref.length();
    if (length < 0.0001) return;
    part.position.lerpVectors(from, to, 0.5);
    part.scale.set(width, length, width);
    part.quaternion.setFromUnitVectors(up, ref.multiplyScalar(1 / length));
    put(m, tint);
  }
  function startModel(x, y, z, pitch, yaw, roll) {
    vehicle.position.set(x, y, z);
    vehicle.rotation.set(pitch, yaw, roll, "YXZ");
    vehicle.updateMatrix();
    parent = vehicle.matrix;
  }
  const cyan = 0x66eeff,
    white = 0xf6ffff,
    ink = 0x101e2a,
    steel = 0x405a6b,
    ice = 0xbcd2de,
    orange = 0xff8626,
    amber = 0xffca43,
    purple = 0xcc74ff;

  function dronePoint(out, h, t) {
    // Hover to the outside of the shoulder and below the enemy nameplates.
    // Cross above the operator when rolling out to the edge of the map.
    const side = h.lane === 0 ? -1 : 1;
    const s = side * (1 - 2 * sat((h.x * side - 3.55) / 1.4));
    const u = reduced ? 0 : t;
    return out.set(
      h.x + s * (0.92 + 0.115 * sin(u * 2)),
      2.1 + 0.071 * sin(5 * u) + 0.29 * (1 - s * s),
      h.z + 0.34 + 0.08 * cos(u * 3),
    );
  }
  function drone(h) {
    const t = reduced ? 0 : clock,
      target = h.focus;
    const { x, y, z } = dronePoint(a, h, t);
    const yaw = target?.hp ? Math.atan2(x - target.x, z - target.z) : 0;
    piece(shade, 0x000000, x, 0.031, z, 0.86, 0.63, 1, -PI / 2);
    startModel(
      x,
      y,
      z,
      0.13 + 0.034 * cos(t * 4),
      yaw - 0.16,
      0.065 * sin(t * 3),
    );
    piece(box, ink, 0, 0, 0, 0.31, 0.145, 0.43);
    piece(box, ice, 0, 0.074, 0.02, 0.286, 0.055, 0.37);
    piece(box, steel, 0, 0.091, 0, 0.158, 0.046, 0.38);
    piece(hot, cyan, 0, 0.012, 0.219, 0.244, 0.045, 0.015);
    piece(bulb, ink, 0, -0.086, -0.109, 0.23, 0.205, 0.25);
    piece(metal, steel, 0, -0.154, -0.202, 0.076, 0.32, 0.076, PI / 2);
    piece(box, ink, 0.102, 0.157, 0.16, 0.018, 0.16, 0.018, 0.22);
    piece(hot, cyan, 0.102, 0.231, 0.176, 0.024, 0.03, 0.024);
    flare(0, 0.018, 0.227, 0.45, cyan, 0.58);
    for (const s of [-1, 1]) {
      piece(box, ink, 0, 0.026, 0, 0.951, 0.05, 0.074, 0, s * 0.665);
      piece(box, ice, 0, 0.057, 0, 0.895, 0.023, 0.029, 0, s * 0.665);
      for (const rz of [-1, 1]) {
        const x = s * 0.37,
          z = rz * 0.29;
        piece(metal, ink, x, 0.052, z, 0.115, 0.108, 0.115);
        piece(hot, cyan, x, 0.017, z, 0.121, 0.031, 0.121);
        piece(blade, ice, x, 0.113, z, 0.43, 0.43, 1, -PI / 2);
        const angle = (t * 35 + 0.8) * s * rz;
        piece(box, ink, x, 0.119, z, 0.425, 0.019, 0.041, 0, angle);
        if (!low)
          piece(box, steel, x, 0.119, z, 0.38, 0.016, 0.035, 0, angle + PI / 2);
        flare(x, -0.007, z, 0.184, cyan, 0.58);
      }
    }
    parent = null;
  }

  // Swept-wing interceptor banking over the target. Fuselage runs along X.
  function jet(u) {
    const x = -17 + 36 * u,
      z = -9.56 + 2 * u;
    piece(shade, 0x02070c, x, 0.04, z, 5.7, 4.8, 1, -PI / 2);
    startModel(x, 4.16 + 0.33 * cos(tau * u), z, 0.5, 0, -0.033);
    piece(bulb, steel, 0, 0, 0, 4.72, 0.63, 0.69);
    piece(bulb, ink, 0.74, 0.235, 0, 1.37, 0.44, 0.48);
    piece(bulb, 0x3cabbf, 0.77, 0.271, 0, 1.11, 0.41, 0.476);
    piece(box, ice, 0.72, 0.364, 0, 0.047, 0.18, 0.49, 0, 0, -0.33);
    piece(bulb, 0x8aaabb, 1.41, 0.012, 0, 1.74, 0.399, 0.48);
    piece(bulb, ink, 2.05, 0.03, 0, 0.81, 0.245, 0.22);
    for (const s of [-1, 1]) {
      piece(box, steel, -0.48, 0, s * 1.03, 0.97, 0.11, 2.37, 0, -0.6 * s);
      piece(box, ice, -0.131, 0.007, s * 1.03, 0.066, 0.114, 2.34, 0, -0.6 * s);
      piece(
        box,
        ink,
        -0.832,
        -0.015,
        s * 0.88,
        0.64,
        0.111,
        1.69,
        0,
        -0.24 * s,
      );
      piece(box, 0x279bb2, -1.06, 0, s * 1.86, 0.83, 0.135, 0.18);
      piece(hot, cyan, -1.17, 0.012, s * 2.015, 0.28, 0.065, 0.055);
      piece(box, ink, -0.8, 0, s * 0.32, 2.16, 0.39, 0.31);
      piece(box, steel, -0.8, 0.106, s * 0.32, 2.1, 0.242, 0.32);
      piece(
        box,
        steel,
        -1.61,
        0.376,
        s * 0.322,
        0.519,
        0.849,
        0.114,
        s * 0.32,
        0,
        0.49,
      );
      piece(
        box,
        ice,
        -1.743,
        0.615,
        s * 0.409,
        0.537,
        0.124,
        0.126,
        s * 0.32,
        0,
        0.49,
      );
      piece(box, steel, -1.79, 0.06, s * 0.77, 0.54, 0.071, 1.11, 0, -s * 0.57);
      piece(
        metal,
        ink,
        -1.921,
        0.033,
        s * 0.317,
        0.386,
        0.26,
        0.386,
        0,
        0,
        PI / 2,
      );
      piece(hot, cyan, -2.387, 0.025, s * 0.317, 0.676, 0.11, 0.119);
      flare(-2.45, 0.025, s * 0.317, 0.921, cyan);
      if (!low && !reduced) {
        piece(hot, 0x9bbab5, -2.97, 0, s * 2.015, 3.14, 0.018, 0.018);
        for (let i = 0; i < 5; i++)
          flare(
            -2.4 - 0.21 * i,
            0.025,
            s * 0.317,
            0.511 - 0.066 * i,
            cyan,
            0.83 - 0.16 * i,
          );
      }
    }
    parent = null;
  }
  function beacon(x, z, tint, u, r) {
    const size = (1.65 + 0.25 * (1 - u)) * r;
    piece(ring, tint, x, 0.072, z, size, size, 1, -PI / 2);
    for (const s of [-1, 1]) {
      const xx = x + s * 0.625 * r;
      piece(hot, tint, xx, 1.19, z + 0.55, 0.04, 0.348, 0.04);
      piece(hot, tint, xx - s * 0.078, 1.355, z + 0.55, 0.196, 0.04, 0.04);
    }
  }
  function strike(action, game) {
    const u = action.phase;
    if (u < 0.81 && !reduced && camera.fov >= 30) jet(u);
    for (const f of game.foes) {
      if (!f.hp) continue;
      beacon(f.x, f.z, cyan, u, 1);
      const start = (f.home + 16.2) / 36;
      if (u < start) continue;
      const p = (u - start) / (1 - start);
      // Each release inherits some forward travel while gravity builds.
      const origin = -17 + 36 * start;
      const pos = (out, q) =>
        out.set(
          origin + (f.x - origin) * q,
          3.89 +
            0.33 * cos(tau * start) -
            (3.29 + 0.33 * cos(tau * start)) * q * q,
          -9.56 + 2 * start + (f.z + 9.56 - 2 * start) * q,
        );
      pos(a, p);
      pos(b, Math.max(0, p - 0.26));
      line(a, b, 0.053, cyan);
      piece(metal, ink, a.x, a.y, a.z, 0.152, 0.41, 0.152, 0, 0, 0.24);
      piece(hot, white, a.x, a.y - 0.148, a.z, 0.136, 0.143, 0.14);
      flare(a.x, a.y + 0.2, a.z, 0.66, cyan);
    }
  }
  function grenade(g, rig) {
    // Keep the grenade in the support glove through the backswing. Capture
    // one release position so recoil or movement cannot bend the flight.
    const age = g.phase * g.duration;
    const start = launches.get(g) ?? launch(g);
    if (!start.released) {
      if (rig && g.source.hp && age < toss + 0.065)
        rig.support.getWorldPosition(start.point);
      start.released = age >= toss;
    }
    const { x: sx, y: sy, z: sz } = start.point;
    const pos = (v, q) =>
      v.set(
        sx + (g.x - sx) * q,
        sy + (g.y - sy) * q + 9.1 * q * (1 - q),
        sz + (g.z - sz) * q,
      );
    const u = sat((age - toss) / (g.duration - toss));
    beacon(g.x, g.z, amber, g.phase, 1.08);
    pos(a, u);
    const n = low || reduced ? 5 : 13;
    for (let i = 0; i < n; i++) {
      const next = u - (0.49 * (i + 1)) / n;
      if (next < 0) break;
      pos(b, next);
      line(a, b, 0.044 * (1 - i / n) + 0.006, i < n * 0.34 ? 0xffef9d : orange);
      if (!low && !reduced)
        flare(a.x, a.y, a.z, 0.274 - i * 0.01, orange, 0.72 * (1 - i / n));
      a.copy(b);
    }
    pos(a, u);
    startModel(a.x, a.y, a.z, 0, u * 8, u * 13);
    piece(metal, ink, 0, 0, 0, 0.207, 0.311, 0.207);
    piece(metal, 0xc25c15, 0, 0.03, 0, 0.216, 0.176, 0.216);
    piece(metal, amber, 0, 0.055, 0, 0.226, 0.076, 0.226);
    piece(metal, steel, 0, 0.17, 0, 0.111, 0.087, 0.111);
    flare(0, 0.035, 0, 0.81, orange, 0.97);
    parent = null;
  }
  function leapTrail(h) {
    const phase = h.leap.phase,
      count = low ? 8 : 14;
    if (reduced) return;
    for (let j = 0; j < (low ? 1 : 2); j++) {
      const height = 0.74 - j * 0.36;
      const offset = 0.16 - j * 0.38;
      leapPoint(a, h);
      a.y += height;
      a.x += offset;
      for (let i = 1; i <= count; i++) {
        const u = i / count,
          q = phase - u * 0.172;
        if (q < 0) break;
        leapPoint(b, h, q);
        b.y += height + u * 0.08;
        b.x += offset + 0.13 * sin(u * 4 + j);
        line(
          a,
          b,
          (0.046 - j * 0.017) * (1 - u * 0.87),
          i > count / 3 || j ? purple : 0xffdcff,
        );
        if (!low) flare(b.x, b.y, b.z, 0.28, purple, 0.48 * (1 - u));
        a.copy(b);
      }
    }
  }
  function cut(hit, t) {
    if (t >= 0.29) return;
    const p = t / 0.29;
    const { x, y, z } = hit;
    const size = 1 - p * p;
    // Two crossed edges curl around the point of contact.
    for (const s of [-1, 1]) {
      for (let i = 0; i < 12; i++) {
        const q = (i / 6 - 1) * size;
        a.set(
          x + q * 1.18,
          y + q * s * 0.8 + 0.28 * q * q,
          z + 0.9 - 0.46 * q * q,
        );
        if (i)
          line(
            a,
            b,
            0.078 * size * (1 - q * q * 0.81),
            s === 1 ? white : purple,
          );
        b.copy(a);
        if (!low) flare(a.x, a.y, a.z, 0.36, purple, size * 0.71);
      }
    }
    flare(x, y, z + 0.7, 1.66 * size, purple, size * 1.5);
  }
  function burst(hit, t) {
    const { x, y, z, kind } = hit;
    const big = kind === "grenade";
    const k =
      (big ? 1.18 : 0.92) * (reduced ? 0.62 : 1) * Math.min(1, camera.fov / 30);
    if (t < 0.42) {
      const f = 1 - t / 0.42,
        size = k * (1 - exp(-20 * t)) + 0.08;
      flare(x, y + 0.37, z + 0.44, 4.88 * k, orange, f * f * 2.17);
      flare(x, y + 0.41, z + 0.5, 2.74 * k, 0xffdf55, f * 1.6);
      const r = 2 * hit.radius * (1 - f * f);
      if (f > 0.21 && r > 0.001)
        piece(ring, f > 0.62 ? amber : orange, x, 0.12, z, r, r, 1, -PI / 2);
      // Some of the fire curls above the waist-high cover, with a bright
      // core and darker lobes that split and cool as they rise.
      const count = low ? 5 : 9;
      for (let i = 0; i < count; i++) {
        const q = (tau * i) / count + x;
        const dx = cos(q) * size * (0.57 + 0.21 * sin(i * 17));
        const dy = sin(q) * size * 0.34 + size * (0.8 + 0.36 * sin(i * 23));
        const radius =
          k * (1.16 + 0.33 * cos(i * 7)) * f * (1 - exp(-26 * (t + 0.03)));
        piece(
          fire,
          i % 3 === 0 ? 0xff672a : 0xe63f1e,
          x + dx,
          y + dy,
          z - 0.16,
          radius,
          radius * 1.14,
          radius,
          i + 5 * t,
          0,
          q,
        );
        piece(
          fire,
          i % 3 === 0 ? 0xfff9c5 : amber,
          x + dx * 0.77,
          y + dy * 0.74,
          z + 0.27,
          radius * 0.88,
          radius * 0.96,
          radius * 0.88,
          -i - 7 * t,
          0,
          q,
        );
      }
    }
    if (reduced) return;
    if (t < 0.73) {
      const n = low ? 9 : 27;
      for (let i = 0; i < n; i++) {
        const q = i * 2.399963 + x * 3,
          s = (i * 7.627) % 1;
        const distance = (2 + s * 4.25) * k;
        const dx = cos(q) * distance,
          dy = 1 + 7.8 * s,
          dz = sin(q) * distance;
        const span = 0.069 * (1 - t / 0.73);
        const py = y + dy * t - 8 * t * t;
        if (py < 0) continue;
        a.set(x + dx * t, py, z + dz * t);
        b.set(a.x - dx * span, py - (dy - 16 * t) * span, a.z - dz * span);
        line(a, b, 0.034 * (1 - t / 0.73), s > 0.62 ? amber : orange);
        if (!low) flare(a.x, a.y, a.z, 0.21, orange, 1 - t / 0.73);
      }
    }
    if (t > 0.11 && t < 1.1) {
      const f = (t - 0.11) / 0.99,
        count = low ? 3 : 8;
      for (let i = 0; i < count; i++) {
        const q = i * 2.622 + x,
          spread = (1 + f) * k;
        const size = spread * (1.2 + sin(1.6 * i) * 0.26) * (1 - f * f);
        part.position.set(
          x + cos(q) * spread * 0.68,
          y + 0.77 + f * 1.52 + sin(q) * 0.45,
          z - 0.32 + sin(4 * q) * 0.52,
        );
        part.quaternion.copy(camera.quaternion);
        part.scale.set(size, size, 1);
        put(smoke, i % 3 === 0 ? 0x674638 : 0x302c2d);
      }
    }
  }
  function droneShot(hit, t) {
    if (t >= 0.16) return;
    const fade = 1 - t / 0.16;
    dronePoint(a, hit.source, clock);
    a.y -= 0.154;
    a.z -= 0.22;
    b.set(hit.x, hit.y, hit.z + 0.2);
    if (!reduced) line(a, b, 0.032 * fade, cyan);
    c.lerpVectors(a, b, 1 - fade);
    d.lerpVectors(a, b, Math.min(1, 1.29 - fade));
    line(c, d, 0.043 * fade, white);
    flare(a.x, a.y, a.z, 0.54, cyan, fade);
    flare(b.x, b.y, b.z, 0.81, cyan, fade);
  }
  const launches = new WeakMap();
  function launch(g) {
    const start = {
      point: vec(g.source.x, 1.46, g.source.z),
      released: false,
    };
    launches.set(g, start);
    return start;
  }
  function event(type, v, n, time = clock) {
    if (type === "grenade") launch(v);
    if (type === "blast" || type === "slash" || type === "drone") {
      recent.push({ type, hit: v, time });
      if (type === "blast") {
        if (lastBlast === time) return;
        lastBlast = time;
      }
    }
    if (type === "ability" && v.kind === 5) audio.play("leap");
    if (["grenade", "airstrike", "blast", "drone", "slash"].includes(type))
      audio.play(type);
  }
  function update(game, cam, dt, lowQuality, reducedMotion, rigs) {
    clock = game.time;
    camera = cam;
    low = lowQuality;
    reduced = reducedMotion;
    for (const m of batches) m.count = 0;
    for (const h of game.heroes) {
      if (h.kind === 4 && h.hp && cam.fov >= 30) drone(h);
      if (h.leap) leapTrail(h);
    }
    for (const ability of game.abilities) {
      if (ability.type === "grenade")
        grenade(ability, rigs?.[ability.source.i]);
      else if (ability.type === "airstrike") strike(ability, game);
    }
    for (let i = recent.length - 1; i >= 0; i--) {
      const { type, time, hit } = recent[i];
      const age = clock - time;
      if (age > 1.1 || age < 0) {
        recent.splice(i, 1);
        continue;
      }
      if (type === "blast") burst(hit, age);
      else if (type === "drone") droneShot(hit, age);
      else cut(hit, age);
    }
    for (const m of batches) {
      m.visible = m.count > 0;
      if (m.visible)
        m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    }
  }
  function reset() {
    audio.reset();
    recent.length = 0;
    lastBlast = -1;
    clock = 0;
    for (const m of batches) m.visible = false;
  }
  return { update, event, reset, sound: audio.sound };
}
