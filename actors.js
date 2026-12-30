import * as T from "three";
import * as factions from "./factionModels.js";
import * as recruits from "./recruitModels.js";

// Small rigid clothing panels share a material and are baked together
// by joint. Profiles follow the body's cross-section instead of cubes.
const cloth = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.68,
  metalness: 0.04,
});
const gunmetal = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.38,
  metalness: 0.27,
});
const V = (...a) => new T.Vector3(...a),
  sides = [-1, 1],
  down = V(0, -1, 0);
const node = (parent, x = 0, y = 0, z = 0) => {
  let g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
};
const shapes = new Map();
function shape(id, draw) {
  if (!shapes.has(id)) {
    let pos = [],
      colors = [],
      idx = [];
    const col = new T.Color(),
      v = V(),
      rot = new T.Euler();
    // Horizontal rings [height, width, depth, z offset, shade].
    function loft(
      color,
      x,
      y,
      z,
      profile,
      n = 10,
      ex = 1,
      rx = 0,
      ry = 0,
      rz = 0,
    ) {
      rot.set(rx, ry, rz);
      col.set(color);
      let begin = pos.length / 3;
      const power = (t) => Math.sign(t) * Math.pow(Math.abs(t), ex);
      for (let [h, w, d, dz = 0, k = 1] of profile) {
        let start = pos.length / 3;
        for (let j = 0; j < n; j++) {
          let a = ((j + 0.5) * Math.PI * 2) / n;
          v.set(
            power(Math.sin(a)) * w * 0.5,
            h,
            power(Math.cos(a)) * d * 0.5 + dz,
          ).applyEuler(rot);
          pos.push(v.x + x, v.y + y, v.z + z);
          let f = k * (0.977 + 0.023 * Math.sin(41 * j + start));
          colors.push(col.r * f, col.g * f, col.b * f);
          if (start > begin) {
            let l = start + j,
              m = start + ((j + 1) % n);
            idx.push(l - n, m - n, l, m - n, m, l);
          }
        }
      }
      let cap = pos.length / 3 - n;
      for (let j = 1; j < n - 1; j++)
        idx.push(begin, begin + j + 1, begin + j, cap, cap + j, cap + j + 1);
    }
    function oval(c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, n = 8) {
      loft(
        c,
        x,
        y,
        z,
        [
          [-h * 0.5, w * 0.22, d * 0.22, 0, 0.5],
          [-h * 0.29, w * 0.85, d * 0.85, 0, 0.76],
          [0, w, d],
          [h * 0.32, w * 0.78, d * 0.78],
          [h * 0.5, w * 0.19, d * 0.19],
        ],
        n,
        1,
        rx,
        ry,
        rz,
      );
    }
    function slab(c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
      loft(
        c,
        x,
        y,
        z,
        [
          [-h * 0.5, w * 0.86, d * 0.88, 0, 0.49],
          [-h * 0.4, w, d, 0, 0.89],
          [h * 0.4, w, d],
          [h * 0.5, w * 0.89, d * 0.89],
        ],
        8,
        0.12,
        rx,
        ry,
        rz,
      );
    }
    function pipe(c, x, y, z, w, h, rx = 0, rz = 0) {
      loft(
        c,
        x,
        y,
        z,
        [
          [-h * 0.5, w, w, 0, 0.69],
          [h * 0.5, w, w],
        ],
        10,
        1,
        rx,
        0,
        rz,
      );
    }
    draw(loft, oval, slab, pipe);
    let geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    shapes.set(id, geo);
  }
  return shapes.get(id);
}
function part(parent, id, draw, material = cloth) {
  const mesh = new T.Mesh(shape(id, draw), material);
  mesh.castShadow = mesh.receiveShadow = !material.isMeshBasicMaterial;
  parent.add(mesh);
  return mesh;
}
const tan = 0xa27549,
  leather = 0x51382b,
  iron = 0x29313a,
  web = 0x393a35,
  stitch = 0xb5aa85,
  coal = 0x171e24,
  steel = 0x7f8a86,
  red = 0xd83921;
const rust = 0xdf4818,
  ceramic = 0xe6f6ef,
  violet = 0x9650ea,
  ink = 0x17172f;

function specialistHead(i, loft, oval, slab, pipe) {
  if (i === 4) {
    // Close curls, safety goggles pushed up over the brow and ear defenders.
    oval(0x21191b, 0, 0.118, 0.021, 0.284, 0.173, 0.258);
    for (let j = 0; j < 11; j++) {
      const a = (j * Math.PI * 2) / 11;
      oval(
        0x281e1d,
        0.094 * Math.cos(a),
        0.143,
        0.025 + 0.09 * Math.sin(a),
        0.093,
        0.098,
        0.091,
      );
    }
    pipe(0x52281c, 0, 0.067, 0.019, 0.301, 0.061);
    pipe(rust, 0, 0.068, 0.019, 0.307, 0.028);
    slab(iron, 0, 0.078, -0.143, 0.075, 0.031, 0.022);
    for (let s of sides) {
      const yaw = -s * 0.24;
      slab(iron, s * 0.068, 0.079, -0.127, 0.139, 0.099, 0.069, 0, yaw);
      slab(0xd97020, s * 0.068, 0.079, -0.151, 0.123, 0.084, 0.032, 0, yaw);
      slab(0x482933, s * 0.068, 0.081, -0.161, 0.102, 0.066, 0.022, 0, yaw);
      slab(0xffbc58, s * 0.068, 0.095, -0.176, 0.073, 0.014, 0.007, 0, yaw);
      oval(coal, s * 0.135, -0.015, 0.016, 0.093, 0.153, 0.132);
      oval(rust, s * 0.162, -0.009, 0.016, 0.067, 0.127, 0.114);
      slab(tan, s * 0.189, -0.019, 0.016, 0.014, 0.037, 0.071);
    }
  } else if (i === 5) {
    // Flight helmet with raised visor, low black bun and a boom microphone.
    oval(0x221720, 0, -0.023, 0.148, 0.177, 0.173, 0.149);
    pipe(0x077699, 0, 0.017, 0.069, 0.214, 0.047);
    loft(
      ceramic,
      0,
      0,
      0.016,
      [
        [0.036, 0.293, 0.307],
        [0.083, 0.312, 0.337],
        [0.14, 0.266, 0.276],
        [0.183, 0.169, 0.175],
        [0.196, 0.079, 0.082],
      ],
      14,
    );
    oval(0x1d516d, 0, 0.105, -0.064, 0.308, 0.128, 0.232, 0.23);
    oval(0x229db1, 0, 0.113, -0.078, 0.293, 0.105, 0.222, 0.23);
    oval(mint, -0.035, 0.124, -0.174, 0.114, 0.021, 0.022, 0.25, 0.26, 0.07);
    slab(0x20738b, 0, 0.162, 0.111, 0.057, 0.031, 0.146, 0.87);
    for (let s of sides) {
      pipe(iron, s * 0.138, -0.004, 0.006, 0.138, 0.058, 0, axial);
      pipe(ceramic, s * 0.167, -0.004, 0.006, 0.115, 0.035, 0, axial);
      pipe(0x14c3d9, s * 0.188, -0.004, 0.006, 0.074, 0.015, 0, axial);
      oval(
        0x23181c,
        s * 0.107,
        -0.072,
        0.033,
        0.053,
        0.173,
        0.112,
        -0.3,
        0,
        -s * 0.188,
      );
      pipe(brass, s * 0.127, -0.096, -0.016, 0.023, 0.069);
      oval(0xf0ae32, s * 0.127, -0.126, -0.016, 0.045, 0.061, 0.045);
      oval(
        0x391728,
        s * 0.069,
        0.002,
        -0.114,
        0.036,
        0.008,
        0.013,
        0,
        -s * 0.27,
        s * 0.3,
      );
    }
    slab(iron, 0.13, -0.051, -0.075, 0.015, 0.018, 0.19, -0.29);
    slab(iron, 0.104, -0.078, -0.155, 0.068, 0.018, 0.024);
    oval(coal, 0.066, -0.078, -0.155, 0.057, 0.038, 0.038);
    oval(0xbe5042, 0, -0.096, -0.117, 0.059, 0.014, 0.02);
    oval(brass, 0, 0.012, -0.124, 0.012, 0.016, 0.011);
  } else {
    // Deep folded cowl. A narrow opening keeps the eyes readable at HUD size.
    loft(
      ink,
      0,
      0,
      0.026,
      [
        [-0.155, 0.303, 0.256, 0.032],
        [-0.08, 0.322, 0.305, 0.042],
        [0.064, 0.301, 0.284, 0.025],
        [0.144, 0.268, 0.282],
        [0.193, 0.16, 0.166],
        [0.218, 0.051, 0.064],
      ],
      12,
      0.84,
    );
    for (let s of sides) {
      oval(
        0x2b2748,
        s * 0.115,
        -0.024,
        -0.051,
        0.097,
        0.302,
        0.153,
        -0.226,
        0,
        s * 0.125,
      );
      slab(
        0x6639a6,
        s * 0.097,
        -0.049,
        -0.115,
        0.029,
        0.025,
        0.052,
        0,
        -s * 0.3,
        s * 0.25,
      );
    }
    loft(
      0x222039,
      0,
      0,
      -0.034,
      [
        [-0.158, 0.189, 0.189],
        [-0.101, 0.254, 0.247],
        [-0.059, 0.263, 0.231],
        [-0.036, 0.247, 0.221],
        [-0.022, 0.115, 0.125, -0.051],
      ],
      12,
      0.73,
    );
    slab(0x322849, 0, -0.086, -0.159, 0.075, 0.06, 0.028, 0.15, 0, 0.785);
    pipe(0x583079, 0, 0.066, 0.003, 0.321, 0.066);
    slab(0x392754, 0, 0.069, -0.125, 0.251, 0.067, 0.059);
    slab(brass, 0, 0.073, -0.163, 0.054, 0.054, 0.014, 0, 0, 0.785);
    slab(violet, 0, 0.073, -0.171, 0.033, 0.033, 0.012, 0, 0, 0.785);
    for (let s of sides)
      slab(violet, s * 0.078, 0.069, -0.155, 0.078, 0.014, 0.009);
  }
}

function fieldKit(i, slab, pipe) {
  if (i === 4) {
    // Linked cartridges on the chest. Three large charges in a steel cradle.
    slab(leather, 0, 0.281, -0.193, 0.118, 0.462, 0.047, 0, 0, -0.78);
    for (let k = -2; k <= 2; k++) {
      const x = k * 0.061,
        y = 0.274 + k * 0.061;
      pipe(rust, x, y, -0.232, 0.064, 0.131, 0, 0.78);
      pipe(brass, x - 0.041, y + 0.041, -0.232, 0.066, 0.036, 0, 0.78);
    }
    slab(iron, 0, 0.274, 0.247, 0.421, 0.467, 0.192);
    for (let k = -1; k <= 1; k++) {
      const x = k * 0.136;
      pipe(0x9b3316, x, 0.282, 0.319, 0.137, 0.389);
      pipe(rust, x, 0.331, 0.319, 0.141, 0.237);
      pipe(0xffb330, x, 0.412, 0.319, 0.145, 0.052);
      pipe(coal, x, 0.488, 0.319, 0.108, 0.054);
      pipe(brass, x, 0.521, 0.319, 0.052, 0.04);
    }
    for (let y of [0.127, 0.325]) {
      slab(web, 0, y, 0.341, 0.443, 0.064, 0.168);
      slab(steel, 0, y, 0.433, 0.103, 0.071, 0.023);
      slab(iron, 0, y, 0.449, 0.062, 0.032, 0.014);
    }
  } else if (i === 5) {
    // Radio with a circular beacon, asymmetrical antennae and a chest panel.
    slab(0x1e4455, 0, 0.301, -0.174, 0.235, 0.176, 0.073);
    slab(mint, 0, 0.317, -0.212, 0.163, 0.064, 0.012);
    slab(0x153248, 0, 0.275, 0.23, 0.396, 0.449, 0.228);
    slab(ceramic, 0, 0.331, 0.338, 0.357, 0.324, 0.088);
    for (const s of sides) {
      const x = s * 0.184,
        h = s === 1 ? 0.238 : 0.342;
      pipe(iron, x, 0.556, 0.255, 0.048, 0.171);
      pipe(coal, x, 0.579 + h * 0.5, 0.255, 0.021, h);
      pipe(mint, x, 0.579 + h, 0.255, 0.027, 0.048);
      slab(0x44bec6, x, 0.287, 0.316, 0.061, 0.402, 0.121);
    }
    pipe(iron, 0, 0.339, 0.382, 0.236, 0.053, axial);
    pipe(mint, 0, 0.339, 0.404, 0.189, 0.033, axial);
    pipe(0x185273, 0, 0.339, 0.421, 0.133, 0.026, axial);
    for (let j = -1; j <= 1; j++)
      slab(mint, j * 0.075, 0.119, 0.36, 0.054, 0.024, 0.026);
  } else {
    slab(ink, 0, 0.231, 0.142, 0.354, 0.392, 0.159);
    for (let s of sides) {
      slab(0x52327f, 0, 0.263, -0.172, 0.067, 0.489, 0.046, 0, 0, s * 0.68);
      slab(violet, s * 0.1, 0.063, 0.16, 0.233, 0.067, 0.09);
    }
    // Long ends of Rei's knotted scarf trail over the left shoulder.
    slab(violet, -0.189, 0.413, 0.284, 0.107, 0.409, 0.04, -0.49, 0, -0.47);
    slab(0x6237b0, -0.205, 0.497, 0.246, 0.081, 0.342, 0.042, -0.32, 0, -0.99);
  }
}

function specialistGear(i, gear) {
  return (_, oval, slab, pipe) => {
    const x = i === 6 ? 0.158 : 0,
      z = i === 4 ? 0.449 : i === 5 ? 0.388 : 0.283;
    const c = gear === 1 ? leather : binding[i];
    slab(c, x, 0.065, z, 0.304, 0.192, 0.129);
    slab(
      gear === 1 ? tan : piping[i],
      x,
      0.118,
      z + 0.064,
      0.302,
      0.069,
      0.035,
    );
    if (gear === 1 || i === 4) {
      for (let k = -1; k <= 1; k++) {
        const pos = x + k * 0.079;
        pipe(gear === 1 ? 0xb84b23 : iron, pos, 0.06, z + 0.076, 0.071, 0.161);
        pipe(brass, pos, 0.14, z + 0.076, 0.058, 0.036);
      }
      slab(web, x, 0.048, z + 0.112, 0.274, 0.051, 0.019);
    } else if (i === 5) {
      for (let k = -2; k <= 2; k++)
        slab(
          k === 2 ? steel : mint,
          k * 0.047,
          0.029,
          z + 0.069,
          0.032,
          0.063,
          0.011,
        );
    } else {
      pipe(0xeee4db, x, 0.048, z + 0.062, 0.125, 0.279, 0, axial);
      for (const s of sides)
        pipe(violet, x + s * 0.088, 0.048, z + 0.062, 0.133, 0.035, 0, axial);
    }
  };
}

function specialistGun(i, alt, mod, body, accent, z, slab, pipe) {
  if (i === 4) {
    slab(body, 0, 0.008, -0.426, 0.126, 0.129, 0.372);
    pipe(body, 0, 0, (z - 0.51) / 2, 0.113, -z - 0.51, axial);
    pipe(coal, 0, 0, z + 0.045, 0.137, 0.09, axial);
    pipe(accent, 0, 0, z + 0.072, 0.14, 0.02, axial);
    pipe(accent, 0, 0, z + 0.003, 0.067, 0.006, axial);
    if (mod === 1) pipe(accent, 0, 0, z + 0.118, 0.117, 0.026, axial);
    if (alt) slab(body, 0, 0.121, -0.352, 0.061, 0.039, 0.189);
    for (const s of sides) {
      slab(accent, s * 0.064, 0.012, -0.476, 0.011, 0.07, 0.182);
      for (let k = 0; k < 3; k++)
        slab(
          iron,
          s * 0.071,
          0.012,
          -0.439 - k * 0.044,
          0.012,
          0.073,
          0.023,
          -0.32,
        );
    }
  } else if (i === 5) {
    slab(body, 0, 0.009, -0.389, 0.101, 0.103, 0.467);
    pipe(body, 0, 0, z + 0.083, 0.08, 0.166, axial);
    if (!alt)
      for (let k = 0; k < 4; k++)
        pipe(accent, 0, 0, z + 0.155 + k * 0.036, 0.092, 0.019, axial);
    for (const s of sides)
      slab(accent, s * 0.053, 0.029, -0.389, 0.009, 0.022, 0.364);
    if (mod === 1) {
      pipe(iron, 0, 0.103, -0.288, 0.091, 0.198, axial);
      pipe(accent, 0, 0.103, -0.388, 0.074, 0.013, axial);
    }
  } else {
    if (alt) {
      pipe(coal, 0, 0, z + 0.134, 0.083, 0.268, axial);
      for (let j = 0; j < 3; j++)
        pipe(accent, 0, 0, z + 0.198 + j * 0.026, 0.087, 0.013, axial);
    }
    for (const s of sides) {
      slab(body, s * 0.045, 0.007, -0.31, 0.021, 0.067, 0.223);
      for (let j = 0; j < 3; j++)
        slab(
          accent,
          s * 0.057,
          0.009,
          -0.296 + j * 0.024,
          0.008,
          0.048,
          0.011,
          0.39,
        );
    }
  }
}

function face(i, parent) {
  const head = node(parent),
    med = i === 1,
    masked = i === 3 || i === 7 || i === 12,
    pilot = i === 5 || i === 9 || i === 11;
  let skin = [
      0xe3a070, 0xffc095, 0x9d5941, 0x242930, 0x985134, 0xc46d47, 0xecad81,
      0x192432, 0xecad81, 0xf3b28d, 0xc9805e, 0x975038, 0x152838,
    ][i],
    hair = [
      0xacaaa0,
      0xad4119,
      0x21191b,
      0x2a2b30,
      0x23191a,
      0x261923,
      0x1b1728,
      coal,
      0xf3ece6,
      0x64220f,
      0x191721,
      0x241327,
      iron,
    ][i],
    dark = [
      0x726158,
      0x74281b,
      0x141214,
      0x171923,
      0x181519,
      0x170f19,
      0x151229,
      coal,
      0xbeb2ad,
      0x482211,
      0x1a1717,
      0x171125,
      iron,
    ][i];
  head.userData.face = part(head, "head" + i, (loft, oval, slab, pipe) => {
    // Origin is at the eye line.
    loft(
      skin,
      0,
      0,
      0,
      [
        [-0.149, 0.092, 0.096, -0.056, 0.5],
        [-0.123, pilot ? 0.142 : 0.167, 0.166, -0.025, 0.74],
        [-0.084, pilot ? 0.179 : 0.197, 0.225, -0.003, 0.93],
        [-0.042, 0.233, 0.247, 0.003],
        [0.001, 0.223, 0.227, 0.002, 0.78],
        [0.024, 0.228, 0.256, 0.003],
        [0.085, 0.222, 0.237, 0.006],
        [0.133, 0.154, 0.165, 0.013],
      ],
      14,
      0.77,
    );
    for (let s of sides) {
      oval(skin, s * 0.109, -0.027, 0.008, 0.043, 0.082, 0.051, -0.19);
      oval(
        med ? 0xb76540 : 0x935949,
        s * 0.126,
        -0.023,
        0.002,
        0.009,
        0.051,
        0.035,
      );
      if (med) pipe(0xffbf59, s * 0.126, -0.072, 0.008, 0.013, 0.032);
    }
    if (!masked) {
      for (let s of sides) {
        let r = s * 0.14;
        oval(
          0x48221b,
          s * 0.048,
          -0.003,
          -0.112,
          0.062,
          0.023,
          0.013,
          0,
          -s * 0.27,
          r,
        );
        oval(
          0xf4d8b7,
          s * 0.048,
          -0.006,
          -0.115,
          0.053,
          0.016,
          0.013,
          0,
          -s * 0.27,
          r,
        );
        oval(
          0x312621,
          s * 0.047,
          -0.005,
          -0.121,
          pilot ? 0.024 : 0.019,
          pilot ? 0.024 : 0.02,
          0.008,
        );
        oval(0xffebe0, s * 0.047 + 0.004, 0, -0.126, 0.005, 0.005, 0.003);
        oval(
          dark,
          s * 0.051,
          0.022,
          -0.118,
          0.079,
          med || pilot || i === 6 ? 0.014 : 0.022,
          0.022,
          0,
          -s * 0.3,
          s * 0.2,
        );
        oval(hair, s * 0.104, 0.031, 0.027, 0.046, 0.126, 0.133, -0.32);
      }
      if (i !== 6)
        loft(
          skin,
          0,
          0,
          -0.118,
          [
            [-0.067, 0.034, 0.038, -0.013, 0.51],
            [-0.053, pilot ? 0.041 : 0.05, pilot ? 0.051 : 0.065, -0.018, 1.1],
            [0.018, 0.024, 0.025, 0, 0.83],
          ],
          8,
        );
      oval(
        med ? 0xab5340 : pilot ? 0x993332 : 0x672e24,
        0,
        -0.09,
        -0.118,
        0.076,
        0.015,
        0.012,
      );
      oval(hair, 0, 0.089, 0.029, 0.263, 0.157, 0.252, -0.29, 0, 0, 14);
      oval(dark, 0, 0.011, 0.085, 0.222, 0.24, 0.166, -0.1);
    }
    if (i === 0 || i === 2 || i === 4) {
      let long = i === 0;
      loft(
        hair,
        0,
        0,
        0,
        [
          [-(long ? 0.217 : 0.17), 0.069, 0.098, -0.074, 0.52],
          [-0.151, 0.157, 0.143, -0.054],
          [-0.104, 0.213, 0.213, -0.011],
          [-0.067, 0.209, 0.178, 0.011],
        ],
        12,
        0.79,
      );
      for (let s of sides) {
        oval(
          dark,
          0.037 * s,
          -0.079,
          -0.127,
          0.098,
          0.028,
          0.039,
          0,
          -0.22 * s,
          -s * 0.18,
        );
        oval(hair, 0.091 * s, -0.077, -0.031, 0.057, 0.129, 0.093, 0.58);
      }
    }
    if (i >= 7) recruits.head(i, loft, oval, slab, pipe);
    else if (i > 3) specialistHead(i, loft, oval, slab, pipe);
    else if (i === 0) {
      // Ribbed watch cap with a folded band
      loft(
        0x723d23,
        0,
        0,
        0.009,
        [
          [0.049, 0.277, 0.29],
          [0.165, 0.26, 0.244, 0.021],
          [0.211, 0.188, 0.169, 0.04],
          [0.228, 0.061, 0.074, 0.051],
        ],
        16,
      );
      pipe(0x9c532a, 0, 0.089, 0.012, 0.302, 0.078);
      for (let k = 0; k < 24; k++)
        pipe(
          0xaa6234,
          0.149 * Math.sin((k * Math.PI) / 12),
          0.089,
          0.012 + 0.149 * Math.cos((k * Math.PI) / 12),
          0.009,
          0.074,
        );
      slab(tan, -0.089, 0.085, -0.113, 0.059, 0.044, 0.012, 0, 0.68);
    } else if (med) {
      for (let k = -3; k <= 3; k++)
        oval(
          k % 2 ? hair : 0xb74b1f,
          k * 0.026,
          0.105 - k * k * 0.0044,
          0.024,
          0.116,
          0.159,
          0.307,
          -0.21,
          k * 0.057,
          -0.18,
        );
      oval(hair, 0.051, 0.079, -0.089, 0.189, 0.077, 0.075, 0.22, -0.17, -0.48);
      oval(hair, -0.071, 0.081, -0.083, 0.135, 0.071, 0.062, 0, 0.17, 0.58);
      for (let s of sides)
        oval(
          hair,
          0.099 * s,
          0.014,
          -0.041,
          0.031,
          0.171,
          0.067,
          0.19,
          0,
          0.07 * s,
        );
      oval(dark, 0.018, 0.023, 0.149, 0.176, 0.177, 0.124);
      pipe(0x362421, 0, -0.044, 0.187, 0.113, 0.042);
    } else if (i === 2) {
      for (let k = 0; k < 16; k++)
        oval(
          k % 3 ? hair : 0x34241e,
          0.104 * Math.sin(k * 2.4),
          0.114 + 0.025 * Math.sin(k * 4),
          0.016 + 0.119 * Math.cos(k * 2.4),
          0.094,
          0.115,
          0.108,
          0.21,
          0.19,
          k,
        );
      oval(hair, 0, 0.14, 0, 0.265, 0.15, 0.26);
    } else {
      oval(0x292f39, 0, 0.076, 0.019, 0.334, 0.265, 0.36);
      slab(coal, 0, 0, -0.11, 0.254, 0.096, 0.091);
      slab(0xa02416, 0, 0.006, -0.16, 0.201, 0.055, 0.023);
      slab(0xff6531, 0, 0.015, -0.174, 0.158, 0.011, 0.008);
      for (let s of sides)
        oval(iron, s * 0.118, -0.067, -0.072, 0.093, 0.132, 0.117);
      oval(coal, 0, -0.089, -0.119, 0.118, 0.122, 0.114);
    }
  });
  if (med) {
    let braid = node(head, 0, -0.056, 0.185);
    part(braid, "braid", (_, oval, slab, pipe) => {
      for (let k = 0; k < 10; k++) {
        let j = k % 2 ? 1 : -1,
          r = 1 - k * 0.042;
        oval(
          k % 2 ? hair : 0xbf501b,
          0.017 * j,
          -k * 0.038,
          0,
          0.085 * r,
          0.112 * r,
          0.114 * r,
          0,
          0,
          -j * 0.74,
        );
      }
      pipe(0x48241d, 0, -0.39, 0, 0.077, 0.035);
      oval(hair, 0, -0.44, 0, 0.066, 0.103, 0.079);
    });
    head.userData.braid = braid;
  }
  return head;
}

// Enemy loadouts can change between waves without rebuilding a skeleton.
function raiderKit(head, torso, arms) {
  const hood = part(head, "rifleHood", (loft, oval, slab, pipe) => {
    loft(
      0x8b3628,
      0,
      0,
      0.045,
      [
        [-0.194, 0.438, 0.294, 0.015, 0.51],
        [-0.053, 0.356, 0.304],
        [0.089, 0.372, 0.362],
        [0.179, 0.288, 0.306, 0.018],
        [0.229, 0.117, 0.161, 0.04],
      ],
      12,
    );
    slab(red, 0, 0.071, -0.101, 0.311, 0.053, 0.207, 0.1);
    // An offset range glass and a stitched edge wrapping the hood.
    for (const s of sides) {
      slab(
        0x9b4933,
        s * 0.141,
        0.021,
        -0.092,
        0.069,
        0.214,
        0.102,
        0.011,
        0.1,
        -0.164 * s,
      );
      for (let j = 0; j < 3; j++)
        slab(
          tan,
          s * (0.135 + 0.004 * j),
          0.018 - 0.027 * j,
          -0.144,
          0.045,
          0.009,
          0.01,
          0,
          0,
          s * 0.27,
        );
    }
    pipe(coal, 0.051, 0.005, -0.185, 0.129, 0.119, axial);
    pipe(steel, 0.051, 0.005, -0.235, 0.134, 0.024, axial);
    pipe(iron, 0.051, 0.005, -0.249, 0.119, 0.011, axial);
    pipe(0x982b13, 0.051, 0.005, -0.257, 0.105, 0.008, axial);
    slab(iron, -0.071, 0.009, -0.181, 0.124, 0.078, 0.02);
    for (let j = 0; j < 3; j++)
      slab(steel, 0, -0.067 - j * 0.024, -0.177, 0.076, 0.011, 0.015);
  });
  const glint = part(
    head,
    "sharpshooterOptic",
    (_, oval, slab, pipe) => {
      pipe(0xff451e, 0.051, 0.005, -0.261, 0.078, 0.009, axial);
      pipe(0xffeb97, 0.062, 0.019, -0.269, 0.036, 0.009, axial);
      slab(0xff6719, -0.071, 0.013, -0.192, 0.091, 0.012, 0.009);
    },
    lamps,
  );
  const mantle = part(torso, "scrim", (loft, oval, slab) => {
    const colors = [0x953722, 0x754031, 0xc7753a, 0x694537, 0x622418];
    for (const s of sides) {
      // Strips of scavenged camouflage sewn into a cape.
      slab(
        colors[1],
        s * 0.27,
        0.422,
        -0.008,
        0.247,
        0.168,
        0.365,
        0,
        0,
        -s * 0.4,
      );
      for (let j = 0; j < 9; j++) {
        const t = j * 0.414;
        const x = 0.21 + 0.129 * Math.sin(t),
          z = -0.195 * Math.cos(t);
        slab(
          colors[(j * 3 + (s === 1 ? 1 : 0)) % 5],
          s * x,
          0.437 + 0.028 * Math.cos(t * 5),
          z,
          0.098,
          0.219 + (j % 3) * 0.042,
          0.103,
          0.393 * Math.cos(t),
          0.27 * j,
          -s * (0.36 + 0.31 * Math.sin(t)),
        );
      }
      slab(
        colors[0],
        s * 0.154,
        0.386,
        -0.174,
        0.229,
        0.185,
        0.07,
        0,
        0,
        -s * 0.304,
      );
      slab(
        colors[2],
        s * 0.151,
        0.46,
        -0.221,
        0.217,
        0.052,
        0.023,
        0,
        0,
        -s * 0.326,
      );
      slab(
        colors[4],
        s * 0.096,
        0.221,
        0.447,
        0.215,
        0.368,
        0.037,
        0,
        0,
        -s * 0.159,
      );
    }
  });
  const rifle = part(
    arms,
    "rifleSight",
    (_, oval, slab, pipe) => {
      pipe(iron, 0, 0.102, -0.348, 0.085, 0.28, Math.PI / 2);
      pipe(steel, 0, 0.102, -0.456, 0.101, 0.074, Math.PI / 2);
      pipe(0xff8051, 0, 0.102, -0.492, 0.073, 0.014, Math.PI / 2);
      pipe(coal, 0, 0, -0.974, 0.048, 0.247, Math.PI / 2);
      pipe(iron, 0, 0, -0.986, 0.078, 0.213, axial);
      for (let j = 0; j < 3; j++) {
        pipe(steel, 0, 0, -0.902 - 0.074 * j, 0.08, 0.012, axial);
        pipe(tan, 0, 0, -0.551 - 0.028 * j, 0.106, 0.021, axial);
      }
      pipe(brass, 0, 0.102, -0.414, 0.099, 0.024, axial);
      slab(steel, 0, 0.102, -0.331, 0.105, 0.062, 0.072);
    },
    gunmetal,
  );
  const helmet = part(head, "captainHelmet", (loft, oval, slab, pipe) => {
    loft(
      red,
      0,
      0,
      0.009,
      [
        [0.049, 0.348, 0.364, 0, 0.65],
        [0.104, 0.355, 0.377],
        [0.156, 0.339, 0.361],
        [0.22, 0.252, 0.244],
        [0.242, 0.133, 0.12],
      ],
      12,
    );
    slab(iron, 0, 0.058, -0.151, 0.334, 0.032, 0.177, 0.07);
    slab(brass, 0, 0.074, -0.158, 0.342, 0.015, 0.172, 0.078);
    for (const s of sides) {
      slab(
        0x7d1816,
        0.111 * s,
        0.139,
        -0.065,
        0.044,
        0.171,
        0.184,
        0,
        0.23 * s,
        -s * 0.09,
      );
      slab(
        brass,
        s * 0.092,
        0.114,
        -0.163,
        0.086,
        0.019,
        0.053,
        0,
        -s * 0.27,
        s * 0.249,
      );
      pipe(iron, 0.14 * s, 0.011, 0, 0.156, 0.077, 0, axial);
      pipe(brass, 0.182 * s, 0.011, 0, 0.084, 0.015, 0, axial);
      slab(
        iron,
        s * 0.068,
        -0.056,
        -0.123,
        0.103,
        0.081,
        0.074,
        0,
        -0.235 * s,
        -0.33 * s,
      );
      slab(
        brass,
        s * 0.067,
        -0.039,
        -0.167,
        0.113,
        0.018,
        0.016,
        0,
        -0.235 * s,
        -0.24 * s,
      );
    }
    for (let j = -2; j <= 2; j++)
      slab(steel, 0.017 * j, -0.089, -0.173, 0.007, 0.061, 0.011);
    slab(
      0xffc359,
      0,
      0.149,
      -0.164,
      0.074,
      0.077,
      0.043,
      -0.14,
      0,
      Math.PI / 4,
    );
  });
  const commanderEyes = part(
    head,
    "captainVisor",
    (_, oval, slab) => {
      for (const s of sides)
        slab(
          0xffbf3c,
          0.049 * s,
          0.004,
          -0.18,
          0.089,
          0.018,
          0.012,
          0,
          0,
          s * 0.16,
        );
    },
    lamps,
  );
  const armor = part(torso, "captainArmor", (_, oval, slab, pipe) => {
    slab(iron, 0, 0.259, -0.149, 0.427, 0.298, 0.168);
    // Mantle, braided metal epaulettes and paired campaign bars.
    slab(0x801819, 0, 0.253, 0.444, 0.393, 0.416, 0.072);
    slab(0xb22e1f, 0, 0.447, 0.354, 0.427, 0.099, 0.246);
    for (let j = -1; j <= 1; j++)
      slab(brass, 0, 0.287 + 0.055 * j, 0.481, 0.176, 0.023, 0.015);
    for (const s of sides) {
      const tilt = -s * 0.4;
      slab(brass, s * 0.26, 0.493, -0.015, 0.236, 0.061, 0.401, 0, 0, tilt);
      slab(0x86171b, s * 0.266, 0.471, -0.217, 0.227, 0.081, 0.02, 0, 0, tilt);
      for (let j = -1; j <= 1; j++)
        slab(
          brass,
          s * (0.264 + 0.054 * j),
          0.464 - 0.023 * j,
          -0.229,
          0.032,
          0.053,
          0.011,
          0,
          0,
          tilt,
        );
      slab(brass, s * 0.167, 0.351, -0.235, 0.076, 0.036, 0.014);
      pipe(brass, s * 0.177, 0.149, -0.234, 0.027, 0.013, axial);
    }
    for (let s of sides) {
      slab(
        red,
        s * 0.287,
        0.409,
        -0.017,
        0.242,
        0.212,
        0.399,
        0.06,
        0,
        -s * 0.4,
      );
      slab(
        coal,
        s * 0.298,
        0.379,
        -0.036,
        0.249,
        0.041,
        0.398,
        0.06,
        0,
        -s * 0.4,
      );
      for (let k = 0; k < 3; k++)
        slab(
          0xe7b177,
          s * 0.058,
          0.252 - 0.035 * k,
          -0.241,
          0.133,
          0.017,
          0.021,
          0,
          0,
          s * 0.36,
        );
    }
  });
  for (const mesh of [hood, glint, mantle, rifle, helmet, armor, commanderEyes])
    mesh.visible = false;
  return {
    armor,
    role: null,
    baseMask: head.userData.face,
    sets: Object.assign(Object.create(null), {
      Rifle: { parts: [hood, glint, mantle, rifle], base: true },
      Captain: { parts: [commanderEyes, helmet, armor], base: true },
    }),
  };
}

// The specialists replace the whole mask and keep the same head joint.
// Their lenses sit on the eye line used by the headshot test. A shared unlit
// material keeps this small target legible under both yard and dawn lighting.
const lamps = new T.MeshBasicMaterial({
  vertexColors: true,
  toneMapped: false,
});
const mint = 0x93ffe6,
  teal = 0x118573,
  ochre = 0xf5aa26,
  brass = 0xf4c071;
function medicKit({ head, torso, support }) {
  const hood = part(head, "surgeon", (loft, oval, slab, pipe) => {
    loft(
      teal,
      0,
      0,
      0.032,
      [
        [-0.186, 0.407, 0.34, 0.03, 0.42],
        [-0.073, 0.324, 0.306],
        [0.103, 0.338, 0.344],
        [0.18, 0.241, 0.279, 0.018],
        [0.204, 0.145, 0.202, 0.018],
      ],
      12,
    );
    slab(coal, 0, -0.002, -0.114, 0.292, 0.123, 0.108);
    slab(0xb7edd7, 0, -0.082, -0.12, 0.228, 0.117, 0.107, 0.11);
    for (const s of sides) {
      pipe(iron, 0.063 * s, 0.001, -0.159, 0.118, 0.048, Math.PI / 2);
      pipe(teal, 0.105 * s, -0.095, -0.156, 0.065, 0.057, Math.PI / 2);
    }
    for (const s of sides) {
      pipe(iron, 0.105 * s, -0.095, -0.183, 0.049, 0.013, axial);
      slab(0x1b695b, 0.036 * s, -0.091, -0.175, 0.014, 0.059, 0.012, 0.11);
    }
    slab(mint, 0, 0.086, -0.1, 0.307, 0.044, 0.097);
    pipe(iron, 0, 0.097, -0.151, 0.079, 0.034, Math.PI / 2);
  });
  const lenses = part(
    head,
    "surgeonLights",
    (_, oval, slab, pipe) => {
      for (const s of sides) {
        pipe(mint, 0.063 * s, 0.001, -0.183, 0.088, 0.012, axial);
        pipe(0x186b62, s * 0.063, 0.001, -0.192, 0.05, 0.008, axial);
        pipe(0xe6ffdf, s * 0.063 + 0.011, 0.009, -0.197, 0.026, 0.005, axial);
      }
      pipe(0xfff6d2, 0, 0.097, -0.173, 0.051, 0.012, Math.PI / 2);
    },
    lamps,
  );
  const vest = part(torso, "fieldVest", (_, oval, slab, pipe) => {
    slab(teal, 0, 0.268, -0.144, 0.481, 0.356, 0.139);
    for (const s of sides) {
      slab(
        teal,
        s * 0.273,
        0.427,
        -0.023,
        0.209,
        0.226,
        0.341,
        0,
        0,
        -s * 0.27,
      );
      slab(mint, s * 0.292, 0.391, -0.023, 0.212, 0.066, 0.35, 0, 0, -s * 0.27);
      // Canisters rise outside the hood, readable from down the firing lane.
      pipe(0x1b695b, s * 0.256, 0.399, 0.236, 0.137, 0.49);
      pipe(mint, s * 0.256, 0.612, 0.236, 0.141, 0.067);
      pipe(iron, s * 0.256, 0.674, 0.236, 0.083, 0.068);
    }
    for (const s of sides) {
      slab(
        0x21554d,
        s * 0.273,
        0.446,
        -0.201,
        0.124,
        0.133,
        0.023,
        0,
        0,
        -s * 0.27,
      );
      slab(
        mint,
        s * 0.273,
        0.446,
        -0.216,
        0.091,
        0.027,
        0.011,
        0,
        0,
        -s * 0.27,
      );
      slab(
        mint,
        s * 0.273,
        0.446,
        -0.216,
        0.027,
        0.095,
        0.011,
        0,
        0,
        -s * 0.27,
      );
      pipe(steel, s * 0.256, 0.24, 0.236, 0.15, 0.042);
      pipe(steel, s * 0.256, 0.49, 0.236, 0.15, 0.036);
      slab(mint, s * 0.256, 0.358, 0.304, 0.034, 0.17, 0.013);
    }
    slab(teal, 0, 0.212, 0.443, 0.313, 0.293, 0.058);
    slab(mint, 0, 0.212, 0.474, 0.213, 0.062, 0.013);
    slab(mint, 0, 0.212, 0.474, 0.062, 0.211, 0.013);
    slab(0x0c4e4c, 0, 0.233, -0.211, 0.254, 0.212, 0.068);
    slab(mint, 0, 0.233, -0.25, 0.16, 0.048, 0.012);
    slab(mint, 0, 0.233, -0.25, 0.048, 0.16, 0.012);
  });
  // The same hand IK that supports a rifle lifts the kit into view during aid.
  const caseMesh = part(
    support,
    "fieldCase",
    (_, oval, slab) => {
      slab(teal, 0, 0.084, -0.077, 0.228, 0.19, 0.121);
      slab(0x153432, 0, 0.084, -0.077, 0.239, 0.191, 0.041);
      slab(mint, 0, 0.084, -0.142, 0.143, 0.042, 0.014);
      slab(mint, 0, 0.084, -0.142, 0.042, 0.143, 0.014);
    },
    lamps,
  );
  return { parts: [hood, lenses, vest, caseMesh], caseMesh };
}
function heavyKit({ head, torso, arms }, boss) {
  const id = boss ? "warden" : "gunner";
  const paint = boss ? 0x4b6070 : ochre;
  const helm = part(
    head,
    id + "Mask",
    (loft, oval, slab, pipe) => {
      loft(
        coal,
        0,
        0,
        0,
        [
          [-0.164, 0.16, 0.161, -0.052],
          [-0.068, 0.282, 0.295],
          [0.076, 0.271, 0.292],
        ],
        10,
        0.62,
      );
      loft(
        paint,
        0,
        0,
        0.007,
        [
          [0.03, 0.364, 0.366, 0, 0.51],
          [0.065, 0.362, 0.377],
          [0.148, 0.315, 0.339],
          [0.199, 0.235, 0.254],
          [0.211, 0.13, 0.167],
        ],
        12,
        boss ? 0.49 : 1,
      );
      slab(coal, 0, 0, -0.14, 0.298, 0.106, 0.093);
      slab(iron, 0, -0.093, -0.135, 0.17, 0.109, 0.088, 0.21);
      for (let j = -2; j <= 2; j++)
        slab(steel, 0.026 * j, -0.096, -0.18, 0.011, 0.065, 0.011, 0.21);
      for (const s of sides) {
        slab(
          paint,
          0.127 * s,
          -0.061,
          -0.094,
          0.073,
          0.169,
          0.132,
          0,
          0,
          -s * 0.27,
        );
        if (boss) {
          // Crown fins frame the clear centre seam of the visor.
          if (s === 1)
            slab(0x972218, 0, 0.164, -0.071, 0.064, 0.129, 0.197, -0.19);
          slab(
            brass,
            s * 0.045,
            0.14,
            -0.141,
            0.033,
            0.095,
            0.056,
            0.11,
            0,
            -s * 0.48,
          );
          pipe(brass, s * 0.169, -0.021, -0.026, 0.079, 0.042, 0, axial);
          slab(
            0x922818,
            0.131 * s,
            0.133,
            0.004,
            0.049,
            0.233,
            0.229,
            0.27,
            0,
            -s * 0.22,
          );
          slab(
            brass,
            0.084 * s,
            0.069,
            -0.174,
            0.193,
            0.054,
            0.057,
            0,
            0,
            s * 0.183,
          );
        } else {
          pipe(iron, s * 0.152, -0.008, 0.021, 0.134, 0.06, 0, Math.PI / 2);
          slab(coal, 0.042 * s, 0.138, -0.016, 0.029, 0.158, 0.32, 0.128);
        }
      }
      if (!boss) {
        slab(ochre, 0, 0.049, -0.124, 0.367, 0.03, 0.207);
        for (const s of sides) {
          pipe(ochre, s * 0.188, -0.008, 0.021, 0.091, 0.017, 0, axial);
          slab(iron, s * 0.13, -0.069, -0.151, 0.048, 0.042, 0.023);
          pipe(brass, s * 0.13, -0.069, -0.164, 0.022, 0.009, axial);
        }
      }
    },
    gunmetal,
  );
  const lens = part(
    head,
    id + "Lens",
    (_, oval, slab) => {
      if (boss) {
        for (const s of sides) {
          slab(
            0xff4515,
            0.061 * s,
            0.005,
            -0.191,
            0.135,
            0.06,
            0.011,
            0,
            0,
            s * 0.19,
          );
          slab(
            0xffd359,
            0.061 * s,
            0.01,
            -0.198,
            0.108,
            0.018,
            0.009,
            0,
            0,
            s * 0.19,
          );
        }
      } else {
        for (let j = -2; j <= 2; j++)
          slab(
            j === 0 ? 0xfffddd : 0xffa423,
            0.046 * j,
            0.001,
            -0.189,
            0.036,
            0.049,
            0.017,
          );
      }
    },
    lamps,
  );
  const vest = part(torso, id + "Vest", (_, oval, slab, pipe) => {
    slab(iron, 0, 0.238, -0.144, 0.479, 0.389, 0.152);
    for (const s of sides) {
      const tilt = -s * 0.33;
      slab(coal, s * 0.306, 0.445, -0.026, 0.224, 0.23, 0.383, 0, 0, tilt);
      slab(paint, s * 0.303, 0.501, -0.026, 0.241, 0.162, 0.398, 0, 0, tilt);
      slab(
        boss ? brass : ochre,
        s * 0.33,
        0.414,
        -0.026,
        0.233,
        0.036,
        0.406,
        0,
        0,
        tilt,
      );
      if (boss) {
        slab(0x152635, s * 0.32, 0.5, -0.21, 0.214, 0.148, 0.049, 0, 0, tilt);
        slab(0x95271c, s * 0.327, 0.572, -0.021, 0.243, 0.13, 0.34, 0, 0, tilt);
        slab(
          coal,
          s * 0.11,
          0.262,
          -0.227,
          0.226,
          0.293,
          0.058,
          0,
          0,
          s * 0.25,
        );
        for (let j = 0; j < 3; j++)
          slab(
            paint,
            s * 0.11,
            0.356 - j * 0.093,
            -0.222,
            0.236,
            0.083,
            0.073,
            0,
            0,
            s * 0.25,
          );
      }
    }
    // Folded chest feed on the gunner, heat sinks on the Warden.
    for (const s of sides) {
      const tilt = -s * 0.33;
      if (boss) {
        for (let j = 0; j < 3; j++)
          slab(
            0x71352a,
            s * 0.32,
            0.544 - j * 0.044,
            -0.233,
            0.186,
            0.029,
            0.012,
            0,
            0,
            tilt,
          );
        for (const j of [-1, 1])
          pipe(
            brass,
            s * 0.318 + j * 0.09,
            0.483 + j * 0.027 * -s,
            -0.239,
            0.022,
            0.018,
            axial,
          );
        slab(0x681713, s * 0.221, 0.311, 0.312, 0.178, 0.592, 0.177);
        for (let j = 0; j < 5; j++)
          slab(iron, s * 0.221, 0.228 + 0.065 * j, 0.408, 0.157, 0.037, 0.041);
        slab(brass, s * 0.221, 0.565, 0.31, 0.183, 0.04, 0.191);
      } else {
        for (let j = -1; j <= 1; j++)
          slab(
            coal,
            s * (0.31 + j * 0.061),
            0.505 - j * 0.022,
            -0.226,
            0.028,
            0.121,
            0.019,
            0,
            0,
            -s * 0.75,
          );
        pipe(iron, s * 0.221, 0.296, 0.332, 0.139, 0.328);
        for (const j of [-1, 1])
          pipe(ochre, s * 0.221, 0.296 + j * 0.114, 0.332, 0.147, 0.049);
      }
    }
    if (!boss) {
      slab(leather, 0, 0.27, -0.227, 0.55, 0.113, 0.03, 0, 0, 0.66);
      for (let j = -6; j <= 6; j++)
        pipe(brass, j * 0.031, 0.27 + j * 0.024, -0.25, 0.032, 0.131, 0, 0.66);
    }
  });
  // Box, chain and barrel move with the receiver and share one draw.
  const heavy = part(
    arms,
    id + "BeltFed",
    (_, oval, slab, pipe) => {
      slab(iron, 0, 0.006, -0.383, 0.125, 0.144, 0.287);
      slab(web, 0.042, -0.139, -0.382, 0.196, 0.173, 0.163);
      slab(0xab7022, 0.042, -0.172, -0.382, 0.202, 0.026, 0.172);
      for (let j = 0; j < 10; j++) {
        const t = j * 0.345;
        pipe(
          brass,
          0.062 + 0.129 * Math.sin(t),
          -0.052 + 0.093 * Math.cos(t),
          -0.392,
          0.034,
          0.119,
          axial,
        );
      }
      pipe(iron, 0, 0, -0.774, 0.091, 0.408, axial);
      for (let j = 0; j < 5; j++)
        pipe(coal, 0, 0, -0.671 - 0.052 * j, 0.104, 0.022, axial);
      const accent = boss ? red : ochre;
      pipe(accent, 0, 0, -0.908, 0.103, 0.037, axial);
      pipe(accent, 0, 0, -0.933, 0.103, 0.012, axial);
      slab(accent, 0, 0.073, -0.333, 0.119, 0.022, 0.166);
      if (boss) {
        for (const s of sides)
          slab(0x7a261e, 0.047 * s, 0.019, -0.745, 0.039, 0.062, 0.262);
        slab(iron, 0, 0.076, -0.826, 0.034, 0.101, 0.058);
        slab(brass, 0, 0.121, -0.826, 0.039, 0.028, 0.061);
      }
      pipe(steel, 0, 0, -0.999, 0.103, 0.114, axial);
      pipe(coal, 0, 0, -1.06, 0.068, 0.012, axial);
    },
    gunmetal,
  );
  const parts = [helm, lens, vest, heavy];
  if (!boss) return { parts };
  const vents = part(
    torso,
    "wardenHeat",
    (_, oval, slab) => {
      for (const s of sides) {
        for (let j = 0; j < 3; j++) {
          slab(
            0xff4524,
            s * 0.32,
            0.544 - j * 0.044,
            -0.237,
            0.178,
            0.027,
            0.013,
            0,
            0,
            -s * 0.33,
          );
          slab(
            0xff7633,
            s * 0.089,
            0.315 - j * 0.093,
            -0.263,
            0.19,
            0.028,
            0.014,
            0,
            0,
            s * 0.25,
          );
        }
      }
    },
    lamps,
  );
  parts.push(vents);
  return { parts, vents, lens };
}
// The observer carries his transmitter above the shoulder so the silhouette
// stays recognisable over a high barricade. Paired lenses mark the eye line.
const bronze = 0x996237,
  signal = 0xffd442,
  peat = 0x40482f;
function spotterKit({ head, torso }) {
  const hood = part(head, "observer", (loft, oval, slab, pipe) => {
    loft(
      peat,
      0,
      0,
      0.017,
      [
        [-0.161, 0.16, 0.18, -0.035],
        [-0.079, 0.263, 0.271],
        [0.116, 0.278, 0.264],
        [0.163, 0.147, 0.174],
      ],
      12,
    );
    // Padded ear cups, a yellow watch cap and folding binoculars.
    loft(
      ochre,
      0,
      0,
      0.008,
      [
        [0.054, 0.288, 0.301],
        [0.142, 0.313, 0.328],
        [0.202, 0.21, 0.216, 0.048],
        [0.222, 0.094, 0.109, 0.069],
      ],
      12,
    );
    pipe(signal, 0, 0.088, 0.008, 0.338, 0.073);
    slab(iron, 0, 0.001, -0.128, 0.342, 0.067, 0.047);
    slab(iron, 0, -0.098, -0.108, 0.224, 0.079, 0.068);
    for (const s of sides) {
      pipe(coal, 0.147 * s, 0.001, 0.019, 0.158, 0.085, 0, axial);
      pipe(bronze, 0.191 * s, 0.001, 0.019, 0.123, 0.026, 0, axial);
      pipe(signal, 0.205 * s, 0.001, 0.019, 0.078, 0.008, 0, axial);
      pipe(coal, 0.073 * s, 0.002, -0.164, 0.139, 0.118, axial);
      pipe(ochre, 0.073 * s, 0.002, -0.211, 0.145, 0.054, axial);
      pipe(coal, 0.073 * s, 0.002, -0.238, 0.123, 0.02, axial);
      pipe(steel, 0.073 * s, 0.002, -0.153, 0.142, 0.018, axial);
    }
    slab(coal, 0, 0.062, -0.176, 0.113, 0.036, 0.095);
    for (let j = -2; j <= 2; j++)
      slab(steel, 0.027 * j, -0.099, -0.143, 0.011, 0.042, 0.012);
    // Headset boom
    slab(iron, 0.159, -0.082, -0.066, 0.019, 0.021, 0.218, -0.223);
    slab(iron, 0.107, -0.106, -0.169, 0.127, 0.021, 0.017);
    slab(coal, 0.066, -0.106, -0.169, 0.063, 0.045, 0.041);
  });
  const eyes = part(
    head,
    "observerEyes",
    (_, oval, slab, pipe) => {
      for (const s of sides) {
        pipe(signal, 0.073 * s, 0.002, -0.251, 0.097, 0.01, axial);
        pipe(0x62411c, 0.073 * s, 0.002, -0.257, 0.062, 0.005, axial);
        pipe(0xfff6cc, 0.073 * s + 0.016, 0.014, -0.26, 0.032, 0.004, axial);
      }
    },
    lamps,
  );
  const webbing = part(torso, "observerRig", (_, oval, slab, pipe) => {
    slab(peat, 0, 0.283, -0.147, 0.484, 0.343, 0.115);
    for (const s of sides) {
      slab(peat, s * 0.271, 0.415, 0, 0.201, 0.239, 0.341, 0, 0, -s * 0.32);
      slab(ochre, s * 0.267, 0.481, 0, 0.209, 0.101, 0.36, 0, 0, -s * 0.32);
      slab(signal, s * 0.296, 0.405, 0, 0.209, 0.027, 0.355, 0, 0, -s * 0.32);
      slab(
        leather,
        s * 0.149,
        0.289,
        -0.197,
        0.057,
        0.343,
        0.043,
        0,
        0,
        -s * 0.27,
      );
      slab(brass, s * 0.18, 0.394, -0.22, 0.065, 0.043, 0.029, 0, 0, -s * 0.27);
      const base = s === 1 ? 0.899 : 0.674;
      pipe(iron, s * 0.24, 0.391, 0.301, 0.089, 0.203);
      pipe(
        coal,
        s * 0.24,
        0.5 + (base - 0.5) * 0.5,
        0.301,
        0.023,
        base - 0.457,
      );
      pipe(ochre, s * 0.24, base, 0.301, 0.044, 0.094);
      pipe(coal, s * 0.24, base + 0.066, 0.301, 0.033, 0.046);
    }
    // A pocket signal meter with an inset dial and ridged speaker grille.
    slab(iron, 0, 0.288, -0.219, 0.191, 0.191, 0.059);
    slab(signal, 0, 0.327, -0.248, 0.148, 0.059, 0.012);
    slab(coal, 0.016, 0.327, -0.257, 0.009, 0.059, 0.007, 0, 0, -0.43);
    for (let j = 0; j < 3; j++)
      slab(steel, 0, 0.226 + 0.024 * j, -0.249, 0.134, 0.01, 0.012);
    slab(peat, 0, 0.243, 0.442, 0.357, 0.415, 0.118);
    slab(iron, 0, 0.326, 0.501, 0.307, 0.158, 0.024);
    slab(signal, 0.043, 0.34, 0.517, 0.16, 0.072, 0.012);
    pipe(steel, -0.084, 0.33, 0.527, 0.067, 0.038, axial);
    for (let j = 0; j < 4; j++)
      slab(coal, 0, 0.1 + j * 0.033, 0.506, 0.219, 0.016, 0.012);
    slab(signal, 0, 0.447, 0.446, 0.362, 0.038, 0.124);
  });
  return { parts: [hood, eyes, webbing] };
}

const blue = 0x2475a0,
  ivory = 0xdddabe,
  ice = 0x8ff2ff;
function bulwarkKit({ head, torso }) {
  const helm = part(
    head,
    "bulwarkHelm",
    (loft, oval, slab, pipe) => {
      loft(
        blue,
        0,
        0,
        0,
        [
          [-0.146, 0.22, 0.23, 0],
          [-0.065, 0.302, 0.302, 0.019],
          [0.064, 0.33, 0.34],
          [0.121, 0.325, 0.313],
          [0.173, 0.227, 0.197],
          [0.186, 0.129, 0.137],
        ],
        12,
        0.61,
      );
      slab(iron, 0, -0.014, -0.149, 0.347, 0.167, 0.111);
      slab(0x184057, 0, -0.018, -0.195, 0.308, 0.108, 0.026);
      slab(blue, 0, -0.097, -0.136, 0.186, 0.094, 0.122, 0.27);
      slab(ivory, 0, 0.085, -0.109, 0.364, 0.051, 0.231, 0.027);
      slab(ivory, 0, 0.142, 0, 0.059, 0.101, 0.333);
      for (let j = -2; j <= 2; j++)
        slab(coal, j * 0.026, -0.107, -0.195, 0.013, 0.055, 0.024, 0.27);
      for (const s of sides) {
        pipe(iron, s * 0.156, 0.012, 0, 0.17, 0.068, 0, axial);
        pipe(ivory, s * 0.19, 0.012, 0, 0.094, 0.015, 0, axial);
        slab(blue, s * 0.138, -0.079, -0.111, 0.056, 0.114, 0.147);
      }
    },
    gunmetal,
  );
  const visor = part(
    head,
    "bulwarkVisor",
    (_, oval, slab) => {
      slab(ice, 0, 0.001, -0.211, 0.262, 0.039, 0.013);
      slab(0x3084bf, 0, -0.035, -0.211, 0.158, 0.013, 0.011);
    },
    lamps,
  );
  const vest = part(torso, "bulwarkVest", (_, oval, slab, pipe) => {
    slab(blue, 0, 0.255, -0.14, 0.449, 0.349, 0.162);
    for (let j = 0; j < 4; j++)
      slab(iron, 0, 0.141 + 0.071 * j, -0.226, 0.367, 0.063, 0.047);
    slab(blue, 0, 0.258, 0.431, 0.343, 0.374, 0.067);
    slab(ivory, 0, 0.327, 0.467, 0.317, 0.08, 0.013);
    for (const s of sides) {
      const tilt = -s * 0.27;
      slab(blue, s * 0.302, 0.429, -0.013, 0.224, 0.234, 0.406, 0, 0, tilt);
      slab(ivory, s * 0.292, 0.484, -0.013, 0.236, 0.096, 0.422, 0, 0, tilt);
      slab(iron, s * 0.331, 0.344, -0.013, 0.227, 0.045, 0.413, 0, 0, tilt);
      pipe(steel, s * 0.294, 0.484, -0.227, 0.063, 0.014, axial);
    }
  });
  // Hinged to the left gauntlet. The top edge sits below the visor when
  // braced. The face turns outward when the shooter lines up a shot.
  const shield = part(
    torso,
    "bulwarkShield",
    (_, oval, slab, pipe) => {
      slab(iron, 0, 0, 0, 0.65, 0.649, 0.094);
      slab(blue, 0, 0, -0.047, 0.559, 0.614, 0.049);
      slab(coal, 0, 0.219, -0.063, 0.473, 0.103, 0.046);
      slab(0x457f9a, 0, 0.219, -0.085, 0.369, 0.054, 0.015);
      slab(ice, 0, 0.233, -0.094, 0.352, 0.009, 0.005);
      slab(iron, 0, 0.059, 0.09, 0.06, 0.233, 0.103);
      for (const s of sides) {
        slab(
          ivory,
          s * 0.125,
          -0.048,
          -0.079,
          0.294,
          0.081,
          0.019,
          0,
          0,
          -s * 0.461,
        );
        slab(
          ice,
          s * 0.125,
          -0.134,
          -0.079,
          0.281,
          0.024,
          0.019,
          0,
          0,
          -s * 0.461,
        );
        slab(coal, s * 0.276, 0, -0.039, 0.07, 0.547, 0.079);
        for (const edge of sides)
          pipe(steel, s * 0.276, edge * 0.214, -0.079, 0.029, 0.012, axial);
      }
      for (let j = -3; j <= 3; j++)
        slab(iron, 0.061 * j, -0.265, -0.065, 0.038, 0.091, 0.033);
    },
    gunmetal,
  );
  return { parts: [helm, visor, vest, shield], shield };
}

// Place the left palm on the rear strap, then solve the wrist and elbow
// against that contact in the same space as the weapon grip.
function braceShield(a, duck, display = false) {
  const mesh = a.kit.active.shield;
  const up = display || a.shieldRaised !== false;
  if (up) {
    mesh.position.set(-0.121, 0.227, -0.482);
    mesh.rotation.set(-0.067, 0.116, 0);
  } else {
    mesh.position.set(-0.426, 0.034, -0.23);
    mesh.rotation.set(0.04, 1.07, 0.048);
  }
  if (duck) {
    // Counter-rotate the shield as the carrier bends at the hips.
    const fold = fade(duck, 0, 0.72);
    inverse.copy(a.torso.quaternion).invert();
    mesh.position.lerp(
      P.set(-0.083, 0.079, -0.669).applyQuaternion(inverse),
      fold,
    );
    mesh.quaternion.slerp(inverse, fold);
  }
}

// The basic raider fights in a patched respirator with a single red filter.
function scavengerKit({ head, torso }) {
  const mask = part(head, "scavengerMask", (loft, oval, slab, pipe) => {
    pipe(0xa32d21, 0, 0.067, 0.018, 0.377, 0.069);
    slab(0xe8905e, 0, 0.067, -0.167, 0.071, 0.042, 0.019);
    slab(iron, 0, 0.067, -0.177, 0.043, 0.019, 0.011);
    for (const s of sides) {
      pipe(iron, s * 0.105, -0.073, -0.137, 0.102, 0.068, axial);
      pipe(
        s === 1 ? red : steel,
        s * 0.105,
        -0.073,
        -0.169,
        0.098,
        0.047,
        axial,
      );
      pipe(coal, s * 0.105, -0.073, -0.195, 0.063, 0.008, axial);
      for (let j = -1; j <= 1; j++)
        slab(steel, s * 0.105 + 0.016 * j, -0.073, -0.2, 0.007, 0.037, 0.008);
    }
    for (let j = -1; j <= 1; j++)
      slab(steel, 0, -0.086 + j * 0.017, -0.174, 0.065, 0.007, 0.012);
  });
  const lens = part(
    head,
    "scavengerLens",
    (_, oval, slab) => {
      slab(0xff512c, 0, 0.006, -0.182, 0.171, 0.02, 0.008);
      slab(0xffd799, 0.051, 0.006, -0.188, 0.022, 0.021, 0.008);
    },
    lamps,
  );
  const vest = part(torso, "scavengerVest", (_, oval, slab, pipe) => {
    slab(0x84251f, -0.252, 0.434, 0, 0.227, 0.181, 0.383, 0, 0, 0.26);
    slab(steel, -0.274, 0.417, 0, 0.253, 0.061, 0.401, 0, 0, 0.26);
    for (let j = -1; j <= 1; j++)
      pipe(
        coal,
        -0.274 + j * 0.061,
        0.417 + j * 0.016,
        -0.199,
        0.023,
        0.02,
        axial,
      );
    slab(leather, 0, 0.268, -0.184, 0.098, 0.513, 0.042, 0, 0, 0.733);
    for (let j = -2; j <= 2; j++)
      slab(
        j === 1 ? tan : iron,
        0.049 * j,
        0.264 - 0.054 * j,
        -0.21,
        0.109,
        0.063,
        0.044,
        0,
        0,
        0.733,
      );
    slab(0x9d302c, -0.128, 0.109, 0.441, 0.079, 0.173, 0.05);
    slab(tan, -0.128, 0.106, 0.461, 0.048, 0.048, 0.012, 0, 0, 0.785);
  });
  return { parts: [mask, lens, vest], base: true };
}
// Match the leg silhouette to the weight and trim of the issued kit.
const gaiters = {
  Raider: [1, 0xe26448, 0x7f3026],
  Rifle: [1, 0xc18456, 0x74372a],
  Medic: [1, mint, teal],
  Spotter: [1, signal, peat],
  Captain: [2, brass, 0xb7301f],
  Warden: [2, red, 0x4b6070],
  Gunner: [2, ochre, 0x444443],
  Bulwark: [2, ivory, blue],
};
function equip(a) {
  const k = a.kit;
  if (k.role === a.role && k.faction === a.faction) return;
  if (k.active) for (const m of k.active.parts) m.visible = false;
  const heavy = a.role === "Gunner" || a.role === "Warden";
  if (a.role === "Raider") k.sets.Raider ??= scavengerKit(a);
  if (heavy) k.sets[a.role] ??= heavyKit(a, a.role === "Warden");
  if (a.role === "Medic") k.sets.Medic ??= medicKit(a);
  if (a.role === "Spotter") k.sets.Spotter ??= spotterKit(a);
  if (a.role === "Bulwark") k.sets.Bulwark ??= bulwarkKit(a);
  if (factions.known(a.role))
    k.sets[a.role] ??= factions.build(a, part, gunmetal, lamps);
  k.active = k.sets[a.role];
  k.role = a.role;
  if (k.active) for (const m of k.active.parts) m.visible = true;
  k.baseMask.visible = !k.active || !!k.active.base;

  factions.uniform(a, part);
  a.jacket.visible = !k.active?.pattern;
  a.receiver.visible = !k.active?.customGun;
  const pattern = k.active?.pattern ?? gaiters[a.role];
  if (pattern) {
    const geometry = shape("gaiters" + a.role, shinBody(3, ...pattern));
    for (const leg of a.legs) leg.shin.geometry = geometry;
  }
  a.magazine.visible = !(heavy || k.active?.boss || k.active?.customGun);
  a.muzzle.position.z =
    k.active?.muzzle ?? (heavy ? -1.066 : a.role === "Rifle" ? -1.098 : -0.86);
}

// Mesh family 3 belongs to raiders. Keep the original actor entry point
// for their variants, while survivor IDs match the roster.
export function survivor(kind, x = 0, z = 0) {
  if (kind >= 12) {
    // Hire the commander at the standard survivor scale. Keep the simulation
    // role empty so friendly actors never inherit enemy targeting or AI.
    const a = buildActor(kind + 1, x, z, 3, true);
    a.kind = kind;
    a.max = a.hp = [137, 146, 172, 121, 105, 159][kind - 12];
    a.enemy = false;
    a.commander = factions.join(a, part, gunmetal, lamps);
    if (kind === 15)
      Object.assign(
        a,
        recruits.attach(9, a.head, a.torso, a.arms, part, lamps),
      );
    dress(a);
    return a;
  }
  return kind < 3 ? actor(kind, x, z) : buildActor(kind + 1, x, z, kind + 1);
}
export function actor(index, x, z) {
  return buildActor(index, x, z, Math.min(3, index));
}
function buildActor(index, x, z, i, hired = false) {
  let enemy = i === 3,
    med = i === 1,
    max = [160, 105, 120, 70, 148, 108, 118, 119, 102, 118, 128, 125, 194][i],
    g = new T.Group();
  g.position.set(x, 0, z);
  let balance = node(g),
    pelvis = node(balance),
    torso = node(pelvis),
    head = face(i, torso),
    arms = node(torso),
    coat = [
      0x327681,
      0xf4a620,
      0x59713f,
      0x3f424c,
      0xd84b16,
      0x35b7c9,
      0x252144,
      ...recruits.coats,
    ][i],
    trim = [
      0x194353,
      0xb25310,
      0x303f2c,
      0x27232a,
      0x522616,
      0x165473,
      0x13152a,
      ...recruits.trims,
    ][i],
    bag = [0x527077, 0x82442a, 0x987247, iron, iron, iron, iron][i],
    scarf = [0xbc5425, 0x6b3327, 0x3e5c61, red, 0xf28227, 0xe9f5ee, 0x9a4feb][
      i
    ],
    pants = i >= 7 ? recruits.trims[i - 7] : i === 1 ? 0x444045 : 0x293439;
  let width = [
    1.08, 0.93, 1, 1.04, 1.15, 0.95, 0.94, 1.01, 1.04, 0.94, 1.09, 0.96, 1.18,
  ][i];
  const jacket = part(torso, "coat" + i, (loft, oval, slab, pipe) => {
    loft(
      coat,
      0,
      0,
      0,
      [
        [-0.127, 0.51, 0.372, 0, 0.5],
        [-0.109, 0.523, 0.372],
        [-0.055, 0.488, 0.351],
        [0.04, 0.436, 0.315, 0, 0.6],
        [0.105, 0.456, 0.326],
        [0.133, 0.445, 0.318, 0, 0.8],
        [0.298, 0.528, 0.359],
        [0.403, 0.573, 0.311],
        [0.482, 0.43, 0.271, 0, 0.84],
        [0.535, 0.289, 0.24, 0, 0.53],
      ],
      12,
      0.84,
    );
    pipe(trim, 0, 0.546, 0, 0.195, 0.204);
    if (i >= 7) return recruits.body(i, loft, oval, slab, pipe);
    slab(iron, 0, 0.211, -0.172, 0.024, 0.505, 0.023);
    for (let s of sides) {
      slab(
        leather,
        s * 0.167,
        0.306,
        -0.132,
        0.056,
        0.38,
        0.06,
        0.17,
        0,
        -0.21 * s,
      );
      slab(stitch, s * 0.142, 0.235, -0.169, 0.065, 0.037, 0.035);
      slab(
        trim,
        s * 0.193,
        0.152,
        -0.098,
        0.099,
        0.162,
        0.11,
        0.12,
        -0.66 * s,
        -0.14 * s,
      );
      slab(
        coat,
        s * 0.199,
        0.198,
        -0.109,
        0.104,
        0.044,
        0.115,
        0.07,
        -0.66 * s,
      );
    }
    loft(
      web,
      0,
      0,
      0,
      [
        [0.005, 0.474, 0.353],
        [0.09, 0.475, 0.349],
      ],
      12,
      0.78,
    );
    slab(steel, 0, 0.049, -0.174, 0.087, 0.053, 0.021);
    for (let s of sides)
      slab(
        leather,
        s * 0.211,
        0.017,
        0.103,
        0.12,
        0.132,
        0.131,
        0.04,
        0,
        s * 0.19,
      );
    for (let k = 0; k < 3; k++)
      oval(
        k === 1 ? trim : scarf,
        0,
        0.478 + k * 0.038,
        -0.023,
        0.426 - k * 0.035,
        0.123,
        0.396,
        0.115,
        0,
        k % 2 ? 0.146 : -0.14,
      );
    if (i > 3) return fieldKit(i, slab, pipe);
    // Folded rain hood, framed pack and strapped bedroll
    oval(trim, 0, 0.439, 0.126, 0.444, 0.205, 0.268, 0.5);
    oval(coat, 0, 0.466, 0.111, 0.422, 0.164, 0.245, 0.5);
    slab(web, 0, 0.207, 0.216, 0.355, 0.498, 0.118);
    slab(bag, 0, 0.205, 0.268, 0.377, 0.471, 0.194);
    slab(leather, 0, 0.032, 0.306, 0.385, 0.138, 0.169);
    slab(bag, 0, 0.188, 0.369, 0.301, 0.212, 0.091);
    slab(trim, 0, 0.276, 0.386, 0.314, 0.062, 0.083);
    slab(bag, 0, 0.384, 0.356, 0.399, 0.116, 0.098);
    for (let s of sides) {
      slab(web, s * 0.128, 0.217, 0.409, 0.033, 0.46, 0.036);
      slab(stitch, s * 0.128, 0.321, 0.43, 0.048, 0.041, 0.012);
      slab(web, s * 0.128, 0.32, 0.439, 0.03, 0.021, 0.011);
      slab(bag, s * 0.193, 0.166, 0.266, 0.096, 0.232, 0.147);
      slab(trim, s * 0.194, 0.26, 0.263, 0.101, 0.077, 0.152);
      pipe(steel, s * 0.193, 0.295, 0.267, 0.066, 0.034);
    }
    if (!enemy) {
      // Equipment identifies the squad at shoulder-camera distance.
      for (let s of sides) {
        slab(tan, s * 0.127, 0.064, 0.429, 0.041, 0.052, 0.013);
        pipe(steel, s * 0.127, 0.066, 0.438, 0.013, 0.007, Math.PI / 2);
      }
      if (i === 0) {
        // Compact radio with marker stripe.
        slab(iron, -0.205, 0.31, 0.307, 0.092, 0.176, 0.084);
        pipe(iron, -0.226, 0.484, 0.307, 0.012, 0.204);
        slab(0xdba146, -0.206, 0.343, 0.352, 0.065, 0.018, 0.011);
        for (let k = 0; k < 3; k++)
          slab(coal, -0.206, 0.314 - 0.017 * k, 0.351, 0.052, 0.009, 0.009);
      }
      if (i === 2) {
        pipe(steel, 0.209, 0.186, 0.372, 0.099, 0.186);
        pipe(web, 0.209, 0.185, 0.372, 0.102, 0.043);
        pipe(iron, 0.209, 0.299, 0.372, 0.058, 0.039);
      }
    }
    if (med) {
      slab(0x25735b, 0, 0.181, 0.423, 0.153, 0.139, 0.012);
      slab(0xfff6ce, 0, 0.182, 0.433, 0.031, 0.103, 0.01);
      slab(0xfff6ce, 0, 0.182, 0.433, 0.102, 0.031, 0.011);
    } else if (!enemy) {
      let roll = i === 2 ? 0xcb6128 : 0x928569;
      pipe(roll, 0, 0.454, 0.313, 0.144, 0.467, 0, Math.PI / 2);
      for (let s of sides) {
        pipe(leather, s * 0.147, 0.454, 0.313, 0.154, 0.036, 0, Math.PI / 2);
        pipe(web, s * 0.232, 0.454, 0.313, 0.101, 0.01, 0, Math.PI / 2);
        pipe(roll, s * 0.237, 0.454, 0.313, 0.058, 0.013, 0, Math.PI / 2);
      }
      for (let k = 0; k < 3; k++)
        slab(stitch, 0, 0.131 + 0.043 * k, 0.419, 0.136, 0.012, 0.012);
    }
  });
  part(pelvis, "hips" + i, (_, oval) =>
    oval(pants, 0, -0.025, 0, 0.44, 0.255, 0.342),
  );
  head.position.set(0, 0.728, -0.033);
  // The trigger hand follows the receiver. The other hand leaves the
  // handguard to swap magazines. Both elbows solve toward their actual grips.
  const muzzle = node(arms, 0, 0, barrelEnd(i, 0, 0));
  const receiver = part(arms, "rifle" + i, gunBody(i, 0, 0, 0), gunmetal);
  const support = part(arms, "supportGlove", (_, oval, slab) => {
    oval(web, 0, 0, 0, 0.126, 0.115, 0.137);
    for (let j = 0; j < 4; j++)
      oval(iron, 0.044, 0.023, 0.045 - j * 0.029, 0.053, 0.079, 0.027);
    slab(0x606358, -0.049, 0.006, 0, 0.02, 0.064, 0.084);
    slab(tan, -0.064, 0.006, 0.013, 0.01, 0.037, 0.04);
    oval(web, -0.028, 0.044, -0.021, 0.057, 0.07, 0.088, -0.44);
  });
  const magazine = part(
    arms,
    "magazine" + i,
    magazineBody(i, 0, 0, 0),
    gunmetal,
  );
  let legs = [],
    sleeves = [];
  for (let s of sides) {
    const upper = part(torso, "sleeve" + i, (loft, oval, slab, pipe) => {
      loft(coat, 0, 0, 0, [
        [-0.37, 0.119, 0.129],
        [-0.31, 0.151, 0.166, 0, 0.6],
        [-0.277, 0.176, 0.181],
        [-0.224, 0.159, 0.167, 0, 0.74],
        [-0.204, 0.177, 0.173],
        [-0.07, 0.184, 0.192],
        [0.019, 0.178, 0.175],
        [0.084, 0.09, 0.082],
      ]);
      if (i >= 7) return recruits.arm(i, false, slab, pipe);
      pipe(enemy ? red : trim, 0, -0.093, 0, 0.199, 0.092);
      pipe(
        enemy ? 0xff552d : i > 3 ? piping[i] : stitch,
        0,
        -0.12,
        0,
        0.202,
        0.016,
      );
    });
    const lower = part(torso, "cuff" + i, (loft, oval, slab, pipe) => {
      loft(coat, 0, 0, 0, [
        [-0.303, 0.106, 0.111],
        [-0.257, 0.146, 0.147],
        [-0.193, 0.131, 0.132, 0, 0.65],
        [-0.154, 0.166, 0.152],
        [-0.114, 0.143, 0.131, 0, 0.71],
        [-0.069, 0.153, 0.166],
        [0.04, 0.107, 0.134],
      ]);
      if (i >= 7) return recruits.arm(i, true, slab, pipe);
      pipe(web, 0, -0.268, 0, 0.137, 0.071);
      pipe(trim, 0, -0.22, 0, 0.148, 0.026);
      if (i === 6)
        for (let k = 0; k < 3; k++)
          pipe(
            k === 1 ? 0xb57be9 : 0x633b9f,
            0,
            -0.197 + 0.034 * k,
            0,
            0.173,
            0.021,
            -0.16,
          );
    });
    sleeves.push({ s, upper, lower });
    let thigh = part(balance, "thigh" + i, (loft, oval, slab, pipe) => {
      loft(pants, 0, 0, 0, [
        [-0.46, 0.145, 0.157],
        [-0.386, 0.156, 0.163],
        [-0.29, 0.193, 0.196],
        [-0.072, 0.225, 0.251],
        [0.038, 0.189, 0.184],
      ]);
      if (i === 10) return;
      if (i === 11 || i === 12)
        return recruits.robotLeg(i, false, 0, slab, pipe);
      slab(web, 0, -0.221, 0.101, 0.121, 0.148, 0.051);
      pipe(coal, 0, -0.282, 0, 0.198, 0.026);
      if (i === 4) {
        slab(leather, 0, -0.212, 0.102, 0.163, 0.127, 0.055);
        slab(tan, 0, -0.177, 0.128, 0.158, 0.067, 0.032);
        slab(brass, 0, -0.19, 0.151, 0.035, 0.024, 0.012);
      } else if (i === 5) {
        pipe(binding[i], 0, -0.255, 0, 0.206, 0.073);
        pipe(piping[i], 0, -0.271, 0, 0.21, 0.015);
      } else if (i === 6) {
        for (const y of [-0.218, -0.276])
          pipe(y < -0.26 ? 0x614591 : ink, 0, y, 0, 0.209, 0.037, 0.21);
      }
    });
    let shin = part(balance, "shin" + i, shinBody(i));
    let foot = part(
      balance,
      i >= 11 ? "boot" + i : "boot",
      (loft, oval, slab, pipe) => {
        if (i >= 11) return recruits.robotFoot(i, slab, pipe);
        slab(0x201f21, 0, -0.075, -0.051, 0.158, 0.048, 0.293);
        slab(leather, 0, -0.031, -0.048, 0.148, 0.095, 0.285);
        pipe(web, 0, 0.028, 0, 0.158, 0.108);
        for (let j = 0; j < 3; j++)
          slab(
            tan,
            0,
            0.055 - j * 0.015,
            -0.081 - j * 0.015,
            0.103,
            0.016,
            0.016,
          );
      },
    );
    legs.push({ s, thigh, shin, foot });
  }
  return {
    i: index,
    kind: enemy ? null : i > 3 ? i - 1 : i,
    ...(i === 6 ? makeSword(torso) : {}),
    ...(i >= 7 ? recruits.attach(i, head, torso, arms, part, lamps) : {}),
    kit: enemy && !hired ? raiderKit(head, torso, arms) : null,
    g,
    balance,
    support,
    receiver,
    jacket,
    magazine,
    torso,
    head,
    arms,
    legs,
    pelvis,
    sleeves,
    muzzle,
    flash: muzzle,
    home: x,
    start: z,
    hp: max,
    max,
    p: g.position,
    enemy,
    cd: 0,
    skill: 0,
    recoil: 0,
    hit: 0,
    phase: 0,
    previousX: x,
    previousZ: z,
    width,
  };
}

const direction = V(),
  elbow = V(),
  axis = V(),
  A = V(),
  B = V(),
  P = V();
function bone(mesh, from, to, len) {
  axis.subVectors(to, from);
  mesh.position.copy(from);
  mesh.scale.y = axis.length() / len;
  mesh.quaternion.setFromUnitVectors(down, axis.normalize());
}
// Two-link IK with a projected bend pole and a bounded extension at full reach.
function chain(upper, lower, start, end, pole, length) {
  direction.subVectors(end, start);
  const distance = direction.length();
  direction.normalize();
  pole.addScaledVector(direction, -pole.dot(direction)).normalize();
  elbow
    .lerpVectors(start, end, 0.5)
    .addScaledVector(
      pole,
      Math.sqrt(Math.max(0.0004, length * length - distance * distance * 0.25)),
    );
  bone(upper, start, elbow, length);
  bone(lower, elbow, end, length);
}
const { smoothstep: fade, lerp: blend, clamp } = T.MathUtils;
const inverse = new T.Quaternion();
const belt = V();

// During the compact roll only, keep the supporting boot, shoulder or pack
// tangent to the road. The gameplay transform and its heading never rotate.
function rollBody(a, phase, tuck) {
  const pivot = a.balance;
  pivot.position.set(0, 0, 0);
  pivot.quaternion.identity();
  if (!tuck || a.reduced) return;
  const dir = a.rollDir < 0 ? -1 : 1;
  const turn = fade(phase, 0.035, 0.965);
  axis.set(0, 0, 1).applyQuaternion(inverse.copy(a.g.quaternion).invert());
  pivot.quaternion.setFromAxisAngle(axis, -dir * turn * Math.PI * 2);
  pivot.position
    .set(0, -0.42, 0.06)
    .applyQuaternion(pivot.quaternion)
    .add(P.set(0, 0.42, -0.06));
  pivot.updateWorldMatrix(true, true);
  let floor = Infinity;
  pivot.traverseVisible((child) => {
    if (!child.isMesh) return;
    const data = child.geometry.attributes.position.array,
      e = child.matrixWorld.elements;
    for (let j = 0; j < data.length; j += 3) {
      const y =
        e[1] * data[j] + e[5] * data[j + 1] + e[9] * data[j + 2] + e[13];
      if (y < floor) floor = y;
    }
  });
  pivot.position.y += (a.g.position.y - floor) / a.g.scale.y;
}

export function solveGrip(a, phase = 0, reload = 0) {
  const { magazine, support, arms } = a;
  const grab = fade(phase, 0.04, 0.225) * (1 - fade(phase, 0.7, 0.88)) * reload;
  const swap =
    fade(phase, 0.23, 0.44) * (1 - fade(phase, 0.482, 0.692)) * reload;
  const pat = fade(phase, 0.7, 0.79) * (1 - fade(phase, 0.79, 0.91)) * reload;
  magazine.position.set(
    -0.162 * swap,
    -0.05 - 0.237 * swap,
    -0.382 + 0.09 * swap,
  );
  magazine.rotation.x = (a.i === 1 ? -0.06 : 0.14) + 0.42 * swap;
  magazine.rotation.z = -0.24 * swap;
  support.position.set(
    -0.014,
    -0.053,
    a.drum ? -0.558 : a.i === 1 ? -0.484 : -0.513,
  );
  belt
    .set(a.drum ? -0.078 : -0.03, a.drum ? -0.123 : -0.073, 0)
    .applyQuaternion(magazine.quaternion)
    .add(magazine.position);
  support.position.lerp(belt, grab);
  support.position.y += 0.118 * pat;
  support.position.z += 0.125 * pat;
  support.rotation.set(-0.57 * grab, 0, 0.67 * grab);
  if (a.role === "Medic" && a.aid) {
    const raised = a.reduced ? 1 : fade(a.aid.duration - a.aid.left, 0, 0.26);
    support.position.lerp(P.set(-0.52, 0.258, -0.38), raised);
    support.rotation.set(0.175 * raised, -0.15 * raised, 0.125 * raised);
    // Turn the first-aid symbol toward the firing line even when the medic
    // faces a casualty directly to the left or right.
    const pack = a.kit.active.caseMesh;
    pack.rotation.y = Math.sin(a.g.rotation.y) * 1.14;
    pack.scale.setScalar(raised);
  }
  if (a.kit?.active?.shield) {
    const shield = a.kit.active.shield;
    support.position
      .set(0, 0.04, 0.107)
      .applyQuaternion(shield.quaternion)
      .add(shield.position)
      .sub(arms.position)
      .applyQuaternion(inverse.copy(arms.quaternion).invert());
  }
  // Receiver follows the right shoulder. Solve both elbows after updating
  // the support hand so it stays on the magazine all the way to the belt.
  if (a.drawHand) recruits.drawWeapon(a, reload);
  // A gesture may free the support glove while the trigger hand keeps the gun.
  if (a.freeHand)
    support.position
      .copy(a.freeHand)
      .sub(arms.position)
      .applyQuaternion(inverse.copy(arms.quaternion).invert());
  const shoulder = a.i === 12 ? 0.305 : 0.237;
  if (!a.enemy && !a.freeHand) {
    // A long fore-end or a high staff can take the support wrist past
    // full extension. Bring the whole weapon within reach, preserving the
    // sight direction, both grips and the nock-to-string contact.
    A.set(-shoulder, 0.397, 0);
    B.copy(support.position)
      .add(belt.set(-0.031, -0.018, 0.026))
      .applyQuaternion(arms.quaternion)
      .add(arms.position)
      .sub(A);
    const span = B.length();
    if (span > 0.686) arms.position.addScaledVector(B, 0.686 / span - 1);
  }
  for (const { s, upper, lower } of a.sleeves) {
    A.set(s * shoulder, 0.397, 0);
    if (s === 1 && a.drawHand) B.copy(a.drawHand.position);
    else if (s === 1) B.set(0.026, -0.093, -0.252);
    else B.copy(support.position).add(belt.set(-0.031, -0.018, 0.026));
    B.applyQuaternion(arms.quaternion).add(arms.position);
    if (s === -1 && a.freeHand && B.distanceToSquared(A) > 0.686 ** 2) {
      B.sub(A).setLength(0.686).add(A);
      support.position
        .copy(B)
        .sub(arms.position)
        .applyQuaternion(inverse.copy(arms.quaternion).invert())
        .sub(belt);
    }
    chain(
      upper,
      lower,
      A,
      B,
      P.set(s * 0.46, a.strings && s === 1 ? -0.426 : -1, 0.48),
      0.345,
    );
  }
}

// Keep both boots planted when a gesture changes the balance of a pose.
export function solveLegs(a, duck = 0) {
  for (const { s, thigh, shin, foot } of a.legs) {
    A.set(s * 0.113, 0, 0).add(a.pelvis.position);
    chain(
      thigh,
      shin,
      A,
      foot.position,
      P.set(s * (0.28 + 0.57 * duck), (s === 1 ? -0.395 : 0.45) * duck, -1),
      0.435,
    );
  }
}

// A single raised-and-released beat. Derive every transient from a battle
// clock so rendering a shot twice (muzzle lookup and draw) never adds force.
function beat(t, start, peak, end) {
  return fade(t, start, peak) * (1 - fade(t, peak, end));
}

export function pose(a, time, dt, move, duck, aim) {
  let { i, head, torso, pelvis, arms, legs, width } = a;
  a.freeHand = null;
  a.bowDraw = a.bowFollow = null;
  a.bowLoose = false;
  if (a.sword) {
    a.arms.visible = a.hilt.visible = true;
    a.sword.visible = a.fist.visible = false;
  }
  const givingAid = a.role === "Medic" && !!a.aid;
  if (a.role === "Welder" && a.aid)
    aim = a.reduced ? 1 : fade(a.aid.duration - a.aid.left, 0, 0.24);
  if (a.commander) {
    width *= a.commander.width;
    a.commander.animate(a.reduced ? 0 : time, !!a.enraged, aim);
  }
  const enraged = a.role === "Warden" && !!a.enraged;
  if (a.kit) {
    equip(a);
    const kit = a.kit.active;
    if (kit?.animate) {
      width *= kit.width;
      kit.animate(a.reduced ? 0 : time, !!a.enraged, aim);
    }
    if (kit?.caseMesh) kit.caseMesh.visible = givingAid;
    if (kit?.vents) {
      kit.vents.visible = enraged;
      kit.lens.scale.y = enraged ? 1.55 : 1;
    }
    if (a.kit.armor.visible || a.role === "Gunner") width *= 1.13;
    if (a.role === "Bulwark") width *= 1.075;
    if (a.role === "Warden") width *= 1.21;
  }
  const r = a.rollPhase ?? 0,
    evade = fade(r, 0, 0.195) * (1 - fade(r, 0.805, 1)),
    tuck = a.reduced ? 0 : evade;
  const load = a.reloadPhase ?? 0;
  const reload =
    fade(load, 0, 0.18) *
    (1 - fade(load, 0.83, 1)) *
    (1 - evade) *
    (1 - (a.castWeight || 0));
  const motion = a.reduced ? 0.33 : 1;
  const reach = beat(load, 0.21, 0.465, 0.68) * reload * motion;
  const brace = beat(load, 0.58, 0.69, 0.8) * reload * motion;
  const rack = beat(load, 0.73, 0.8, 0.93) * reload * motion;
  const lean = clamp(a.lean || 0, -1, 1) * (1 - evade);
  const pitch = clamp(a.pitch || 0, -0.5, 0.5);
  const staff = a.kind === 7 || a.kind === 16;
  const cannon = a.kind === 11 || a.kind === 14;
  const heavy = a.role === "Warden" || a.role === "Gunner";
  const shot = (0.14 - a.recoil) / Math.min(0.14, a.interval || 0.14);
  // The muzzle leads the shoulder, then the weight arrives on the rear foot.
  // Automatic weapons recover before the next round, even in a full burst.
  const power =
    clamp((a.weaponKick ?? (heavy ? 0.134 : 0.094)) / 0.1, 0.51, 1.6) *
    motion *
    (1 - evade);
  const kick =
    (beat(shot, 0, 0.235, 0.77) - 0.14 * beat(shot, 0.67, 0.81, 1)) * power;
  const shoulder = beat(shot, 0, 0.37, 0.98) * power;
  const weight = beat(shot, 0.12, 0.51, 1) * power;
  const flinch =
    (a.hitScale ?? 1) *
    motion *
    (1 - evade) *
    (heavy || a.kit?.active?.boss || cannon ? 0.71 : 1);
  const impactAge = 0.26 - a.hit;
  const hit = (1 - fade(impactAge, 0.03, 0.205)) * flinch;
  const buckle = beat(impactAge, 0.025, 0.112, 0.26) * flinch;
  const sideHit = (a.hitSide ?? 1) * (a.enemy ? -1 : 1) * hit;
  const fall = fade(a.down || 0, 0, 0.34);
  duck = blend(duck, 1, evade);
  // The trigger opens at aim = .82. The muzzle must already track the sight.
  aim = fade(aim, 0, 0.82) * (1 - Math.max(reload, evade, fall));
  const raise =
    4 * aim * (1 - aim) * (1 - Math.max(reload, evade, fall)) * motion;
  const braceShot = a.mark
    ? (1 - fade(a.mark.left, 0.07, a.mark.duration)) * aim * motion
    : 0;
  const bank =
    (a.rollDir ?? 1) *
    motion *
    (beat(r, 0, 0.12, 0.31) - beat(r, 0.69, 0.88, 1));
  const peek = 4 * duck * (1 - duck) * (1 - evade) * motion;
  const active = Math.min(1, Math.abs(move)) * (1 - Math.max(evade, fall));
  // Use actual world travel, then turn the stride into the actor frame.
  // This also accounts for running toward cover while aiming off to the side.
  if (dt > 0) {
    const dx = a.p.x - a.previousX,
      dz = a.p.z - a.previousZ;
    const length = Math.hypot(dx, dz);
    if (active && length && length < 0.65) {
      const yaw = a.g.rotation.y;
      a.stepX = (Math.cos(yaw) * dx - Math.sin(yaw) * dz) / length;
      a.stepZ = (Math.sin(yaw) * dx + Math.cos(yaw) * dz) / length;
    }
    a.previousX = a.p.x;
    a.previousZ = a.p.z;
    a.phase += dt * active * (a.enemy ? 12 : 19);
  }
  const stepX = a.stepX ?? Math.sign(move),
    stepZ = a.stepZ ?? 0;
  const breath = Math.sin(time * 2.62 + i * 1.72),
    shift = Math.sin(a.phase) * active * motion;
  const settle =
    (0.029 * weight +
      0.089 * buckle +
      0.049 * reach +
      0.041 * braceShot +
      0.063 * peek +
      0.035 * raise +
      0.22 * fall) *
    (1 - duck * 0.74);
  const chestPitch =
    -(0.057 + aim * 0.136 + duck * 0.754 + tuck * 0.32) +
    (staff ? -0.108 : a.strings ? 0.04 : 0.124) * shoulder +
    0.195 * hit -
    0.086 * buckle -
    0.077 * braceShot -
    0.096 * reach +
    0.093 * brace -
    0.09 * raise -
    0.08 * peek +
    fall * (0.19 + duck * 0.65) +
    0.015 * breath;
  pelvis.position.set(
    shift * 0.046 +
      lean * 0.091 +
      bank * 0.052 -
      0.043 * sideHit -
      0.05 * reach +
      0.035 * brace,
    0.932 -
      duck * 0.61 +
      tuck * 0.056 -
      Math.abs(shift) * 0.064 +
      breath * 0.004 -
      settle,
    duck * (0.216 - 0.066 * tuck) +
      0.05 * hit +
      0.043 * weight -
      0.038 * braceShot +
      0.046 * peek +
      0.081 * fall,
  );
  torso.rotation.set(
    chestPitch,
    -0.086 +
      0.105 * shift -
      0.223 * sideHit -
      0.29 * reload -
      (a.strings ? 0.36 : 0.193) * aim -
      0.114 * reach +
      0.108 * rack -
      (a.strings ? 0.23 : staff ? -0.188 : 0.102) * shoulder -
      0.17 * fall,
    0.068 * shift +
      0.173 * sideHit -
      0.278 * lean -
      0.212 * bank +
      0.126 * reach -
      0.143 * brace +
      0.118 * peek -
      0.064 * shoulder -
      0.146 * fall,
    "ZXY",
  );
  torso.scale.x = width;
  head.rotation.set(
    -chestPitch * (1 - 0.87 * tuck) +
      aim * (pitch - 0.065) -
      0.28 * reload +
      0.144 * hit -
      0.127 * buckle -
      0.144 * reach -
      0.267 * fall,
    -torso.rotation.y +
      0.084 * Math.cos(time * 1.2 + i) * (1 - aim) -
      0.192 * reload -
      0.177 * reach -
      0.22 * sideHit,
    -0.076 * aim + 0.08 * lean + 0.12 * sideHit - 0.11 * fall,
  );
  head.position.set(
    (a.enemy ? 0.012 : 0.072) * aim,
    0.728 -
      (a.enemy ? 0.006 : 0.039) * aim -
      0.027 * reload -
      0.058 * tuck +
      (a.enemy ? 0.046 : 0) * duck,
    -0.033 - 0.064 * tuck,
  );
  if (a.enemy && !fall) {
    // Keep the centre of the face inside the headshot zone, including when
    // a cross-lane shot hits during a flinch. Transfer excess sway to the
    // hips before solving the knees so the feet can stay on their marks.
    A.copy(head.position)
      .multiply(torso.scale)
      .applyQuaternion(torso.quaternion)
      .add(pelvis.position)
      .applyQuaternion(a.g.quaternion);
    // Match battle.head and hitZone in the unscaled character frame.
    const centre = 1.67 - 0.82 * duck;
    const dx = clamp(A.x, -0.128, 0.128) - A.x;
    const dy = clamp(A.y, Math.max(0.9, centre - 0.124), centre + 0.124) - A.y;
    if (dx || dy) {
      A.set(dx, dy, 0).applyQuaternion(inverse.copy(a.g.quaternion).invert());
      pelvis.position.add(A);
    }
  }
  if (head.userData.braid) {
    head.userData.braid.rotation.x =
      -0.88 -
      0.18 * shift -
      0.11 * duck -
      0.22 * hit +
      0.22 * weight -
      0.21 * reach;
    head.userData.braid.rotation.z =
      -0.73 + 0.046 * breath + 0.13 * shift + 0.17 * lean;
  }

  // Counter-rotate the sight against chest motion and lateral peeks.
  // Convert the forward direction into the nonuniformly scaled torso frame.
  direction
    .set(-0.016, Math.sin(pitch), -Math.cos(pitch))
    .applyQuaternion(inverse.copy(torso.quaternion).invert())
    .divide(torso.scale)
    .normalize();
  const pitchAim = Math.asin(direction.y),
    yawAim = Math.atan2(-direction.x, -direction.z);
  const cant = reload * (1 - duck * 0.45);
  const push = staff || a.strings ? -0.042 : cannon ? 0.092 : 0.06;
  arms.position.set(
    0.153 +
      0.038 * aim +
      0.047 * cant +
      0.175 * tuck -
      0.064 * reach +
      0.032 * rack +
      0.059 * braceShot,
    0.395 +
      aim * 0.095 +
      0.024 * reload -
      0.071 * brace +
      0.045 * rack -
      0.041 * raise -
      0.162 * fall,
    -0.115 +
      push * kick +
      0.012 * reload +
      0.062 * rack -
      0.038 * reach -
      0.047 * braceShot,
  );
  const lower = blend(-0.136, 0.52 + 0.16 * brace - 0.128 * reach, reload);
  const across = blend(givingAid ? -0.065 : 0.25, -0.16, reload) + 0.91 * fall;
  // Pivot the long barrel across the body before it drops below the wall.
  // Axis compensates for off-angle targets, keeping it parallel to cover.
  const fold = fade(duck, 0.06, 0.39);
  const side = a.enemy ? 1 : -1;
  if (a.enemy) {
    // Rest the receiver in front of the armoured vest, below the line of
    // sight. The barrel still runs along the wall during a crouch.
    if (a.kit?.active?.boss) arms.position.z -= 0.067;
    arms.position.z -= 0.224 * fold;
    arms.position.y += 0.142 * fold;
  }
  direction
    .set(
      side,
      a.enemy ? -0.086 : 0.16 + 0.55 * reload - 0.53 * tuck,
      a.enemy ? 0.035 : (0.156 + 0.18 * tuck) * side,
    )
    .applyQuaternion(inverse.copy(a.g.quaternion).invert())
    .applyQuaternion(inverse.copy(torso.quaternion).invert())
    .divide(torso.scale)
    .normalize();
  const foldedPitch = Math.asin(direction.y);
  const foldedYaw = Math.atan2(-direction.x, -direction.z);
  // Staves thrust, a bow tilts out of the arrow path, metal barrels climb.
  const rise = a.strings ? -0.066 : staff ? -0.152 : cannon ? 0.119 : 0.165;
  const deflect = (1 - fold) * (shot === 0 ? 0 : 1) * sideHit;
  arms.rotation.set(
    blend(blend(-chestPitch + lower, pitchAim, aim), foldedPitch, fold) +
      rise * kick +
      0.087 * brace -
      0.096 * rack,
    blend(blend(-torso.rotation.y + across, yawAim, aim), foldedYaw, fold) -
      0.09 * deflect -
      0.038 * kick,
    -0.012 +
      0.66 * reload +
      0.135 * duck -
      0.26 * lean +
      (a.strings ? 0.305 : staff ? -0.184 : 0.102) * shoulder +
      0.137 * deflect +
      0.29 * reach -
      0.313 * rack -
      0.346 * fall -
      0.21 * braceShot,
    "YXZ",
  );
  if (a.kit?.active?.shield) {
    braceShield(a, duck);
    // The primary arm bears the carbine beside the raised shield.
    arms.position.x += 0.129;
    if (a.shieldRaised !== false && !fold) arms.rotation.y = -0.143;
  }
  if (a.commander) factions.hold(a, aim, fold, reload, false);
  else if (i >= 7) recruits.pose(a, time, aim, fold, reload, false);
  solveGrip(a, load, reload);
  for (const { s, foot } of legs) {
    const t = a.phase + (s === 1 ? Math.PI : 0);
    const lift = Math.max(0, Math.cos(t)) * active;
    const stride = Math.sin(t) * active;
    const toe =
      (s === 1 ? 1.16 * duck : 0) + 0.36 * lift + (s === 1 ? 0.37 * fall : 0);
    foot.rotation.set(-toe, -s * (0.24 + 0.42 * fall), 0, "YXZ");
    foot.position.set(
      s * (0.183 + 0.086 * duck + 0.025 * aim) +
        0.156 * stride * stepX +
        s * 0.078 * fall,
      0.1 * Math.cos(toe) + 0.194 * Math.sin(toe) + 0.102 * lift,
      s * (0.113 + 0.05 * aim) +
        (s === 1 ? 0.573 : -0.223) * duck +
        0.247 * stride * stepZ +
        0.123 * fall,
    );
    foot.position.lerp(P.set(s * 0.158, 0.172, 0.278 + s * 0.088), tuck);
  }
  solveLegs(a, duck);
  rollBody(a, r, tuck);
  // Step away from the parapet as the gun folds. Keep the retreat on world
  // Z even when the shooter is facing the opposite flank.
  if (duck && a.enemy) {
    const heavy = a.role === "Gunner" || a.role === "Warden";
    a.balance.position
      .set(0, 0, -(heavy ? 0.275 : 0.115) * fade(duck, 0, 0.44))
      .applyQuaternion(inverse.copy(a.g.quaternion).invert());
  }
}

// Hold the weapon diagonally across the chest. Keep the same grip solver as
// the battlefield so a different magazine or receiver stays in both hands.
export function displayPose(a, time = 0) {
  pose(a, time, 0, 0, 0, 0);
  const swell = Math.sin(time * 2.62 + a.i * 1.72);
  a.torso.rotation.y = 0.13;
  a.head.rotation.set(0.04, -0.16 + 0.047 * Math.cos(time), -0.029);
  a.arms.position.set(0.315, 0.209 + swell * 0.008, -0.127);
  a.arms.rotation.set(0.343 + 0.012 * swell, 1.04, -0.022, "YXZ");
  if (a.commander) factions.hold(a, 0, 0, 0, true, swell);
  else if (!a.enemy && a.i >= 7) recruits.pose(a, time, 0, 0, 0, true);
  solveGrip(a, 0, 0);
}

const axial = Math.PI / 2;
function barrelEnd(i, weapon, mod) {
  if (i >= 7) return recruits.barrel(i, weapon, mod);
  if (i === 4) return (weapon ? -0.977 : -0.856) - (mod === 1 ? 0.069 : 0);
  if (i === 5) return weapon ? -0.745 : -0.946;
  if (i === 6) return weapon ? -0.916 : -0.677;
  const length = weapon
    ? [0.969, 0.927, 0.892][i]
    : [0.91, 0.716, 1.062, 0.86][i];
  return (
    -length + (mod === 1 && i === 0 ? -0.071 : mod === 2 && i === 2 ? 0.126 : 0)
  );
}
// The stock, action and moving magazine are separate profiles. Finishes are
// baked into the vertices so switching paint never creates a new material.
function gunBody(i, alt, mod, finish) {
  if (i >= 7) return recruits.weapon(i, alt, mod, finish);
  return (_, oval, slab, pipe) => {
    const muzzleZ = barrelEnd(i, alt, mod);
    const body = [iron, 0xc16b36, 0x60a7c5][finish],
      high = [steel, 0xffcc7c, 0xd0f6ff][finish],
      timber = [0x88411f, 0x5a2717, 0x244562][finish],
      brassEdge = finish ? high : 0xe2aa56;
    const machine = alt && i === 0,
      burst = alt && i === 1,
      lever = alt && i === 2;
    slab(body, 0, 0, -0.315, 0.076, 0.093, 0.413);
    slab(
      alt ? timber : finish ? body : coal,
      0,
      -0.025,
      -0.073,
      0.067,
      0.11,
      0.178,
    );
    slab(finish ? high : 0x606d72, 0, 0.043, -0.332, 0.046, 0.017, 0.301);
    slab(
      finish ? body : i === 2 ? leather : iron,
      0,
      -0.009,
      -0.55,
      0.077,
      0.083,
      0.201,
    );
    slab(iron, 0, -0.044, -0.382, 0.078, 0.057, 0.111);
    slab(web, 0, -0.087, -0.24, 0.053, 0.157, 0.066, -0.22);
    slab(iron, 0.038, 0.016, -0.351, 0.009, 0.032, 0.11);
    slab(high, 0.043, 0.017, -0.316, 0.01, 0.019, 0.042);
    slab(coal, 0, -0.016, -0.018, 0.08, 0.139, 0.042);
    for (const s of sides) {
      slab(high, s * 0.034, 0.009, -0.209, 0.012, 0.013, 0.129);
      slab(
        finish ? high : 0x74664b,
        s * 0.034,
        0.013,
        -0.522,
        0.013,
        0.044,
        0.099,
      );
    }
    pipe(coal, 0, 0, (-0.5 + muzzleZ) * 0.5, 0.038, -0.5 - muzzleZ, axial);
    pipe(body, 0, 0, muzzleZ + 0.063, 0.054, 0.126, axial);
    if (!lever)
      for (let j = 0; j < 6; j++)
        slab(coal, 0, 0.014, -0.43 - j * 0.031, 0.083, 0.041, 0.013);
    if (!lever || mod === 1) slab(body, 0, 0.066, -0.287, 0.042, 0.056, 0.1);
    if (i > 3)
      specialistGun(
        i,
        alt,
        mod,
        body,
        finish ? high : piping[i],
        muzzleZ,
        slab,
        pipe,
      );
    else if (machine) {
      // Belt cover, ring sight and thick, slotted barrel shroud.
      slab(body, 0, 0.005, -0.339, 0.119, 0.125, 0.256);
      slab(high, 0, 0.079, -0.337, 0.099, 0.035, 0.171);
      slab(coal, 0, 0.111, -0.282, 0.037, 0.068, 0.042);
      slab(body, 0, 0.145, -0.357, 0.04, 0.026, 0.179);
      slab(iron, 0, 0.115, -0.435, 0.034, 0.076, 0.026);
      pipe(body, 0, 0.009, -0.724, 0.11, 0.258, axial);
      pipe(iron, 0, 0, muzzleZ + 0.043, 0.079, 0.086, axial);
      for (const s of sides) {
        slab(coal, s * 0.061, 0.017, -0.35, 0.007, 0.04, 0.134);
        for (let j = 0; j < 5; j++)
          slab(coal, s * 0.051, 0.012, -0.647 - 0.04 * j, 0.013, 0.047, 0.016);
        for (let j = 0; j < 4; j++)
          pipe(brassEdge, s * 0.068, -0.019, -0.321 - 0.032 * j, 0.023, 0.067);
      }
      slab(iron, 0, 0.083, -0.818, 0.043, 0.098, 0.038);
      slab(brassEdge, 0, 0.139, -0.818, 0.012, 0.023, 0.012);
    } else if (burst) {
      // Deep fore-end with a sloped folding stock and compact prism sight.
      slab(timber, 0, -0.035, -0.157, 0.083, 0.087, 0.218, 0.168);
      slab(finish ? body : 0xb45629, 0, 0.003, -0.601, 0.096, 0.117, 0.305);
      slab(coal, 0, 0.069, -0.539, 0.062, 0.022, 0.367);
      for (let j = 0; j < 6; j++)
        slab(iron, 0, 0.084, -0.471 - j * 0.038, 0.047, 0.014, 0.024);
      for (const s of sides) {
        slab(high, 0.049 * s, 0, -0.628, 0.01, 0.014, 0.17);
        for (let j = 0; j < 4; j++)
          slab(
            coal,
            0.049 * s,
            0.029,
            -0.59 - j * 0.042,
            0.011,
            0.022,
            0.023,
            -0.31,
          );
      }
      pipe(iron, 0, 0.102, -0.317, 0.085, 0.175, axial);
      pipe(brassEdge, 0, 0.102, -0.385, 0.093, 0.017, axial);
      pipe(0x4bbcad, 0, 0.102, -0.405, 0.069, 0.005, axial);
      pipe(coal, 0, 0, muzzleZ + 0.062, 0.074, 0.124, axial);
      pipe(high, 0, 0, muzzleZ + 0.082, 0.076, 0.021, axial);
    } else if (i === 1) {
      slab(iron, 0, 0.061, -0.432, 0.063, 0.035, 0.075);
      for (const s of sides)
        slab(coal, s * 0.033, 0.095, -0.42, 0.014, 0.072, 0.031);
      slab(finish ? body : coal, 0, 0.125, -0.42, 0.077, 0.012, 0.033);
      slab(0xff7f42, 0, 0.081, -0.42, 0.01, 0.011, 0.012);
      slab(finish ? high : 0x866239, 0, -0.016, -0.671, 0.078, 0.078, 0.022);
    } else if (i !== 2) {
      for (const s of sides)
        slab(coal, s * 0.027, 0.074, -0.3, 0.014, 0.038, 0.081);
      slab(body, 0, 0.044, -0.722, 0.02, 0.077, 0.03);
      slab(high, 0, 0.084, -0.722, 0.014, 0.015, 0.012);
    }
    if (lever) {
      slab(timber, 0, -0.028, -0.134, 0.081, 0.107, 0.197, 0.203);
      slab(brassEdge, 0, 0, -0.279, 0.091, 0.107, 0.175);
      slab(timber, 0, -0.019, -0.56, 0.085, 0.096, 0.331);
      pipe(
        iron,
        0,
        -0.043,
        (muzzleZ - 0.59) * 0.5,
        0.033,
        -muzzleZ - 0.634,
        axial,
      );
      pipe(brassEdge, 0, -0.006, -0.698, 0.113, 0.024, axial);
      slab(body, 0, 0.04, muzzleZ + 0.073, 0.014, 0.054, 0.026);
      slab(brassEdge, 0, 0.068, muzzleZ + 0.073, 0.012, 0.015, 0.013);
      // Loop below the lever action. Keep its short magazine clear.
      slab(brassEdge, 0, -0.117, -0.154, 0.027, 0.017, 0.174, 0.04);
      for (const s of sides) {
        slab(
          brassEdge,
          0,
          -0.089,
          -0.156 + s * 0.077,
          0.027,
          0.075,
          0.018,
          s * 0.38,
        );
        slab(iron, s * 0.049, 0, -0.259, 0.014, 0.026, 0.063);
        for (let k = 0; k < 4; k++)
          slab(
            brassEdge,
            s * 0.037,
            -0.02,
            -0.08 - k * 0.025,
            0.014,
            0.07,
            0.015,
          );
      }
    }
    if (i === 2 && (!alt || mod === 1)) {
      const wide = mod === 1;
      pipe(coal, 0, 0.097, -0.286, 0.069, wide ? 0.285 : 0.23, axial);
      pipe(high, 0, 0.097, -0.22, 0.076, 0.012, axial);
      pipe(body, 0, 0.097, -0.372, 0.099, 0.12, axial);
      pipe(0x365661, 0, 0.097, -0.168, 0.059, 0.014, axial);
      pipe(web, 0, 0.147, -0.295, 0.05, 0.036);
      if (!alt) pipe(high, 0, 0, -0.86, 0.045, 0.03, axial);
      if (wide) {
        pipe(body, 0, 0.097, -0.465, 0.123, 0.157, axial);
        pipe(high, 0, 0.097, -0.522, 0.129, 0.016, axial);
        pipe(0x40939b, 0, 0.097, -0.545, 0.099, 0.006, axial);
        pipe(iron, 0, 0.097, -0.173, 0.107, 0.114, axial);
        pipe(high, 0, 0.097, -0.142, 0.111, 0.015, axial);
        pipe(0x25697b, 0, 0.097, -0.113, 0.088, 0.009, axial);
        for (const s of sides)
          pipe(high, s * 0.045, 0.098, -0.315, 0.049, 0.023, 0, axial);
      }
    }
    if (mod === 1 && i === 0) {
      // Bipod and clamp point along the underside of the handguard.
      pipe(iron, 0, 0, -0.761, 0.136, 0.067, axial);
      for (const s of sides) {
        slab(iron, s * 0.056, -0.081, -0.682, 0.031, 0.031, 0.264, 0.21);
        slab(high, s * 0.056, -0.109, -0.562, 0.049, 0.046, 0.033);
        pipe(brassEdge, s * 0.068, -0.036, -0.774, 0.045, 0.024, 0, axial);
      }
      pipe(body, 0, 0, muzzleZ + 0.065, 0.083, 0.13, axial);
      pipe(high, 0, 0, muzzleZ + 0.048, 0.086, 0.016, axial);
    } else if (mod === 2 && i === 2) {
      for (let j = 0; j < 3; j++)
        pipe(high, 0, 0, muzzleZ + 0.04 + j * 0.031, 0.059, 0.01, axial);
    }
    if (finish) {
      // Bright inlaid furniture reads from all sides of the rack.
      for (const s of sides) {
        slab(body, 0.043 * s, 0.001, -0.255, 0.014, 0.075, 0.153);
        slab(high, 0.05 * s, 0.012, -0.255, 0.008, 0.012, 0.123);
        slab(high, 0.05 * s, -0.012, -0.276, 0.008, 0.012, 0.077);
      }
      slab(high, 0, -0.023, -0.044, 0.086, 0.128, 0.015);
      pipe(
        high,
        0,
        0,
        muzzleZ + 0.02,
        machine || burst || (mod === 1 && i === 0) ? 0.086 : 0.058,
        0.019,
        axial,
      );
    }
    oval(web, 0, -0.084, -0.256, 0.103, 0.122, 0.12);
    for (let j = 0; j < 3; j++)
      slab(coal, 0.016, -0.061 - j * 0.024, -0.293, 0.066, 0.017, 0.027);
  };
}

function magazineBody(i, alt, mod, finish) {
  return (_, oval, slab, pipe) => {
    const main = [0x454b4e, 0xce7641, 0x5488bc][finish],
      accent = [tan, 0xfab664, 0xb6efff][finish];
    if (i === 8 || i === 9)
      return recruits.payload(i, alt, mod, slab, pipe, oval);
    if (((i === 0 || i === 4) && alt) || (i === 10 && !alt)) {
      // A ribbed drum, hinged latch and winding cap, all one moving part.
      const diameter = mod === 2 ? 0.255 : 0.211;
      slab(iron, 0, -0.041, 0, 0.082, 0.076, 0.089);
      pipe(main, 0, -0.128, 0, diameter, 0.108, 0, axial);
      for (const s of sides) {
        pipe(coal, s * 0.056, -0.128, 0, diameter * 0.86, 0.02, 0, axial);
        pipe(main, s * 0.067, -0.128, 0, diameter * 0.75, 0.009, 0, axial);
        pipe(accent, s * 0.078, -0.128, 0, 0.059, 0.019, 0, axial);
        for (let k = 0; k < 10; k++) {
          const t = k * 0.6283;
          slab(
            iron,
            s * 0.073,
            -0.128 + diameter * 0.278 * Math.cos(t),
            diameter * 0.278 * Math.sin(t),
            0.009,
            diameter * 0.136,
            0.014,
            t,
          );
        }
      }
      return;
    }
    const length =
        (i === 1 || i === 6) && mod === 1
          ? 0.104
          : mod === 2 && (i < 2 || i > 3)
            ? 0.277
            : alt && i === 1
              ? 0.192
              : [
                  0.17, 0.203, 0.108, 0.165, 0.186, 0.203, 0.158, 0.162, 0.14,
                  0.16, 0.22, 0.15, 0.22,
                ][i],
      size = i === 1 && !alt ? 0.051 : 0.082;
    slab(main, 0, -length * 0.5, 0, 0.053, length, size);
    slab(coal, 0, -length, 0, 0.06, 0.03, size + 0.013);
    slab(accent, 0, -length * 0.71, 0, 0.058, 0.025, size + 0.005);
    if (mod === 2 && (i < 2 || i > 3))
      slab(accent, 0, -length * 0.84, 0, 0.058, 0.012, size + 0.005);
    for (const s of sides)
      slab(iron, 0.027 * s, -length * 0.33, 0, 0.008, length * 0.46, 0.012);
    slab(0xe9ad4d, 0, 0.007, 0, 0.036, 0.013, size * 0.9);
  };
}

// Role colours are kept on the collar, cuffs and shoulders. The broad shapes
// on the back remain distinct after switching from the rack to the squad view.
const piping = [
    0x61c7d8,
    0xffc444,
    0xadde8e,
    null,
    0xffb443,
    0x72fffb,
    0xcd99ff,
    ...recruits.colors,
  ],
  binding = [
    0x15526a,
    0xb5531b,
    0x355834,
    null,
    0x723328,
    0x255479,
    0x483c85,
    ...recruits.trims,
  ];
const plating = [
  0x35566d,
  0x81422e,
  0x53694c,
  null,
  0x774338,
  0x41688a,
  0x403a64,
  ...recruits.coats,
];
function shinBody(i, armour = 0, accent = piping[i], paint = plating[i]) {
  return (loft, oval, slab, pipe) => {
    const pants =
      i >= 7 ? recruits.trims[i - 7] : i === 1 ? 0x444045 : 0x293439;
    loft(pants, 0, 0, 0, [
      [-0.434, 0.128, 0.129],
      [-0.309, 0.166, 0.162],
      [-0.26, 0.142, 0.14, 0, 0.78],
      [-0.183, 0.178, 0.17],
      [-0.114, 0.157, 0.164],
      [0.049, 0.154, 0.157],
    ]);
    if (i >= 11) return recruits.robotLeg(i, true, armour, slab, pipe);
    oval(iron, 0, 0, -0.042, 0.151, 0.156, 0.159);
    pipe(leather, 0, -0.344, 0, 0.164, 0.144);
    if (!armour) return;
    if (armour === 1) {
      pipe(i === 3 ? paint : binding[i], 0, -0.238, 0, 0.179, 0.064);
      pipe(accent, 0, -0.254, 0, 0.182, 0.016);
      slab(tan, 0, -0.223, 0.083, 0.065, 0.036, 0.016);
      return;
    }
    pipe(iron, 0, -0.059, 0, 0.181, 0.085);
    pipe(web, 0, -0.197, 0, 0.191, 0.079);
    pipe(steel, 0, -0.219, 0, 0.196, 0.022);
    loft(
      paint,
      0,
      -0.003,
      -0.081,
      [
        [-0.323, 0.106, 0.076, 0.012, 0.53],
        [-0.281, 0.132, 0.088, 0.012],
        [-0.181, 0.168, 0.093],
        [-0.064, 0.157, 0.085],
        [-0.012, 0.156, 0.089],
      ],
      8,
      0.51,
    );
    slab(iron, 0, -0.008, -0.094, 0.184, 0.182, 0.096);
    slab(paint, 0, -0.008, -0.124, 0.146, 0.149, 0.057);
    slab(accent, 0, 0.032, -0.151, 0.116, 0.021, 0.012);
    for (const side of sides)
      pipe(brass, side * 0.053, -0.043, -0.153, 0.018, 0.01, axial);
  };
}

function armourBody(i, armour) {
  if (i === 12) return recruits.mechArmour(armour);
  return (loft, oval, slab, pipe) => {
    const accent = piping[i],
      edge = binding[i];
    if (armour === 1) {
      // Lightweight crossover harness, diagonal sash and windblown scarf.
      const sash = [
        0xcd5421,
        0x148881,
        0x407794,
        null,
        0xdd5a24,
        0xb0eae8,
        0x9650ee,
        ...recruits.coats,
      ][i];
      for (const s of sides) {
        slab(
          0x523026,
          0.063 * s,
          0.284,
          -0.167,
          0.069,
          0.456,
          0.043,
          0.11,
          0,
          -s * 0.676,
        );
        slab(
          tan,
          0.062 * s,
          0.285,
          -0.193,
          0.049,
          0.431,
          0.016,
          0.11,
          0,
          -s * 0.676,
        );
        slab(
          brass,
          0.123 * s,
          0.356,
          -0.199,
          0.079,
          0.046,
          0.018,
          0,
          0,
          -s * 0.676,
        );
        slab(
          leather,
          0.124 * s,
          0.355,
          -0.209,
          0.054,
          0.026,
          0.009,
          0,
          0,
          -s * 0.676,
        );
        slab(
          edge,
          0.239 * s,
          0.459,
          0.006,
          0.153,
          0.071,
          0.202,
          -0.072,
          0,
          -s * 0.272,
        );
        slab(
          accent,
          0.258 * s,
          0.464,
          -0.016,
          0.024,
          0.068,
          0.22,
          -0.072,
          0,
          -s * 0.272,
        );
        oval(brass, s * 0.277, 0.482, -0.027, 0.026, 0.021, 0.033);
      }
      slab(tan, 0, 0.239, -0.197, 0.075, 0.071, 0.029, 0, 0, 0.78);
      slab(iron, 0, 0.239, -0.214, 0.044, 0.043, 0.018, 0, 0, 0.78);
      // Scarf tails taper and fan out from the far shoulder.
      oval(sash, -0.176, 0.501, 0.087, 0.176, 0.129, 0.16, 0, 0, -0.4);
      for (const s of sides) {
        const spread = s === 1 ? 0.565 : 0.302;
        loft(
          sash,
          -0.213,
          0.502,
          0.135,
          [
            [-0.43, 0.022, 0.034, 0.136, 0.46],
            [-0.365, 0.113, 0.035, 0.101, 0.95],
            [-0.217, 0.117, 0.039, 0.086, 0.76],
            [-0.128, 0.125, 0.058, 0.043, 1.08],
            [0, 0.067, 0.074],
          ],
          8,
          0.48,
          -0.203,
          -0.23,
          -spread,
        );
        loft(
          accent,
          -0.213,
          0.502,
          0.135,
          [
            [-0.331, 0.12, 0.045, 0.098],
            [-0.307, 0.12, 0.045, 0.095],
          ],
          8,
          0.48,
          -0.203,
          -0.23,
          -spread,
        );
      }
      return;
    }
    const plate = plating[i];
    loft(
      iron,
      0,
      0,
      0,
      [
        [0.072, 0.451, 0.358],
        [0.121, 0.483, 0.379, 0, 0.78],
        [0.279, 0.556, 0.415],
        [0.386, 0.577, 0.409],
        [0.486, 0.484, 0.366],
      ],
      12,
      0.52,
    );
    for (let k = 0; k < 3; k++) {
      const w = 0.363 + k * 0.036;
      slab(plate, 0, 0.122 + k * 0.06, -0.198, w, 0.063, 0.033, -0.093);
      slab(steel, 0, 0.104 + k * 0.06, -0.214, w * 0.87, 0.007, 0.009);
    }
    slab(plate, 0, 0.353, -0.203, 0.386, 0.172, 0.048, 0.098);
    slab(iron, 0, 0.358, -0.227, 0.117, 0.106, 0.018, 0.098);
    for (const s of sides) {
      slab(
        accent,
        s * 0.027,
        0.362,
        -0.239,
        0.054,
        0.019,
        0.011,
        0.097,
        0,
        s * 0.524,
      );
      slab(
        steel,
        s * 0.027,
        0.339,
        -0.237,
        0.054,
        0.01,
        0.01,
        0.097,
        0,
        s * 0.524,
      );
      for (const y of [0.292, 0.407])
        pipe(brass, s * 0.162, y, -0.228, 0.021, 0.013, axial);
      // Stepped pauldron plates with contrasting edges visible at distance.
      const tilt = -s * 0.29;
      slab(coal, 0.324 * s, 0.371, 0, 0.153, 0.23, 0.248, 0.1, 0, tilt);
      slab(
        plate,
        0.348 * s,
        0.365,
        -0.015,
        0.147,
        0.172,
        0.247,
        0.083,
        0,
        tilt,
      );
      slab(iron, 0.308 * s, 0.43, -0.018, 0.183, 0.146, 0.29, 0.113, 0, tilt);
      slab(plate, 0.293 * s, 0.463, -0.015, 0.201, 0.121, 0.305, 0.11, 0, tilt);
      slab(
        accent,
        0.347 * s,
        0.434,
        -0.021,
        0.034,
        0.116,
        0.318,
        0.099,
        0,
        tilt,
      );
      slab(
        steel,
        0.365 * s,
        0.326,
        -0.026,
        0.142,
        0.026,
        0.262,
        0.084,
        0,
        tilt,
      );
      for (const face of sides) {
        pipe(brass, s * 0.38, 0.397, face * 0.139 - 0.019, 0.025, 0.016, axial);
        slab(
          accent,
          0.361 * s,
          0.357,
          face * 0.125 - 0.019,
          0.09,
          0.018,
          0.014,
          0.09,
          0,
          tilt,
        );
      }
      slab(iron, 0.212 * s, 0.133, 0.143, 0.091, 0.162, 0.142);
      slab(plate, 0.228 * s, 0.133, 0.193, 0.076, 0.156, 0.08);
      slab(accent, 0.231 * s, 0.14, 0.196, 0.079, 0.026, 0.081);
    }
  };
}

function backpack(i, gear) {
  if (i >= 7) return recruits.equipment(i, gear);
  if (i > 3) return specialistGear(i, gear);
  return (_, oval, slab, pipe) => {
    const accent = piping[i],
      edge = binding[i];
    const linen = 0xffedc3,
      hide = 0x7d4428;
    if (gear === 1) {
      // Twin hip pockets and a saddlebag of brass-capped cartridges.
      for (const s of sides) {
        const yaw = -s * 0.48;
        slab(hide, 0.231 * s, 0.006, -0.089, 0.143, 0.175, 0.146, 0.07, yaw);
        slab(tan, 0.237 * s, 0.055, -0.109, 0.151, 0.079, 0.141, 0.09, yaw);
        slab(leather, 0.271 * s, 0.015, -0.165, 0.049, 0.104, 0.033, 0.12, yaw);
        pipe(brass, 0.269 * s, 0.017, -0.183, 0.022, 0.019, axial);
        slab(hide, 0.25 * s, 0.168, 0.287, 0.125, 0.243, 0.174);
        slab(leather, 0.249 * s, 0.167, 0.288, 0.134, 0.075, 0.185);
        for (const z of [0.242, 0.305]) {
          slab(iron, 0.246 * s, 0.317, z, 0.079, 0.109, 0.052, 0.084);
          slab(brass, 0.246 * s, 0.365, z, 0.073, 0.024, 0.049, 0.084);
        }
      }
      slab(leather, 0, 0.024, 0.418, 0.448, 0.208, 0.182);
      slab(hide, 0, 0.021, 0.498, 0.395, 0.176, 0.061);
      for (const s of sides) {
        slab(tan, 0.147 * s, 0.033, 0.52, 0.038, 0.182, 0.026);
        slab(brass, 0.147 * s, 0.05, 0.536, 0.052, 0.039, 0.014);
        slab(coal, 0.147 * s, 0.05, 0.544, 0.037, 0.017, 0.007);
      }
      for (let j = -2; j <= 2; j++) {
        const x = j * 0.046;
        pipe(0xbd562a, x, 0.076, 0.54, 0.039, 0.146);
        pipe(brass, x, 0.134, 0.54, 0.04, 0.037);
        pipe(tan, x, 0.012, 0.54, 0.043, 0.027);
      }
      slab(web, 0, 0.068, 0.551, 0.242, 0.049, 0.026);
      // Two rolled spare magazines above the rear pocket.
      for (const s of sides) {
        slab(
          iron,
          0.219 * s,
          0.241,
          0.406,
          0.081,
          0.209,
          0.088,
          0.04,
          0,
          -0.15 * s,
        );
        slab(
          accent,
          0.233 * s,
          0.321,
          0.409,
          0.082,
          0.032,
          0.09,
          0.04,
          0,
          -0.15 * s,
        );
      }
    } else if (i === 0) {
      // Riveted steel repair chest and a long, open-jaw spanner.
      slab(iron, 0, 0.137, 0.438, 0.433, 0.282, 0.156);
      slab(0x29607a, 0, 0.121, 0.501, 0.412, 0.226, 0.046);
      slab(0xd87824, 0, 0.247, 0.451, 0.448, 0.091, 0.16);
      for (const s of sides) {
        slab(tan, 0.142 * s, 0.156, 0.526, 0.048, 0.256, 0.021);
        slab(steel, 0.142 * s, 0.198, 0.544, 0.054, 0.066, 0.02);
        slab(iron, 0.142 * s, 0.202, 0.554, 0.03, 0.015, 0.01);
      }
      for (let k = 0; k < 3; k++)
        slab(accent, 0, 0.1 + k * 0.03, 0.527, 0.133, 0.009, 0.012);
      const x = 0.263;
      slab(tan, x, 0.271, 0.348, 0.047, 0.593, 0.068, 0.025, 0, -0.089);
      slab(steel, x, 0.408, 0.349, 0.056, 0.299, 0.052, 0.025, 0, -0.089);
      slab(iron, x, 0.406, 0.376, 0.021, 0.213, 0.005, 0.025, 0, -0.089);
      slab(steel, x + 0.012, 0.551, 0.345, 0.122, 0.064, 0.067);
      for (const s of sides)
        slab(
          steel,
          x + 0.012 + 0.052 * s,
          0.587,
          0.345,
          0.043,
          0.082,
          0.067,
          0,
          0,
          -s * 0.27,
        );
      for (const y of [0.127, 0.293])
        slab(leather, x - 0.009, y, 0.348, 0.084, 0.057, 0.095);
      // Hammer on the left, tool pouch on the belt.
      slab(hide, -0.264, 0.196, 0.355, 0.043, 0.417, 0.052, -0.03, 0, 0.086);
      slab(steel, -0.272, 0.391, 0.367, 0.17, 0.081, 0.073, 0, 0, 0.086);
      slab(iron, -0.267, 0.208, 0.366, 0.081, 0.081, 0.081);
      slab(hide, -0.213, 0.02, -0.125, 0.159, 0.186, 0.079, 0, 0.35);
      for (let j = 0; j < 3; j++)
        slab(
          j === 1 ? steel : tan,
          -0.224 + j * 0.036,
          0.091,
          -0.179,
          0.025,
          0.151,
          0.025,
          0,
          0.35,
        );
      slab(leather, -0.203, 0.028, -0.18, 0.143, 0.074, 0.057, 0, 0.35);
    } else if (i === 1) {
      // Waxed-canvas trauma case with white cross and rolled gauze.
      slab(0x22413a, 0, 0.197, 0.428, 0.46, 0.36, 0.152);
      slab(teal, 0, 0.195, 0.47, 0.427, 0.319, 0.121);
      slab(0x173e38, 0, 0.352, 0.492, 0.44, 0.054, 0.099);
      for (const s of sides) {
        slab(linen, s * 0.158, 0.202, 0.534, 0.026, 0.283, 0.018);
        slab(iron, s * 0.16, 0.305, 0.546, 0.058, 0.066, 0.021);
        slab(brass, s * 0.16, 0.308, 0.558, 0.041, 0.015, 0.015);
        pipe(linen, 0.249 * s, 0.23, 0.327, 0.089, 0.239);
        pipe(teal, 0.249 * s, 0.233, 0.327, 0.094, 0.047);
        pipe(tan, 0.249 * s, 0.353, 0.327, 0.048, 0.012);
      }
      slab(linen, 0, 0.192, 0.539, 0.064, 0.202, 0.027);
      slab(linen, 0, 0.192, 0.539, 0.201, 0.064, 0.027);
      pipe(linen, 0, 0.456, 0.325, 0.14, 0.447, 0, axial);
      for (const s of sides) {
        pipe(teal, s * 0.144, 0.456, 0.325, 0.153, 0.044, 0, axial);
        pipe(0xc78d62, s * 0.221, 0.456, 0.325, 0.074, 0.012, 0, axial);
      }
      slab(teal, -0.207, 0.026, -0.117, 0.151, 0.158, 0.109, 0.031, 0.34);
      slab(linen, -0.206, 0.031, -0.177, 0.034, 0.107, 0.047, 0, 0.34);
      slab(linen, -0.206, 0.031, -0.177, 0.107, 0.034, 0.047, 0, 0.34);
    } else {
      // Twin flared objectives, brass focus wheel and spare spotting scope.
      slab(hide, 0, 0.151, 0.417, 0.414, 0.265, 0.119);
      slab(leather, 0, 0.215, 0.49, 0.309, 0.074, 0.052);
      for (const s of sides) {
        const x = 0.089 * s;
        slab(iron, x, 0.196, 0.51, 0.139, 0.185, 0.079);
        pipe(iron, x, 0.204, 0.541, 0.141, 0.114, axial);
        pipe(brass, x, 0.204, 0.584, 0.152, 0.035, axial);
        pipe(coal, x, 0.204, 0.612, 0.139, 0.043, axial);
        pipe(0x349ab4, x, 0.204, 0.636, 0.105, 0.008, axial);
        oval(0xabf2f1, x + 0.012, 0.219, 0.643, 0.024, 0.032, 0.01);
        slab(tan, 0.172 * s, 0.079, 0.478, 0.04, 0.122, 0.03);
      }
      pipe(steel, 0, 0.285, 0.515, 0.053, 0.093);
      pipe(coal, 0, 0.297, 0.515, 0.059, 0.02);
      pipe(iron, -0.246, 0.241, 0.341, 0.085, 0.601, 0, 0.136);
      for (const y of [0.096, 0.275, 0.49])
        pipe(
          y > 0.4 ? brass : leather,
          -0.246 - 0.136 * (y - 0.241),
          y,
          0.341,
          0.099,
          0.045,
          0,
          0.136,
        );
      pipe(iron, -0.286, 0.536, 0.341, 0.125, 0.157, 0, 0.136);
      pipe(0x498594, -0.296, 0.616, 0.341, 0.099, 0.014, 0, 0.136);
      pipe(iron, 0.223, 0.068, -0.123, 0.115, 0.182, 0.44, 0.18);
      pipe(brass, 0.213, 0.126, -0.096, 0.118, 0.026, 0.44, 0.18);
    }
  };
}

// Swap shared geometry only on loadout changes. The receiver, magazine and
// muzzle retain their own transforms, including the reload animation.
export function dress(
  a,
  { weapon = 0, mod = 0, armour = 0, gear = 0, finish = 0 } = {},
) {
  if (a.enemy) return;
  const i = a.i;
  const stamp = [weapon, mod, armour, gear, finish].join(":");
  if (a.outfit === stamp) return;
  a.outfit = stamp;
  const key = weapon || mod || finish ? i + "." + weapon + mod + finish : i;
  if (a.commander) {
    const kit = factions.arsenal(a.kind, weapon, mod, finish);
    a.receiver.geometry = shape("rifle" + key, kit.weapon);
    a.magazine.geometry = shape("magazine" + key, kit.payload);
    a.focusMesh.geometry = shape("focus" + key, kit.focus);
    a.muzzle.position.set(0, 0, kit.muzzle);
    a.drum = kit.drum;
    a.alt = weapon;
    a.mod = mod;
  } else {
    a.receiver.geometry = shape("rifle" + key, gunBody(i, weapon, mod, finish));
    a.magazine.geometry = shape(
      "magazine" + key,
      magazineBody(i, weapon, mod, finish),
    );
    a.muzzle.position.z = barrelEnd(i, weapon, mod);
    a.drum = ((i === 0 || i === 4) && weapon === 1) || (i === 10 && !weapon);
    if (a.strings) {
      a.alt = weapon;
      a.mod = mod;
    }
  }
  const shin = shape(
    armour ? "shin" + i + "." + armour : "shin" + i,
    a.commander
      ? shinBody(3, ...factions.greaves(a.kind, armour))
      : shinBody(i, armour),
  );
  for (const leg of a.legs) leg.shin.geometry = shin;
  function attach(slot, option, model) {
    if (option) {
      const id = slot + i + ":" + option;
      const draw = model(i, option);
      if (!a[slot]) a[slot] = part(a.torso, id, draw);
      else a[slot].geometry = shape(id, draw);
    }
    if (a[slot]) a[slot].visible = !!option;
  }
  attach("armourMesh", armour, a.commander ? factions.plates : armourBody);
  attach("packMesh", gear, a.commander ? factions.pack : backpack);
}

// Keep the display rig facing the same way as the armoury survivors.
export function enemyDisplayPose(rig, role, time = 0) {
  rig.role = role;
  displayPose(rig, time);
  // Vary the carry angle and sway by the weight of the weapon.
  const swell = Math.sin(time * 2.62 + rig.i * 1.72);
  if (rig.kit?.active?.carry) {
    rig.kit.active.carry(swell);
  } else if (role === "Rifle") {
    rig.arms.position.set(0.292, 0.161 + 0.011 * swell, -0.174);
    rig.arms.rotation.set(0.452, 0.97, -0.14, "YXZ");
  } else if (role === "Gunner" || role === "Warden") {
    rig.arms.position.set(0.319, 0.168 + 0.009 * swell, -0.181);
    rig.arms.rotation.set(0.276, 0.941, -0.1, "YXZ");
  } else if (role === "Medic" || role === "Spotter") {
    rig.arms.position.set(0.288, 0.174 + 0.01 * swell, -0.145);
    rig.arms.rotation.set(-0.208, 1.016, -0.107, "YXZ");
  } else if (role === "Bulwark") {
    braceShield(rig, 0, true);
    rig.arms.position.set(0.296, 0.171 + 0.008 * swell, -0.104);
    rig.arms.rotation.set(0.913, -0.391, 0.07, "YXZ");
  } else return;
  solveGrip(rig, 0, 0);
}

// Keep the scabbard on Rei's back. The same wrapped hilt sits at the mouth
// when stowed and in the right hand for the draw, cut and recovery.
function makeSword(torso) {
  const sheath = node(torso, 0.268, 0.566, 0.311);
  sheath.rotation.set(-axial, 0, -0.707, "ZXY");
  part(sheath, "scabbard", (_, oval, slab, pipe) => {
    slab(ink, 0, 0, -0.428, 0.078, 0.089, 0.864);
    slab(0x694793, 0, 0.046, -0.428, 0.051, 0.009, 0.804);
    for (const side of sides)
      slab(violet, side * 0.036, 0, -0.428, 0.012, 0.07, 0.812);
    for (const z of [-0.02, -0.293, -0.512, -0.826]) {
      slab(
        z < -0.8 || z > -0.05 ? brass : violet,
        0,
        0,
        z,
        0.089,
        0.098,
        0.043,
      );
    }
  });
  const grip = (_, oval, slab, pipe) => {
    pipe(brass, 0, 0, 0.023, 0.173, 0.033, axial);
    pipe(ink, 0, 0, 0.175, 0.065, 0.287, axial);
    for (let j = 0; j < 6; j++)
      pipe(
        j === 5 ? brass : violet,
        0,
        0,
        0.066 + j * 0.046,
        0.071,
        0.023,
        axial,
      );
  };
  const hilt = part(sheath, "wrappedGrip", grip, gunmetal);
  const sword = node(torso);
  part(sword, "wrappedGrip", grip, gunmetal).position.z = -0.122;
  part(
    sword,
    "blade",
    (loft) => {
      loft(
        0xe0e1ff,
        0,
        0,
        -0.12,
        [
          [0, 0.095, 0.047],
          [0.613, 0.081, 0.034, 0.022],
          [0.805, 0.054, 0.018, 0.056],
          [0.904, 0.005, 0.005, 0.092],
        ],
        6,
        0.59,
        -axial,
      );
      loft(
        0xaa68fb,
        0,
        0.013,
        -0.12,
        [
          [0, 0.017, 0.048],
          [0.613, 0.015, 0.034, 0.022],
          [0.805, 0.009, 0.02, 0.056],
          [0.904, 0.002, 0.005, 0.092],
        ],
        6,
        0.59,
        -axial,
      );
    },
    lamps,
  );
  const glove = (_, oval, slab) => {
    oval(ink, 0, 0, 0, 0.149, 0.132, 0.14);
    for (let j = 0; j < 4; j++)
      slab(0x52378e, 0.054, 0.021, 0.047 - j * 0.032, 0.053, 0.082, 0.027);
  };
  part(sword, "closedHand", glove);
  const fist = part(torso, "closedHand", glove);
  fist.rotation.y = Math.PI;
  sword.visible = fist.visible = false;
  return { hilt, sword, fist };
}

// The combat layer sets the world-space arc. Pose the strike in local space
// so the blade crosses straight ahead at the exact damage frame (phase .5).
export function leapPose(a, phase, grounded = false) {
  if (!a.sword || phase <= 0 || phase >= 1) return;
  const lift = fade(phase, 0, 0.2) * (1 - fade(phase, 0.78, 1));
  const swing = fade(phase, 0.32, 0.68) * 2 - 1;
  const reach = 1 - swing * swing;
  const draw = fade(phase, 0.055, 0.294);
  const recover = fade(phase, 0.672, 0.936);
  const hold = draw * (1 - recover);
  const drawn = phase > 0.055 && phase < 0.936;
  a.arms.visible = a.hilt.visible = !drawn;
  a.sword.visible = a.fist.visible = drawn;
  if (!grounded)
    for (const { s, thigh, shin, foot } of a.legs) {
      A.set(s * 0.113, 0, 0).add(a.pelvis.position);
      foot.position.lerp(
        P.set(
          s * 0.2,
          s === 1 ? 0.473 + 0.09 * draw : 0.327 + 0.071 * reach,
          s === 1 ? 0.426 - 0.25 * recover : -0.18 + 0.44 * recover,
        ),
        lift,
      );
      foot.rotation.x -= lift * (s === 1 ? 1.3 : 0.55);
      chain(thigh, shin, A, foot.position, P.set(s * 0.34, 0.38, -1), 0.435);
    }
  if (!drawn) return;
  if (!grounded) {
    a.torso.rotation.set(
      -0.16 - 0.14 * hold - 0.14 * reach,
      0.47 * swing * hold,
      -0.14 * reach,
      "YXZ",
    );
    a.head.rotation.set(0.17 + 0.09 * hold, -0.43 * swing * hold, 0);
  }
  a.sword.position.set(
    0.11 - 0.36 * swing,
    0.347 - 0.204 * swing,
    -0.36 - 0.226 * reach,
  );
  a.sword.position.lerp(P.set(0.397, 0.681, 0.128), 1 - draw);
  a.sword.position.lerp(P.set(0.311, 0.397, -0.35), recover);
  a.sword.rotation.set(
    0.217 - 0.396 * swing - 0.48 * (1 - draw) + 0.55 * recover,
    1.064 * swing - 0.36 * (1 - draw) - 1.856 * recover,
    0.308 - 0.53 * swing,
    "YXZ",
  );
  a.fist.position.set(-0.48, 0.204, 0.23 - 0.24 * swing - 0.21 * recover);
  for (const { s, upper, lower } of a.sleeves) {
    A.set(s * (a.i === 12 ? 0.305 : 0.237), 0.397, 0);
    chain(
      upper,
      lower,
      A,
      s === 1 ? a.sword.position : a.fist.position,
      P.set(s * 0.61, -1, 0.3),
      0.345,
    );
  }
}
