import * as T from "three";
import { center } from "./battle.mjs";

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
    lights = batch(scene, 160, false);
  const matrix = new T.Matrix4(),
    color = new T.Color();
  const right = V(),
    up = V(),
    view = V(),
    side = V(),
    along = V(),
    mid = V();
  const a = V(),
    b = V(),
    c = V(),
    d = V(),
    dir = V(),
    tip = V(),
    path = V(),
    foot = V();
  const muzzles = [V(), V(), V()];
  let cast, time, low, calm, scoped, tint;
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
    side.crossVectors(along, view).setLength(width);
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
  function arc(start, end, t, i, kind, phase = 0) {
    path.lerpVectors(start, end, t);
    const bump = 4 * t * (1 - t);
    if (kind === "storm") {
      const salt = i * 7.8 + phase;
      path.x += sin(538 * t + salt) * 0.21 * bump;
      path.y += sin(285 * t + salt * 2.2) * 0.24 * bump;
    } else if (kind === "drain") {
      path.x += 0.31 * bump * sin(t * tau * 2.5 + phase);
      path.y += bump * (0.74 + 0.3 * cos(t * tau * 2.5 + phase));
    } else if (kind === "fire") {
      path.y += bump * (1.78 + i * 0.43);
      path.x += bump * (i - 1) * 0.57;
    } else if (kind === "hunt") path.y += bump * (0.73 + i * 0.3);
    else path.y += bump * 0.26;
    return path;
  }
  function attack(start, end, kind, i, u, fade) {
    const storm = kind === "storm",
      drain = kind === "drain",
      fire = kind === "fire",
      hunt = kind === "hunt";
    const width = storm
      ? 0.19
      : fire
        ? 0.33
        : drain
          ? 0.21
          : hunt
            ? 0.186
            : 0.167;
    const count = low ? 9 : 18;
    // Taper the head's trail backwards. Both strands of a siphon land at
    // the same point. Lightning forks and team salvos retain a longer trace.
    for (
      let strand = 0;
      strand < (drain || kind === "salvo" ? 2 : 1);
      strand++
    ) {
      const phase = storm ? Math.floor(u * 4) * 0.53 : strand * PI + time * 5;
      const tail = fire ? 0.44 : hunt ? 0.52 : 1;
      for (let j = 0; j <= count; j++) {
        const ratio = j / count;
        const k = max(0, u - ratio * tail);
        const p = arc(start, end, k, i, kind, phase);
        if (kind === "salvo" && strand) p.y += k * (1 - k) * 0.87;
        if (!strand && !j) tip.copy(p);
        if (j) {
          const alpha = fade * (1 - ratio * 0.8);
          line(c, p, width, tint, alpha);
          if (!low && j < 8) line(c, p, width * 0.33, white, alpha * 0.96);
        }
        c.copy(p);
        if (!k) break;
      }
    }

    // Wren's electrical flock keeps the two strokes of a raven's wings
    // at the moving head of each bolt, never above an enemy's health bar.
    if (cast.effect.recipe.members.includes(6) && u < 1 && !low) {
      const beat = sin(u * tau + i * 1.3);
      for (const s of [-1, 1]) {
        a.copy(tip).addScaledVector(right, s * 0.21);
        a.y += 0.13 + beat * 0.14;
        line(tip, a, 0.14, tint, fade);
        b.copy(a).addScaledVector(right, s * 0.24);
        b.y += beat * 0.24 - 0.08;
        b.z += 0.1;
        line(a, b, 0.09, tint, fade);
      }
    }
    if (hunt) {
      dir
        .subVectors(tip, arc(start, end, max(0, u - 0.02), i, kind, 0))
        .normalize();
      for (const s of [-1, 1]) {
        a.copy(tip)
          .addScaledVector(dir, -0.28)
          .addScaledVector(right, s * 0.144);
        line(a, tip, 0.1, tint, fade);
        b.copy(a).addScaledVector(dir, -0.42);
        a.copy(tip).addScaledVector(dir, -0.45);
        line(a, b, 0.088, tint, fade);
      }
    }
    flare(tip, fire ? 1.65 : 1.05, tint, fade);
    flare(tip, fire ? 0.5 : 0.21, white, fade);
  }
  function impact(p, kind, t, fade) {
    const fire = kind === "fire";
    flare(p, fire ? 2.6 : 1.77, tint, 0.98 * fade);
    flare(p, 0.46, white, fade);
    if (calm) return;
    foot.set(p.x, 0.08, p.z);
    if (fire || kind === "guard" || kind === "hunt")
      circle(foot, 0.25 + 1.4 * t, 0.19, tint, fade * 0.85);
    const n = low ? 7 : 15;
    for (let j = 0; j < n; j++) {
      const angle = 2.4 * j;
      const v = 0.82 + cos(j * 4.65) * 0.38;
      const r = v * (0.1 + 1.1 * t);
      const lift = v * (fire ? 4.3 : 2.55) * t - 2.9 * t * t;
      a.set(p.x + r * cos(angle), p.y + lift, p.z + r * sin(angle));
      b.lerpVectors(a, p, 0.18);
      line(a, b, fire ? 0.17 : 0.1, j % 3 ? tint : white, fade);
      if (fire && !low) flare(a, 0.68, tint, fade * 0.72);
    }
  }
  function event(type, v, n, clock) {
    if (type === "combo") {
      cast = {
        effect: v,
        started: clock,
        hit: null,
        formation: v.members.slice().sort((a, b) => a.x - b.x),
      };
      audio.play(v.recipe.style, false);
    } else if (type === "comboHit" && cast?.effect === v) {
      if (!v.targets.length) {
        cast = null;
        return;
      }
      cast.hit = clock;
      cast.points = v.targets.map((f) => V(f.x, center(f), f.z));
      audio.play(v.recipe.style, true);
    }
  }
  function reset() {
    strips.visible = lights.visible = false;
    cast = null;
    audio.reset();
  }
  function update(game, cam, rigs, lowQuality, reduced) {
    if (!cast) {
      strips.visible = lights.visible = false;
      return;
    }
    time = game.time;
    const { recipe, members, targets, duration } = cast.effect;
    const kind = recipe.style;
    tint = styles[kind];
    const age = time - cast.started,
      hit = cast.hit !== null;
    const recovery = hit ? (time - cast.hit) / 0.62 : 0;
    if (age < 0 || recovery >= 1) {
      cast = null;
      strips.visible = lights.visible = false;
      return;
    }
    low = lowQuality;
    scoped = cam.fov < 30 || cam.position.z < (game.player?.z ?? 0) + 1;
    calm = reduced || scoped;
    right.setFromMatrixColumn(cam.matrixWorld, 0);
    up.setFromMatrixColumn(cam.matrixWorld, 1);
    view.setFromMatrixColumn(cam.matrixWorld, 2);
    strips.count = lights.count = 0;
    const u = clamp(age / duration),
      charge = clamp(u / 0.54);
    const fade = clamp(age / 0.09) * (1 - recovery);
    if (!scoped) links(cast.formation, calm ? 1 : charge, fade);
    for (let i = 0; i < members.length; i++) {
      const member = members[i];
      if (!member.hp) continue;
      const origin = rigs[member.i].muzzle.getWorldPosition(muzzles[i]);
      if (!scoped) flare(origin, 0.35 + 0.65 * charge, tint, 0.75 * fade);
    }
    const strikes = hit ? cast.points.length : targets.length;
    const travel = clamp((u - 0.28) / 0.72);
    if (!calm) {
      for (let j = 0; j < max(members.length, strikes); j++) {
        const i = j % members.length,
          n = j % strikes;
        if (!members[i].hp) continue;
        const foe = targets[n];
        const target = hit ? cast.points[n] : d.set(foe.x, center(foe), foe.z);
        if (!hit && !foe.hp) continue;
        if (travel > 0 && recovery < 0.39)
          attack(
            muzzles[i],
            target,
            kind,
            j,
            travel,
            clamp(1 - recovery / 0.39),
          );
      }
      const patient = cast.effect.healer;
      if (hit && patient?.hp) {
        const point = d.copy(rigs[patient.i].p);
        point.y += center(patient);
        cast.points.forEach((p, i) =>
          attack(p, point, "drain", i, clamp(recovery * 1.14), 1 - recovery),
        );
      }
      if (hit && kind === "storm" && recovery < 0.5) {
        for (let j = 1; j < strikes; j++)
          attack(
            cast.points[j - 1],
            cast.points[j],
            kind,
            j,
            1,
            1 - 2 * recovery,
          );
      }
    }
    if (hit) {
      for (const target of cast.points) impact(target, kind, recovery, fade);
      if (!scoped && recipe.repair) {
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
      if (!scoped)
        for (const h of game.heroes) {
          if (!h.hp) continue;
          if (recipe.shield) shield(h, fade);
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
    for (const mesh of [strips, lights]) {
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
  return { event, reset, update, sound: audio.sound };
}
