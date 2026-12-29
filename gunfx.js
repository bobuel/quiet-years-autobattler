import * as T from "three";

const clamp = T.MathUtils.clamp;
const V = () => new T.Vector3();
const weapons = [
  // blast length, low report pitch, crack diffusion, tail length
  [0.37, 153, 0.42, 0.49], // carbine
  [0.26, 208, 0.6, 0.37], // SMG
  [0.51, 116, 0.29, 0.74], // marksman
  [0.32, 178, 0.32, 0.45], // raider
];

function seeded(seed) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Bake transients on first unmute. A burst needs one source and one panner
// per report, including the reflections from the canopy and bus side.
function library(audio) {
  const rate = 32000,
    random = seeded(1605);
  function sample(length, synth, peak) {
    const buf = audio.createBuffer(1, Math.ceil(length * rate), rate);
    const a = buf.getChannelData(0);
    let max = 0,
      dc = 0;
    for (let i = 0; i < a.length; i++) {
      const t = i / rate;
      let y = synth(t, random() * 2 - 1, a, i);
      dc += 0.009 * (y - dc);
      a[i] = (y - dc) * Math.min(1, (length - t) * 100);
      max = Math.max(max, Math.abs(a[i]));
    }
    for (let i = 0; i < a.length; i++) a[i] *= peak / (max || 1);
    return buf;
  }
  const exp = Math.exp,
    sin = Math.sin;
  const bank = weapons.map(([, pitch, diffusion, length], id) => {
    let mid = 0,
      low = 0,
      reflections = 0,
      phase = 0;
    const tail = length * 0.27;
    return sample(
      length,
      (t, white, a, i) => {
        mid += diffusion * (white - mid);
        low += 0.065 * (mid - low);
        phase += (6.283 * pitch * (0.42 + 1.45 * exp(-t * 95))) / rate;
        const pressure = sin(phase) * exp((-t * 15) / length);
        const shock =
          (white - mid) * exp(-t * 219) +
          mid * exp(-t * 47) +
          low * 1.8 * exp(-t * 25);
        const bolt =
          t > 0.041 ? 0.35 * (white - mid) * exp(-170 * (t - 0.041)) : 0;
        // Successive, filtered first reflections decay into a short wash.
        reflections +=
          0.17 *
          ((a[i - 1517] || 0) * 0.26 +
            (a[i - 2751] || 0) * 0.21 +
            (a[i - 4137] || 0) * 0.13 -
            reflections);
        return (
          Math.tanh((pressure * 0.64 + shock + bolt) * 2.1) +
          reflections +
          low * 0.64 * exp(-t / tail)
        );
      },
      [0.39, 0.29, 0.53, 0.27][id],
    );
  });
  function clacks(times, peak, weight, tail = 0.09) {
    let low = 0;
    return sample(
      times.at(-1) + tail,
      (t, white) => {
        low += weight * (white - low);
        let output = 0;
        for (let j = 0; j < times.length; j++) {
          const age = t - times[j];
          if (age < 0 || age > tail) continue;
          output +=
            (white - low) * 0.38 * exp(-age * 210) +
            low * 1.8 * exp((-age * 5) / tail) +
            0.21 * sin(age * (7670 + j * 1810)) * exp(-age * 91);
        }
        return output;
      },
      peak,
    );
  }
  bank.reload = clacks([0, 0.023, 0.112, 0.156], 0.22, 0.4);
  bank.ready = clacks([0, 0.056, 0.062], 0.27, 0.29);
  bank.switch = clacks([0, 0.019], 0.11, 0.23);
  bank.ability = clacks([0, 0.014, 0.064], 0.21, 0.16, 0.2);
  bank.block = clacks([0, 0.006, 0.015, 0.051], 0.34, 0.19, 0.17);
  bank.breakCover = clacks(
    [0, 0.021, 0.062, 0.116, 0.213, 0.285],
    0.48,
    0.09,
    0.28,
  );
  bank.head = clacks([0, 0.008, 0.044], 0.35, 0.76, 0.11);
  bank.impact = clacks([0, 0.009], 0.23, 0.065, 0.12);
  bank.warning = sample(
    0.18,
    (t, w) =>
      (sin((5950 + 3200 * t) * t) + 0.16 * w) * sin(t * 17.45) * exp(-t * 10),
    0.086,
  );
  let hiss = 0;
  bank.dodge = sample(
    0.165,
    (t, w) => {
      hiss += 0.34 * (w - hiss);
      return (
        (hiss + 0.26 * sin(8550 * t - 14900 * t * t)) *
        exp(-Math.abs(t - 0.045) * 41)
      );
    },
    0.23,
  );
  let scuff = 0;
  bank.roll = sample(
    0.62,
    (t, w) => {
      scuff += 0.074 * (w - scuff);
      const fabric =
        scuff * sin((t * Math.PI) / 0.62) * (0.45 + 0.16 * sin(t * 37));
      const landing = (scuff + 0.14 * w) * exp(-Math.abs(t - 0.49) * 61);
      return fabric + landing;
    },
    0.19,
  );
  return bank;
}

function makeSounds() {
  const random = seeded(183);
  let context,
    bank,
    master,
    enabled = false,
    listener = 0,
    lastWarn = -1;
  const playing = new Set();
  function reset() {
    for (const source of playing) source.stop();
    playing.clear();
    lastWarn = -1;
  }
  function sound(on) {
    if (!on) {
      enabled = false;
      reset();
      return;
    }
    if (!window.AudioContext) return;
    if (!context) {
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.83;
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -9;
      limiter.ratio.value = 8;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.08;
      master.connect(limiter).connect(context.destination);
      bank = library(context);
    }
    context.resume();
    enabled = true;
    play("ready", listener);
    return context;
  }
  function play(kind, x = 0, move) {
    if (!enabled || !bank[kind] || playing.size >= 28) return;
    if (kind === "warning") {
      if (context.currentTime - lastWarn < 0.35) return;
      lastWarn = context.currentTime;
    }
    const source = context.createBufferSource(),
      pan = context.createStereoPanner();
    source.buffer = bank[kind];
    source.playbackRate.value = 0.955 + random() * 0.09;
    pan.pan.value = clamp((x - listener) / 6.5, -0.91, 0.91);
    if (move) {
      source.playbackRate.value = source.buffer.duration / move.duration;
      pan.pan.setValueAtTime(pan.pan.value, context.currentTime);
      pan.pan.linearRampToValueAtTime(
        clamp((move.x - listener) / 6.5, -0.91, 0.91),
        context.currentTime + move.duration,
      );
    }
    source.connect(pan).connect(master);
    playing.add(source);
    source.onended = () => {
      playing.delete(source);
      source.disconnect();
      pan.disconnect();
    };
    source.start();
  }
  return { play, reset, sound, listen: (x) => (listener = x) };
}

// A hand-shaped star, a radial falloff and a soft puff each use one shared map.
function stamp(type) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const g = canvas.getContext("2d");
  const random = seeded(4321);
  function glow(x, y, size, opacity) {
    const grad = g.createRadialGradient(x, y, 0, x, y, size);
    grad.addColorStop(0, "white");
    grad.addColorStop(0.23, "rgba(255,255,255,.58)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.globalAlpha = opacity;
    g.fillRect(x - size, y - size, size * 2, size * 2);
  }
  if (type === "flash") {
    glow(64, 64, 62, 0.61);
    for (let i = 0; i < 12; i++) {
      g.save();
      g.translate(64, 64);
      g.rotate(i * 0.524 + random() * 0.09);
      const r = (i % 2 ? 23 : 44) + random() * 16;
      const grad = g.createLinearGradient(0, 0, r, 0);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.4, "#ffdc82");
      grad.addColorStop(1, "#ff840000");
      g.fillStyle = grad;
      g.globalAlpha = 1;
      g.beginPath();
      g.moveTo(-5, -8);
      g.lineTo(r * 0.62, -2);
      g.lineTo(r, 0);
      g.lineTo(r * 0.32, 4);
      g.lineTo(0, 7);
      g.fill();
      g.restore();
    }
    glow(64, 64, 22, 1);
  } else if (type === "smoke") {
    for (let j = 0; j < 26; j++)
      glow(36 + random() * 56, 36 + random() * 56, 16 + random() * 21, 0.32);
  } else glow(64, 64, 64, 1);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

export function createGunFX(scene) {
  const audio = makeSounds();
  const flame = new T.PointLight(0xff973d, 0, 3.2, 2);
  scene.add(flame);
  const batches = [];
  function batch(map, cap, order) {
    const smoke = map === "smoke";
    // Tapered prisms double as casings and broken pieces of aggregate.
    const geo = map
      ? new T.PlaneGeometry(1, 1)
      : new T.CylinderGeometry(0.38, 0.5, 1, 6).rotateZ(Math.PI / 2);
    const mat = map
      ? new T.MeshBasicMaterial({
          map: stamp(map),
          transparent: true,
          depthWrite: false,
          blending: smoke ? T.NormalBlending : T.AdditiveBlending,
          toneMapped: false,
          fog: false,
        })
      : new T.MeshLambertMaterial();
    if (smoke) {
      // Smoke uses straight alpha, so every instance carries its own fade.
      geo.setAttribute(
        "fade",
        new T.InstancedBufferAttribute(new Float32Array(cap), 1),
      );
      mat.onBeforeCompile = (shader) => {
        shader.vertexShader =
          "attribute float fade; varying float alphaParticle;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\n alphaParticle=fade;",
          );
        shader.fragmentShader =
          "varying float alphaParticle;\n" +
          shader.fragmentShader.replace(
            "#include <map_fragment>",
            "#include <map_fragment>\n diffuseColor.a*=alphaParticle;",
          );
      };
    }
    const mesh = new T.InstancedMesh(geo, mat, cap);
    mesh.setColorAt(0, new T.Color());
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    mesh.visible = false;
    batches.push(mesh);
    scene.add(mesh);
    return mesh;
  }
  const star = batch("flash", 16, 13),
    glow = batch("glow", 140, 12),
    smoke = batch("smoke", 50, 11),
    solid = batch(null, 56, 0);
  const cursor = new T.Object3D(),
    color = new T.Color(),
    view = new T.Quaternion(),
    line = V(),
    dir = V();
  let clock = 0,
    random = seeded(751),
    low = false,
    reduced = false;
  const particles = [],
    fired = new Map();
  function emit(mesh, p, size, life, tint, opacity = 1) {
    const t = {
      mesh,
      pos: V().copy(p),
      velocity: V(),
      born: clock,
      life,
      tint,
      size,
      opacity,
      roll: random() * 6.28,
      stretch: 1,
      gravity: 0,
      grow: 0,
    };
    if (particles.length >= 250) particles.shift();
    particles.push(t);
    return t;
  }
  function shot(v) {
    if ([7, 8, 10, 15, 16].includes(v.source.kind)) return;
    const id = v.source.i;
    // Volley and pellet spreads are one mechanical discharge per simulation tick.
    if (fired.get(id) === clock || !v.origin) return;
    fired.set(id, clock);
    const k =
        id >= 3
          ? 3
          : [0, 1, 2, 2, 0, 1, 0, 2, 2, 1, 0, 2, 0, 2, 2, 2, 2, 0][
              v.source.kind ?? id
            ],
      p = v.origin;
    audio.play(k, v.source.x);
    dir.set(v.x, v.y, v.z).sub(p).normalize();
    const length = weapons[k][0] * (0.89 + 0.21 * random());
    const flash = emit(
      star,
      p,
      length * 1.63,
      0.094,
      0xffe0a0,
      reduced ? 0.35 : 1,
    );
    flash.pos.addScaledVector(dir, 0.034);
    flash.grow = 0.32;
    emit(glow, p, length * 0.61, 0.074, 0xfff4c8, 1.25);
    if (reduced) return;
    const jet = emit(glow, p, length * 0.46, 0.073, 0xffb443, 1.15);
    jet.pos.addScaledVector(dir, length * 0.27);
    jet.velocity.copy(dir).multiplyScalar(2.75);
    jet.stretch = length * 0.26;
    if (low) return;
    const gas = emit(smoke, p, 0.31, 0.43, 0xbac4c3, 0.34);
    gas.velocity.copy(dir).multiplyScalar(0.86);
    gas.velocity.y += 0.87;
    gas.grow = 2.2;
    if (k < 3) {
      const brass = emit(solid, p, [0.066, 0.049, 0.076][k], 0.88, 0xffc559);
      brass.pos.addScaledVector(dir, -[0.56, 0.41, 0.7][k]);
      brass.velocity.set(-dir.z * 2.7, 1.6 + random(), dir.x * 2.7 + 0.86);
      brass.gravity = 11;
      brass.stretch = k === 1 ? 0.44 : 0.31;
    }
    if (flame.intensity < 0.25 || k < 3) {
      flame.position.copy(p).addScaledVector(dir, -0.12);
      flame.intensity = k === 2 ? 3.8 : k === 3 ? 1.1 : 2.15;
    }
  }
  function contact(v, wall, broken = false) {
    const head = v.head && !wall;
    // Keep sparks on the visible edge of a character, or on the struck face of concrete.
    const p = V().set(
      v.x,
      wall ? (wall.height ?? 1.04) - 0.025 : v.y,
      wall ? wall.z - 0.18 : v.z + 0.43,
    );
    const tint = wall
      ? 0xffc978
      : v.source.i >= 3
        ? 0xff7f55
        : head
          ? 0xffeb9f
          : 0xffad50;
    const targetIsEnemy = !wall && v.source.i < 3;
    const diameter = targetIsEnemy ? (head ? 0.67 : 0.54) : 0.38;
    emit(glow, p, diameter, 0.109, tint, reduced ? 0.44 : 1.1);
    if (targetIsEnemy && !reduced)
      emit(star, p, diameter * 0.82, 0.073, 0xffd79f, 0.84);
    if (reduced) return;
    const count = low ? 4 : broken ? 20 : wall ? 11 : head ? 12 : 7;
    for (let i = 0; i < count; i++) {
      const theta = ((i + random() * 0.68) * Math.PI * 2) / count;
      const speed = (1.9 + random() * 2.65) * (head ? 1.32 : 1);
      const spark = emit(
        glow,
        p,
        (targetIsEnemy ? 0.047 : 0.032) + random() * 0.025,
        0.148 + random() * 0.081,
        tint,
        1.4,
      );
      spark.velocity.set(
        Math.cos(theta) * speed,
        Math.sin(theta) * speed + 0.65,
        wall ? -1.65 - random() * 1.9 : 0.42 + random() * 1.66,
      );
      spark.stretch = (targetIsEnemy ? 0.058 : 0.032) + random() * 0.026;
      spark.gravity = 10;
    }
    if (low || !wall) return;
    for (let j = 0; j < (broken ? 15 : 4); j++) {
      const chip = emit(
        solid,
        p,
        (broken ? 0.12 : 0.07) * (0.41 + random()),
        0.54 + random() * 0.25,
        j % 2 ? 0x797c76 : 0xc2b6a4,
      );
      chip.pos.x += (random() - 0.5) * (broken ? 1.86 : 0.13);
      chip.velocity.set(
        (random() - 0.5) * 5,
        1 + random() * 2.55,
        (random() - 0.47) * 3.5,
      );
      chip.gravity = 15;
      chip.stretch = 0.53;
    }
    for (let i = 0; i < (broken ? 5 : 1); i++) {
      const dust = emit(smoke, p, 0.58, 0.5 + random() * 0.21, 0xc3b3a1, 0.5);
      dust.pos.x += (random() - 0.5) * (broken ? 1.9 : 0.05);
      dust.velocity.set(random() - 0.5, 0.45 + random() * 0.68, 0.7);
      dust.grow = 1.7;
    }
  }
  function event(type, v, n) {
    if (type === "shot") return shot(v);
    if (type === "impact") {
      contact(v, null);
      audio.play(v.head ? "head" : "impact", v.x);
    } else if (type === "block") {
      contact(v, n);
      audio.play("block", v.x);
    } else if (type === "breakCover") {
      contact(v, v, true);
      audio.play("breakCover", v.x);
    } else if (type === "roll") {
      audio.play(type, v.x, v.roll);
    } else if (type === "dodge") {
      if (Math.abs(v.target.x - v.x) < 2.4) audio.play("dodge", v.x);
    } else if (
      ["reload", "ready", "ability", "switch", "warning"].includes(type)
    ) {
      audio.play(type, v?.x);
    }
  }
  function update(dt, cam, lowQuality, reducedMotion) {
    low = lowQuality;
    reduced = reducedMotion;
    clock += dt;
    audio.listen(cam.position.x);
    flame.visible = !low && !reduced;
    flame.intensity = Math.max(0, flame.intensity - 45 * dt);
    view.copy(cam.quaternion).invert();
    for (const m of batches) m.count = 0;
    for (let j = particles.length - 1; j >= 0; j--) {
      const o = particles[j],
        m = o.mesh,
        age = clock - o.born,
        t = age / o.life;
      if (
        t >= 1 ||
        (low && (m === smoke || m === solid)) ||
        (reduced && o.gravity)
      ) {
        particles.splice(j, 1);
        continue;
      }
      if (m.count >= m.instanceMatrix.count) continue;
      const p = cursor.position.copy(o.pos).addScaledVector(o.velocity, age);
      p.y -= 0.5 * o.gravity * age * age;
      if (p.y <= 0.015) continue;
      const i = m.count++;
      // Screen-space cap for bright flashes through a magnified sight.
      const optics = m === glow || m === star ? Math.min(1, cam.fov / 34) : 1;
      const size = o.size * (1 + t * o.grow) * optics;
      const fade = clamp((1 - t) * 1.36, 0, 1);
      color.setHex(o.tint);
      if (m === solid) {
        const d = size * clamp((1 - t) * 4, 0, 1);
        cursor.scale.set(d, d * o.stretch, d * o.stretch);
        cursor.rotation.set(o.roll + age * 11, o.roll - age * 9, age * 24);
      } else {
        cursor.quaternion.copy(cam.quaternion);
        if (m === smoke) {
          cursor.rotateZ(o.roll + age * 0.74);
          cursor.scale.set(size, size, 1);
          m.geometry.attributes.fade.setX(i, o.opacity * fade * fade);
        } else {
          color.multiplyScalar((fade * o.opacity) ** 2);
          const streak = o.stretch !== 1;
          if (streak) {
            line.copy(o.velocity);
            line.y -= o.gravity * age;
            line.applyQuaternion(view);
            cursor.rotateZ(Math.atan2(line.y, line.x));
          } else cursor.rotateZ(o.roll);
          const extent = streak ? Math.hypot(line.x, line.y) * o.stretch : 0;
          cursor.scale.set(size + extent, size, 1);
        }
      }
      cursor.updateMatrix();
      m.setMatrixAt(i, cursor.matrix);
      m.setColorAt(i, color);
    }
    for (const m of batches) {
      m.visible = m.count > 0;
      if (!m.visible) continue;
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
      if (m === smoke) m.geometry.attributes.fade.needsUpdate = true;
    }
  }
  function reset() {
    particles.length = 0;
    clock = flame.intensity = 0;
    random = seeded(751);
    fired.clear();
    for (const m of batches) {
      m.count = 0;
      m.visible = false;
    }
    audio.reset();
  }
  return { event, update, reset, sound: audio.sound };
}
