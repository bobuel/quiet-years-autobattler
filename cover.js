import * as T from "three";

// One painted atlas for three weathering patterns and a plain concrete strip.
// Hits and destruction reuse the same material batches throughout the fight.
export function buildCover(S, barriers) {
  let state = 418;
  const random = () =>
    (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const atlas = document.createElement("canvas");
  atlas.width = 512;
  atlas.height = 1024;
  const c = atlas.getContext("2d");
  for (let row = 0; row < 4; row++) {
    c.save();
    c.translate(0, row * 256);
    c.beginPath();
    c.rect(0, 0, 512, 256);
    c.clip();
    const surface = c.createLinearGradient(0, 0, 0, 256);
    surface.addColorStop(0, "#b2b1a0");
    surface.addColorStop(0.22, "#8c8f87");
    surface.addColorStop(0.68, "#777e7a");
    surface.addColorStop(0.9, "#595e55");
    surface.addColorStop(1, "#303530");
    c.fillStyle = surface;
    c.fillRect(0, 0, 512, 256);
    // Large patches remain readable when distant, grit comes through up close.
    for (let i = 0; i < 115; i++) {
      c.fillStyle = random() < 0.5 ? "#322b220d" : "#cec4a307";
      c.beginPath();
      c.ellipse(
        random() * 512,
        random() * 256,
        random() * 56,
        random() * 47,
        random(),
        0,
        Math.PI * 2,
      );
      c.fill();
    }
    if (row < 3) {
      c.save();
      c.beginPath();
      c.rect(17, 42, 478, 75);
      c.clip();
      c.fillStyle = "#23292a";
      c.fillRect(0, 0, 512, 120);
      for (const d of [-1, 1]) {
        c.save();
        c.translate(256, 42);
        c.scale(d, 1);
        for (let x = -8; x < 235; x += 80) {
          c.fillStyle = random() < 0.4 ? "#dca448" : "#e8b350";
          c.beginPath();
          c.moveTo(x, 0);
          c.lineTo(x + 39, 0);
          c.lineTo(x + 83, 75);
          c.lineTo(x + 44, 75);
          c.fill();
        }
        c.restore();
      }
      // Broken edges expose the cement below the old hazard paint.
      for (let j = 0; j < 450; j++) {
        const x = random() * 512,
          y =
            random() < 0.52 ? (random() < 0.5 ? 43 : 116) : 42 + random() * 75;
        c.fillStyle = "#818683";
        for (let k = 0; k < 6; k++)
          c.fillRect(
            x + random() * 8,
            y + random() * 8 - 4,
            1 + random() * 4,
            1 + random() * 2,
          );
      }
      c.restore();
      // Recessed tie holes and a faded production stencil.
      for (const x of [22, 490])
        for (const y of [26, 138]) {
          c.fillStyle = "#aeafa5";
          c.fillRect(x - 4, y - 3, 8, 10);
          c.fillStyle = "#30383b";
          c.fillRect(x - 4, y - 4, 8, 9);
        }
      c.fillStyle = "#d2cdac96";
      c.font = "bold 16px monospace";
      c.fillText("M / 0" + (row + 1), 416, 161);
      for (const x of [85, 425]) {
        c.fillStyle = "#65361632";
        for (let j = 0; j < 20; j++)
          c.fillRect(
            x + random() * 27 - 14,
            4,
            1 + random() * 3,
            random() * 68,
          );
      }
    }
    for (let j = 0; j < 190; j++) {
      c.fillStyle = "#151e210d";
      c.fillRect(random() * 512, random() * 91, random() * 6, random() * 142);
    }
    c.restore();
  }
  const grain = c.getImageData(0, 0, 512, 1024);
  for (let i = 0; i < grain.data.length; i += 4) {
    const n = (random() - 0.5) * 33 - (random() < 0.035 ? 41 : 0);
    for (let k = 0; k < 3; k++) grain.data[i + k] += n;
  }
  c.putImageData(grain, 0, 0);
  const map = new T.CanvasTexture(atlas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 2;
  // A tapered road block with a chamfered cap, flared base and clipped corners.
  const pos = [],
    uv = [],
    detail = [],
    colors = [];
  const addFace = (a, b, d, e, row, u0, u1, t0, t1) => {
    pos.push(...a, ...b, ...d, ...a, ...d, ...e);
    let v0 = 1 - (row + t0) * 0.25,
      v1 = 1 - (row + t1) * 0.25;
    uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
  };
  function tri(a, b, d, rgb) {
    detail.push(...a, ...b, ...d);
    const color = new T.Color(rgb);
    for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b);
  }
  const profile = [
    [-0.01, 1.16, 0.21],
    [0.125, 1.16, 0.21],
    [0.157, 1.145, 0.195],
    [0.38, 1.13, 0.122],
    [0.966, 1.13, 0.106],
    [1.004, 1.099, 0.077],
  ];
  // Bake the intact shell, cumulative impact scars and wreckage once. Changes
  // only touch index buffers, including when a restart restores these walls.
  const ranges = [];
  function section(i, min, max, build) {
    const from = [pos.length / 3, detail.length / 3];
    build();
    ranges.push({ i, min, max, from, to: [pos.length / 3, detail.length / 3] });
  }
  // Surface coordinates on the player-facing side of the taper.
  function face(x, y, z, offset = 0) {
    const idx = profile.findIndex(([height]) => height >= y);
    const [y1, , d1] = profile[Math.max(0, idx - 1)];
    const [y2, , d2] = profile[idx < 0 ? profile.length - 1 : idx];
    return [x, y, z + offset + d1 + ((d2 - d1) * (y - y1)) / (y2 - y1 || 1)];
  }
  function strip(a, b, c, d, color) {
    tri(a, b, c, color);
    tri(a, c, d, color);
  }
  // A rusty square rod with enough relief for side views.
  function rod(a, b, size) {
    const v = new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
    const u = new T.Vector3(0, 0, 1).cross(v).setLength(size);
    const w = v.cross(u).setLength(size);
    function end(point) {
      return [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
      ].map(([sx, sz]) =>
        new T.Vector3(...point)
          .addScaledVector(u, sx)
          .addScaledVector(w, sz)
          .toArray(),
      );
    }
    const lo = end(a),
      hi = end(b);
    for (let j = 0; j < 4; j++) {
      const n = (j + 1) % 4;
      strip(lo[j], lo[n], hi[n], hi[j], j ? 0x704028 : 0x945432);
    }
    strip(...hi, 0x462819);
  }
  // Two plates held to each improvised forward position with old bolts.
  function armour(x, z, dir) {
    for (const [offset, width, y1, y2] of [
      [-0.86, 0.14, 0.39, 0.965],
      [0.45, 0.51, 0.385, 0.79],
    ]) {
      const left = x + dir * (offset - width * 0.5),
        right = x + dir * (offset + width * 0.5);
      const point = (x, y, d) => face(x, y, z, d + 0.009);
      strip(
        point(left, y1, 0),
        point(right, y1, 0),
        point(right, y2, 0),
        point(left, y2, 0),
        0x6b402c,
      );
      strip(
        point(left, y1 + 0.04, 0.006),
        point(right, y1 + 0.04, 0.006),
        point(right, y2 - 0.032, 0.006),
        point(left, y2 - 0.032, 0.006),
        0x525e5b,
      );
      for (let x of [left + dir * 0.035, right - dir * 0.035]) {
        for (let y of [y1 + 0.08, y2 - 0.085]) {
          strip(
            point(x - 0.016, y - 0.016, 0.014),
            point(x + 0.016, y - 0.016, 0.014),
            point(x + 0.016, y + 0.016, 0.014),
            point(x - 0.016, y + 0.016, 0.014),
            0xa98668,
          );
        }
      }
    }
  }
  // Irregular spalling around the dark crater. Rough corners and narrow
  // branching cracks remain visible on the player-facing side of the barrier.
  function scar(x, y, z, r, lift) {
    const p = (u, v, k = 0) => face(x + u, y + v, z, lift + k);
    const rim = [],
      direction = random() * 6.28;
    const dent = p(0, 0, 0.002);
    for (let j = 0; j < 15; j++) {
      const a = direction + (j * Math.PI * 2) / 15;
      const d = r * (0.5 + random() * 0.7),
        u = Math.sin(a) * d,
        v = Math.cos(a) * d * 0.66;
      const t = 0.24 + random() * 0.34;
      rim.push([p(u, v), p(u * t, v * t, 0.004 + random() * 0.014), u, v, a]);
    }
    for (let j = 0; j < 15; j++) {
      const [a, b] = rim[j],
        [d, e] = rim[(j + 1) % 15];
      tri(a, d, e, random() < 0.5 ? 0x999585 : 0x716c60);
      tri(a, e, b, random() < 0.5 ? 0x888777 : 0x55564e);
      tri(b, e, dent, random() < 0.4 ? 0x44433c : 0x2d2e2d);
    }
    for (let j = 0; j < 15; j += 3) {
      let [, , u, v, angle] = rim[j];
      for (let k = 0; k < 4; k++) {
        const a = angle + (random() - 0.5) * 1.3;
        const len = r * (0.33 + 0.88 * random());
        const m = u + Math.sin(a) * len,
          n = v + Math.cos(a) * len;
        if (y + n > 0.957 || y + n < 0.12 || Math.abs(m) > 0.43) break;
        const w = (4 - k) * 0.0019,
          dx = Math.cos(a) * w,
          dy = -Math.sin(a) * w;
        strip(
          p(u - dx, v - dy),
          p(u + dx, v + dy),
          p(m + dx, n + dy),
          p(m - dx, n - dy),
          0x302f2a,
        );
        u = m;
        v = n;
      }
    }
    for (let j = 0; j < 16; j++) {
      const a = random() * 6.28,
        d = r * (0.75 + random() * 0.65);
      const u = d * Math.sin(a),
        v = d * 0.58 * Math.cos(a),
        w = 0.016 * random() + 0.003;
      tri(
        p(u, v),
        p(u + w, v + w),
        p(u - w, v + w * 0.5),
        j % 2 ? 0x454741 : 0xafa58d,
      );
    }
  }
  // Angular slabs of broken concrete, packed unevenly along the footing.
  function chunk(x, z, r, h) {
    const rim = [],
      turn = random(),
      tilt = (random() - 0.5) * r;
    for (let j = 0; j < 5; j++) {
      const a = turn + Math.PI * (j + 0.42 * random()) * 0.4;
      const u = Math.sin(a) * r,
        v = Math.cos(a) * r * 0.78;
      const slope = 0.32 + random() * 0.58;
      rim.push([
        [x + u, 0, z + v],
        [x + u * slope + tilt, h * (0.28 + 0.68 * random()), z + v * slope],
      ]);
    }
    const top = [x + tilt, h, z];
    for (let j = 0; j < 5; j++) {
      const [a, b] = rim[j],
        [c, d] = rim[(j + 1) % 5];
      tri(a, c, d, 0x46453e);
      tri(a, d, b, random() < 0.86 ? 0x625f55 : 0x252927);
      tri(b, d, top, random() < 0.85 ? 0x867f73 : 0xa97a36);
    }
  }
  function rubble(x, z) {
    for (let u = -1; u < 1.08;) {
      const r = 0.15 + random() * 0.18;
      chunk(x + u, z + random() * 0.16 - 0.08, r, 0.12 + random() * 0.17);
      u += r * 1.12;
    }
    for (let j = 0; j < 22; j++) {
      const r = 0.044 + random() ** 1.61 * 0.148;
      chunk(
        x + 2.16 * (random() - 0.5),
        z + (random() < 0.33 ? 1 : -1) * (0.09 + random() * 0.21),
        r,
        r * (0.49 + random() * 0.43),
      );
    }
    for (const dir of [-1, 1]) {
      const u = x + dir * (0.48 + random() * 0.34);
      const elbow = [u + dir * 0.06, 0.22 + random() * 0.12, z];
      rod([u, 0.055, z], elbow, 0.012);
      rod(
        elbow,
        [u - dir * (0.17 + 0.26 * random()), 0.2 + 0.16 * random(), z + 0.073],
        0.012,
      );
      rod([u, 0.059, z], [u + dir * 0.18, 0.23, z - 0.024], 0.009);
    }
  }
  barriers.forEach(({ x, z }, i) => {
    section(i, 0, 3, () => {
      const rings = profile.map(([y, w, d]) => {
        const m = 0.034;
        return [
          [-w + m, d],
          [w - m, d],
          [w, d - m],
          [w, m - d],
          [w - m, -d],
          [m - w, -d],
          [-w, m - d],
          [-w, d - m],
        ].map(([u, v]) => [x + u, y, z + v]);
      });
      for (let j = 1; j < rings.length; j++) {
        const lo = rings[j - 1],
          hi = rings[j];
        for (let k = 0; k < 8; k++) {
          const next = (k + 1) % 8,
            painted = k === 0 || k === 4;
          addFace(
            lo[k],
            lo[next],
            hi[next],
            hi[k],
            painted ? i % 3 : 3,
            0.01,
            painted ? 0.99 : 0.21,
            0.97 - profile[j - 1][0] * 0.93,
            0.97 - profile[j][0] * 0.93,
          );
        }
      }
      const cap = rings.at(-1);
      for (let k = 1; k < 7; k++) {
        for (const p of [cap[0], cap[k], cap[k + 1]]) {
          pos.push(...p);
          uv.push(0.5 + (p[0] - x) * 0.44, 0.17 + (p[2] - z) * 0.25);
        }
      }
      // Steel handles set into the cap, with the bases of the loops below the concrete.
      for (const dir of [-1, 1]) {
        const cx = x + dir * 0.72;
        for (let j = 0; j < 9; j++) {
          const point = (step, depth) => {
            const theta = (Math.PI * step) / 9;
            return [
              cx + 0.084 * Math.cos(theta),
              0.994 + 0.046 * Math.sin(theta),
              z + depth,
            ];
          };
          const a = point(j, -0.012),
            b = point(j, 0.012),
            d = point(j + 1, 0.012),
            e = point(j + 1, -0.012);
          const dark = [a[0], a[1] - 0.017, a[2]],
            edge = [e[0], e[1] - 0.017, e[2]];
          tri(a, b, d, 0x765642);
          tri(a, d, e, 0x765642);
          tri(a, e, edge, 0x392e26);
          tri(a, edge, dark, 0x392e26);
          const f = [b[0], b[1] - 0.017, b[2]],
            h = [d[0], d[1] - 0.017, d[2]];
          tri(b, d, h, 0x483427);
          tri(b, h, f, 0x483427);
        }
      }
      if (i >= 3) armour(x, z, Math.sign(x));
    });
    section(i, 0, 4, () => {
      for (const dir of [-1, 1]) {
        // A few blades and seed stems growing at the chipped outer corners.
        for (let j = 0; j < 22; j++) {
          const px = x + dir * (1.01 + random() * 0.27),
            pz = z + 0.17 + random() * 0.12;
          const len = 0.055 + random() ** 2 * 0.24,
            dx = (random() - 0.5) * 0.22;
          const root = [px, 0, pz],
            fold = [px + dx * 0.35, len * 0.61, pz + 0.012];
          tri(root, [px + 0.026, 0, pz], fold, 0x424831);
          tri(
            [px + 0.026, 0, pz],
            fold,
            [px + dx, len, pz + 0.02],
            random() < 0.35 ? 0x977c45 : 0x687443,
          );
        }
      }
    });
    const dir = i % 2 === 0 ? 1 : -1;
    const lift = i >= 3 ? 0.027 : 0.005;
    section(i, 1, 3, () => {
      scar(x + dir * (0.61 + random() * 0.06), 0.83, z, 0.125, lift);
      scar(x + dir * 0.39, 0.69, z, 0.056, lift);
    });
    section(i, 2, 3, () => {
      scar(x - dir * 0.48, 0.6 + random() * 0.12, z, 0.141, lift);
      scar(x + dir * (random() - 0.5) * 0.46, 0.56, z, 0.076, lift);
    });
    section(i, 3, 3, () => {
      scar(x - dir * 0.23, 0.786, z, 0.181, lift);
      scar(x + dir * 0.31, 0.38, z, 0.126, lift);
      const joint = [x - dir * 0.21, 0.78, z + 0.164];
      rod([x - dir * 0.34, 0.823, z + 0.106], joint, 0.011);
      rod(joint, [x - dir * 0.109, 0.727, z + 0.106], 0.011);
    });
    section(i, 3, 4, () => {
      for (let j = 0; j < 16; j++)
        chunk(
          x + 2.16 * (random() - 0.5),
          z + 0.201 + random() * 0.22,
          0.028 + random() * 0.111,
          0.015 + random() ** 2 * 0.086,
        );
    });
    section(i, 4, 4, () => rubble(x, z));
  });
  function mesh(name, positions, attribute, data, material) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(positions, 3),
    );
    geometry.setAttribute(
      attribute,
      new T.Float32BufferAttribute(data, attribute === "uv" ? 2 : 3),
    );
    geometry.computeVertexNormals();
    const m = new T.Mesh(geometry, material);
    m.name = name;
    m.castShadow = attribute === "uv";
    m.receiveShadow = true;
    S.add(m);
    geometry.setIndex(
      new T.BufferAttribute(new Uint16Array(positions.length / 3), 1).setUsage(
        T.DynamicDrawUsage,
      ),
    );
    return geometry;
  }
  const shell = mesh(
    "Millbrook concrete",
    pos,
    "uv",
    uv,
    new T.MeshStandardMaterial({ map, roughness: 0.69 }),
  );
  const hardware = mesh(
    "Lifting eyes, impacts and wreckage",
    detail,
    "color",
    colors,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  const contact = document.createElement("canvas");
  contact.width = 128;
  contact.height = 64;
  const g = contact.getContext("2d");
  const shade = g.createImageData(128, 64);
  for (let i = 0; i < 128 * 64; i++) {
    const dx = Math.max(0, Math.abs((i % 128) - 64) - 46) / 17;
    const dz = Math.max(0, Math.abs((i >> 7) - 32) - 8) / 24;
    shade.data[i * 4 + 3] = 177 * Math.max(0, 1 - Math.hypot(dx, dz)) ** 2;
  }
  g.putImageData(shade, 0, 0);
  const patches = new T.InstancedMesh(
    new T.PlaneGeometry(3.05, 1.35),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(contact),
      transparent: true,
      depthWrite: false,
    }),
    barriers.length,
  );
  patches.name = "Barrier contact shadows";
  barriers.forEach(({ x, z }, i) =>
    patches.setMatrixAt(
      i,
      new T.Matrix4().makeRotationX(-Math.PI / 2).setPosition(x, 0.003, z),
    ),
  );
  S.add(patches);
  const stages = new Int8Array(barriers.length).fill(-1);
  const layers = [shell, hardware];
  function updateCover(walls) {
    let changed = false;
    for (let i = 0; i < walls.length; i++) {
      const wall = walls[i];
      const health = wall.hp / (wall.max || 1);
      const next =
        health <= 0
          ? 4
          : health <= 1 / 3
            ? 3
            : health <= 2 / 3
              ? 2
              : health < 1
                ? 1
                : 0;
      if (stages[i] === next) continue;
      stages[i] = next;
      changed = true;
    }
    if (!changed) return;
    layers.forEach((g, k) => {
      let n = 0;
      for (const { i, min, max, from, to } of ranges) {
        if (stages[i] >= min && stages[i] <= max) {
          for (let j = from[k]; j < to[k]; j++) g.index.array[n++] = j;
        }
      }
      g.setDrawRange(0, n);
      g.index.needsUpdate = true;
    });
  }
  updateCover(barriers);
  return updateCover;
}
