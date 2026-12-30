// The six contract recruits use the same rig and mesh builder as the regulars.
// Mesh families 7 through 12 follow the raiders' reserved family at index 3.
// Bake small details into the parent joint and give only animated parts pivots.
const coal = 0x101726,
  steel = 0x465768,
  chrome = 0xbccfd5,
  bone = 0xffedc5,
  gold = 0xffb849,
  amber = 0xff7b15,
  leather = 0x59311d,
  oak = 0x974520,
  ruby = 0x991328,
  scarlet = 0xe1252e,
  emerald = 0x13a17e,
  jade = 0x55ffbf,
  azur = 0x2652cd,
  sky = 0x72e4ff,
  plum = 0x3c214b,
  pink = 0xff358d,
  lilac = 0xff96d2,
  taxis = 0xffba14,
  navy = 0x182b50,
  ice = 0x45efff;
const cross = Math.PI / 2,
  sides = [-1, 1];
export const coats = [0x173739, azur, ruby, 0xe5d5b5, plum, taxis];
export const trims = [0x111e28, 0x18275d, 0x422022, 0x251c21, 0x27192f, navy];
export const colors = [jade, sky, gold, ruby, pink, ice];

// A tapered two-tone flight feather with an offset tip.
function vane(loft, c, x, y, z, h, w, tilt, sweep, curve = 0.05) {
  loft(
    c,
    x,
    y,
    z,
    [
      [-h, 0.004, 0.008, curve, 0.49],
      [-h * 0.58, w * 0.86, 0.032, curve * 0.36, 0.9],
      [-h * 0.36, w, 0.044, curve * 0.08, 1.25],
      [0, w * 0.46, 0.023],
    ],
    6,
    0.73,
    tilt,
    0,
    sweep,
  );
}
function gem(loft, x, y, z, w, c) {
  loft(
    c,
    x,
    y,
    z,
    [
      [-w * 0.71, 0.003, 0.003],
      [-w * 0.16, w, w * 0.43, 0, 0.45],
      [w * 0.21, w * 0.76, w * 0.43],
      [w * 0.76, 0.004, 0.004, 0, 1.6],
    ],
    5,
  );
}
export function head(i, loft, oval, slab, pipe) {
  if (i === 7) {
    // Sculpted raven mask. The ivory hooked beak reads even against a dark mantle.
    oval(0x0c1920, 0, 0.046, 0.014, 0.323, 0.341, 0.335);
    oval(emerald, 0, 0.027, 0.128, 0.264, 0.155, 0.181, -0.41);
    oval(0x183844, 0, 0.122, 0.008, 0.319, 0.196, 0.322);
    for (const s of sides) {
      oval(
        0x183947,
        0.103 * s,
        -0.053,
        -0.08,
        0.122,
        0.224,
        0.145,
        0.52,
        0,
        -0.25 * s,
      );
      oval(
        0x020910,
        0.072 * s,
        0.005,
        -0.124,
        0.145,
        0.084,
        0.084,
        0,
        -0.31 * s,
        0.17 * s,
      );
      slab(
        emerald,
        0.088 * s,
        0.051,
        -0.133,
        0.186,
        0.026,
        0.048,
        0,
        -0.44 * s,
        0.27 * s,
      );
      slab(
        gold,
        0.081 * s,
        -0.03,
        -0.141,
        0.116,
        0.01,
        0.025,
        0,
        -0.38 * s,
        0.17 * s,
      );
      for (let j = 0; j < 4; j++)
        vane(
          loft,
          [emerald, 0x102532, 0x32636c, coal][j],
          s * (0.105 + j * 0.008),
          0.064 - 0.041 * j,
          0.016,
          0.161,
          0.075,
          0.44,
          -s * 2.53,
          0.05,
        );
    }
    loft(
      bone,
      0,
      0,
      -0.143,
      [
        [-0.173, 0.009, 0.012, -0.142, 0.48],
        [-0.094, 0.081, 0.081, -0.105, 0.92],
        [-0.054, 0.141, 0.119, -0.055],
        [0.005, 0.111, 0.127, 0],
        [0.078, 0.034, 0.04, 0],
      ],
      8,
      0.7,
    );
    for (const s of sides)
      oval(
        coal,
        s * 0.038,
        -0.035,
        -0.235,
        0.016,
        0.038,
        0.02,
        0.8,
        0,
        0.15 * s,
      );
    gem(loft, 0, 0.105, -0.144, 0.057, gold);
    for (let k = -2; k <= 2; k++)
      vane(
        loft,
        k % 2 ? 0x1b5a62 : emerald,
        0.047 * k,
        0.165,
        0.09,
        0.17 - 0.012 * Math.abs(k),
        0.067,
        -0.35,
        0.11 * k,
        0.038,
      );
  } else if (i === 8) {
    for (const s of sides) {
      oval(0xe4edf3, 0.109 * s, -0.078, 0.048, 0.122, 0.323, 0.256, -0.39);
      oval(0xd5dfe7, 0.047 * s, -0.039, 0.104, 0.166, 0.257, 0.185, -0.14);
      oval(
        0xcad3de,
        0.049 * s,
        -0.079,
        -0.153,
        0.127,
        0.044,
        0.05,
        0,
        -s * 0.19,
        -s * 0.24,
      );
      vane(
        loft,
        0xe6e7e4,
        s * 0.068,
        -0.077,
        -0.103,
        0.2,
        0.12,
        0.15,
        -0.17 * s,
        -0.042,
      );
    }
    loft(
      0xf8f9fa,
      0,
      -0.092,
      -0.113,
      [
        [-0.208, 0.014, 0.023, -0.132, 0.75],
        [-0.142, 0.108, 0.102, -0.075],
        [-0.096, 0.18, 0.13, -0.04],
        [0, 0.171, 0.085],
      ],
      9,
    );
    // Pitched brim, tall folded crown and a four-pointed clasp.
    loft(
      azur,
      0,
      0.085,
      0.009,
      [
        [-0.022, 0.65, 0.59, 0, 0.41],
        [0.002, 0.651, 0.59, 0, 0.76],
        [0.061, 0.338, 0.323],
        [0.248, 0.229, 0.239, 0.024],
        [0.341, 0.144, 0.186, 0.067],
        [0.4, 0.073, 0.097, 0.148],
        [0.377, 0.006, 0.009, 0.233],
      ],
      14,
      1,
      0,
      0,
      0.11,
    );
    loft(
      gold,
      0,
      0.085,
      0.009,
      [
        [-0.014, 0.659, 0.595],
        [0.001, 0.662, 0.599],
      ],
      14,
      1,
      0,
      0,
      0.11,
    );
    loft(
      navy,
      0,
      0.085,
      0.009,
      [
        [0.047, 0.382, 0.369],
        [0.11, 0.338, 0.33, 0.009],
      ],
      14,
      1,
      0,
      0,
      0.11,
    );
    for (const y of [0.047, 0.102]) {
      const w = 0.427 - y * 0.764;
      loft(
        gold,
        0,
        0.085,
        0.009,
        [
          [y, w, w, 0.004],
          [y + 0.014, w - 0.013, w - 0.012, 0.006],
        ],
        14,
        1,
        0,
        0,
        0.11,
      );
    }
    for (const f of sides) {
      gem(loft, 0, 0.157, f * 0.173 + 0.014, 0.095, gold);
      gem(loft, 0, 0.157, f * 0.19 + 0.014, 0.055, sky);
    }
    for (const s of sides) gem(loft, 0.094 * s, 0.277, 0.109, 0.038, gold);
  } else if (i === 9) {
    // The hood is hollow at the face, with a short pointed tail behind the head.
    oval(ruby, 0, 0.056, 0.095, 0.35, 0.377, 0.271, -0.14);
    oval(scarlet, 0, 0.138, 0.178, 0.247, 0.17, 0.207, 0.218);
    for (const s of sides) {
      oval(
        scarlet,
        0.131 * s,
        0.009,
        0.023,
        0.104,
        0.359,
        0.286,
        -0.125,
        0,
        s * 0.195,
      );
      oval(
        gold,
        0.139 * s,
        0.012,
        -0.085,
        0.022,
        0.305,
        0.034,
        0.07,
        0,
        s * 0.16,
      );
      oval(
        0xffa73a,
        0.093 * s,
        -0.081,
        -0.079,
        0.046,
        0.212,
        0.058,
        0.164,
        0,
        -s * 0.174,
      );
      oval(
        0x9d4522,
        0.077 * s,
        0.058,
        -0.1,
        0.126,
        0.059,
        0.062,
        0,
        s * -0.18,
        -0.43 * s,
      );
    }
    loft(
      scarlet,
      0,
      0,
      0,
      [
        [0.061, 0.335, 0.313, -0.021, 0.7],
        [0.105, 0.364, 0.38, -0.017],
        [0.17, 0.345, 0.334, 0.025],
        [0.206, 0.267, 0.297, 0.076],
        [0.244, 0.177, 0.224, 0.156],
        [0.2, 0.062, 0.123, 0.236],
      ],
      12,
    );
    for (const s of sides)
      slab(
        gold,
        s * 0.067,
        0.073,
        -0.166,
        0.16,
        0.013,
        0.026,
        0,
        -s * 0.38,
        0.24 * s,
      );
    gem(loft, 0, 0.091, -0.2, 0.05, gold);
    vane(loft, 0xf1c786, -0.136, 0.103, -0.031, 0.191, 0.053, -1.08, 2.85);
  } else if (i === 10) {
    // Creased pinstripe fedora and rolled moustache.
    const ivory = 0xffe6b9;
    loft(
      ivory,
      0,
      0.059,
      0.006,
      [
        [-0.01, 0.47, 0.45, 0, 0.62],
        [0.012, 0.476, 0.458],
        [0.031, 0.322, 0.33],
        [0.136, 0.301, 0.296],
        [0.157, 0.278, 0.284],
        [0.161, 0.237, 0.247, 0, 0.65],
        [0.135, 0.165, 0.211, 0, 0.54],
      ],
      16,
      0.82,
      0.098,
      0,
      -0.132,
    );
    loft(
      coal,
      0,
      0.059,
      0.006,
      [
        [0.032, 0.338, 0.352],
        [0.083, 0.332, 0.344],
      ],
      16,
      0.82,
      0.098,
      0,
      -0.132,
    );
    loft(
      ruby,
      0,
      0.059,
      0.006,
      [
        [0.066, 0.339, 0.353],
        [0.076, 0.336, 0.35],
      ],
      16,
      0.82,
      0.098,
      0,
      -0.132,
    );
    slab(gold, 0.145, 0.105, -0.08, 0.022, 0.049, 0.069, 0, -0.49, -0.08);
    for (const s of sides) {
      oval(
        0x2d1616,
        s * 0.035,
        -0.077,
        -0.129,
        0.081,
        0.024,
        0.023,
        0,
        -s * 0.29,
        -s * 0.21,
      );
      oval(
        0x351e23,
        s * 0.054,
        -0.002,
        -0.116,
        0.079,
        0.041,
        0.027,
        0,
        -s * 0.16,
        s * 0.16,
      );
      slab(
        gold,
        s * 0.079,
        0.013,
        -0.098,
        0.119,
        0.01,
        0.026,
        0,
        -s * 0.36,
        s * 0.056,
      );
    }
    slab(gold, 0, 0.011, -0.131, 0.057, 0.011, 0.012);
  } else if (i === 11) {
    // Echo has a brushed titanium half-skull and a swept asymmetric crest.
    oval(steel, -0.074, 0.021, -0.044, 0.154, 0.254, 0.225);
    slab(
      chrome,
      -0.072,
      0.058,
      -0.111,
      0.136,
      0.109,
      0.088,
      0.066,
      0.126,
      0.24,
    );
    slab(coal, -0.077, -0.009, -0.124, 0.144, 0.061, 0.092, 0.057, 0.19, 0.19);
    pipe(steel, -0.051, -0.006, -0.168, 0.084, 0.032, cross);
    pipe(coal, -0.051, -0.006, -0.185, 0.064, 0.019, cross);
    for (let n = 0; n < 3; n++)
      slab(
        chrome,
        -0.067,
        -0.063 - 0.023 * n,
        -0.13 + n * 0.012,
        0.083,
        0.014,
        0.046,
        0.13,
        0.31,
        0.25,
      );
    for (let k = -2; k <= 2; k++) {
      const z = 0.037 + 0.061 * k;
      oval(
        k % 2 ? 0xa52566 : pink,
        0.041,
        0.172 - 0.01 * k * k,
        z,
        0.093,
        0.154,
        0.105,
        0.82,
        0,
        -0.224,
      );
      slab(steel, -0.038, 0.146 - 0.011 * k * k, z, 0.025, 0.064, 0.038, 0.72);
    }
    for (const s of sides) {
      pipe(steel, s * 0.129, -0.016, 0.02, 0.167, 0.079, 0, cross);
      pipe(coal, s * 0.166, -0.016, 0.02, 0.12, 0.025, 0, cross);
    }
    slab(steel, 0, -0.005, 0.136, 0.236, 0.166, 0.067);
  } else {
    // Atlas has a recessed visor inside a trapezoidal armoured shell.
    slab(navy, 0, -0.015, 0, 0.354, 0.261, 0.316);
    slab(coal, 0, 0.009, -0.112, 0.352, 0.148, 0.162);
    slab(taxis, 0, 0.121, -0.015, 0.398, 0.132, 0.394, -0.086);
    slab(amber, 0, 0.056, -0.193, 0.35, 0.031, 0.06);
    slab(steel, 0, -0.113, -0.127, 0.197, 0.116, 0.128);
    for (let j = -2; j <= 2; j++)
      slab(coal, j * 0.032, -0.117, -0.192, 0.017, 0.074, 0.013);
    for (const s of sides) {
      slab(
        taxis,
        s * 0.132,
        -0.084,
        -0.134,
        0.093,
        0.121,
        0.136,
        0,
        s * -0.14,
        s * 0.24,
      );
      pipe(steel, s * 0.173, 0.003, -0.011, 0.219, 0.089, 0, cross);
      pipe(taxis, s * 0.215, 0.003, -0.011, 0.161, 0.025, 0, cross);
      pipe(navy, s * 0.228, 0.003, -0.011, 0.091, 0.014, 0, cross);
      slab(amber, s * 0.092, 0.19, -0.01, 0.035, 0.018, 0.317, -0.08);
    }
    slab(coal, 0, 0.083, 0.179, 0.216, 0.082, 0.055);
    pipe(navy, -0.192, 0.158, 0.076, 0.023, 0.288);
    pipe(taxis, -0.192, 0.276, 0.076, 0.034, 0.066);
  }
}
function heraldry(slab, x, y, z, w, c) {
  for (const a of [0, Math.PI / 4, -Math.PI / 4]) {
    const h = a ? w * 0.68 : w;
    slab(c, x, y, z, 0.019, h, 0.018, 0, 0, a);
  }
  slab(c, x, y, z, w * 0.8, 0.019, 0.02);
}
function cape(loft, c, hem, len, w) {
  for (const s of sides) {
    const panels = [
      [-len, w * 0.58, 0.079, 0.196, 0.6],
      [-len * 0.84, w * 0.612, 0.081, 0.163],
      [-len * 0.37, w * 0.48, 0.091, 0.094],
      [-0.082, w * 0.451, 0.113, 0.014],
      [0, w * 0.339, 0.078],
    ];
    loft(c, s * w * 0.158, 0.48, 0.184, panels, 8, 0.44, 0.04, 0, s * 0.062);
    loft(
      hem,
      s * w * 0.158,
      0.48,
      0.184,
      [
        [-len * 0.95, w * 0.61, 0.09, 0.193],
        [-len * 0.91, w * 0.61, 0.092, 0.191],
      ],
      8,
      0.44,
      0.04,
      0,
      s * 0.062,
    );
  }
}
export function body(i, loft, oval, slab, pipe) {
  const trim = trims[i - 7];
  if (i < 11) {
    loft(
      trim,
      0,
      0.04,
      0,
      [
        [-0.048, 0.479, 0.373],
        [0.048, 0.477, 0.368],
      ],
      12,
      0.68,
    );
    slab(gold, 0, 0.04, -0.19, 0.106, 0.065, 0.067);
    slab(leather, 0, 0.04, -0.225, 0.055, 0.038, 0.014);
  }
  if (i === 7) {
    cape(loft, trim, emerald, 0.774, 0.565);
    for (const s of sides) {
      oval(
        coal,
        0.186 * s,
        0.409,
        0.039,
        0.359,
        0.244,
        0.442,
        0.14,
        0,
        -s * 0.3,
      );
      for (let j = 0; j < 5; j++) {
        const x = s * (0.055 + 0.056 * j);
        vane(
          loft,
          [0x18353c, emerald, 0x0e2a3b, 0x235865, 0x0e202d][j],
          x,
          0.438,
          0.203 - j * 0.008,
          0.615 - j * 0.044,
          0.151,
          -0.206,
          s * 0.362,
        );
        vane(
          loft,
          j % 2 ? 0x257c72 : 0x133947,
          x,
          0.513,
          0.204 - j * 0.009,
          0.34 - j * 0.018,
          0.124,
          -0.4,
          s * 0.526,
        );
        vane(
          loft,
          j % 2 ? 0x102335 : 0x0f7f70,
          x,
          0.464,
          -0.125,
          0.216,
          0.105,
          0.13,
          s * 0.379,
          -0.066,
        );
      }
    }
    gem(loft, 0, 0.398, -0.199, 0.148, gold);
    gem(loft, 0, 0.398, -0.224, 0.086, jade);
    for (const s of sides) {
      for (let j = 0; j < 4; j++)
        vane(
          loft,
          j % 2 ? 0x0e454e : 0x1a7866,
          s * (0.029 + j * 0.071),
          0.294,
          0.306 - j * 0.006,
          0.432 - 0.039 * j,
          0.126,
          -0.162,
          s * 0.241,
        );
    }
    gem(loft, 0, 0.315, 0.335, 0.123, jade);
  } else if (i === 8) {
    cape(loft, 0x273ab1, gold, 0.992, 0.553);
    for (const s of sides) {
      slab(
        navy,
        s * 0.106,
        0.3,
        -0.168,
        0.11,
        0.511,
        0.049,
        0.03,
        0,
        0.378 * s,
      );
      slab(gold, s * 0.091, 0.3, -0.19, 0.018, 0.43, 0.018, 0.04, 0, 0.378 * s);
      oval(navy, s * 0.211, 0.47, 0, 0.284, 0.16, 0.427, 0, 0, -s * 0.3);
      oval(gold, s * 0.233, 0.44, 0, 0.284, 0.054, 0.428, 0, 0, -s * 0.3);
      oval(azur, s * 0.233, 0.48, 0, 0.265, 0.086, 0.423, 0, 0, -s * 0.3);
    }
    oval(navy, 0, 0.497, 0.041, 0.572, 0.24, 0.464, 0.22);
    pipe(gold, 0, 0.55, 0, 0.346, 0.029);
    heraldry(slab, 0, 0.105, 0.302, 0.283, gold);
    gem(loft, 0, 0.103, 0.324, 0.099, sky);
    for (const s of sides) {
      gem(loft, s * 0.229, 0.253, 0.282, 0.042, gold);
      gem(loft, s * 0.13, -0.17, 0.319, 0.062, gold);
    }
  } else if (i === 9) {
    cape(loft, ruby, 0xb07030, 0.712, 0.474);
    oval(scarlet, 0, 0.487, 0, 0.518, 0.188, 0.436, 0.11);
    for (const s of sides) {
      slab(
        oak,
        s * 0.079,
        0.296,
        -0.157,
        0.064,
        0.559,
        0.059,
        0.061,
        0,
        s * 0.769,
      );
      slab(
        gold,
        s * 0.099,
        0.296,
        -0.187,
        0.013,
        0.503,
        0.015,
        0.035,
        0,
        s * 0.769,
      );
      oval(leather, s * 0.26, 0.465, 0, 0.185, 0.091, 0.297, 0, 0, -s * 0.41);
      for (const y of [0.29, 0.385])
        pipe(gold, s * 0.12, y, -0.198, 0.029, 0.021, cross);
    }
    // Leather quiver across the back. Gold nocks break the outline above the hood.
    quiver(loft, oval, slab, pipe, false);
  } else if (i === 10) {
    // Cream suit with dark waistcoat, red silk tie, black lapels and a watch chain.
    const ivory = 0xffe5bf;
    slab(0x282332, 0, 0.289, -0.151, 0.224, 0.422, 0.059, 0.035);
    slab(0xfff7e5, 0, 0.413, -0.156, 0.146, 0.204, 0.077, 0.012);
    slab(ruby, 0, 0.388, -0.207, 0.047, 0.194, 0.029, 0, 0, 0.09);
    slab(scarlet, 0, 0.473, -0.212, 0.056, 0.048, 0.034, 0, 0, 0.66);
    for (const s of sides) {
      slab(
        coal,
        s * 0.097,
        0.327,
        -0.185,
        0.078,
        0.41,
        0.046,
        0,
        0,
        -s * 0.365,
      );
      slab(
        ivory,
        s * 0.144,
        0.433,
        -0.176,
        0.085,
        0.143,
        0.052,
        0.04,
        0,
        s * 0.47,
      );
      slab(0xbba98c, s * 0.17, 0.173, -0.149, 0.113, 0.038, 0.028);
      for (let j = 0; j < 4; j++) {
        const x = s * (0.025 + j * 0.049);
        slab(
          0x8b8175,
          x,
          0.291,
          0.177 - j * j * 0.006,
          0.006,
          0.409,
          0.008,
          -0.097,
          0,
          -s * 0.016 * j,
        );
      }
    }
    for (let j = 0; j < 3; j++)
      pipe(gold, 0, 0.107 + 0.069 * j, -0.19, 0.03, 0.03, cross);
    slab(ruby, -0.204, 0.37, -0.172, 0.062, 0.053, 0.031, 0, 0, 0.64);
    for (let j = 0; j < 7; j++)
      oval(
        gold,
        0.025 + j * 0.02,
        0.173 - 0.055 * Math.sin(j * 0.52),
        -0.186,
        0.028,
        0.017,
        0.02,
      );
    slab(0xbba98c, 0, 0.094, 0.189, 0.438, 0.039, 0.026);
    slab(coal, 0, 0.463, 0.145, 0.347, 0.11, 0.065, -0.38);
    pipe(bone, 0, 0.532, 0, 0.241, 0.074);
    for (const s of sides)
      slab(
        ivory,
        s * 0.052,
        0.493,
        -0.129,
        0.117,
        0.094,
        0.126,
        -0.092,
        0,
        s * 0.55,
      );
    slab(ruby, 0, 0.494, -0.18, 0.058, 0.079, 0.066, 0, 0, 0.46);
  } else if (i === 11) {
    slab(steel, 0, 0.268, 0, 0.451, 0.457, 0.375);
    for (const s of sides) {
      for (let j = 0; j < 4; j++) {
        slab(
          chrome,
          s * (0.18 - 0.01 * j),
          0.378 - 0.069 * j,
          -0.17,
          0.17,
          0.063,
          0.078,
          0.13,
          -s * 0.42,
          -s * 0.48,
        );
        slab(
          plum,
          s * 0.174,
          0.385 - 0.079 * j,
          0.169,
          0.178,
          0.073,
          0.126,
          -0.05,
          s * 0.46,
          -s * 0.51,
        );
      }
      slab(
        chrome,
        s * 0.255,
        0.435,
        0,
        0.168,
        0.148,
        0.349,
        0.04,
        0,
        -s * 0.45,
      );
      slab(pink, s * 0.274, 0.448, 0, 0.039, 0.164, 0.372, 0.04, 0, -s * 0.45);
    }
    pipe(steel, 0, 0.51, 0, 0.395, 0.107);
    pipe(coal, 0, 0.325, -0.197, 0.216, 0.084, cross);
    slab(coal, 0, 0.281, 0.213, 0.204, 0.527, 0.127);
    for (let j = 0; j < 5; j++)
      slab(chrome, 0, 0.113 + 0.082 * j, 0.27, 0.195, 0.059, 0.054);
  } else {
    slab(navy, 0, 0.267, 0, 0.62, 0.59, 0.419);
    slab(steel, 0, 0.439, 0, 0.585, 0.266, 0.491);
    pipe(navy, 0, 0.572, 0, 0.415, 0.095);
    pipe(coal, 0, 0.567, 0, 0.435, 0.039);
    slab(navy, 0, 0.33, -0.229, 0.291, 0.289, 0.114);
    pipe(steel, 0, 0.386, -0.291, 0.257, 0.049, cross);
    pipe(coal, 0, 0.386, -0.318, 0.202, 0.03, cross);
    for (let j = 0; j < 3; j++)
      slab(steel, 0, 0.069 + 0.055 * j, -0.221, 0.391, 0.037, 0.056);
    for (const s of sides) {
      slab(
        taxis,
        s * 0.212,
        0.36,
        -0.244,
        0.211,
        0.326,
        0.12,
        0,
        -s * 0.17,
        -s * 0.18,
      );
      slab(amber, s * 0.257, 0.173, -0.215, 0.12, 0.121, 0.094, 0, 0, s * 0.29);
      slab(
        taxis,
        s * 0.334,
        0.489,
        0.017,
        0.24,
        0.221,
        0.391,
        0.08,
        0,
        -s * 0.08,
      );
      slab(coal, s * 0.333, 0.515, -0.179, 0.137, 0.087, 0.026);
      for (let j = 0; j < 3; j++)
        slab(
          taxis,
          s * (0.29 + j * 0.045),
          0.51,
          -0.193,
          0.021,
          0.091,
          0.019,
          0,
          0,
          -0.42,
        );
      slab(
        taxis,
        s * 0.192,
        0.29,
        0.259,
        0.207,
        0.559,
        0.167,
        -0.04,
        0,
        -s * 0.081,
      );
      for (let j = 0; j < 4; j++)
        slab(
          navy,
          s * 0.195,
          0.221 + 0.053 * j,
          0.342,
          0.152,
          0.035,
          0.025,
          -0.28,
        );
      pipe(navy, s * 0.199, 0.566, 0.263, 0.113, 0.172);
      pipe(steel, s * 0.199, 0.647, 0.263, 0.129, 0.048);
      pipe(coal, s * 0.199, 0.676, 0.263, 0.089, 0.016);
    }
    slab(navy, 0, 0.284, 0.313, 0.195, 0.448, 0.128);
    slab(taxis, 0, 0.038, 0.272, 0.408, 0.099, 0.107);
  }
}
function quiver(loft, oval, slab, pipe, extra) {
  const x = extra ? -0.14 : 0.063,
    z = extra ? 0.305 : 0.344,
    tilt = extra ? 0.17 : -0.385;
  const px = (y) => x - Math.sin(tilt) * y,
    py = (y) => 0.268 + y * Math.cos(tilt);
  pipe(leather, x, 0.268, z, 0.198, 0.531, 0, tilt);
  for (const y of [-0.234, -0.071, 0.205, 0.262])
    pipe(y === -0.071 ? oak : gold, px(y), py(y), z, 0.211, 0.04, 0, tilt);
  for (let j = -2; j <= 2; j++) {
    const c = px(0.177) + j * 0.032,
      t = tilt - j * 0.042;
    pipe(
      0xebbb73,
      c - Math.sin(t) * 0.31,
      py(0.177) + Math.cos(t) * 0.31,
      z,
      0.016,
      0.62,
      0,
      t,
    );
    const dx = c - Math.sin(t) * 0.515,
      dy = py(0.177) + Math.cos(t) * 0.515;
    oval(j % 2 ? bone : scarlet, dx, dy, z, 0.045, 0.147, 0.046, 0, 0, t);
    pipe(
      gold,
      c - Math.sin(t) * 0.616,
      py(0.177) + Math.cos(t) * 0.616,
      z,
      0.023,
      0.024,
      0,
      t,
    );
  }
}

export function arm(i, forearm, slab, pipe) {
  const cuff = trims[i - 7],
    accent = colors[i - 7];
  if (i === 11 || i === 12) {
    const mech = i === 12,
      w = mech ? 0.266 : 0.185;
    slab(navy, 0, -0.143, 0, w, 0.349, w * 0.9);
    pipe(steel, 0, -0.007, 0, w * 1.042, w * 0.986, 0, cross);
    slab(mech ? taxis : chrome, 0, -0.129, 0.016, w * 1.136, 0.208, w);
    slab(mech ? amber : coal, 0, -0.086, 0.016, w * 1.16, 0.043, w * 1.011);
    slab(accent, 0, -0.149, 0.016, w * 1.16, 0.028, w * 1.011);
    pipe(steel, 0, -0.27, 0, w * 0.95, 0.052);
    if (forearm) pipe(coal, 0, -0.302, 0, w * 0.81, 0.048);
  } else if (i === 10) {
    for (let j = 0; j < 9; j++) {
      const a = j * 0.698;
      slab(
        0x8b8175,
        Math.cos(a) * 0.081,
        -0.125,
        Math.sin(a) * 0.087,
        0.005,
        0.194,
        0.006,
      );
    }
    if (forearm) {
      pipe(0xffffff, 0, -0.261, 0, 0.135, 0.07);
      pipe(coal, 0, -0.219, 0, 0.148, 0.023);
      for (const s of sides)
        slab(gold, 0.064 * s, -0.262, 0, 0.019, 0.028, 0.028);
    }
  } else {
    if (forearm) {
      pipe(i === 9 ? oak : cuff, 0, -0.178, 0, 0.177, 0.193);
      for (const y of [-0.26, -0.128, -0.085])
        pipe(accent, 0, y, 0, 0.182, 0.02);
      if (i !== 9) pipe(gold, 0, -0.195, 0, 0.185, 0.019, -0.21);
    } else {
      pipe(cuff, 0, -0.094, 0, 0.205, 0.126);
      pipe(i === 8 ? gold : accent, 0, -0.149, 0, 0.212, 0.027);
    }
  }
}

export function robotLeg(i, shin, armour, slab, pipe) {
  const mech = i === 12,
    w = mech ? 0.254 : 0.169,
    hue = mech ? taxis : chrome;
  slab(coal, 0, -0.195, 0, w * 0.825, 0.477, w * 0.883);
  pipe(steel, 0, -0.018, 0, w, w, 0, cross);
  slab(mech ? navy : plum, 0, -0.205, 0, w, 0.298, w);
  slab(hue, 0, -0.152, -0.022, w * 1.06, 0.242, w);
  for (const s of sides)
    slab(steel, s * w * 0.51, -0.155, 0, 0.042, 0.184, w * 0.664);
  slab(colors[i - 7], 0, -0.142, -w * 0.524 - 0.02, w * 0.69, 0.027, 0.02);
  pipe(chrome, 0, -0.336, 0, w * 0.869, 0.076);
  if (shin) {
    slab(steel, 0, -0.03, -w * 0.381, w, 0.18, 0.143);
    if (armour)
      slab(
        armour === 1 ? colors[i - 7] : navy,
        0,
        armour === 1 ? -0.306 : -0.136,
        -w * 0.521 - 0.045,
        w,
        armour === 1 ? 0.046 : 0.258,
        0.075,
      );
  }
}
export function robotFoot(i, slab, pipe) {
  const mech = i === 12,
    w = mech ? 0.281 : 0.172;
  slab(coal, 0, -0.058, -0.049, w, 0.084, 0.342);
  slab(mech ? navy : steel, 0, 0.003, -0.055, w, 0.115, 0.33);
  pipe(steel, 0, 0.063, 0, w * 0.81, 0.128);
  slab(mech ? taxis : chrome, 0, 0.024, -0.141, w, 0.106, 0.17, 0.241);
  for (const s of sides)
    slab(steel, s * w * 0.25, -0.057, -0.222, w * 0.334, 0.064, 0.033);
}
// Mechanical shoulders are wider than a human vest. Wrap their outer edge
// instead, retaining the core and exhaust silhouette for both upgrades.
export function mechArmour(armour) {
  return (_, oval, slab, pipe) => {
    for (const s of sides) {
      if (armour === 1) {
        slab(
          steel,
          s * 0.328,
          0.526,
          0,
          0.102,
          0.179,
          0.46,
          0.066,
          0,
          -s * 0.071,
        );
        slab(
          ice,
          s * 0.328,
          0.532,
          -0.001,
          0.038,
          0.188,
          0.481,
          0.066,
          0,
          -s * 0.071,
        );
      } else {
        slab(
          navy,
          s * 0.389,
          0.503,
          0.007,
          0.219,
          0.231,
          0.473,
          0.056,
          0,
          -s * 0.137,
        );
        slab(
          steel,
          s * 0.367,
          0.596,
          0.006,
          0.228,
          0.079,
          0.481,
          0.079,
          0,
          -s * 0.137,
        );
        slab(
          chrome,
          s * 0.489,
          0.439,
          0.018,
          0.057,
          0.194,
          0.357,
          0.052,
          0,
          -s * 0.045,
        );
        for (const f of sides) {
          for (let j = 0; j < 3; j++)
            slab(
              ice,
              s * (0.335 + j * 0.047),
              0.503,
              f * 0.244 + 0.004,
              0.028,
              0.074,
              0.022,
              0,
              0,
              -s * 0.52,
            );
        }
      }
    }
  };
}
export function equipment(i, gear) {
  return (loft, oval, slab, pipe) => {
    if (gear === 1 || i === 10) {
      const count = gear === 1 ? 3 : 7;
      if (gear === 2)
        slab(leather, 0, 0.291, 0.214, 0.102, 0.599, 0.053, 0, 0, -0.698);
      for (let j = 0; j < count; j++) {
        const t = j - (count - 1) * 0.5,
          x = t * 0.048 + (gear === 1 ? 0.2 : 0),
          y = gear === 1 ? 0.015 : 0.289 + t * 0.056;
        const z = i === 12 ? 0.385 : i === 10 ? 0.202 : i === 9 ? 0.388 : 0.289;
        pipe(oak, x, y, z, 0.049, 0.125, 0, gear === 1 ? 0 : 0.58);
        pipe(
          gold,
          x - (gear === 1 ? 0 : 0.032),
          y + 0.055,
          z,
          0.045,
          0.041,
          0,
          gear === 1 ? 0 : 0.58,
        );
        pipe(leather, x, y - 0.014, z, 0.055, 0.042, 0, gear === 1 ? 0 : 0.58);
      }
    } else if (i === 7) {
      for (const s of sides)
        slab(
          gold,
          0.046 * s,
          0.359,
          -0.232,
          0.01,
          0.26,
          0.01,
          0,
          0,
          -s * 0.371,
        );
      pipe(gold, 0, 0.204, -0.234, 0.055, 0.149);
      pipe(coal, 0, 0.24, -0.234, 0.056, 0.026);
    } else if (i === 8) {
      pipe(gold, 0, 0.12, 0.303, 0.245, 0.055, cross);
      oval(0x6ed2ff, 0, 0.12, 0.327, 0.21, 0.214, 0.221);
      oval(0xf4feff, 0.025, 0.17, 0.407, 0.055, 0.052, 0.049);
    } else if (i === 9) quiver(loft, oval, slab, pipe, true);
    else if (i === 11) {
      slab(navy, 0, 0.23, 0.311, 0.26, 0.272, 0.14);
      for (const s of sides) {
        pipe(chrome, s * 0.113, 0.436, 0.338, 0.028, 0.233);
        pipe(pink, s * 0.113, 0.535, 0.338, 0.024, 0.06);
      }
      for (let j = -1; j <= 1; j++)
        slab(pink, j * 0.071, 0.229, 0.38, 0.031, 0.196, 0.019);
    } else {
      slab(0xf4f1dd, 0, 0.226, 0.392, 0.321, 0.301, 0.148);
      slab(scarlet, 0, 0.227, 0.471, 0.198, 0.059, 0.016);
      slab(scarlet, 0, 0.227, 0.471, 0.059, 0.192, 0.017);
    }
  };
}
export function attach(i, head, torso, arms, part, lamps) {
  if (i === 7) {
    part(
      head,
      "rookEyes",
      (_, oval) => {
        for (const s of sides)
          oval(
            jade,
            s * 0.066,
            0.011,
            -0.161,
            0.05,
            0.026,
            0.026,
            0,
            -0.24 * s,
            0.27 * s,
          );
      },
      lamps,
    );
    const bird = part(torso, "perchedRaven", (loft, oval, slab, pipe) => {
      for (const s of sides) {
        pipe(steel, 0.043 * s, 0.053, 0, 0.019, 0.108);
        slab(amber, 0.043 * s, 0.005, -0.016, 0.041, 0.016, 0.078);
      }
      oval(coal, 0, 0.155, 0.018, 0.165, 0.239, 0.27, -0.67);
      oval(0x1d364a, 0, 0.26, -0.041, 0.158, 0.159, 0.162);
      for (const s of sides) {
        oval(jade, 0.063 * s, 0.269, -0.074, 0.027, 0.026, 0.03);
        oval(0x14263a, 0.071 * s, 0.165, 0.062, 0.084, 0.147, 0.249, 0.48);
        for (let j = 0; j < 3; j++)
          vane(
            loft,
            j % 2 ? coal : 0x24445f,
            0.086 * s,
            0.19 - j * 0.033,
            0.057,
            0.252 - j * 0.029,
            0.055,
            -1.07,
            0.067 * s,
            0,
          );
      }
      loft(
        coal,
        0,
        0.25,
        -0.097,
        [
          [-0.119, 0.003, 0.004, -0.018],
          [-0.062, 0.066, 0.042],
          [0, 0.089, 0.071],
        ],
        8,
        0.68,
        cross,
      );
      vane(loft, coal, 0, 0.111, 0.104, 0.239, 0.12, -1.14, 0, 0);
    });
    bird.position.set(-0.282, 0.472, 0.052);
    return { bird };
  }
  if (i === 11 || i === 12) {
    part(
      head,
      "optic" + i,
      (_, oval, slab, pipe) => {
        if (i === 11) {
          pipe(pink, -0.051, -0.006, -0.198, 0.051, 0.012, cross);
          pipe(bone, -0.051, -0.006, -0.205, 0.022, 0.009, cross);
          for (const s of sides)
            pipe(pink, s * 0.18, -0.016, 0.02, 0.08, 0.018, 0, cross);
          slab(pink, 0, 0.017, 0.173, 0.172, 0.029, 0.009);
        } else {
          slab(ice, 0, 0.008, -0.197, 0.276, 0.028, 0.012);
          slab(0xebffff, 0, 0.008, -0.207, 0.092, 0.057, 0.014);
          slab(ice, 0, 0.082, 0.211, 0.173, 0.029, 0.012);
        }
      },
      lamps,
    );
    part(
      torso,
      "core" + i,
      (_, oval, slab, pipe) => {
        if (i === 11) {
          pipe(pink, 0, 0.329, -0.244, 0.151, 0.015, cross);
          pipe(bone, 0, 0.329, -0.257, 0.065, 0.015, cross);
          for (let j = 0; j < 6; j++)
            slab(pink, 0, 0.067 + j * 0.083, 0.298, 0.152, 0.021, 0.02);
        } else {
          pipe(ice, 0, 0.386, -0.339, 0.143, 0.025, cross);
          for (let j = 0; j < 4; j++)
            slab(ice, 0, 0.166 + j * 0.077, 0.382, 0.138, 0.039, 0.022);
        }
      },
      lamps,
    );
  }
  if (i === 8 || i === 9) {
    const drawHand = part(arms, "drawHand" + i, (_, oval, slab) => {
      oval(leather, 0, 0, 0, 0.119, 0.117, 0.128);
      for (let j = 0; j < 4; j++)
        slab(0x774723, -0.04, 0.04 - j * 0.023, 0, 0.059, 0.021, 0.065);
    });
    if (i === 8) return { drawHand };
    const strings = sides.map(() =>
      part(arms, "bowstring", (_, oval, slab) =>
        slab(bone, 0, 0, 0, 0.007, 1, 0.007),
      ),
    );
    return { strings, drawHand };
  }
  return {};
}
export function barrel(i, alt, mod) {
  return (
    (alt
      ? [-0.728, -1.038, -0.751, -0.847, -0.768, -1.043]
      : [-0.948, -1.124, -0.766, -0.938, -0.992, -0.92])[i - 7] -
    (mod === 1 ? 0.042 : 0)
  );
}
export function bowDimensions(alt, mod) {
  return {
    tip: alt ? 0.467 : 0.599,
    depth: alt ? -0.411 : -0.374,
    grip: -0.575 - (mod === 1 ? 0.042 : 0),
  };
}
export function weapon(i, alt, mod, finish) {
  const z = barrel(i, alt, mod),
    paint = [coats[i - 7], 0xb55c28, 0x4d94b3][finish],
    trim = [gold, 0xffce94, 0xd6fcff][finish],
    accent = colors[i - 7];
  return (loft, oval, slab, pipe) => {
    if (i === 8) {
      // Cast forward along the barrel axis from between the staff prongs.
      const glow = alt ? 0xff772d : sky;
      pipe(
        alt ? 0x49161a : navy,
        0,
        0,
        (z + 0.608) / 2,
        0.057,
        0.316 - z,
        cross,
      );
      for (const t of [
        0.38,
        0.19,
        0,
        -0.17,
        -0.352,
        -0.417,
        -0.65,
        z + 0.267,
      ]) {
        pipe(trim, 0, 0, t, 0.076, 0.032, cross);
      }
      pipe(paint, 0, 0, 0.37, 0.085, 0.142, cross);
      pipe(trim, 0, 0, 0.445, 0.088, 0.032, cross);
      pipe(paint, 0, 0, z + 0.27, 0.12, 0.229, cross);
      for (let j = 0; j < 3; j++)
        pipe(
          trim,
          0,
          0,
          z + 0.202 + 0.064 * j,
          0.138 - j * 0.008,
          0.025,
          cross,
        );
      for (const s of sides) {
        slab(trim, s * 0.097, 0, z + 0.151, 0.048, 0.062, 0.233, 0, s * 0.495);
        slab(trim, s * 0.135, 0, z + 0.054, 0.039, 0.073, 0.095, 0, -0.552 * s);
      }
      if (alt) {
        oval(0xff401d, 0, 0, z + 0.113, 0.243, 0.238, 0.225);
        oval(0xffda82, 0, 0, z + 0.061, 0.196, 0.194, 0.119);
      } else {
        loft(
          glow,
          0,
          0,
          z,
          [
            [0, 0.006, 0.006],
            [0.082, 0.188, 0.188, 0, 1.8],
            [0.118, 0.196, 0.196],
            [0.199, 0.059, 0.059, 0, 0.39],
          ],
          6,
          1,
          cross,
        );
        pipe(bone, 0, 0, z + 0.09, 0.207, 0.014, cross);
      }
      return;
    }
    if (i === 9) {
      // Split yew limbs bend back to the two nocks. Arrow and string are separate.
      const { tip, grip, depth } = bowDimensions(alt, mod);
      for (const s of sides) {
        loft(
          alt ? paint : oak,
          0,
          0,
          0,
          [
            [0.003, 0.053, 0.061, grip],
            [0.146, 0.049, 0.054, grip - 0.015],
            [tip * 0.52, 0.051, 0.055, grip + 0.022],
            [tip * 0.74, 0.048, 0.044, grip + 0.073],
            [tip * 0.91, 0.04, 0.037, depth - 0.053],
            [tip, 0.023, 0.027, depth],
          ],
          8,
          0.75,
          0,
          0,
          s === 1 ? 0 : Math.PI,
        );
        pipe(trim, 0, s * 0.112, grip - 0.009, 0.08, 0.06);
        pipe(trim, 0, s * tip, depth, 0.042, 0.057, s * 0.656);
        pipe(paint, 0, s * 0.163, grip - 0.016, 0.064, 0.04);
        pipe(trim, 0, s * 0.194, grip - 0.012, 0.061, 0.017);
      }
      pipe(leather, 0, 0, grip, 0.073, 0.162);
      for (let j = -1; j <= 1; j++)
        pipe(trim, 0, j * 0.025, grip, 0.077, 0.008, -0.29);
      return;
    }
    const steelwork = finish ? paint : steel;
    if (i === 12) {
      // A forearm housing with layered recoil sleeves and muzzle collars.
      pipe(navy, 0, 0, -0.295, 0.278, 0.446, cross);
      pipe(paint, 0, 0, -0.347, 0.294, 0.25, cross);
      for (const s of sides) {
        slab(navy, s * 0.139, 0, -0.361, 0.044, 0.149, 0.213);
        slab(accent, s * 0.154, 0, -0.369, 0.028, 0.046, 0.154);
      }
      for (const t of [-0.206, -0.487, -0.559])
        pipe(steelwork, 0, 0, t, 0.318, 0.053, cross);
      if (alt) {
        for (let j = 0; j < 6; j++) {
          const x = 0.091 * Math.cos((j * Math.PI) / 3),
            y = 0.091 * Math.sin((j * Math.PI) / 3);
          pipe(coal, x, y, (z - 0.466) / 2, 0.069, -z - 0.466, cross);
          pipe(chrome, x, y, z + 0.036, 0.079, 0.056, cross);
          pipe(coal, x, y, z + 0.015, 0.055, 0.026, cross);
        }
        pipe(paint, 0, 0, z + 0.117, 0.287, 0.055, cross);
        pipe(steel, 0, 0, -0.663, 0.276, 0.048, cross);
      } else {
        pipe(navy, 0, 0, (z - 0.446) / 2, 0.229, -z - 0.516, cross);
        pipe(paint, 0, 0, z + 0.188, 0.253, 0.162, cross);
        pipe(accent, 0, 0, z + 0.082, 0.225, 0.031, cross);
        pipe(steel, 0, 0, z + 0.043, 0.248, 0.052, cross);
        pipe(coal, 0, 0, z + 0.008, 0.188, 0.016, cross);
        pipe(ice, 0, 0, z + 0.005, 0.101, 0.016, cross);
      }
      return;
    }
    const wood = finish ? paint : oak;
    slab(i === 10 ? wood : coal, 0, -0.019, -0.106, 0.084, 0.119, 0.257, 0.196);
    slab(steelwork, 0, 0, -0.346, 0.092, 0.103, 0.412);
    pipe(coal, 0, 0, (z - 0.426) / 2, 0.05, -z - 0.426, cross);
    pipe(steelwork, 0, 0, z + 0.079, alt ? 0.08 : 0.071, 0.158, cross);
    slab(leather, 0, -0.086, -0.244, 0.065, 0.151, 0.065, -0.203);
    slab(leather, 0.021, -0.093, -0.244, 0.099, 0.102, 0.094);
    if (i === 10) {
      slab(wood, 0, -0.038, -0.55, 0.086, 0.082, 0.188);
      if (!alt) slab(wood, 0, -0.116, -0.559, 0.076, 0.155, 0.062, -0.264);
      for (let j = 0; j < (alt ? 5 : 11); j++)
        pipe(steel, 0, 0, -0.583 - 0.016 * j, 0.079, 0.009, cross);
      slab(coal, 0, 0.051, z + 0.054, 0.012, 0.068, 0.026);
      slab(gold, 0, 0.083, z + 0.054, 0.013, 0.021, 0.022);
      for (const s of sides)
        slab(trim, s * 0.045, 0.022, -0.351, 0.011, 0.013, 0.241);
    } else if (i === 7) {
      slab(paint, 0, -0.026, -0.554, 0.087, 0.11, 0.182);
      for (let j = 0; j < 5; j++) {
        slab(
          trim,
          0,
          0.021,
          -0.313 - 0.052 * j,
          0.107,
          0.051,
          0.023,
          0,
          0,
          0.128,
        );
      }
      pipe(paint, 0, 0, z + 0.103, 0.091, 0.168, cross);
      pipe(trim, 0, 0, z + 0.03, 0.095, 0.029, cross);
      if (!alt) {
        slab(coal, 0, 0.072, -0.352, 0.05, 0.067, 0.135);
        pipe(leather, 0, 0.117, -0.369, 0.084, 0.223, cross);
        pipe(jade, 0, 0.117, -0.474, 0.089, 0.048, cross);
        pipe(trim, 0, 0.117, -0.498, 0.097, 0.019, cross);
      }
    } else {
      slab(paint, 0, 0.005, -0.391, 0.124, 0.157, 0.373);
      slab(coal, 0, 0.021, -0.536, 0.136, 0.145, 0.177);
      pipe(pink, 0, 0, (z - 0.41) / 2, 0.106, -z - 0.417, cross);
      pipe(steel, 0, 0, z + 0.034, 0.135, 0.067, cross);
      pipe(coal, 0, 0, z + 0.018, 0.088, 0.037, cross);
      for (let j = 0; j < 4; j++)
        pipe(
          steelwork,
          0,
          0,
          -0.568 - j * (alt ? 0.036 : 0.083),
          0.15,
          0.033,
          cross,
        );
      for (const s of sides) {
        slab(chrome, s * 0.056, 0.042, -0.367, 0.026, 0.036, 0.262);
        slab(pink, s * 0.069, 0.009, -0.379, 0.019, 0.022, 0.228);
      }
    }
  };
}
export function payload(i, alt, mod, slab, pipe, oval) {
  if (i === 8) {
    pipe(gold, 0, 0, 0, 0.089, 0.104, cross);
    pipe(alt ? amber : sky, 0, 0, 0, 0.096, 0.062, cross);
  } else {
    const l = -barrel(i, alt, mod) - 0.07;
    pipe(bone, 0, 0, -l * 0.5, 0.015, l, cross);
    for (const s of sides) {
      slab(
        alt ? gold : scarlet,
        0,
        s * 0.016,
        -0.079,
        0.011,
        0.034,
        0.112,
        -s * 0.185,
      );
      slab(chrome, 0, s * 0.011, -l + 0.009, 0.013, 0.021, 0.054, -s * 0.525);
    }
  }
}
export function pose(a, time, aim, fold, reload, display) {
  const { arms } = a;
  if (a.bird) {
    a.bird.rotation.y = 0.51 + (a.reduced ? 0 : 0.39 * Math.sin(time * 1.85));
    a.bird.rotation.x = 0.05 + (a.reduced ? 0 : 0.085 * Math.cos(time * 2.4));
  }
  if (a.i === 8) {
    if (display) {
      arms.position.set(-0.039, 0.017, -0.297);
      arms.rotation.set(0.97, 0.883, 0, "YXZ");
    } else {
      arms.rotation.x += 0.343 * (1 - aim) * (1 - fold) * (1 - reload);
      arms.position.x += 0.089 * aim;
    }
  } else if (a.i === 9) {
    if (display) {
      arms.position.set(0.208, 0.218, -0.172);
      arms.rotation.set(0.034, 0.977, 0.335, "YXZ");
    } else {
      arms.position.x -= 0.075 * aim;
      arms.position.y += 0.068 * aim;
      arms.rotation.z +=
        0.19 * aim + 0.957 * fold + 0.82 * (1 - aim) * (1 - fold);
    }
    a.draw = aim;
  } else if (a.i === 12) {
    if (display) {
      arms.position.set(0.338, 0.255, -0.194);
      arms.rotation.set(0.075, 0.82, 0, "YXZ");
    } else arms.position.x += 0.071;
  }
}
export function drawWeapon(a, reload) {
  const { drawHand, support, magazine, strings } = a;
  if (!strings) {
    drawHand.position.set(0, 0, -0.22);
    support.position.set(0, -0.019, -0.564);
    magazine.position.set(0, 0, -0.447 + reload * 0.219);
    magazine.rotation.set(0, 0, 0);
    return;
  }
  const { grip, depth, tip } = bowDimensions(a.alt, a.mod);
  const release = 1 - Math.min(1, Math.max(0, a.recoil / 0.14));
  // A coordinated volley has its own nock and release, independent of the
  // basic attack timer. Both Nell and Stag use these same grip constraints.
  const draw =
    a.bowDraw ?? a.draw * (1 - Math.min(1, release * 6, (1 - release) * 1.4));
  // Nock the arrow at full reach, release the string and ease it back into place.
  const nock = (depth + 0.031) * (1 - draw) - 0.047 * draw;
  // After the string slips free, the drawing hand stays near the cheek
  // rather than snapping forward with the fast-moving arrow.
  const follow = a.bowFollow ?? (1 - release) * a.draw;
  a.muzzle.position.x = 0.041;
  a.muzzle.position.y = 0.006;
  drawHand.position.set(
    0.028 + 0.048 * follow + 0.154 * (a.bowFollow || 0),
    0.003,
    nock * (1 - follow) + follow * 0.005 + 0.094 * (a.bowFollow || 0),
  );
  support.position.set(0, -0.058, grip);
  magazine.position.set(0.041, 0.006, nock);
  magazine.rotation.set(0, 0, 0);
  magazine.visible = !a.bowLoose && reload < 0.22 && a.recoil <= 0.033;
  for (const [j, s] of sides.entries()) {
    const cord = strings[j],
      d = depth - nock;
    const span = Math.hypot(tip, d);
    cord.position.set(0.0205, (s * tip) / 2, depth - d * 0.5);
    cord.rotation.z = Math.atan2(0.041, span);
    cord.rotation.x = Math.atan2(d, s * tip);
    cord.scale.y = Math.hypot(span, 0.041);
  }
}
