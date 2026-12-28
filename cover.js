import * as T from "three";

// One painted atlas for three weathering patterns and a plain concrete strip.
// Each batch covers the whole party line. No individual props need updates.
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
  barriers.forEach(({ x, z }, i) => {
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
  }
  mesh(
    "Millbrook concrete",
    pos,
    "uv",
    uv,
    new T.MeshStandardMaterial({ map, roughness: 0.69 }),
  );
  mesh(
    "Lifting eyes and verge",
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
}
