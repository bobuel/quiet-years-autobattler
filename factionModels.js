import * as T from "three";
import { bowDimensions } from "./recruitModels.js";

// Shared faction uniforms and weapons. All detailing is baked into the same
// joint meshes as the original raiders, except independently moving pieces.
const factions = [
  // specialist, commander, livery, enamel, metal trim, lamp
  ["Scorcher", "Rook", 0x501620, 0xe02a31, 0xf7c58d, 0xff6338],
  ["Harpooner", "Kraken", 0x103240, 0x07898e, 0xe6a353, 0x60fff4],
  ["Welder", "Furnace", 0x363b40, 0xf05a0c, 0xffbb33, 0xffbd26],
  ["Hunter", "Stag", 0x193d32, 0x5e963b, 0xffd588, 0xb7ff55],
  ["Hexer", "Oracle", 0x2a164b, 0x8544cb, 0xe8acc8, 0xe689ff],
  ["Sentinel", "Regent", 0x650e1f, 0xd6212f, 0xf9bc42, 0xffea93],
];
const both = [-1, 1],
  metal = 0x26323a,
  black = 0x101a20,
  silver = 0xb9c9bd,
  ivory = 0xffefca,
  leather = 0x643018,
  gold = 0xcb7929,
  PI = Math.PI,
  axial = PI / 2;
export const known = (role) =>
  factions.some(([specialist, boss]) => role === specialist || role === boss);

// Retain the original folds, seams and rivets. The worn red fabric and
// camouflage get a faction dye, with only a colour buffer per variant.
const tints = new WeakMap();
function dye(mesh, index) {
  const original = (mesh.userData.undyed ??= mesh.geometry);
  if (!factions[index]) {
    mesh.geometry = original;
    return;
  }
  if (!tints.has(original)) tints.set(original, []);
  const variants = tints.get(original);
  if (!variants[index]) {
    const [, , base, paint, trim, light] = factions[index];
    const copy = new T.BufferGeometry();
    copy.setIndex(original.index);
    for (const [key, attr] of Object.entries(original.attributes))
      copy.setAttribute(key, attr);
    const colors = original.attributes.color.clone();
    const fabric = new T.Color(paint),
      shade = new T.Color(base),
      accent = new T.Color(trim),
      lamp = new T.Color(light),
      tone = new T.Color();
    for (let j = 0; j < colors.count; j++) {
      const r = colors.getX(j),
        g = colors.getY(j),
        b = colors.getZ(j);
      // Tint rust, crimson and oxblood. Preserve brass, skin and leather.
      if (r < 0.09 || g > 0.36 * r || b > 0.23 * r) continue;
      if (mesh.material.isMeshBasicMaterial) tone.copy(lamp);
      else if (r > 0.45 && g > r * 0.22) tone.copy(accent);
      else tone.copy(shade).lerp(fabric, Math.min(1, r * 1.7 + 0.08));
      colors.setXYZ(j, tone.r, tone.g, tone.b);
    }
    copy.setAttribute("color", colors);
    variants[index] = copy;
  }
  mesh.geometry = variants[index];
}

export function uniform(a, part) {
  const k = a.kit;
  if (k.faction !== a.faction) {
    if (k.uniform) k.uniform.visible = false;
    k.faction = a.faction;
    for (const { upper } of a.sleeves) dye(upper, k.faction);
    dye(a.jacket, k.faction);
    dye(k.baseMask, k.faction);
    const palette = factions[k.faction];
    if (palette) {
      const [, , base, paint, trim] = palette;
      const cache = (k.uniforms ??= []);
      k.uniform = cache[k.faction] ??= part(
        a.torso,
        "colours" + k.faction,
        (_, o, b) => {
          for (let s of both) {
            b(
              paint,
              s * 0.211,
              0.022,
              -0.006,
              0.125,
              0.102,
              0.172,
              0,
              0.22 * s,
              0.19 * s,
            );
            b(
              trim,
              s * 0.205,
              0.053,
              -0.091,
              0.055,
              0.053,
              0.03,
              0,
              0.22 * s,
              0.785,
            );
          }
          b(trim, 0, 0.047, -0.193, 0.091, 0.09, 0.022, 0, 0, 0.785);
          b(base, 0, 0.047, -0.206, 0.053, 0.053, 0.018, 0, 0, 0.785);
        },
      );
    } else k.uniform = null;
  }
  // Support classes retain their medical, riot and gunner colour coding.
  if (["Raider", "Rifle", "Captain"].includes(a.role)) {
    for (const mesh of k.active.parts) dye(mesh, k.faction);
  }
  if (k.uniform) k.uniform.visible = !k.active?.pattern;
}

function tools(l, o, b, p) {
  // Align a tapered tube to a 3D segment. Also used for horns and bow limbs.
  function rod(c, x, y, z, u, v, w, d, e = d, n = 7) {
    const dx = u - x,
      dy = v - y,
      dz = w - z,
      h = Math.hypot(dx, dy, dz);
    l(
      c,
      x,
      y,
      z,
      [
        [0, d, d, 0, 0.79],
        [h, e, e],
      ],
      n,
      1,
      Math.atan2(dz, dy),
      0,
      -Math.asin(dx / h),
    );
  }
  function arc(c, x, y, z, r, d, n = 16, a = 0, end = 2 * PI) {
    for (let j = 0; j < n; j++) {
      const h = a + ((end - a) * j) / n,
        k = a + ((end - a) * (j + 1)) / n;
      rod(
        c,
        x + r * Math.cos(h),
        y + r * Math.sin(h),
        z,
        x + r * Math.cos(k),
        y + r * Math.sin(k),
        z,
        d,
        d,
        5,
      );
    }
  }
  return { l, o, b, p, rod, arc };
}

export function build(a, part, gunmetal, lamps, role = a.role) {
  const index = factions.findIndex(([s, b]) => s === role || b === role);
  const [, leader, base, paint, trim, light] = factions[index],
    boss = role === leader;
  const [jack, dive, forge, wood, mage, royal] = factions.map(
    (_, i) => i === index,
  );
  const parts = [],
    updates = [];
  function add(parent, id, draw, material = gunmetal) {
    const mesh = part(
      parent,
      role + id,
      (...args) => draw(tools(...args)),
      material,
    );
    parts.push(mesh);
    return mesh;
  }
  const skin = wood ? leather : royal ? gold : metal;
  const heavy = boss && !wood && !mage;
  const width = heavy ? 1.15 : boss ? 1.05 : 1;
  const mantle = wood || mage || royal;
  // Replaces the raincoat to leave room for the cape, stacks or pressure tanks.
  add(a.torso, "coat", function armour({ l, o, b, p, rod }) {
    l(
      base,
      0,
      0,
      0,
      [
        [-0.127, 0.546, 0.393, 0, 0.64],
        [-0.07, 0.52, 0.38],
        [0.1, 0.456, 0.352],
        [0.39, 0.568, 0.357],
        [0.496, 0.31, 0.26],
      ],
      12,
      0.72,
    );
    p(black, 0, 0.548, 0, 0.218, 0.223);
    l(
      skin,
      0,
      0,
      0,
      [
        [0.103, 0.461, 0.357],
        [0.227, 0.532, 0.429],
        [0.362, 0.615, 0.459],
        [0.448, 0.577, 0.383],
      ],
      10,
      0.61,
    );
    l(
      black,
      0,
      0,
      0,
      [
        [0.005, 0.498, 0.4],
        [0.096, 0.501, 0.402],
      ],
      10,
      0.69,
    );
    b(trim, 0, 0.048, -0.215, 0.104, 0.105, 0.046, 0, 0, 0.785);
    b(base, 0, 0.048, -0.243, 0.06, 0.059, 0.019, 0, 0, 0.785);
    for (let s of both) {
      b(
        leather,
        0.188 * s,
        0.029,
        -0.153,
        0.119,
        0.15,
        0.09,
        0,
        -s * 0.41,
        s * 0.06,
      );
      b(trim, 0.188 * s, 0.056, -0.2, 0.068, 0.032, 0.051, 0, -s * 0.41);
      rod(paint, s * 0.24, 0.427, -0.192, 0, 0.23, -0.233, 0.086, 0.05);
      rod(trim, s * 0.197, 0.345, -0.222, 0, 0.181, -0.229, 0.023);
      if (mantle) {
        const x = s * 0.179;
        // Split tails and a contrasting silk lining visible on the turntable.
        for (let j = 0; j < 3; j++) {
          const dx = x + j * 0.088 * s;
          const drop = boss ? 0.72 : 0.36;
          l(
            j === 1 ? base : paint,
            dx,
            0,
            0.248,
            [
              [-drop + 0.069 * j, 0.195, 0.091, 0.17, 0.52],
              [-drop + 0.077 * j, 0.208, 0.093, 0.17],
              [0.322, 0.12, 0.189, -0.031],
              [0.465, 0.081, 0.051, -0.08],
            ],
            6,
            0.68,
            0.084,
            0,
            s * 0.124,
          );
        }
        b(trim, s * 0.22, 0.443, -0.181, 0.131, 0.118, 0.063, 0.12, 0, 0.79);
      } else {
        const h = forge && boss ? 0.897 : dive ? 0.701 : 0.617;
        const x = s * (boss ? 0.245 : 0.138);
        l(paint, x, 0, 0.24, [
          [0.049, 0.177, 0.154],
          [0.095, 0.22, 0.21],
          [h - 0.089, 0.22, 0.21],
          [h - 0.024, 0.134, 0.14],
        ]);
        for (const y of [0.134, h - 0.119]) p(skin, x, y, 0.24, 0.236, 0.078);
        p(trim, x, h - 0.033, 0.24, 0.143, 0.065);
        p(black, x, h + 0.011, 0.24, 0.119, 0.036);
        if (!boss || jack)
          rod(metal, x, h, 0.24, s * 0.147, 0.547, 0.058, 0.045);
      }
      if (boss) {
        // Armour skirts frame the legs. A high split leaves the knees free.
        const x = 0.201 * s;
        l(
          heavy ? skin : base,
          x,
          -0.014,
          -0.143,
          [
            [-0.261, 0.116, 0.075, -0.086, 0.57],
            [-0.215, 0.173, 0.106, -0.069],
            [-0.003, 0.166, 0.124],
            [0.041, 0.121, 0.072],
          ],
          8,
          0.33,
          0,
          0,
          s * 0.189,
        );
        for (let j = 0; j < 3; j++)
          b(
            j === 2 ? trim : paint,
            x + s * j * 0.012,
            -0.084 - j * 0.055,
            -0.225 - 0.021 * j,
            0.147,
            0.032,
            0.024,
            0.207,
            0,
            s * 0.224,
          );
      }
      const x = s * (heavy ? 0.337 : 0.287);
      if (mage && boss) {
        o(base, x, 0.456, 0, 0.285, 0.255, 0.377);
        rod(base, x, 0.401, 0, x + 0.149 * s, 0.387, -0.099, 0.219, 0.168);
        for (let j = 0; j < 3; j++) {
          const dx = x + s * 0.075 * j;
          rod(
            paint,
            dx,
            0.342,
            -0.136,
            dx + s * 0.076,
            0.579 + j * 0.049,
            -0.07,
            0.153,
            0.008,
          );
          rod(
            trim,
            dx,
            0.321,
            -0.193,
            dx + s * 0.051,
            0.513 + j * 0.034,
            -0.124,
            0.03,
            0.008,
          );
        }
      } else if (wood || mage) {
        // Layered feather / leaf silhouette.
        for (let j = 0; j < (boss ? 6 : 3); j++) {
          const r = 0.048 * j;
          l(
            j % 2 ? base : paint,
            x + s * r,
            0.453 - r * 0.64,
            0.05 - j * 0.038,
            [
              [-0.21, 0.032, 0.024],
              [-0.059, 0.137, 0.207],
              [0.08, 0.059, 0.075],
            ],
            6,
            0.79,
            0,
            0,
            s * 0.598,
          );
          rod(
            trim,
            x + s * r,
            0.5 - r * 0.64,
            -0.054 - j * 0.038,
            x + s * (r + 0.069),
            0.34 - r * 0.64,
            -0.055 - j * 0.038,
            0.019,
            0.007,
          );
        }
      } else {
        const size = heavy ? 0.362 : 0.248;
        for (let j = 0; j < (heavy ? 3 : 2); j++) {
          const y = 0.336 + j * 0.069;
          b(
            j === 1 ? paint : skin,
            x,
            y,
            0,
            size,
            0.122,
            size + 0.043,
            0,
            0,
            -s * 0.222,
          );
          b(
            trim,
            x,
            y,
            -size * 0.5 - 0.023,
            size * 0.76,
            0.02,
            0.02,
            0,
            0,
            -s * 0.222,
          );
        }
        if (jack || royal)
          for (let j = 0; j < 3; j++) {
            const u = x + 0.075 * (j - 1) * s;
            rod(
              trim,
              u,
              heavy ? 0.507 : 0.461,
              -0.023,
              u + s * (0.037 + j * 0.045),
              (heavy ? 0.71 : 0.541) - 0.04 * j,
              -0.03,
              0.088,
              0.005,
            );
          }
        if (forge)
          for (let j = -1; j <= 1; j++)
            b(
              black,
              x + 0.071 * j,
              0.427 - 0.012 * s * j,
              -size * 0.5 - 0.04,
              0.036,
              0.124,
              0.018,
              0,
              0,
              0.38,
            );
      }
    }
    if (!mantle) {
      // Rear identification plate on the air and fuel bottles.
      const z = forge && boss ? 0.387 : 0.354;
      b(metal, 0, 0.314, z, boss ? 0.47 : 0.331, 0.242, 0.069);
      b(base, 0, 0.314, z + 0.032, 0.258, 0.22, 0.044);
      if (jack) {
        b(trim, 0, 0.318, z + 0.062, 0.128, 0.111, 0.018);
        for (let j = -1; j <= 1; j++)
          b(trim, j * 0.051, 0.383, z + 0.063, 0.031, 0.038, 0.018);
        b(base, 0, 0.317, z + 0.078, 0.052, 0.052, 0.016, 0, 0, 0.785);
        b(trim, 0, 0.249, z + 0.065, 0.166, 0.03, 0.019);
      } else if (dive) {
        rod(trim, 0, 0.219, z + 0.063, 0, 0.415, z + 0.063, 0.024);
        for (let s of both) {
          rod(trim, 0, 0.272, z + 0.063, 0.078 * s, 0.318, z + 0.063, 0.024);
          rod(
            trim,
            0.078 * s,
            0.318,
            z + 0.063,
            0.078 * s,
            0.387,
            z + 0.063,
            0.024,
          );
          rod(
            trim,
            0.078 * s,
            0.358,
            z + 0.063,
            0.081 * s,
            0.403,
            z + 0.063,
            0.046,
            0.003,
          );
        }
      } else {
        b(trim, 0, 0.277, z + 0.063, 0.112, 0.031, 0.022);
        b(trim, 0, 0.304, z + 0.063, 0.062, 0.059, 0.022);
        b(trim, 0, 0.351, z + 0.063, 0.19, 0.05, 0.022);
        b(trim, -0.083, 0.334, z + 0.063, 0.08, 0.024, 0.022, 0, 0, -0.371);
      }
    }
    if (mantle) {
      l(
        base,
        0,
        0,
        0.255,
        [
          [boss ? -0.62 : -0.292, 0.571, 0.149, 0.147, 0.46],
          [0.16, 0.607, 0.138, 0.013],
          [0.499, 0.375, 0.143, -0.084],
        ],
        10,
        0.51,
      );
      o(paint, 0, 0.49, 0, 0.596, 0.159, 0.51);
      o(base, 0, 0.544, 0.031, 0.522, 0.119, 0.46);
      // The turntable also shows the emblems sewn into each mantle.
      const y = boss ? -0.063 : 0.105,
        z = boss ? 0.395 : 0.364;
      if (mage) {
        for (let s of both) {
          rod(trim, -0.173, y, z, 0, y + 0.102 * s, z - 0.02 * s, 0.022);
          rod(trim, 0.173, y, z, 0, y + 0.102 * s, z - 0.02 * s, 0.022);
        }
        b(paint, 0, y, z, 0.103, 0.103, 0.036, -0.126, 0, 0.785);
        b(trim, 0, y, z + 0.021, 0.055, 0.055, 0.018, -0.126, 0, 0.785);
      } else if (royal) {
        for (let s of both) {
          rod(
            trim,
            0.138 * s,
            y + 0.09,
            z - 0.025,
            0.11 * s,
            y - 0.071,
            z + 0.012,
            0.038,
          );
          rod(
            trim,
            0.138 * s,
            y + 0.09,
            z - 0.025,
            0.074 * s,
            y + 0.012,
            z,
            0.038,
          );
          rod(trim, 0.074 * s, y + 0.012, z, 0, y + 0.139, z - 0.022, 0.04);
        }
        rod(
          trim,
          -0.124,
          y - 0.071,
          z + 0.012,
          0.124,
          y - 0.071,
          z + 0.012,
          0.038,
        );
        rod(
          trim,
          -0.114,
          y - 0.119,
          z + 0.024,
          0.114,
          y - 0.119,
          z + 0.024,
          0.021,
        );
      } else {
        b(trim, 0, y - 0.029, z + 0.032, 0.126, 0.121, 0.044, -0.144, 0, 0.785);
        for (let s of both) {
          rod(trim, 0, y, z + 0.02, 0.139 * s, y + 0.087, z, 0.03);
          rod(
            trim,
            0.107 * s,
            y + 0.064,
            z,
            0.147 * s,
            y + 0.187,
            z - 0.012,
            0.031,
            0.009,
          );
          rod(
            trim,
            0.049 * s,
            y + 0.04,
            z,
            0.053 * s,
            y + 0.147,
            z - 0.012,
            0.03,
            0.009,
          );
          // Exposed fletching behind the right shoulder.
          for (let j = 0; j < 3; j++) {
            const u = j * 0.061 - 0.052;
            rod(
              leather,
              0.133 * s + u,
              0.221,
              0.191,
              0.293 * s + u,
              0.757,
              0.139,
              0.024,
            );
            rod(
              paint,
              0.266 * s + u,
              0.632,
              0.141,
              0.307 * s + u,
              0.794,
              0.132,
              0.06,
              0.016,
            );
          }
        }
      }
    } else {
      p(paint, 0, 0.484, 0, 0.5, 0.092);
      p(trim, 0, 0.524, 0, 0.52, 0.038);
    }
    if (dive) {
      p(gold, 0, 0.552, 0, boss ? 0.575 : 0.427, 0.092);
      p(trim, 0, 0.582, 0, boss ? 0.561 : 0.437, 0.033);
    }
  });
  // Most faces have recessed glowing slits. The diver and mystics instead
  // use a single focal point aligned to the shared headshot height.
  add(a.head, "mask", function helmet({ l, o, b, p, rod, arc }) {
    if (jack) {
      // Salvaged exhaust pipes, respirator jaw and a riveted iron mohawk.
      o(black, 0, 0.005, 0, 0.351, 0.383, 0.355);
      l(
        paint,
        0,
        0,
        0,
        [
          [0.032, 0.397, 0.416],
          [0.113, 0.377, 0.389],
          [0.181, 0.245, 0.287],
          [0.2, 0.118, 0.193],
        ],
        12,
        0.69,
      );
      b(metal, 0, 0.052, -0.171, 0.369, 0.095, 0.116);
      b(trim, 0, 0.1, -0.222, 0.362, 0.025, 0.029);
      l(
        silver,
        0,
        0,
        -0.125,
        [
          [-0.145, 0.137, 0.116],
          [-0.086, 0.245, 0.159],
          [-0.035, 0.269, 0.185],
        ],
        8,
        0.5,
      );
      if (boss) {
        for (let j = -2; j <= 2; j++)
          b(
            black,
            0.039 * j,
            -0.085,
            -0.21,
            0.02,
            0.093 - 0.014 * Math.abs(j),
            0.031,
            0,
            0,
            -j * 0.121,
          );
        for (let j = -2; j <= 3; j++) {
          const h = 0.439 - 0.013 * j * j;
          rod(paint, 0, 0.13, j * 0.047, 0, h, j * 0.096, 0.113, 0.015);
          rod(
            silver,
            0,
            0.146,
            j * 0.047,
            0,
            h * 0.77,
            j * 0.079,
            0.123,
            0.058,
          );
        }
      } else {
        p(metal, 0, -0.078, -0.203, 0.124, 0.093, axial);
        p(trim, 0, -0.078, -0.256, 0.095, 0.027, axial);
        p(black, 0, -0.078, -0.272, 0.076, 0.011, axial);
      }
      for (let s of both) {
        p(black, 0.135 * s, -0.08, -0.122, 0.124, 0.119, axial);
        p(paint, 0.135 * s, -0.08, -0.183, 0.121, 0.033, axial);
        if (boss) {
          rod(
            trim,
            0.155 * s,
            0.119,
            -0.037,
            0.294 * s,
            0.302,
            -0.036,
            0.091,
            0.005,
          );
          rod(
            trim,
            0.161 * s,
            0.04,
            0.031,
            0.308 * s,
            0.111,
            0.077,
            0.075,
            0.009,
          );
          b(
            paint,
            0.077 * s,
            0.094,
            -0.228,
            0.192,
            0.056,
            0.044,
            0,
            0,
            0.278 * s,
          );
        } else {
          p(trim, 0.08 * s, 0.037, -0.238, 0.129, 0.047, axial);
          p(black, 0.08 * s, 0.037, -0.264, 0.102, 0.026, axial);
        }
      }
    } else if (dive) {
      if (boss) {
        o(gold, 0, 0.027, 0, 0.508, 0.506, 0.489, 0, 0, 0, 14);
        p(metal, 0, 0.024, -0.168, 0.407, 0.152, axial);
        p(trim, 0, 0.024, -0.242, 0.399, 0.061, axial);
        p(black, 0, 0.024, -0.274, 0.345, 0.034, axial);
        for (let j = 0; j < 10; j++) {
          const t = (j * PI) / 5;
          p(
            silver,
            0.18 * Math.cos(t),
            0.024 + 0.18 * Math.sin(t),
            -0.277,
            0.021,
            0.019,
            axial,
          );
        }
        for (let s of both) {
          p(skin, s * 0.217, 0.022, 0, 0.207, 0.118, 0, axial);
          p(paint, s * 0.281, 0.022, 0, 0.149, 0.048, 0, axial);
          rod(black, s * 0.214, 0.07, 0.038, s * 0.302, -0.125, -0.127, 0.069);
          rod(
            black,
            s * 0.302,
            -0.125,
            -0.127,
            s * 0.142,
            -0.325,
            -0.188,
            0.069,
          );
          rod(
            trim,
            s * 0.301,
            -0.126,
            -0.126,
            s * 0.264,
            -0.171,
            -0.142,
            0.081,
          );
          for (let j = -1; j <= 1; j++) {
            const x = 0.081 * j;
            rod(
              gold,
              s < 0 ? x : -0.145,
              s < 0 ? -0.122 : 0.024 + x,
              -0.301,
              s < 0 ? x : 0.145,
              s < 0 ? 0.172 : 0.024 + x,
              -0.301,
              0.021,
            );
          }
        }
        p(trim, 0, 0.264, 0.009, 0.189, 0.046);
        p(paint, 0, 0.302, 0.009, 0.08, 0.04);
      } else {
        o(black, 0, 0, 0, 0.334, 0.37, 0.361);
        o(paint, 0, 0.133, 0.027, 0.353, 0.235, 0.366);
        p(base, 0, 0.131, 0, 0.397, 0.082);
        p(trim, 0, 0.103, 0, 0.405, 0.019);
        b(metal, 0, 0.04, -0.156, 0.335, 0.103, 0.125);
        b(paint, 0, -0.084, -0.145, 0.244, 0.105, 0.092);
        for (let s of both) {
          p(trim, s * 0.132, -0.077, -0.167, 0.104, 0.061, axial);
          rod(
            trim,
            s * 0.147,
            0.03,
            -0.089,
            s * 0.267,
            0.215,
            0.096,
            0.057,
            0.012,
          );
        }
      }
    } else if (forge) {
      // Kiln helmet, hinged welding visor, slit vents and side latches.
      const w = boss ? 0.456 : 0.355;
      l(
        metal,
        0,
        0,
        0,
        [
          [-0.155, 0.302, 0.273],
          [-0.045, w, 0.392],
          [0.156, w, 0.37],
          [0.199, 0.307, 0.262],
        ],
        8,
        0.29,
      );
      b(paint, 0, 0.109, -0.095, w + 0.035, 0.142, 0.32);
      b(black, 0, 0.036, -0.211, w - 0.037, 0.152, 0.104);
      b(trim, 0, 0.115, -0.267, w, 0.03, 0.026);
      if (boss) {
        for (let j = -2; j <= 2; j++) {
          b(gold, 0.058 * j, -0.085, -0.211, 0.048, 0.106, 0.047);
          b(black, 0.058 * j, -0.09, -0.239, 0.029, 0.089, 0.029);
        }
        for (let j = -1; j <= 1; j++)
          b(black, j * 0.094, 0.173, -0.016, 0.048, 0.107, 0.25);
      } else {
        b(paint, 0, -0.081, -0.168, 0.312, 0.173, 0.08);
        for (let j = -1; j <= 1; j++)
          b(black, 0, -0.083 + j * 0.034, -0.211, 0.205, 0.019, 0.019);
      }
      for (let s of both) {
        p(trim, s * w * 0.515, 0.031, 0, 0.119, 0.074, 0, axial);
        if (boss)
          b(
            paint,
            s * 0.177,
            -0.026,
            -0.166,
            0.094,
            0.219,
            0.135,
            0,
            0,
            -s * 0.22,
          );
      }
    } else if (wood || mage) {
      // A pointed hood and a porcelain mask. Fallow stag wears a bone snout.
      l(
        base,
        0,
        0,
        0,
        [
          [-0.18, 0.464, 0.405, 0.068],
          [-0.016, 0.358, 0.393],
          [0.12, 0.387, 0.396],
          [0.224, 0.28, 0.351, 0.045],
          [boss && mage ? 0.317 : 0.249, 0.049, 0.16, 0.142],
        ],
        10,
        0.76,
      );
      o(black, 0, 0, -0.15, 0.342, 0.333, 0.149);
      for (let s of both) {
        rod(paint, s * 0.171, -0.148, -0.139, s * 0.148, 0.112, -0.172, 0.073);
        rod(paint, s * 0.148, 0.112, -0.172, 0, 0.216, -0.113, 0.073, 0.119);
        rod(trim, s * 0.165, 0.074, -0.221, 0, 0.177, -0.192, 0.02);
        if (wood) {
          if (boss) {
            rod(
              ivory,
              s * 0.131,
              0.047,
              -0.168,
              s * 0.282,
              0.127,
              0.011,
              0.086,
              0.011,
            );
            b(
              ivory,
              s * 0.062,
              0.091,
              -0.216,
              0.185,
              0.066,
              0.111,
              0,
              0.21 * s,
              0.288 * s,
            );
            rod(
              ivory,
              s * 0.127,
              0.034,
              -0.208,
              s * 0.059,
              -0.082,
              -0.233,
              0.052,
              0.071,
            );
          } else {
            for (let j = 0; j < 3; j++)
              rod(
                paint,
                s * 0.139,
                0.021,
                0.038,
                s * (0.227 + j * 0.04),
                0.329 - 0.052 * j,
                0.181,
                0.078,
                0.012,
              );
          }
        } else {
          l(
            paint,
            s * 0.115,
            0,
            -0.222,
            [
              [-0.139, 0.011, 0.038],
              [0.019, 0.054, 0.063],
              [0.101, 0.018, 0.031],
            ],
            6,
          );
          p(trim, s * 0.146, -0.119, -0.137, 0.05, 0.142);
        }
      }
      if (wood && boss) {
        l(
          ivory,
          0,
          0,
          -0.231,
          [
            [-0.156, 0.097, 0.107, -0.061],
            [-0.094, 0.15, 0.141, -0.054],
            [0.044, 0.069, 0.088],
            [0.133, 0.122, 0.106],
          ],
          8,
          0.71,
        );
        b(black, 0, -0.128, -0.355, 0.061, 0.039, 0.02);
      } else if (wood) {
        b(leather, 0, -0.063, -0.199, 0.261, 0.118, 0.077, 0.044);
        rod(trim, -0.112, -0.047, -0.242, 0, -0.102, -0.245, 0.02);
        rod(trim, 0.112, -0.047, -0.242, 0, -0.102, -0.245, 0.02);
      } else {
        if (boss) {
          b(gold, 0, 0.014, -0.198, 0.181, 0.182, 0.07, 0, 0, 0.785);
          b(base, 0, 0.014, -0.241, 0.159, 0.159, 0.042, 0, 0, 0.785);
          arc(trim, 0, 0.014, -0.264, 0.077, 0.015, 12);
        }
        b(trim, 0, 0.168, -0.213, 0.073, 0.073, 0.032, 0, 0, 0.785);
      }
    } else {
      // Crown guard great helm with a split grille and parade crest.
      l(
        boss ? gold : metal,
        0,
        0,
        0,
        [
          [-0.151, 0.252, 0.292, -0.033],
          [-0.014, 0.341, 0.422],
          [0.144, 0.353, 0.371],
          [0.21, 0.241, 0.26],
          [0.238, 0.073, 0.133],
        ],
        10,
        0.62,
      );
      b(black, 0, 0.027, -0.178, 0.343, 0.093, 0.129);
      for (let s of both) {
        b(
          trim,
          0.087 * s,
          0.091,
          -0.199,
          0.214,
          0.062,
          0.087,
          0,
          0.21 * s,
          0.173 * s,
        );
        b(
          skin,
          0.069 * s,
          -0.071,
          -0.191,
          0.174,
          0.134,
          0.071,
          0.196,
          0.437 * s,
          s * 0.055,
        );
        for (let j = 1; j <= 3; j++)
          b(
            black,
            s * 0.033 * j,
            -0.067,
            -0.235 + j * 0.009,
            0.013,
            0.086,
            0.022,
            0.149,
            0,
            0.105 * s,
          );
        p(trim, s * 0.161, 0.047, 0, 0.126, 0.054, 0, axial);
        if (boss) {
          for (let j = 0; j < 3; j++) {
            rod(
              trim,
              s * 0.167,
              0.035 + j * 0.047,
              0.064,
              s * (0.362 - 0.025 * j),
              0.214 + 0.061 * j,
              0.183,
              0.074,
              0.007,
            );
          }
        } else {
          for (let j = 0; j < 4; j++)
            rod(
              paint,
              0,
              0.206,
              0.019,
              0,
              0.353 - 0.04 * j,
              j * 0.109,
              0.109,
              0.04,
            );
        }
      }
      b(trim, 0, 0.001, -0.253, 0.042, 0.217, 0.052);
      if (boss) {
        p(gold, 0, 0.17, 0, 0.455, 0.097);
        p(trim, 0, 0.209, 0, 0.468, 0.044);
        for (let j = 0; j < 8; j++) {
          const t = (j * PI) / 4,
            x = Math.sin(t),
            z = Math.cos(t);
          const h = j % 2 ? 0.339 : 0.457;
          rod(
            trim,
            x * 0.187,
            0.219,
            z * 0.187,
            x * 0.251,
            h,
            z * 0.251,
            0.12,
            0.012,
            5,
          );
          o(paint, x * 0.24, h - 0.034, z * 0.24, 0.055, 0.058, 0.055);
        }
        b(paint, 0, 0.221, -0.247, 0.09, 0.09, 0.051, 0, 0, 0.785);
      }
    }
  });
  const eyes = add(
    a.head,
    "sight",
    ({ b, p }) => {
      if (dive && boss) p(light, 0, 0.024, -0.289, 0.29, 0.01, axial);
      else if (jack && !boss)
        for (let s of both)
          p(light, s * 0.08, 0.037, -0.28, 0.08, 0.015, axial);
      else if (mage && boss) {
        b(light, 0, 0.014, -0.267, 0.079, 0.079, 0.027, 0, 0, 0.785);
        b(light, 0, 0.168, -0.234, 0.041, 0.041, 0.039, 0, 0, 0.785);
      } else if (forge) {
        b(light, 0, 0.037, -0.265, boss ? 0.307 : 0.248, 0.048, 0.017);
        if (boss)
          for (let j = -2; j <= 2; j++)
            b(light, 0.058 * j, -0.085, -0.254, 0.017, 0.066, 0.018);
      } else
        for (let s of both)
          b(
            light,
            0.073 * s,
            0.028,
            wood || royal || jack ? -0.247 : mage ? -0.234 : -0.225,
            0.114,
            0.037,
            0.025,
            0,
            0,
            s * 0.214,
          );
    },
    lamps,
  );

  // Six silhouettes on a common shoulder / offhand rig. Crossbow and staff
  // trade the rifle stock and magazine for a cord and a floating focus.
  const muzzle = wood
    ? -1.048
    : dive
      ? -1.198
      : royal
        ? -1.13
        : mage
          ? -0.976
          : heavy
            ? -1.006
            : -0.947;
  if (a.enemy)
    add(a.arms, "weapon", function weapon({ l, o, b, p, rod }) {
      if (wood || mage) {
        o(metal, 0, -0.092, -0.245, 0.122, 0.136, 0.117);
        b(leather, 0, -0.055, -0.245, 0.046, 0.174, 0.06);
        p(leather, 0, 0, -0.366, 0.072, 0.706, axial);
        for (let j = 0; j < 4; j++)
          p(trim, 0, 0, -0.069 - j * 0.162, 0.084, 0.035, axial);
      }
      if (wood) {
        b(base, 0, 0.012, -0.447, 0.11, 0.084, 0.539);
        p(black, 0, 0, -0.778, 0.034, 0.348, axial);
        rod(silver, 0, 0, -0.891, 0, 0, muzzle, 0.109, 0.001);
        const k = boss ? 0.599 : 0.389;
        for (let s of both) {
          rod(trim, 0, 0, -0.687, s * k * 0.51, s * 0.149, -0.608, 0.089, 0.06);
          rod(
            skin,
            s * k * 0.51,
            s * 0.149,
            -0.608,
            s * k,
            s * 0.246,
            -0.485,
            0.073,
            0.032,
          );
          rod(
            trim,
            s * k,
            s * 0.246,
            -0.485,
            s * k * 1.066,
            s * 0.291,
            -0.55,
            0.047,
            0.012,
          );
          rod(ivory, s * k, s * 0.246, -0.485, 0, 0.025, -0.192, 0.008);
          rod(paint, 0, 0.029, -0.221, 0.074 * s, 0.054, -0.101, 0.036, 0.013);
        }
      } else if (mage) {
        p(gold, 0, 0, -0.669, 0.133, 0.146, axial);
        for (let j = 0; j < 4; j++) {
          const x = Math.cos(j * axial),
            y = Math.sin(j * axial);
          rod(
            trim,
            x * 0.037,
            y * 0.037,
            -0.667,
            x * 0.142,
            y * 0.142,
            -0.826,
            0.056,
            0.038,
          );
          rod(
            trim,
            x * 0.142,
            y * 0.142,
            -0.826,
            x * 0.116,
            y * 0.116,
            -0.962,
            0.038,
            0.003,
          );
        }
        o(gold, 0, 0, -0.016, 0.122, 0.123, 0.121);
      } else if (dive) {
        p(paint, 0, 0, -0.481, 0.151, 0.45, axial);
        p(metal, 0, 0, -0.774, 0.111, 0.29, axial);
        p(gold, 0, -0.117, -0.355, 0.227, 0.189, 0, axial);
        for (let j = 0; j < 4; j++)
          p(trim, 0, 0, -0.664 - 0.071 * j, 0.139, 0.024, axial);
        rod(silver, 0, 0, -0.833, 0, 0, -1.078, 0.043);
        rod(trim, 0, 0, -1.046, 0, 0, muzzle, 0.118, 0.003);
        for (let s of both) {
          p(base, 0.099 * s, -0.117, -0.355, 0.153, 0.022, 0, axial);
          p(trim, 0.115 * s, -0.117, -0.355, 0.063, 0.016, 0, axial);
          rod(trim, 0, 0, -1.115, 0, s * 0.125, -0.984, 0.076, 0.004);
          if (boss)
            rod(silver, 0, 0, -1.053, s * 0.128, 0, -0.946, 0.058, 0.004);
        }
      } else if (royal) {
        b(leather, 0, 0, -0.316, 0.108, 0.107, 0.493);
        p(metal, 0, 0, -0.766, 0.089, 0.637, axial);
        for (let j = 0; j < 4; j++)
          p(trim, 0, 0, -0.604 - 0.139 * j, 0.121, 0.03, axial);
        l(
          gold,
          0,
          0,
          -0.895,
          [
            [0, 0.103, 0.103],
            [0.169, 0.134, 0.134],
            [0.213, 0.185, 0.185],
          ],
          10,
          1,
          -axial,
        );
        p(trim, 0, 0, -1.107, 0.188, 0.046, axial);
        p(black, 0, 0, -1.129, 0.125, 0.015, axial);
        for (let s of both) {
          b(gold, s * 0.052, 0, -0.333, 0.032, 0.121, 0.116, 0, 0, 0.644);
          rod(trim, 0, 0, -0.554, 0, 0.111 * s, -0.647, 0.053, 0.006);
        }
        b(gold, 0, 0.083, -0.354, 0.043, 0.067, 0.171);
        p(base, 0, 0.133, -0.354, 0.091, 0.301, axial);
        p(trim, 0, 0.133, -0.498, 0.116, 0.042, axial);
      } else if (jack && boss) {
        b(paint, 0, 0, -0.36, 0.19, 0.196, 0.242);
        p(metal, 0, -0.098, -0.397, 0.307, 0.24, 0, axial);
        for (let s of both) {
          p(paint, s * 0.125, -0.098, -0.397, 0.231, 0.024, 0, axial);
          p(trim, s * 0.137, -0.098, -0.397, 0.091, 0.035, 0, axial);
        }
        for (let j = 0; j < 6; j++) {
          const x = 0.068 * Math.cos((j * PI) / 3),
            y = 0.068 * Math.sin((j * PI) / 3);
          p(silver, x, y, -0.767, 0.068, 0.449, axial);
          p(black, x, y, -0.993, 0.051, 0.022, axial);
        }
        for (const z of [-0.642, -0.84, -0.932])
          p(metal, 0, 0, z, 0.237, 0.061, axial);
        p(paint, 0, 0, -0.913, 0.241, 0.034, axial);
      } else {
        // Scorcher's pressure lance and the Ironclads' industrial arc guns.
        const d = heavy ? 0.249 : 0.153;
        b(paint, 0, 0, -0.334, 0.159, 0.175, 0.225);
        p(metal, 0, 0, -0.664, d, 0.499, axial);
        p(paint, 0, 0, -0.691, d + 0.017, 0.133, axial);
        for (let j = 0; j < 3; j++)
          p(trim, 0, 0, -0.578 - 0.096 * j, d + 0.03, 0.029, axial);
        p(skin, 0, 0, muzzle + 0.082, d * 1.22, 0.143, axial);
        p(black, 0, 0, muzzle + 0.024, d, 0.043, axial);
        p(gold, 0, -0.116, -0.356, 0.128, 0.193);
        if (jack) {
          for (let j = 0; j < 3; j++)
            p(metal, 0, 0, -0.659 - 0.051 * j, 0.212, 0.032, axial);
          p(gold, 0.08, -0.083, -0.812, 0.051, 0.199, axial);
        }
        if (forge)
          for (let s of both)
            b(trim, 0, s * d * 0.546, muzzle + 0.008, 0.067, 0.049, 0.165);
      }
    });
  const power =
    a.enemy &&
    add(
      a.arms,
      "power",
      ({ l, p, rod, b }) => {
        if (mage) {
          l(
            light,
            0,
            0,
            -0.876,
            [
              [-0.102, 0.009, 0.009],
              [0, 0.175, 0.175],
              [0.102, 0.009, 0.009],
            ],
            5,
          );
          if (boss)
            for (let j = 0; j < 4; j++) {
              b(
                light,
                0.178 * Math.sin(j * axial),
                0.178 * Math.cos(j * axial),
                -0.873,
                0.043,
                0.042,
                0.042,
                0,
                0,
                0.785,
              );
            }
        } else if (wood) p(light, 0, 0, -0.879, 0.042, 0.092, axial);
        else if (dive) p(light, 0, 0, -0.666, 0.145, 0.034, axial);
        else if (royal) p(light, 0, 0.133, -0.524, 0.078, 0.011, axial);
        else if (jack && boss) p(light, 0, 0, -0.96, 0.229, 0.017, axial);
        else p(light, 0, 0, muzzle, heavy ? 0.132 : 0.085, 0.021, axial);
      },
      lamps,
    );
  if (forge && !boss) {
    // Raise the nozzle toward the wounded ally and light up the arc only
    // while the simulation is actually repairing armour.
    const arc = add(
      a.arms,
      "weld",
      ({ rod, o }) => {
        o(0xdaffff, 0, 0, -0.012, 0.115, 0.115, 0.154);
        for (let j = 0; j < 8; j++) {
          const t = (j * PI) / 4,
            d = j % 2 ? 0.18 : 0.104;
          rod(
            j % 2 ? 0x82fff7 : 0xffdc87,
            0,
            0,
            -0.042,
            d * Math.cos(t),
            d * Math.sin(t),
            -0.14,
            0.02,
            0.001,
          );
        }
      },
      lamps,
    );
    arc.position.z = muzzle;
    updates.push((t) => {
      arc.visible = !!a.aid;
      if (arc.visible) {
        arc.rotation.z = t * 6;
        arc.scale.setScalar(1 + 0.155 * Math.sin(t * 19));
      }
    });
  }
  if (heavy)
    for (const { thigh } of a.legs)
      add(thigh, "thigh", ({ l, p }) => {
        l(
          skin,
          0,
          0,
          0,
          [
            [-0.395, 0.192, 0.183],
            [-0.27, 0.212, 0.23],
            [-0.073, 0.249, 0.277],
          ],
          8,
          0.77,
        );
        p(paint, 0, -0.266, 0, 0.241, 0.052);
        p(trim, 0, -0.297, 0, 0.233, 0.014);
      });
  if (heavy)
    for (const { lower } of a.sleeves)
      add(lower, "gauntlet", ({ l, p, b }) => {
        l(
          skin,
          0,
          0,
          0,
          [
            [-0.29, 0.146, 0.157],
            [-0.218, 0.198, 0.197],
            [-0.111, 0.21, 0.216],
            [-0.048, 0.228, 0.224],
          ],
          10,
          0.72,
        );
        p(paint, 0, -0.063, 0, 0.235, 0.079);
        p(trim, 0, -0.106, 0, 0.228, 0.027);
      });

  if (wood && boss) {
    // Broad branching antlers taper from aged bone to polished points.
    const rack = add(a.head, "antlers", ({ rod, p }) => {
      for (let s of both) {
        rod(gold, 0.127 * s, 0.112, 0, 0.274 * s, 0.296, 0.071, 0.097, 0.076);
        rod(
          trim,
          0.258 * s,
          0.279,
          0.059,
          0.47 * s,
          0.354,
          0.095,
          0.081,
          0.058,
        );
        rod(
          trim,
          0.459 * s,
          0.353,
          0.095,
          0.613 * s,
          0.488,
          0.019,
          0.066,
          0.031,
        );
        rod(
          ivory,
          0.6 * s,
          0.467,
          0.023,
          0.65 * s,
          0.609,
          -0.018,
          0.043,
          0.002,
        );
        rod(
          ivory,
          0.263 * s,
          0.291,
          0.06,
          0.233 * s,
          0.511,
          -0.064,
          0.062,
          0.005,
        );
        rod(
          ivory,
          0.387 * s,
          0.326,
          0.096,
          0.4 * s,
          0.561,
          0.026,
          0.065,
          0.003,
        );
        rod(
          trim,
          0.541 * s,
          0.411,
          0.031,
          0.724 * s,
          0.47,
          0.109,
          0.052,
          0.004,
        );
        rod(
          trim,
          0.465 * s,
          0.349,
          0.09,
          0.517 * s,
          0.184,
          0.146,
          0.055,
          0.003,
        );
      }
    });
    updates.push((time, rage) => {
      rack.scale.x = rage ? 1.13 : 1;
    });
  }
  if (dive && boss) {
    // Three pairs of servo-driven arms. Moving pivots hug the tank joints,
    // leaving a clear circle around the diver's face.
    for (let s of both)
      for (let j = 0; j < 3; j++) {
        const limb = add(a.torso, "arm" + s + j, ({ rod, o }) => {
          const k = j === 1 ? 0.88 : j === 2 ? 0.78 : 1;
          const bend = [
            [
              [0, 0, 0.012],
              [0.183, 0.18, 0.091],
              [0.359, 0.379, 0.049],
              [0.31, 0.618, -0.082],
              [0.18, 0.729, -0.174],
              [0.061, 0.656, -0.246],
            ],
            [
              [0, 0, 0],
              [0.246, 0.014, 0.07],
              [0.466, 0.135, -0.07],
              [0.634, 0.114, -0.188],
              [0.691, 0.264, -0.321],
              [0.628, 0.337, -0.447],
            ],
            [
              [0, 0, 0],
              [0.16, -0.098, 0.031],
              [0.418, -0.031, 0.015],
              [0.586, -0.14, -0.111],
              [0.532, -0.28, -0.287],
              [0.391, -0.27, -0.427],
            ],
          ][j];
          let last;
          for (let i = 0; i < bend.length; i++) {
            const [x, y, z] = bend[i],
              at = [s * x * k, y * k, z],
              d = 0.131 - 0.012 * i;
            if (last) {
              // A bright brass sleeve carries the turquoise end lamp. It
              // remains legible against both the sea and the metal shutter.
              rod(i === 5 ? trim : base, ...last, ...at, d, d - 0.012);
              const mid = at.map((v, n) => (v + last[n]) * 0.5);
              rod(i % 2 ? paint : gold, ...mid, ...at, d + 0.013, d + 0.011);
              if (i === 5) {
                const collar = at.map((v, n) => (v + mid[n]) * 0.5);
                rod(ivory, ...mid, ...collar, d + 0.036, d + 0.027);
              }
            }
            o(i === 5 ? light : trim, ...at, d + 0.026, d + 0.022, d + 0.024);
            last = at;
          }
        });
        limb.position.set(s * 0.184, 0.447 - 0.059 * j, 0.247);
        updates.push((t, rage) => {
          // Avoid a severed tip floating above the helmet when the
          // portrait camera crops tightly around the head.
          limb.visible = !a.portrait || j !== 0;
          limb.rotation.z =
            s *
            ((rage ? -0.164 : 0) +
              0.128 * Math.sin(t * (rage ? 3.6 : 1.721) + j * 1.174 + s));
          limb.rotation.y = s * 0.17 * Math.cos(2 * t + j + s);
        });
      }
  }
  if (forge && boss) {
    // The blast doors uncover the furnace core as the boss shoulders his gun.
    add(
      a.torso,
      "core",
      ({ p, b }) => {
        p(light, 0, 0.304, -0.245, 0.252, 0.057, axial);
        for (let s of both) p(light, 0.315 * s, 1.191, 0.238, 0.117, 0.019);
      },
      lamps,
    );
    for (let s of both) {
      const door = add(a.torso, "door" + s, ({ b }) => {
        b(black, 0, 0.307, -0.277, 0.156, 0.307, 0.064);
        b(paint, 0, 0.307, -0.313, 0.132, 0.271, 0.026);
        for (let j = -1; j <= 1; j++)
          b(
            metal,
            0,
            0.307 + j * 0.076,
            -0.33,
            0.147,
            0.032,
            0.017,
            0,
            0,
            0.39 * s,
          );
      });
      updates.push((t, rage, aim) => {
        door.position.x = s * (0.078 + Math.min(1, aim * 1.31) * 0.146);
      });
    }
    add(a.torso, "exhaust", ({ l, p }) => {
      for (let s of both) {
        const x = s * 0.315;
        l(metal, x, 0, 0.238, [
          [0.325, 0.262, 0.261],
          [0.773, 0.207, 0.214],
          [0.91, 0.159, 0.156],
          [1.133, 0.16, 0.155],
          [1.184, 0.206, 0.21],
        ]);
        for (const y of [0.64, 0.815, 1.119])
          p(paint, x, y, 0.238, 0.232, 0.067);
        p(black, x, 1.184, 0.238, 0.14, 0.021);
      }
    });
  }
  if (mage) {
    const ring = add(a.head, "wheel", ({ b, arc, rod }) => {
      arc(gold, 0, 0, 0, 0.405, 0.021, 26);
      arc(paint, 0, 0, 0.016, 0.434, 0.036, 26);
      for (let j = 0; j < 12; j++) {
        const t = (j * PI) / 6,
          x = Math.sin(t),
          y = Math.cos(t),
          d = j % 3 ? 0.055 : 0.095;
        b(trim, x * 0.432, y * 0.432, -0.031, d, d, 0.043, 0, 0, -t + 0.785);
        if (j % 3 === 0)
          rod(
            gold,
            x * 0.43,
            y * 0.43,
            0,
            x * 0.586,
            y * 0.586,
            0,
            0.079,
            0.009,
          );
      }
    });
    const orb = add(
      a.head,
      "orbit",
      ({ arc, b }) => {
        arc(light, 0, 0, 0, 0.376, 0.017, 28);
        for (let s of both)
          b(light, 0.432 * s, 0, -0.057, 0.067, 0.067, 0.013, 0, 0, 0.785);
      },
      lamps,
    );
    for (const m of [ring, orb]) {
      m.position.set(0, 0.037, 0.226);
      if (!boss) m.scale.setScalar(0.633);
    }
    updates.push((t, rage) => {
      orb.rotation.z = ring.rotation.z = t * (rage ? 0.89 : 0.31);
      (power || a.focusMesh).rotation.z = -2 * t;
    });
  }
  if (royal && boss) {
    // Two linked standards frame the crown, small oscillations keep the
    // emblems visible when the king is braced in cover.
    for (let s of both) {
      const standard = add(a.torso, "standard" + s, ({ b, rod, l }) => {
        rod(gold, 0, 0, 0, 0.107 * s, 0.731, 0, 0.033);
        rod(trim, 0.107 * s, 0.731, 0, 0.133 * s, 0.844, 0, 0.083, 0.003);
        b(gold, 0.134 * s, 0.697, 0, 0.345, 0.021, 0.039);
        l(
          paint,
          0.153 * s,
          0,
          0,
          [
            [0.093, 0.012, 0.056],
            [0.264, 0.265, 0.065],
            [0.694, 0.261, 0.061],
          ],
          8,
          0.124,
        );
        b(trim, 0.153 * s, 0.471, -0.035, 0.138, 0.138, 0.024, 0, 0, 0.785);
        b(base, 0.153 * s, 0.471, -0.053, 0.072, 0.072, 0.019, 0, 0, 0.785);
      });
      standard.position.set(0.225 * s, 0.266, 0.171);
      updates.push((t, rage) => {
        standard.rotation.z =
          -s * ((rage ? 0.471 : 0.249) + 0.036 * Math.sin(t * 2 + s));
      });
    }
  }
  if (boss) {
    // Each commander physically transforms on phase two. Group the new
    // lights into one unlit pass, even when they span both shoulders.
    const flare = add(
      mage || wood || jack || royal ? a.head : a.torso,
      "rage",
      ({ b, p, rod, arc }) => {
        if (jack) {
          for (let j = -2; j <= 3; j++)
            rod(
              light,
              0,
              0.189,
              j * 0.063,
              0,
              0.536 - 0.015 * j * j,
              j * 0.117,
              0.097,
              0.001,
            );
          for (let s of both)
            rod(
              light,
              0.165 * s,
              0.139,
              -0.037,
              0.373 * s,
              0.379,
              -0.036,
              0.091,
              0.003,
            );
        } else if (dive) {
          for (let s of both) {
            rod(
              light,
              0.39 * s,
              0.577,
              0.246,
              0.626 * s,
              0.832,
              0.248,
              0.071,
              0.007,
            );
            rod(
              light,
              0.341 * s,
              0.58,
              0.214,
              0.434 * s,
              1.127,
              0.224,
              0.083,
              0.006,
            );
            b(
              light,
              0.334 * s,
              0.412,
              -0.217,
              0.241,
              0.054,
              0.019,
              0,
              0,
              -s * 0.223,
            );
          }
        } else if (forge) {
          for (let s of both)
            for (let j = -1; j <= 1; j++) {
              rod(
                j ? 0xff5422 : light,
                0.315 * s,
                1.185,
                0.239 + j * 0.027,
                0.315 * s + 0.039 * j,
                1.426 - 0.126 * Math.abs(j),
                0.223 + j * 0.163,
                0.112,
                0.006,
              );
            }
        } else if (wood) {
          for (let s of both) {
            rod(
              light,
              0.25 * s,
              0.319,
              0.085,
              0.172 * s,
              0.619,
              0.074,
              0.061,
              0.006,
            );
            rod(
              light,
              0.331 * s,
              0.311,
              0.084,
              0.508 * s,
              0.393,
              0.027,
              0.081,
              0.057,
            );
            rod(
              light,
              0.499 * s,
              0.39,
              0.021,
              0.46 * s,
              0.641,
              -0.034,
              0.065,
              0.006,
            );
            rod(
              light,
              0.519 * s,
              0.388,
              0.041,
              0.687 * s,
              0.563,
              0.017,
              0.06,
              0.003,
            );
          }
        } else if (mage) {
          arc(light, 0, 0.037, 0.192, 0.503, 0.024, 30);
          for (let j = 0; j < 8; j++)
            b(
              light,
              0.57 * Math.sin((j * PI) / 4),
              0.037 + 0.57 * Math.cos((j * PI) / 4),
              0.179,
              0.064,
              0.063,
              0.064,
              0,
              0,
              0.785,
            );
        } else {
          for (let j = 0; j < 8; j++) {
            const t = (j * PI) / 4,
              x = Math.sin(t),
              z = Math.cos(t);
            rod(
              light,
              x * 0.224,
              0.279,
              z * 0.224,
              x * 0.287,
              j % 2 ? 0.47 : 0.608,
              z * 0.287,
              0.068,
              0.009,
            );
          }
          p(light, 0, 0.267, 0, 0.462, 0.028);
        }
      },
      lamps,
    );
    updates.push((t, rage) => {
      flare.visible = rage;
      if (rage) flare.scale.y = 1 + 0.022 * Math.sin(9 * t);
      if (!mage && !dive) eyes.scale.y = rage ? 1.38 : 1;
    });
  }
  return {
    parts,
    width,
    boss,
    muzzle,
    customGun: wood || mage,
    pattern: [boss || royal ? 2 : 1, trim, paint],
    animate(t, rage, aim) {
      for (const update of updates) update(t, rage, aim);
    },
    carry(swell) {
      a.arms.position.set(0.314, 0.174 + 0.009 * swell, wood ? -0.371 : -0.21);
      a.arms.rotation.set(
        mage ? 0.512 : wood ? -0.239 : dive ? -0.18 : 0.234,
        wood ? 1.163 : 1.149,
        wood ? 0.795 : -0.075,
        "YXZ",
      );
    },
  };
}

// The commanders use the same joint meshes on both sides of a gunfight.
// Their playable rigs have their own equipment, magazine and sight line.
const frost = 0x84ecff;
const jacket = 0x20313f;
const detail =
  (draw) =>
  (...args) =>
    draw(tools(...args));

export function join(a, part, gunmetal, lamps) {
  const i = a.kind - 12,
    [, role, base, paint, trim, light] = factions[i];
  a.head.userData.face.visible = false;
  a.jacket.visible = false;
  for (const { upper } of a.sleeves) dye(upper, i);
  const rig = build(a, part, gunmetal, lamps, role);
  const mantle = i >= 3;
  // Asymmetric field straps, back of the helmet and the crew's blue
  // sleeve chevrons. Keep each faction's original badge unobstructed.
  part(
    a.head,
    role + "Liner",
    detail(({ b, p, rod, arc }) => {
      if (i === 1) {
        p(gold, 0, 0.021, 0.199, 0.266, 0.084, axial);
        p(metal, 0, 0.021, 0.244, 0.21, 0.028, axial);
        p(trim, 0, 0.021, 0.261, 0.166, 0.013, axial);
        p(base, 0, 0.021, 0.274, 0.138, 0.018, axial);
        rod(ivory, 0, 0.021, 0.288, 0.044, 0.06, 0.288, 0.012);
        for (let j = -1; j <= 1; j++)
          b(
            black,
            0.063 * j,
            0.081,
            0.279,
            0.016,
            0.027,
            0.015,
            0,
            0,
            -j * 0.66,
          );
      } else if (i === 0 || i === 2 || i === 5) {
        const z = i === 2 ? 0.199 : i === 0 ? 0.174 : 0.161;
        b(metal, 0, -0.013, z, 0.238, 0.115, 0.053);
        for (const s of both)
          b(trim, s * 0.108, -0.014, z + 0.018, 0.039, 0.102, 0.031);
        for (let j = -1; j <= 1; j++)
          b(
            j === 0 ? paint : black,
            0,
            -0.008 + j * 0.031,
            z + 0.031,
            0.174,
            0.018,
            0.011,
          );
      } else {
        for (const s of both) {
          rod(trim, 0, -0.099, 0.259, s * 0.144, 0.031, 0.192, 0.018);
          rod(paint, 0, -0.026, 0.246, s * 0.131, 0.09, 0.204, 0.041);
        }
        b(trim, 0, 0.084, 0.224, 0.064, 0.065, 0.024, 0, 0, 0.785);
      }
    }),
    gunmetal,
  );
  part(
    a.torso,
    role + "Campaign",
    detail(({ l, b, p, rod, o }) => {
      for (let s of both) {
        const x = 0.293 * s;
        if (mantle) {
          // Hem follows the slope of the cape, not the shoulder's rotation.
          rod(trim, x * 0.64, 0.448, 0.251, x * 0.77, 0.048, 0.387, 0.019);
          rod(trim, x * 0.77, 0.048, 0.387, x * 0.865, -0.535, 0.481, 0.019);
          rod(gold, s * 0.253, -0.535, 0.481, s * 0.103, -0.568, 0.476, 0.02);
          rod(gold, s * 0.103, -0.568, 0.476, 0, -0.512, 0.47, 0.02);
          b(gold, x * 0.58, 0.327, 0.292, 0.07, 0.074, 0.042, -0.116, 0, 0.785);
          if (i === 5) {
            for (let j = 0; j < 3; j++) {
              rod(
                trim,
                s * (0.074 + j * 0.019),
                -0.291 - 0.05 * j,
                0.459,
                0,
                -0.365 - 0.05 * j,
                0.469,
                0.022,
              );
            }
          }
        } else {
          // Plumb each individual tank into a brass pressure manifold.
          p(trim, s * 0.244, 0.213, 0.242, 0.228, 0.031);
          p(trim, s * 0.244, 0.443, 0.242, 0.228, 0.03);
          rod(metal, s * 0.213, 0.141, 0.354, s * 0.166, 0.034, 0.345, 0.049);
          rod(metal, s * 0.166, 0.034, 0.345, s * 0.107, 0.034, 0.254, 0.047);
          b(base, s * 0.166, 0.479, 0.253, 0.079, 0.141, 0.109);
          for (let j = 0; j < 3; j++)
            b(trim, s * 0.165, 0.439 + j * 0.039, 0.317, 0.06, 0.014, 0.022);
          if (i === 2) {
            for (let j = 0; j < 4; j++)
              b(gold, s * 0.317, 0.942 + 0.045 * j, 0.321, 0.118, 0.019, 0.033);
          }
        }
        // Worn in the same position across all six silhouettes.
        const y = i === 3 || i === 4 ? 0.411 : 0.439;
        for (const front of both) {
          const z = (i === 3 || i === 4 ? 0.19 : 0.226) * front;
          b(jacket, 0.303 * s, y, z, 0.105, 0.118, 0.047, 0, 0, -s * 0.239);
          for (const d of both)
            rod(
              ivory,
              0.303 * s,
              y + 0.047,
              z + 0.028 * front,
              0.303 * s + 0.034 * d,
              y + 0.006,
              z + 0.028 * front,
              0.017,
            );
        }
      }
    }),
    gunmetal,
  );
  part(
    a.torso,
    role + "Signal",
    detail(({ rod, b }) => {
      for (let s of both) {
        const y = i === 3 || i === 4 ? 0.411 : 0.439;
        const z = i === 3 || i === 4 ? 0.221 : 0.257;
        for (const d of both)
          rod(
            frost,
            0.303 * s,
            y + 0.006,
            z,
            0.303 * s + 0.034 * d,
            y - 0.032,
            z,
            0.019,
          );
        if (i < 3) {
          b(light, 0.245 * s, 0.327, 0.352, 0.064, 0.097, 0.016);
          if (i === 2)
            for (let j = 0; j < 3; j++)
              b(
                light,
                s * 0.317,
                0.965 + 0.045 * j,
                0.321,
                0.101,
                0.011,
                0.018,
              );
        } else {
          rod(light, s * 0.094, 0.261, 0.331, s * 0.074, 0.21, 0.352, 0.014);
        }
      }
    }),
    lamps,
  );
  a.focusMesh = part(
    a.arms,
    "focus" + a.i,
    arsenal(a.kind, 0, 0, 0).focus,
    lamps,
  );
  return rig;
}

export function greaves(kind, armour) {
  const [, , , paint, trim] = factions[kind - 12];
  return armour === 2
    ? [2, paint, trim]
    : armour === 1
      ? [1, trim, paint]
      : [2, trim, paint];
}

export function plates(model, option) {
  const i = model - 13,
    [, , base, paint, trim] = factions[i],
    heavy = option === 2;
  return detail(({ b, p, rod, l }) => {
    for (let s of both) {
      if (heavy) {
        const x = s * (i === 3 || i === 4 ? 0.42 : 0.489);
        l(
          jacket,
          x,
          0.441,
          0.026,
          [
            [-0.185, 0.132, 0.241],
            [-0.092, 0.205, 0.365],
            [0.025, 0.19, 0.478],
            [0.113, 0.141, 0.362],
          ],
          8,
          0.416,
          0,
          0,
          -s * 0.255,
        );
        for (let j = 0; j < 3; j++) {
          const y = 0.344 + 0.057 * j;
          for (let f of both) {
            const z = f * (0.172 + j * 0.027);
            b(
              j === 1 ? paint : trim,
              x,
              y,
              z,
              0.185,
              0.04,
              0.069,
              0,
              0,
              -s * 0.239,
            );
          }
          b(
            j === 1 ? paint : trim,
            x + s * 0.088,
            y,
            0.034,
            0.043,
            0.035,
            0.26,
            0,
            0,
            -s * 0.239,
          );
        }
        b(
          metal,
          0.203 * s,
          0.193,
          -0.194,
          0.181,
          0.216,
          0.084,
          0,
          -s * 0.241,
          -s * 0.229,
        );
        b(
          trim,
          0.21 * s,
          0.219,
          -0.242,
          0.136,
          0.046,
          0.019,
          0,
          -s * 0.241,
          -s * 0.229,
        );
      } else {
        rod(leather, s * 0.237, 0.498, -0.11, s * 0.134, 0.055, -0.249, 0.079);
        rod(trim, s * 0.211, 0.374, -0.179, s * 0.165, 0.168, -0.241, 0.03);
        for (let k = 0; k < 5; k++) {
          const x = s * (0.181 - 0.013 * k),
            y = 0.335 - 0.057 * k;
          b(jacket, x, y, -0.26, 0.093, 0.043, 0.064, 0, 0, -s * 0.201);
          b(trim, x, y, -0.297, 0.059, 0.018, 0.015, 0, 0, -s * 0.201);
        }
        rod(leather, s * 0.227, 0.49, 0.101, s * 0.142, 0.136, 0.39, 0.06);
        b(
          trim,
          s * 0.176,
          0.347,
          0.309,
          0.084,
          0.071,
          0.079,
          -0.18,
          0,
          s * 0.317,
        );
      }
    }
  });
}

export function pack(model, gear) {
  const i = model - 13,
    [, , base, paint, trim, light] = factions[i];
  const mantle = i >= 3;
  return detail(({ b, p, o, rod, arc, l }) => {
    if (gear === 1) {
      // A row of spare rounds on a low leather satchel.
      const y = mantle ? 0.287 : 0.061,
        z = mantle ? 0.339 : 0.393;
      b(leather, 0, y, z, 0.314, 0.177, 0.123, -0.174);
      b(metal, 0, y + 0.034, z + 0.057, 0.335, 0.08, 0.048, -0.174);
      for (let j = -2; j <= 2; j++) {
        const x = j * 0.058;
        p(gold, x, y, z + 0.081, 0.043, 0.137, -0.175);
        p(trim, x, y - 0.043, z + 0.088, 0.046, 0.029, -0.175);
        rod(
          silver,
          x,
          y + 0.059,
          z + 0.068,
          x,
          y + 0.105,
          z + 0.062,
          0.041,
          0.009,
        );
      }
      b(jacket, 0, y - 0.021, z + 0.115, 0.313, 0.039, 0.02);
      for (let s of both)
        b(trim, s * 0.143, y - 0.023, z + 0.132, 0.031, 0.039, 0.014);
    } else if (i === 0) {
      // Rook's hot rounds travel down a curved brass feed.
      for (let j = 0; j < 10; j++) {
        const x = -0.288 + 0.064 * j,
          y = 0.047 + 0.136 * (x / 0.288) ** 2;
        p(black, x, y, 0.41, 0.062, 0.139, 0, x * 2.52);
        p(trim, x, y, 0.413, 0.064, 0.074, 0, x * 2.52);
        o(0xff532a, x, y + 0.073, 0.417, 0.055, 0.064, 0.058);
      }
    } else if (i === 1 || i === 3) {
      // The same back scabbard carries dive spears or broadhead arrows.
      const s = i === 1 ? -0.306 : -0.24;
      b(leather, s, 0.283, 0.391, 0.161, 0.461, 0.143, -0.143, 0, 0.156);
      for (let j = 0; j < 3; j++) {
        const x = s + (j - 1) * 0.055,
          y = 0.651 + (j % 2) * 0.082;
        rod(gold, x, 0.338, 0.368, x - 0.036, y, 0.324, 0.026);
        rod(
          silver,
          x - 0.036,
          y,
          0.324,
          x - 0.038,
          y + 0.125,
          0.319,
          0.093,
          0.002,
        );
        if (i === 1)
          for (const side of both)
            rod(
              trim,
              x - 0.036,
              y + 0.043,
              0.317,
              x - 0.034 + side * 0.051,
              y - 0.017,
              0.32,
              0.036,
              0.003,
            );
      }
      for (let y of [0.14, 0.426])
        b(trim, s, y, 0.455, 0.186, 0.038, 0.039, -0.139, 0, 0.138);
    } else if (i === 2) {
      p(metal, 0, 0.619, 0.39, 0.221, 0.387);
      p(paint, 0, 0.619, 0.39, 0.229, 0.239);
      for (let y of [0.496, 0.742]) p(gold, 0, y, 0.39, 0.238, 0.039);
      p(trim, 0, 0.823, 0.39, 0.132, 0.059);
      p(black, 0, 0.642, 0.512, 0.159, 0.044, axial);
      p(light, 0, 0.642, 0.544, 0.129, 0.025, axial);
      rod(black, 0, 0.642, 0.558, 0.027, 0.687, 0.558, 0.018);
    } else if (i === 4) {
      arc(gold, 0, 0.286, 0.393, 0.157, 0.031, 18);
      l(
        light,
        0,
        0.286,
        0.393,
        [
          [-0.14, 0.004, 0.004],
          [0, 0.18, 0.181],
          [0.14, 0.004, 0.004],
        ],
        5,
      );
      for (let s of both)
        b(trim, s * 0.153, 0.286, 0.396, 0.062, 0.062, 0.073, 0, 0, 0.785);
    } else {
      for (let s of both)
        b(
          paint,
          s * 0.074,
          0.211,
          0.4,
          0.104,
          0.208,
          0.067,
          -0.14,
          0,
          s * 0.303,
        );
      p(gold, 0, 0.298, 0.406, 0.259, 0.082, axial);
      p(trim, 0, 0.298, 0.461, 0.215, 0.041, axial);
      p(base, 0, 0.298, 0.488, 0.159, 0.022, axial);
      b(ivory, 0, 0.298, 0.501, 0.082, 0.082, 0.028, 0, 0, 0.785);
    }
  });
}

// Build a gun, its moving payload and an emissive insert as three cached
// geometries. Optical attachments keep the muzzle in the same sight line.
export function arsenal(kind, alt, mod, finish) {
  const i = kind - 12,
    [, , base, enamel, edge, light] = factions[i];
  const paint = [enamel, 0xc3662c, 0x529ac8][finish],
    trim = [edge, 0xffcc84, 0xd5fbff][finish],
    dark = [base, 0x542819, 0x20445f][finish];
  const [jack, dive, forge, wood, mage, royal] = factions.map(
    (_, n) => n === i,
  );
  const precise = dive || wood || mage;
  const length = (
    alt
      ? [0.927, 0.986, 0.892, 0.755, 0.783, 0.815]
      : [1.038, 1.21, 1.094, 0.868, 1.056, 1.135]
  )[i];
  const muzzle =
    -length -
    (mod === 1 ? (precise ? 0.042 : 0.088) : 0) +
    (mod === 2 && precise && !wood ? 0.042 : 0);
  const drum = (jack && alt) || forge;
  const precision = precise && mod === 1;
  const extended = mod === 2 && !precise;
  function scope({ p, b }, z, y) {
    b(dark, 0, y * 0.52, z, 0.041, y, 0.16);
    p(metal, 0, y, z, 0.085, 0.256, axial);
    for (let s of both) p(trim, 0, y, z + 0.128 * s, 0.117, 0.064, axial);
    p(black, 0, y, z - 0.159, 0.097, 0.013, axial);
    p(light, 0, y, z - 0.167, 0.082, 0.011, axial);
  }
  const weapon = detail(({ l, o, b, p, rod, arc }) => {
    if (wood) {
      const { grip, tip, depth } = bowDimensions(alt, mod);
      if (alt) {
        b(dark, 0, 0, -0.312, 0.099, 0.118, 0.557);
        b(paint, -0.042, 0, -0.378, 0.075, 0.15, 0.252);
        for (let j = 0; j < 4; j++)
          b(trim, -0.083, 0, -0.286 - j * 0.048, 0.019, 0.119, 0.026);
      }
      p(leather, 0, 0, grip, 0.072, 0.264);
      for (let s of both) {
        p(trim, 0, s * 0.105, grip, 0.092, 0.028);
        const bend = tip * 0.51 * s;
        rod(paint, 0, 0.113 * s, grip, 0, bend, grip - 0.051, 0.101, 0.088);
        rod(
          dark,
          0,
          bend,
          grip - 0.051,
          0,
          0.911 * tip * s,
          depth - 0.036,
          0.091,
          0.052,
        );
        rod(
          trim,
          0,
          0.911 * tip * s,
          depth - 0.036,
          0,
          tip * s,
          depth,
          0.064,
          0.02,
        );
        rod(
          trim,
          0,
          bend,
          grip - 0.083,
          0,
          bend + 0.115 * s,
          grip - 0.124,
          0.039,
          0.001,
        );
        rod(
          trim,
          0,
          0.137 * s,
          grip - 0.038,
          0,
          bend,
          grip - 0.084,
          0.026,
          0.03,
        );
        if (!alt) {
          rod(
            trim,
            0,
            bend + 0.076 * s,
            grip - 0.015,
            0,
            bend + 0.198 * s,
            grip - 0.065,
            0.056,
            0.003,
          );
          rod(
            paint,
            0,
            bend + 0.154 * s,
            grip + 0.056,
            0,
            bend + 0.241 * s,
            grip + 0.077,
            0.052,
            0.004,
          );
        }
        if (mod === 2) rod(trim, 0, bend, grip, 0, tip * s, depth, 0.021);
        if (precision)
          rod(
            trim,
            0,
            0.137 * s,
            grip,
            0,
            0.196 * s,
            grip - 0.137,
            0.057,
            0.023,
          );
      }
      if (precision) arc(trim, 0.062, 0.143, grip - 0.053, 0.064, 0.018, 14);
      return;
    }
    // Trigger hand remains on the stock while the other hand reloads.
    b(dark, 0, -0.056, -0.245, 0.061, 0.176, 0.073, -0.183);
    o(metal, 0.018, -0.091, -0.245, 0.126, 0.141, 0.118);
    for (let j = 0; j < 3; j++)
      b(black, 0.019, -0.066 - 0.027 * j, -0.294, 0.081, 0.021, 0.033);
    if (mage) {
      const z = muzzle + 0.073;
      rod(dark, 0, 0, 0.031, 0, 0, z + 0.1, 0.074, 0.057);
      const t = alt ? 0.117 : 0.189;
      for (let j = 0; j < 5; j++)
        p(trim, 0, 0, -0.041 - j * 0.122, 0.091, 0.027, axial);
      p(paint, 0, 0, -0.431, 0.089, 0.171, axial);
      p(trim, 0, 0, z + 0.155, 0.133, 0.108, axial);
      o(paint, 0, 0, 0.043, 0.148, 0.139, 0.144);
      arc(trim, 0, 0, z, t, 0.026, 18);
      for (let j = 0; j < (alt ? 3 : 6); j++) {
        const r = (j * PI) / (alt ? 1.5 : 3),
          x = Math.cos(r),
          y = Math.sin(r);
        rod(paint, 0, 0, z + 0.196, t * x, t * y, z, 0.044, 0.036);
        rod(
          trim,
          x * t,
          y * t,
          z,
          x * t * 1.247,
          y * t * 1.247,
          z - 0.103,
          0.057,
          0.003,
        );
      }
      if (precision) arc(paint, 0, 0, z, t + 0.037, 0.018, 20);
      if (mod === 2)
        for (let j = 0; j < 3; j++)
          p(light, 0, 0, z + 0.192 + j * 0.04, 0.091, 0.022, axial);
      return;
    }
    b(dark, 0, -0.022, -0.129, 0.093, 0.116, 0.29);
    b(paint, 0, -0.019, -0.012, 0.106, 0.141, 0.063);
    b(paint, 0, 0.009, -0.351, 0.135, 0.146, 0.253);
    b(metal, 0, 0, -0.517, 0.094, 0.089, 0.171);
    for (let s of both) {
      b(trim, 0.063 * s, 0.036, -0.338, 0.023, 0.034, 0.202);
      b(trim, 0.067 * s, -0.03, -0.302, 0.021, 0.018, 0.142);
      if (extended) b(trim, 0.071 * s, -0.052, -0.376, 0.022, 0.029, 0.115);
    }
    if (dive) {
      p(paint, 0, 0, -0.623, 0.136, 0.162, axial);
      for (let x of alt ? [-0.076, 0.076] : [0]) {
        const w = alt ? 0.095 : 0.133;
        p(metal, x, 0, -0.692, w, 0.263, axial);
        for (let j = 0; j < 4; j++)
          p(trim, x, 0, -0.594 - 0.066 * j, w + 0.025, 0.024, axial);
        rod(silver, x, 0, -0.718, x, 0, muzzle + 0.047, 0.033);
        rod(
          trim,
          x,
          0,
          muzzle + 0.123,
          x,
          0,
          muzzle,
          alt ? 0.08 : 0.124,
          0.004,
        );
        for (let s of both) {
          rod(
            trim,
            x,
            0,
            muzzle + 0.064,
            x,
            0.106 * s,
            muzzle + 0.169,
            0.049,
            0.005,
          );
          if (!alt)
            rod(
              silver,
              0,
              0,
              muzzle + 0.109,
              s * 0.121,
              0,
              muzzle + 0.226,
              0.049,
              0.003,
            );
        }
      }
      if (precision) scope({ p, b }, -0.348, 0.126);
      if (mod === 2)
        for (let s of both)
          rod(trim, 0, 0, -0.372, s * 0.102, 0.061, -0.706, 0.034);
      return;
    }
    const barrel = forge
      ? alt
        ? 0.192
        : 0.263
      : jack && !alt
        ? 0.169
        : royal && !alt
          ? 0.095
          : 0.119;
    const fore = muzzle + 0.084;
    p(metal, 0, 0, (fore - 0.47) / 2, barrel, -fore - 0.47, axial);
    if (jack && !alt) {
      for (let j = 0; j < 4; j++) {
        const x = 0.056 * Math.cos(j * axial),
          y = 0.056 * Math.sin(j * axial);
        p(silver, x, y, -0.81, 0.049, 0.361, axial);
        p(black, x, y, muzzle + 0.049, 0.038, 0.023, axial);
      }
    }
    const strips = forge ? 4 : 3;
    for (let j = 0; j < strips; j++) {
      const z = -0.587 + ((fore + 0.65) * j) / (strips - 1);
      p(j % 2 ? trim : paint, 0, 0, z, barrel + 0.027, 0.041, axial);
    }
    p(paint, 0, 0, fore, barrel * 1.21, 0.148, axial);
    p(trim, 0, 0, muzzle + 0.017, barrel * 1.24, 0.035, axial);
    p(black, 0, 0, muzzle, barrel * 0.933, 0.013, axial);
    if (mod === 1) {
      for (let s of both)
        rod(
          trim,
          s * 0.057,
          0.04,
          -0.476,
          s * barrel * 0.551,
          0.039,
          muzzle + 0.091,
          0.042,
          0.027,
        );
      p(dark, 0, 0, muzzle + 0.059, barrel * 1.293, 0.035, axial);
    }
    if (forge) {
      if (alt)
        for (let s of both) b(trim, 0, s * 0.127, -0.724, 0.073, 0.067, 0.304);
      else
        for (let j = 0; j < 6; j++) {
          const x = 0.149 * Math.sin((j * PI) / 3),
            y = 0.149 * Math.cos((j * PI) / 3);
          rod(
            trim,
            x,
            y,
            muzzle + 0.102,
            x * 0.889,
            y * 0.889,
            muzzle - 0.051,
            0.052,
            0.017,
          );
        }
    } else if (royal) {
      if (alt) {
        b(trim, 0, 0.086, -0.375, 0.08, 0.061, 0.293);
        for (let j = 0; j < 4; j++)
          b(metal, 0, 0.098, -0.301 - 0.051 * j, 0.095, 0.031, 0.022);
      } else scope({ p, b }, -0.35, 0.133);
      for (let s of both) {
        b(trim, 0.072 * s, 0.013, -0.336, 0.042, 0.107, 0.115, 0, 0, s * 0.567);
        rod(trim, 0, 0, -0.59, 0, 0.146 * s, -0.697, 0.071, 0.004);
      }
    } else {
      b(dark, 0, 0.082, -0.339, 0.085, 0.058, 0.201);
      b(trim, 0, 0.117, -0.409, 0.05, 0.061, 0.039);
      for (let j = 0; j < 4; j++)
        b(metal, 0, 0.025, -0.427 - 0.027 * j, 0.144, 0.063, 0.019);
    }
  });
  const payload = detail(({ p, b, o, rod }) => {
    if (wood) {
      const n = -muzzle - 0.047;
      p(ivory, 0, 0, -n * 0.5, 0.019, n, axial);
      rod(trim, 0, 0, -n + 0.037, 0, 0, -n, 0.062, 0.003);
      for (let s of both)
        b(paint, 0, s * 0.026, -0.073, 0.017, 0.049, 0.126, -s * 0.239);
    } else if (mage) {
      o(paint, 0, -0.012, 0, 0.112, 0.122, 0.14);
      p(trim, 0, -0.016, 0, 0.123, 0.036, axial);
    } else if (drum || dive) {
      const d = extended ? 0.286 : dive ? 0.206 : 0.241;
      b(metal, 0, 0, 0, 0.113, 0.136, 0.099);
      p(dark, 0, -0.074, 0, d, 0.183, 0, axial);
      for (let s of both) {
        p(paint, s * 0.098, -0.074, 0, d * 0.859, 0.038, 0, axial);
        p(trim, s * 0.119, -0.074, 0, d * 0.416, 0.019, 0, axial);
        p(black, s * 0.132, -0.074, 0, d * 0.216, 0.017, 0, axial);
        if (extended)
          for (let j = 0; j < 6; j++) {
            const t = (j * PI) / 3;
            p(
              trim,
              s * 0.124,
              -0.074 + 0.095 * Math.cos(t),
              0.095 * Math.sin(t),
              0.019,
              0.019,
              0,
              axial,
            );
          }
      }
    } else {
      const h = extended ? 0.275 : 0.182;
      b(dark, 0, -h * 0.5, 0, 0.082, h, 0.117);
      b(paint, 0, -h + 0.048, 0, 0.088, 0.077, 0.124);
      b(trim, 0, -h + 0.01, 0, 0.091, 0.025, 0.127);
      for (let s of both) b(trim, s * 0.044, -0.081, 0, 0.009, 0.106, 0.033);
    }
  });
  const focus = detail(({ l, p, b, o, rod }) => {
    if (mage) {
      const z = muzzle + 0.073,
        d = alt ? 0.067 : 0.113;
      l(
        light,
        0,
        0,
        z,
        [
          [-d, 0.008, 0.008],
          [0, d * 1.644, d * 1.64],
          [d, 0.009, 0.008],
        ],
        5,
      );
      for (let s of both)
        b(
          alt ? frost : ivory,
          0.158 * s,
          0,
          z,
          0.045,
          0.045,
          0.045,
          0,
          0,
          0.786,
        );
    } else if (wood) {
      for (let s of both)
        b(
          light,
          0,
          0.114 * s,
          bowDimensions(alt, mod).grip,
          0.092,
          0.019,
          0.088,
        );
    } else if (dive) p(light, 0, 0.051, -0.582, 0.063, 0.046, axial);
    else if (forge) {
      p(light, 0, 0, muzzle - 0.008, alt ? 0.09 : 0.173, 0.019, axial);
      for (let s of both)
        b(light, s * (alt ? 0.103 : 0.136), 0.024, -0.717, 0.014, 0.049, 0.194);
    } else if (royal) {
      if (alt) b(light, 0, 0.113, -0.446, 0.101, 0.025, 0.023);
      else p(light, 0, 0.133, -0.513, 0.081, 0.014, axial);
    } else p(light, 0, 0, muzzle + 0.118, 0.214, 0.018, axial);
  });
  return { muzzle, weapon, payload, focus, drum };
}

// Keep the sight ray fixed while canting the bow and folding long barrels
// for the roll. Stag reuses the solved string release from the archer.
export function hold(a, aim, fold, reload, display, swell = 0) {
  const { arms, kind } = a;
  if (display) {
    a.commander.carry(swell);
    if (kind === 15) {
      arms.position.set(0.302, 0.165, -0.243);
      arms.rotation.set(-0.146, 1.081, a.alt ? -0.8 : 0.314, "YXZ");
    }
  } else {
    arms.position.z -= 0.091 * (1 - fold);
    if (kind === 15) {
      arms.position.x -= 0.058 * aim;
      arms.position.y += 0.047 * aim;
      arms.rotation.z +=
        (a.alt ? -1.344 : 0.156 + 0.415 * (1 - aim)) * (1 - fold) +
        0.813 * fold;
    } else if (kind === 16) {
      arms.rotation.x += 0.26 * (1 - aim) * (1 - fold) * (1 - reload);
    }
  }
  if (a.portrait) {
    arms.position.y -= 0.246;
    arms.rotation.x = -0.613;
    if (kind === 15) arms.rotation.z = -1.187;
  }
  if (kind === 15) a.draw = a.alt ? 1 - reload : aim;
}
