import * as T from "three";

const pi = Math.PI,
  tau = 2 * pi,
  sides = [-1, 1];
const cube = new T.BoxGeometry(),
  rod = new T.CylinderGeometry(0.5, 0.5, 1, 8),
  peak = new T.ConeGeometry(0.5, 1, 8),
  leaf = new T.IcosahedronGeometry(0.5, 0),
  plane = new T.PlaneGeometry(),
  V = (...a) => new T.Vector3(...a);
const iron = 0x18202b,
  wood = 0x533426,
  copper = 0xb27137,
  gold = 0xeaba55,
  slate = 0x263445;

function paint(w, h, f) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  f(cv.getContext("2d"));
  const texture = new T.CanvasTexture(cv);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

let bloom, noise;
// locationScene attaches one stage at a time. Its key light redraws the
// same depth target each frame, even when the previous stage is cached.
const keyShadows = new WeakMap();
function makeTextures() {
  bloom = paint(96, 96, (c) => {
    const g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
    [1, 0.67, 0.27, 0.11, 0.04, 0].forEach((a, i) =>
      g.addColorStop(i / 5, "rgba(255,255,255," + a + ")"),
    );
    c.fillStyle = g;
    c.fillRect(0, 0, 96, 96);
  });
  // One repeatable grain field shared by the sky, ground, water and props.
  const bytes = new Uint8Array(256 * 256 * 4);
  let seed = 74319;
  for (let i = 0; i < bytes.length; i += 4)
    bytes[i + 1] = (seed = Math.imul(seed, 16807) >>> 0) >>> 24;
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      let n = 0;
      for (let s = 32; s >= 1; s /= 2) {
        const i = x - (x % s),
          j = y - (y % s);
        const sample = (u, v) => bytes[4 * ((u & 255) + (v & 255) * 256) + 1];
        const f = (x - i) / s,
          g = (y - j) / s;
        n +=
          Math.sqrt(s) *
          ((1 - g) * ((1 - f) * sample(i, j) + f * sample(i + s, j)) +
            g * ((1 - f) * sample(i, j + s) + f * sample(i + s, j + s)));
      }
      bytes[4 * (x + y * 256)] = n / 16.9;
    }
  noise = new T.DataTexture(bytes, 256, 256);
  noise.wrapS = noise.wrapT = T.RepeatWrapping;
  noise.minFilter = T.LinearMipmapLinearFilter;
  noise.magFilter = T.LinearFilter;
  noise.generateMipmaps = noise.needsUpdate = true;
}

// Fog, key, fill, horizon, road, moon or sun position in camera space.
const palettes = [
  [0xc69466, 0xffce83, 0xa7caf2, 0xffb757, 0x614739, 0.13],
  [0x669792, 0xb5ffe2, 0xf6b485, 0x7fd6ad, 0x414f50, -0.16],
  [0x7e8cbb, 0x9ce1ff, 0xe5a4bf, 0x919dd9, 0x444259, 0.16],
  [0x905fa7, 0xd7abff, 0x9de0f7, 0xa46bca, 0x403858, -0.18],
  [0x7e7892, 0xffaf60, 0x8cbcff, 0xfd9756, 0x383c50, -0.15],
  [0xa86460, 0xffb951, 0xb0c8f8, 0xff6243, 0x4d3e48, 0.14],
];
export function buildRealm(S, R, index) {
  if (!noise) makeTextures();
  let seed = 280797 + index;
  const rand = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
    pick = (a) => a[Math.floor(rand() * a.length)];
  const hollow = index === 6,
    keep = index === 7,
    weald = index < 8,
    marsh = index === 8,
    abbey = index === 9,
    fens = marsh || abbey,
    palace = index === 11;
  const [fog, rim, fill, horizon, paving, disc] = palettes[index - 6];
  const banner = weald ? 0x026447 : fens ? 0x682996 : 0xa11225;
  const flame = fens ? 0xf1c3ff : 0xffec98,
    aura = fens ? 0xbd46ff : 0xff781c;
  S.background = new T.Color(fog);
  S.fog = new T.FogExp2(fog, marsh ? 0.021 : 0.015);
  const key = new T.DirectionalLight(rim, 4.6),
    bounce = new T.DirectionalLight(fill, 2.06);
  key.position.set(80 * disc, 17, -26);
  key.castShadow = R.shadowMap.enabled;
  if (keyShadows.has(R)) {
    key.shadow = keyShadows.get(R);
  } else {
    Object.assign(key.shadow.camera, {
      left: -16,
      right: 16,
      top: 14,
      bottom: -14,
      near: 19,
      far: 61,
    });
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.normalBias = 0.023;
    key.shadow.bias = -0.00021;
    keyShadows.set(R, key.shadow);
  }
  bounce.position.set(-disc * 33, 4, 8);
  S.add(key, bounce, new T.HemisphereLight(0xc6d6ff, 0x988192, 1.72));

  const clock = { value: 0 },
    uniforms = {
      clock,
      grain: { value: noise },
      sun: { value: disc },
      tint: { value: new T.Color(horizon) },
    };
  const common =
    "uniform sampler2D grain; uniform float clock,sun; uniform vec3 tint;\n";
  const sky = new T.Mesh(
    new T.SphereGeometry(127, 28, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader:
        "varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        common +
        `varying vec3 ray;
 void main(){
 vec2 p=ray.xy/max(0.01,-ray.z);
 vec2 uv=vec2(.51*p.x+.003*clock,2.9*p.y);
 float n=texture2D(grain,uv).r+.3*texture2D(grain,2.6*uv).r;
 float d=length(p-vec2(sun,.071));
 vec3 c=mix(tint,vec3(.012,.014,.053),smoothstep(-.025,.18,p.y+.19*(n-.53)));
 c+=tint*(.36*exp(-d*5.)+1.25*exp(-d*20.));
 c+=vec3(1.,.9,.81)*(1.-smoothstep(.031,.032,d))*(1.8-1.43*n);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
    }),
  );
  sky.renderOrder = 6;
  S.add(sky);

  // Wet stone catches lanterns and the distant sky. Leave the middle free of
  // strong patterns so tracers, squad rings and grenades remain visible.
  const road = new T.MeshLambertMaterial({ color: paving });
  road.customProgramCacheKey = () => "realm-road";
  road.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, { site: { value: index } });
    s.vertexShader =
      "varying vec3 pt;\n" +
      s.vertexShader.replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\npt=(modelMatrix*vec4(position,1.)).xyz;",
      );
    s.fragmentShader =
      common +
      "uniform float site;varying vec3 pt;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
 #include <color_fragment>
 vec2 p=pt.xz;
 vec2 g=texture2D(grain,p*.154).rg;
 vec2 f=texture2D(grain,p*.83).rg;
 float n=.72*g.x+.28*f.x;
 float x=abs(p.x);
 vec2 tiles=site==8.?vec2(3.8,.33):site==10.?vec2(.61,.37):vec2(1.27,.89);
 vec2 q=(p+.07*(f.x-.5))/tiles;
 q.x+=.5*mod(floor(q.y),2.);
 vec2 edges=(.5-abs(fract(q)-.5))*tiles;
 float joint=min(edges.x,edges.y);
 float stone=texture2D(grain,floor(q)*.031).g;
 float wet=smoothstep(.44,.68,n+.14*f.y);
 float grainy=.39+.52*n+.27*f.y+.14*g.y;
 if(site==6.){
 float rut=1.-smoothstep(.07,.22,abs(abs(x-2.1)-.77)+.18*(n-.5));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.068,.091,.031),smoothstep(4.,6.,x+2.*(n-.52)));
 diffuseColor.rgb*=grainy*(1.-.32*rut);
 }else{
 diffuseColor.rgb*=grainy*(.74+.45*stone)*(.46+.54*smoothstep(.005,.028,joint));
 if(site==11.&&x<1.31){
 float edge=abs(x-1.16);
 diffuseColor.rgb=mix(vec3(.18,.006,.016),vec3(.57,.28,.05),step(edge,.024)+step(abs(edge-.09),.009))*grainy;
 wet*=.18;
 }}
 float pool=exp(-.53*dot(vec2(x-5.88,mod(p.y+2.5,7.)-3.5),vec2(x-5.88,mod(p.y+2.5,7.)-3.5)));
 float reflection=exp(-14.*abs(normalize(pt-cameraPosition).x-sun+.27*(n-.5)));
 vec3 lamp=(site==8.||site==9.)?vec3(.38,.05,.61):vec3(.76,.24,.036);
 totalEmissiveRadiance=lamp*pool*.35+tint*(.035+.18*reflection)*wet;
 diffuseColor.rgb*=1.-.66*smoothstep(5.3,7.,x);
 `,
      );
  };
  const street = new T.Mesh(
    new T.PlaneGeometry(fens ? 12.6 : 96, fens ? 28 : 92),
    road,
  );
  street.rotation.x = -pi / 2;
  street.position.set(0, -0.014, fens ? -2 : -27);
  street.receiveShadow = true;
  S.add(street);

  const lit = new T.MeshLambertMaterial(),
    flat = new T.MeshBasicMaterial(),
    glow = new T.MeshBasicMaterial({
      map: bloom,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      fog: false,
    }),
    shade = new T.MeshBasicMaterial({
      map: bloom,
      transparent: true,
      depthWrite: false,
      color: 0x000000,
    });
  const batches = new Map();
  function part(c, x, y, z, w, h, d, g = cube, m = lit) {
    if (!batches.has(m)) batches.set(m, new Map());
    const batch = batches.get(m);
    if (!batch.has(g)) batch.set(g, []);
    const o = new T.Object3D();
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    batch.get(g).push([o, c]);
    return o;
  }
  function beam(c, a, b, w, d = w, g = cube, m = lit) {
    const p = V(...a),
      q = V(...b),
      mid = p.clone().lerp(q, 0.5);
    const o = part(c, mid.x, mid.y, mid.z, w, p.distanceTo(q), d, g, m);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), q.sub(p).normalize());
    return o;
  }
  const halo = (x, y, z, w, h = w, c = aura) =>
    part(c, x, y, z, w, h, 1, plane, glow);
  const dark = (x, z, w, d) =>
    (part(0, x, 0.006, z, w, d, 1, plane, shade).rotation.x = -pi / 2);
  const warm = (x, y, z, w, h, d = 0.038, c = flame, g = cube) =>
    part(c, x, y, z, w, h, d, g, flat);
  let sails;
  // Hand-painted standards identify the defenders before they fire.
  const pennant = new T.MeshBasicMaterial({
    transparent: true,
    alphaTest: 0.2,
    side: T.DoubleSide,
    map: paint(128, 256, (c) => {
      c.fillStyle = "#" + banner.toString(16).padStart(6, "0");
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(128, 0);
      c.lineTo(128, 256);
      c.lineTo(64, 212);
      c.lineTo(0, 256);
      c.fill();
      c.strokeStyle = c.fillStyle = fens ? "#ffe8f7" : "#ffcf65";
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(8, 0);
      c.lineTo(8, 239);
      c.lineTo(64, 201);
      c.lineTo(120, 239);
      c.lineTo(120, 0);
      c.stroke();
      c.fillRect(21, 24, 86, 4);
      c.fillRect(46, 178, 36, 3);
      c.translate(64, 105);
      if (weald) {
        for (const dir of sides) {
          c.save();
          c.scale(dir, 1);
          c.lineWidth = 6;
          c.beginPath();
          c.moveTo(0, 37);
          c.lineTo(0, 7);
          c.lineTo(30, -7);
          c.lineTo(39, -34);
          c.moveTo(17, -2);
          c.lineTo(15, -30);
          c.stroke();
          c.restore();
        }
        c.beginPath();
        c.moveTo(-22, 12);
        c.lineTo(0, 23);
        c.lineTo(22, 12);
        c.lineTo(0, 46);
        c.fill();
      } else if (fens) {
        c.beginPath();
        c.arc(0, -10, 36, -0.36, pi + 0.36);
        c.arc(0, -26, 36, pi - 0.06, 0.06, true);
        c.fill();
        c.rotate(pi / 4);
        c.fillRect(15, 15, 19, 19);
      } else {
        c.beginPath();
        c.moveTo(-30, 17);
        c.lineTo(-42, -28);
        c.lineTo(-16, -6);
        c.lineTo(0, -41);
        c.lineTo(17, -6);
        c.lineTo(42, -28);
        c.lineTo(30, 17);
        c.fill();
        c.fillRect(-30, 24, 60, 7);
      }
    }),
  });
  function flag(x, y, z, w) {
    part(gold, x, y, z, w * 1.3, 0.073, 0.09);
    part(0xffffff, x, y - w, z + 0.052, w, 2 * w, 1, plane, pennant);
    for (const s of sides)
      part(gold, x + s * w * 0.64, y, z, 0.16, 0.2, 0.16, leaf);
  }
  function lamp(x, z, y = 2.6) {
    const col = weald || marsh ? wood : iron;
    part(col, x, y / 2, z, 0.14, y, 0.14, rod);
    for (const [level, w, h] of [
      [0.3, 0.31, 0.63],
      [0.62, 0.37, 0.1],
      [y - 0.15, 0.23, 0.2],
      [y, 0.46, 0.1],
      [y + 0.58, 0.44, 0.08],
    ]) {
      part(col, x, level, z, w, h, w, rod);
    }
    part(copper, x, y - 0.19, z, 0.25, 0.06, 0.25, rod);
    warm(x, y + 0.28, z, 0.35, 0.48, 0.35, flame, rod);
    for (const s of sides)
      part(iron, x + s * 0.129, y + 0.28, z + 0.107, 0.028, 0.54, 0.028);
    part(col, x, y + 0.74, z, 0.63, 0.31, 0.63, peak);
    part(gold, x, y + 0.93, z, 0.092, 0.23, 0.092, leaf);
    halo(x, y + 0.28, z + 0.21, 2.8, 3.3);
    halo(x, 0.04, z + 0.13, 2.2, 2.6).rotation.x = -pi / 2;
    dark(x, z, 1.66, 1.7);
  }
  function windowPane(x, y, z, w, h, c = flame) {
    part(iron, x, y, z, w * 1.2, h * 1.18, 0.14);
    warm(x, y, z + 0.078, w, h, 0.034, c);
    part(wood, x, y, z + 0.106, 0.069, h, 0.076);
    part(wood, x, y + 0.13 * h, z + 0.108, w, 0.06, 0.078);
    part(slate, x, y - h * 0.58, z + 0.1, w * 1.34, 0.13, 0.26);
  }

  // Keep the same 0.82 m firing lip as the original sites. The extra reach
  // on the Weald barricades covers both ends of a Hunter or Stag's 1.25 m strafe.
  const crest = new T.MeshBasicMaterial({
    alphaTest: 0.5,
    map: paint(128, 128, (c) => {
      c.moveTo(4, 5);
      c.lineTo(124, 5);
      c.lineTo(117, 87);
      c.lineTo(64, 124);
      c.lineTo(11, 87);
      c.closePath();
      c.save();
      c.clip();
      // Crop the field and device from the standard, omitting its long tail.
      c.drawImage(pennant.map.image, 12, 47, 104, 117, 0, 0, 128, 128);
      c.restore();
      c.lineWidth = 8;
      c.strokeStyle = fens ? "#f1c3ff" : "#eaba55";
      c.stroke();
    }),
  });
  function battlement(x) {
    const z = -7.7,
      width = weald ? 3.06 : 2.2;
    const edge = fens ? 0xaaa3ce : 0xe5ae57;
    const body = keep ? 0x707b76 : abbey ? 0x55506b : palace ? 0x832335 : iron;
    const cap = keep ? 0xa0ad9e : abbey ? 0x918ca6 : palace ? gold : 0x6b7889;
    dark(x, z + 0.06, width + 2.63, 2.32);
    part(iron, x, 0.125, z, width, 0.25, 0.61);
    if (hollow || marsh) {
      // Broad split timbers at the outpost, tarred dock planks in the marsh.
      const timber = hollow
        ? [0x71412b, 0x95522a, 0xbb773d]
        : [0x3a3b48, 0x5b5260, 0x7b747d];
      timber.forEach((color, i) => {
        if (hollow) {
          part(
            color,
            x,
            0.21 + i * 0.22,
            z,
            0.34,
            width,
            0.34,
            rod,
          ).rotation.z = pi / 2;
        } else {
          part(color, x, 0.21 + i * 0.246, z, width, 0.236, 0.4);
        }
      });
    } else {
      part(body, x, 0.44, z, width - 0.075, 0.59, 0.415);
      part(cap, x, 0.76, z, width, 0.12, 0.495);
    }
    const offset = width * 0.5 - 0.19;
    for (const s of sides) {
      const u = x + offset * s;
      // End stops, foot plates and brass fittings keep the edges legible in fog.
      part(iron, u, 0.414, z, 0.18, 0.812, 0.535);
      part(copper, u, 0.78, z, 0.23, 0.08, 0.555);
      part(iron, u, 0.084, z, 0.33, 0.172, 0.73);
      if (keep || abbey) {
        part(cap, u, 0.395, z + 0.264, 0.136, 0.45, 0.144);
        for (const y of [0.203, 0.635])
          part(cap, u, y, z + 0.263, 0.228, 0.089, 0.176);
      } else {
        for (const y of [0.26, 0.637])
          part(edge, u, y, z + 0.274, 0.078, 0.078, 0.044, cube, flat);
      }
      if (hollow || marsh) {
        beam(
          iron,
          [u, 0.626, z + 0.22],
          [x + s * 0.205, 0.239, z + 0.22],
          0.106,
          0.094,
        );
      } else {
        part(
          iron,
          x + s * offset * 0.5,
          0.468,
          z + 0.212,
          offset - 0.044,
          0.335,
          0.032,
        );
        for (const y of [0.293, 0.638])
          part(edge, x + s * offset * 0.5, y, z + 0.234, offset, 0.046, 0.043);
        for (let j = 0; j < (keep ? 3 : 2); j++) {
          const dx = 0.443 + j * 0.245;
          part(
            edge,
            x + s * dx,
            0.461,
            z + 0.246,
            0.112,
            0.258,
            0.036,
            cube,
            flat,
          ).rotation.z = s * 0.5;
        }
      }
    }
    part(iron, x, 0.443, z + 0.228, 0.57, 0.553, 0.193);
    part(0xffffff, x, 0.43, z + 0.332, 0.617, 0.631, 1, plane, crest);
  }
  for (const x of [-5.1, -1.7, 1.7, 5.1]) battlement(x);

  // Faction lanterns, leading lines and a low sill frame the firing lanes.
  for (const s of sides) {
    // The Weald's fast flanks need a clear sightline past the lanterns.
    for (const z of [1, -6, -13])
      lamp(
        (weald && z === -6 ? 6.95 : 6.13) * s,
        z,
        abbey || palace ? 3.06 : 2.46,
      );
    if (!weald) {
      part(iron, s * 6.25, 0.1, -3, 0.23, 0.24, 26);
      for (let z = -15; z < 9; z += 2) {
        part(marsh ? wood : iron, s * 6.27, 0.46, z, 0.16, 0.98, 0.16);
        part(copper, s * 6.27, 0.99, z, 0.18, 0.085, 0.18);
        if (!marsh)
          for (let j = 1; j <= 6; j++)
            part(iron, s * 6.27, 0.54, z + (j / 7) * 2, 0.043, 0.79, 0.043);
      }
      for (const y of [0.37, 0.88])
        part(marsh ? wood : iron, s * 6.27, y, -3, 0.132, 0.122, 24);
    }
  }

  // Woodland edge: tree crowns catch sunset over the path, roots and fallen
  // leaves break the boundary between the forest floor and the firing lanes.
  function oak(x, z, h, far = false) {
    const bark = pick([0x3e2b21, 0x311f1a, 0x44312c]),
      crown = hollow
        ? [0xdf5e12, 0xbf380b, 0xffa81a, 0x9a3514]
        : [0x164a31, 0x375b27, 0x6c893a, 0x183922];
    const b = x + h * (rand() - 0.5) * 0.18;
    beam(bark, [x, -0.7, z], [b, 0.92 * h, z], 0.071 * h, 0.067 * h, rod);
    if (!far) {
      dark(x, z, 5, 3.6);
      for (const s of sides) {
        beam(
          bark,
          [x, 0.081 * h, z],
          [x + s * 0.098 * h, -0.15, z + 0.52],
          0.042 * h,
        );
        beam(
          bark,
          [b, 0.34 * h, z],
          [b + s * 0.23 * h, 0.72 * h, z],
          0.036 * h,
          0.035 * h,
          rod,
        );
      }
    }
    for (let j = 0; j < (far ? 3 : 9); j++) {
      const dx = (rand() - 0.5) * 0.57,
        dy = 0.78 + rand() * 0.24 - 0.56 * Math.abs(dx);
      part(
        pick(crown),
        b + dx * h,
        h * dy,
        z + (rand() - 0.5) * h * 0.23,
        h * (0.25 + rand() * 0.35),
        0.34 * h,
        0.38 * h,
        leaf,
      ).rotation.y = rand() * pi;
    }
  }
  if (weald) {
    for (let i = 0; i < 57; i++)
      oak((rand() - 0.5) * 95, -36 - rand() * 36, 6 + rand() * 13, true);
    for (const s of sides) {
      for (let i = 0; i < 10; i++)
        oak(s * (9 + rand() * 4), -31 + 3.6 * i, 7 + rand() * 7);
      for (let i = 0; i < 57; i++) {
        const verge = 6.35 + rand() * 1.3,
          z = -14 + rand() * 20,
          x = s * (verge + (Math.abs(z + 8) < 1.8 ? 1.12 : 0));
        const size = 0.14 + rand() * 0.73;
        part(
          pick([0x313f21, 0x6b7626, 0x494f36]),
          x,
          0.12,
          z,
          size * 1.9,
          size,
          size * 1.5,
          leaf,
        ).rotation.y = rand() * pi;
        for (let j = 0; j < 3; j++)
          part(
            pick([0x49622e, 0x799649, 0x4c6428]),
            x + s * 0.35 * j,
            0.31,
            z,
            0.15,
            0.49 + rand() * 0.68,
            0.17,
            peak,
          ).rotation.z = rand() - 0.5;
      }
      for (let i = 0; i < 230; i++) {
        const size = 0.05 + rand() * 0.18;
        part(
          hollow
            ? pick([0x9e482b, 0xc07021, 0xf29e29])
            : pick([0x769345, 0x557536, 0x857855]),
          s * (6.41 - 5.9 * rand() ** 3),
          0.019,
          rand() * 20 - 14,
          size,
          0.03,
          size * 0.77,
          leaf,
        ).rotation.y = rand() * pi;
      }
    }
  }
  if (hollow) {
    // The patrol hut looks down on a lantern-lit cordon.
    for (const [x, z] of [
      [9.74, -5.6],
      [-10.2, -14],
    ]) {
      const w = 5.1,
        h = 3.6;
      part(wood, x, h / 2, z - 2, w, h, 4);
      for (let j = 0; j < 14; j++)
        part(j % 3 ? 0x69412c : 0x784a31, x, 0.1 + 0.247 * j, z, w, 0.23, 0.15);
      for (const s of sides) {
        part(iron, x + s * 2.25, 1.84, z + 0.125, 0.22, 3.72, 0.29);
        part(slate, x + s * 1.47, 4.16, z - 1.94, 3.55, 0.29, 5.3).rotation.z =
          -s * 0.5;
        beam(
          copper,
          [x, 5.04, z + 0.723],
          [x + s * 3.07, 3.38, z + 0.723],
          0.16,
          0.12,
        );
        windowPane(x + s * 1.4, 1.92, z + 0.14, 1, 1.27, 0xffb949);
        halo(x + s * 1.4, 1.9, z + 0.32, 4.2, 4, 0x944111);
      }
      for (let j = 0; j < 6; j++)
        part(wood, x, 3.48 + j * 0.238, z, 5.12 - j * 0.81, 0.27, 0.23);
      part(iron, x, 1.43, z + 0.15, 1.23, 2.85, 0.21);
      flag(x, 3.98, z + 0.33, 1.11);
      part(iron, x + 1.46, 4.76, z - 1.11, 0.47, 2.15, 0.47);
      dark(x, z, 7, 2.5);
    }
    const fence = [-17, -9, -4, 4, 10, 16];
    for (const x of fence) {
      part(wood, x, 2, -19, 0.28, 4.46, 0.28);
      warm(x, 4.23, -19, 0.44, 0.78, 0.44, flame, rod);
      halo(x, 4.31, -18.72, 4);
    }
    for (let i = 1; i < fence.length; i++) {
      const x = fence[i - 1],
        w = fence[i] - x;
      let a = [x, 3.93, -19];
      for (let j = 1; j <= 8; j++) {
        const t = j / 8,
          b = [x + t * w, 3.93 - 4.5 * t * (1 - t), -19];
        beam(iron, a, b, 0.04);
        a = b;
        if (j % 2) {
          warm(b[0], b[1] - 0.24, -19, 0.23, 0.43, 0.23, 0xffc147, rod);
          halo(b[0], b[1] - 0.24, -18.83, 2.2);
        }
      }
    }
    for (const s of sides) {
      for (let j = 0; j < 24; j++) {
        const x = s * (3.86 + 0.6 * j);
        part(wood, x, 0.87, -19.8, 0.53, 1.95 + rand() * 0.47, 0.41);
        part(wood, x, 2.17, -19.8, 0.58, 0.48, 0.43, peak);
      }
      for (const y of [0.46, 1.49])
        part(0x765036, s * 10.62, y, -19.4, 14, 0.19, 0.19);
      flag(s * 4, 3.22, -18.74, 1.34);
    }
    for (let j = 0; j < 8; j++)
      oak((j % 2 ? -1 : 1) * (5 + rand() * 6), -22 - 2 * j, 10 + rand() * 5);
    for (let i = 0; i < 8; i++)
      part(
        wood,
        -7.48 + 0.33 * (i % 3),
        0.3 + 0.49 * Math.floor(i / 3),
        -3,
        0.62,
        5.33,
        0.62,
        rod,
      ).rotation.x = pi / 2;
    for (let j = 0; j < 3; j++) {
      const x = -7.44 - j * 0.93;
      part(wood, x, 0.63, -7, 1.15, 1.23, 1.15, rod);
      for (const y of [0.19, 1.07])
        part(iron, x, y, -7, 1.21, 0.126, 1.21, rod);
    }
  }

  // A pointed arch uses two mirrored arcs. The cap and jambs share a seam
  // with the adjoining masonry, leaving the opening clear to the sky.
  function arch(x, y, z, r, h, w, d, c) {
    for (const s of sides) {
      part(c, x + s * r, y + h / 2, z, w, h, d);
      for (const level of [0.15, h - 0.07])
        part(c, x + s * r, y + level, z, w * 1.46, 0.26, d * 1.24);
      let a = [x + s * r, y + h, z];
      for (let k = 1; k <= 7; k++) {
        const angle = (k * pi) / 21;
        const b = [
          x + s * r * (2 * Math.cos(angle) - 1),
          y + h + r * 1.56 * Math.sin(angle),
          z,
        ];
        beam(c, a, b, w, d);
        a = b;
      }
    }
  }
  if (keep) {
    const granite = 0x566465,
      limestone = 0x85908a;
    for (const s of sides) {
      const x = s * 6.74,
        z = -22;
      part(granite, x, 4.04, z, 5.77, 8.3, 5.77, rod);
      for (const y of [0.47, 4.21, 7.74, 8.16])
        part(limestone, x, y, z, 6.18, 0.29, 6.18, rod);
      for (let i = 0; i < 12; i++) {
        const a = (tau * i) / 12;
        part(
          granite,
          x + 2.75 * Math.sin(a),
          8.49,
          z + 2.75 * Math.cos(a),
          0.87,
          0.93,
          0.68,
        ).rotation.y = a;
      }
      flag(x, 7.78, z + 2.94, 1.94);
      for (const t of sides)
        for (const y of [2.3, 6.3]) {
          part(iron, x + t * 1.62, y, z + 2.36, 0.4, 1.29, 0.27);
          warm(x + t * 1.62, y, z + 2.51, 0.19, 0.97, 0.12, 0xfbb33a);
        }
      for (let i = 0; i < 19; i++) {
        const h = rand() * 3,
          a = rand() * 1.4 - 0.7;
        part(
          pick([0x3e6228, 0x67813e, 0x264b22]),
          x + Math.sin(a) * 2.93,
          8 - h / 2,
          z + Math.cos(a) * 2.93,
          0.32,
          h,
          0.38,
          leaf,
        );
      }
      for (let j = 0; j < 4; j++) {
        const u = s * (7.04 + j * 0.47),
          v = -1.2 - 3.25 * j,
          h = 1.7 + rand() * 6;
        part(granite, u, h / 2, v, 1.25, h, 1.9);
        for (let k = 0.36; k < h; k += 0.82)
          part(limestone, u - s * 0.04, k, v, 1.31, 0.72, 1.87);
        part(0x446529, u, h + 0.08, v, 1.71, 0.34, 2.27, leaf);
        if (j === 1) flag(u, 4.5, v + 1, 1.26);
      }
      for (let i = 0; i < 18; i++)
        part(
          granite,
          s * (7.51 + rand() * 3),
          0.31,
          -14 + rand() * 17,
          1.42,
          1.23,
          1.11,
          leaf,
        ).rotation.y = rand() * tau;
    }
    arch(0, 0, -21, 3.41, 2.05, 0.68, 2.62, limestone);
    for (let i = -5; i <= 5; i++) {
      part(granite, i * 0.72, 6.79, -21, 0.72, 0.56, 2.74);
      if (i % 2) part(limestone, i * 0.72, 7.28, -21, 0.68, 0.76, 2.5);
      if (Math.abs(i) > 1)
        part(
          granite,
          i * 0.72,
          6.54 - 0.25 * (Math.abs(i) - 1),
          -21,
          0.72,
          0.47 * (Math.abs(i) - 1),
          2.74,
        );
    }
    for (const s of sides) {
      const x = s * 2.8;
      part(wood, x, 2.17, -20.48, 0.22, 4.45, 0.38);
      warm(x, 4.52, -20.44, 0.52, 1.3, 0.45, flame, leaf);
      halo(x, 4.48, -20.16, 4.2);
    }
    // Raise the portcullis just far enough to backlight the defenders.
    for (let i = -5; i <= 5; i++) {
      const x = i * 0.46,
        y = 3.9 - 0.17 * Math.abs(i);
      part(iron, x, (6.3 + y) * 0.5, -20.96, 0.128, 6.3 - y, 0.15);
      part(copper, x, y - 0.11, -20.96, 0.26, 0.56, 0.26, peak).rotation.x = pi;
    }
    part(iron, 0, 4.32, -20.96, 4.62, 0.22, 0.25);
    for (const s of sides) {
      for (let i = 0; i <= 6; i++) {
        const x = s * (4.31 + 0.37 * i);
        part(iron, x, 1.68, -19.1, 0.059, 2.73, 0.076);
        part(gold, x, 3.17, -19.1, 0.17, 0.33, 0.18, peak);
      }
      for (const y of [0.31, 2.63])
        part(iron, s * 5.46, y, -19.08, 2.41, 0.116, 0.13);
      part(granite, s * 5.46, 0.32, -19.26, 2.52, 0.61, 0.77);
      for (let i = 0; i < 5; i++) {
        const x = s * (1.9 + i * 0.39);
        part(iron, x, 1.42, -31, 0.33, 2.84, 0.62);
        part(0x976936, x, 2.91, -31, 0.5, 0.46, 0.68, peak);
      }
    }
    for (const [x, h] of [
      [-11, 15],
      [2, 12],
      [16, 18],
    ]) {
      part(granite, x, h / 2, -46, 5.2, h, 5.2, rod);
      part(slate, x, h + 3, -46, 7, 7, 7, peak);
    }
  }

  if (fens) {
    const water = new T.Mesh(
      new T.PlaneGeometry(112, 101),
      new T.ShaderMaterial({
        uniforms,
        vertexShader:
          "varying vec3 pt;void main(){vec4 p=modelMatrix*vec4(position,1.);pt=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}",
        fragmentShader:
          common +
          `varying vec3 pt;
   void main(){
    vec2 q=pt.xz*vec2(.049,.37);
    float ripple=texture2D(grain,q-vec2(.014,.011)*clock).r+texture2D(grain,q*2.2+vec2(.08,.04)*clock).r-.99;
    float x=normalize(pt-cameraPosition).x;
    float light=exp(-13.*abs(x+.45*ripple-sun));
    vec3 c=vec3(.022,.042,.088)+tint*(.12+.82*light)*(.43+.64*ripple);
    c+=smoothstep(.22,.37,ripple)*vec3(.163,.289,.351);
    c+=vec3(.38,.054,.511)*exp(-1.27*abs(abs(pt.x)-6.28+ripple*3.))*smoothstep(-.2,.16,ripple);
    gl_FragColor=vec4(mix(c,tint*.57,smoothstep(17.,66.,-pt.z)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`,
      }),
    );
    water.rotation.x = -pi / 2;
    water.position.set(0, -0.47, -27);
    S.add(water);
    part(slate, 0, -0.38, -2, 12.56, 0.65, 27.98);
    for (const s of sides) {
      for (let i = 0; i < 56; i++) {
        const x = s * (7.45 + rand() * 16),
          z = rand() * 22 - 19,
          h = rand() * 0.84;
        for (let k = 0; k < 4; k++)
          part(
            pick([0x335164, 0x30485e, 0x4c6768]),
            x,
            -0.18 + h / 2,
            z,
            0.089,
            0.74 + h,
            0.159,
            peak,
          ).rotation.z = rand() - 0.5;
        part(copper, x, 0.24 + h, z, 0.138, 0.42, 0.152, leaf);
      }
      for (let i = 0; i < 19; i++) {
        const x = s * (7 + rand() * 23),
          z = -19 - rand() * 15,
          h = 2 + rand() * 5,
          bend = rand() * 2 - 1;
        beam(iron, [x, -1, z], [x + bend, h, z], 0.19);
        for (let j = 0; j < 3; j++)
          beam(
            iron,
            [x + 0.56 * bend, h * 0.56, z],
            [x + rand() * 5 - 2.5, h * (0.68 + rand() * 0.57), z],
            0.09,
          );
      }
    }
  }
  if (marsh) {
    for (const [x, z, h] of [
      [-10, -6, 3.57],
      [10.6, -12, 3.4],
      [15.8, -17, 3.2],
      [4.52, -24, 2],
      [-15, -31, 4.6],
      [-1, -39, 3.52],
      [18, -36, 4.2],
    ]) {
      part(0x403f50, x, h / 2 + 0.17, z - 2, 4.64, h, 4);
      for (let j = -2; j <= 2; j++) {
        part(wood, x + j, 0.66, z - 0.23, 0.18, 2.41, 0.21);
        part(0x7b7167, x + j, h * 0.6 + 0.37, z + 0.073, 0.17, h - 0.1, 0.16);
      }
      for (let j = 0; j < 5; j++)
        part(
          wood,
          x,
          h + 0.42 + 0.39 * j,
          z - 0.037,
          4.82 - 0.94 * j,
          0.48,
          0.19,
        );
      for (const s of sides) {
        part(
          slate,
          x + s * 1.31,
          h + 1.11,
          z - 1.86,
          3.95,
          0.24,
          5.55,
        ).rotation.z = -s * 0.74;
        beam(
          0x736766,
          [x, h + 2.5, z + 0.93],
          [x + s * 2.64, h - 0.16, z + 0.93],
          0.154,
          0.17,
        );
        windowPane(
          x + 1.02 * s,
          h * 0.54 + 0.32,
          z + 0.14,
          0.85,
          1.21,
          0xffbc8b,
        );
        halo(x + 1.02 * s, h * 0.54 + 0.32, z + 0.29, 3.52, 3.64, 0xad5023);
      }
      part(slate, x - 1.58, h + 1.52, z - 1, 0.52, 1.88, 0.69);
      part(wood, x, 0.26, z + 0.55, 5.42, 0.28, 1.53);
      flag(x, h + 1.16, z + 0.44, 0.82);
      for (const s of sides)
        part(wood, x + s * 2.31, 0.18, z + 1.02, 0.25, 1.52, 0.25);
    }
    // A silhouetted lattice of moving sails sits in front of the moonlit mist.
    const x = -5.78,
      z = -23.7,
      y = 5.44;
    const tower = new T.CylinderGeometry(1.42, 2.26, 7.1, 12);
    part(0xb1a591, x, 2.93, z, 1, 1, 1, tower);
    part(iron, x, 7.36, z, 3.64, 2.73, 3.63, peak);
    for (const h of [1.62, 4.34, 6.24])
      part(slate, x, h, z, 4.47 - 0.212 * h, 0.26, 4.47 - 0.212 * h, rod);
    for (const h of [0.83, 3.04])
      windowPane(x, h, z + 2.35 - 0.114 * h, 0.68, 0.95, 0xffd59d);
    sails = new T.InstancedMesh(cube, lit, 4 * 13);
    sails.position.set(x, y, z + 2.61);
    let n = 0;
    function slat(a, u, v, w, h, c) {
      const o = new T.Object3D();
      o.position.set(
        Math.cos(a) * u - Math.sin(a) * v,
        Math.cos(a) * v + Math.sin(a) * u,
        h > 2 && w > 0.4 ? -0.096 : 0,
      );
      o.rotation.z = a;
      o.scale.set(w, h, 0.12);
      o.updateMatrix();
      sails.setMatrixAt(n, o.matrix);
      sails.setColorAt(n++, new T.Color(c));
    }
    for (let k = 0; k < 4; k++) {
      const a = (k * pi) / 2;
      slat(a, 0, 2.23, 0.15, 4.66, iron);
      slat(a, 0.9, 2.97, 0.12, 3.18, iron);
      slat(a, 0.45, 3.31, 0.839, 2.41, 0x857474);
      for (let j = 0; j < 10; j++)
        slat(a, 0.45, 1.36 + j * 0.356, 1, 0.112, wood);
    }
    S.add(sails);
    part(copper, x, y, z + 2.75, 0.69, 0.65, 0.62, leaf);
    for (const s of sides)
      for (let i = 0; i < 19; i++) {
        const h = 1.82 + rand() * 4.32;
        part(iron, s * i * 1.67, h / 2, -43 - rand() * 4, 2.42, h, 4);
        part(iron, s * i * 1.67, h + 1, -44.2, 3.89, 3.2, 4.11, peak);
      }
  }
  function roundel(x, y, z, size, draw) {
    const map = paint(384, 384, (c) => {
      c.translate(192, 192);
      draw(c);
    });
    const material = new T.MeshBasicMaterial({ map, alphaTest: 0.37 });
    const face = new T.Mesh(plane, material);
    face.position.set(x, y, z);
    face.scale.set(size, size, 1);
    S.add(face);
  }
  if (abbey) {
    const stone = 0x393453,
      trim = 0x74607c;
    // A drowned nave, with fragments of the old aisles emerging from the water.
    for (const s of sides) {
      for (let j = 0; j < 4; j++) {
        const x = s * (7.44 + j * 0.24),
          z = -1 - j * 6.54,
          h = 6.4 + rand() * 2.2;
        part(stone, x, h / 2 - 0.53, z, 1.34, h, 1.29, rod);
        for (const y of [0.03, 0.66, 3.1, h - 0.82])
          part(trim, x, y, z, 1.68, 0.32, 1.71, rod);
        part(stone, x, h + 0.33, z, 1.92, 3.26, 1.92, peak);
        if (j % 2 === 1) flag(x, 4.78, z + 0.87, 1.54);
        if (j < 3) {
          let a = [x, 3.45, z];
          for (let k = 1; k <= 10; k++) {
            const angle = (k * pi) / 10,
              b = [
                x + 0.024 * k,
                3.45 + 3.27 * Math.sin(angle),
                z + 3.27 * (Math.cos(angle) - 1),
              ];
            beam(trim, a, b, 0.54);
            a = b;
          }
        }
      }
      for (let j = 0; j < 3; j++) {
        const x = s * (6.84 + j * 4.07),
          z = -25 - j * 1.55,
          h = 11 - j * 1.6;
        part(stone, x, h / 2 - 0.65, z, 3.68, h, 4);
        part(trim, x, h - 0.54, z, 4.17, 0.43, 4.6);
        part(iron, x, h + 2.23, z, 4.8, 6.7, 5.12, peak);
        for (const t of sides) {
          const u = x + t * 0.72;
          warm(u, 5, z + 2.02, 0.48, 5, 0.04, 0xda7df9);
          halo(u, 5, z + 2.08, 3.51, 8, 0x602a91);
        }
      }
    }
    part(stone, 0, 8.64, -26, 11.5, 7.71, 3.4);
    arch(0, -0.58, -24.9, 2.8, 1.29, 0.68, 2.82, trim);
    for (const s of sides) {
      part(stone, s * 4.32, 2.14, -25, 2.69, 6.4, 3.36);
      beam(trim, [0, 12.17, -24.1], [s * 6.23, 9.14, -24.1], 0.58);
      flag(s * 4.18, 6.67, -23.12, 1.52);
      for (const x of [1.22, 2.16, 3.5]) {
        const u = s * x;
        part(stone, u, 0.32, -17.23, 0.45, 2.19, 0.45, rod);
        warm(u, 1.57, -17.23, 0.34, 0.88, 0.34, flame, leaf);
        halo(u, 1.67, -17, 3.1);
      }
    }
    // The far bank and a broken cloister are visible through the opening.
    for (let i = -2; i <= 2; i++) {
      arch(i * 2.93, -0.37, -43.9, 1.42, 1.55, 0.32, 0.32, stone);
      const x = i * 2.93;
      warm(x, 0.51, -43.49, 0.07, 0.96, 0.07, 0xf3d8ff);
      halo(x, 0.65, -43.46, 2.7);
    }
    for (const s of sides) {
      for (let i = 0; i < 4; i++) {
        const x = s * (6.46 + i * 0.95),
          z = -17.8 - 0.45 * i;
        part(stone, x, 0.93, z, 0.63, 2.73, 0.63, rod);
        part(trim, x, 2.23, z, 0.83, 0.17, 0.83, rod);
        warm(x, 2.53, z, 0.326, 0.84, 0.326, flame, leaf);
        halo(x, 2.51, z + 0.14, 2.58);
      }
      for (let i = 0; i < 17; i++) {
        const x = s * (6.87 + rand() * 2.28),
          z = -8 + rand() * 7.27;
        part(stone, x, -0.19, z, 1.73, 0.76, 1.36, leaf);
      }
    }
    roundel(0, 6.63, -23.09, 4.07, (c) => {
      const circle = (x, y, r, col) => {
        c.fillStyle = col;
        c.beginPath();
        c.arc(x, y, r, 0, tau);
        c.fill();
      };
      circle(0, 0, 191, "#201836");
      circle(0, 0, 178, "#dcb4ff");
      circle(0, 0, 169, "#4a215f");
      for (let i = 0; i < 16; i++) {
        c.rotate(pi / 8);
        circle(0, 131, 21, i % 2 ? "#efaeff" : "#93e4ff");
        c.beginPath();
        c.moveTo(0, 32);
        c.lineTo(13, 94);
        c.lineTo(0, 108);
        c.lineTo(-13, 94);
        c.fill();
      }
      circle(0, 0, 42, "#f5edff");
      circle(0, 0, 26, "#b13ddc");
    });
    halo(0, 6.64, -22.92, 11, 10, 0x7217bd);
    for (const h of [0.02, 0.24, 0.46, 0.68, 0.9])
      part(trim, 0, h, -16 - h * 3, 8.06, 0.23, 1.12);
  }
  if (index >= 10) {
    // Chimneys, attic dormers and a warm colonnade build two layers of depth.
    function townhouse(x, z, w, h) {
      const brick = pick([0x65372e, 0x59373a, 0x493538, 0x604139]);
      part(brick, x, h / 2, z - 2, w, h, 4);
      for (const j of [0.32, 3.48, h])
        part(0x9e826f, x, j, z - 1.93, w + 0.23, 0.26, 4.53);
      part(slate, x, h + 0.62, z - 2.27, w + 0.09, 1.25, 3.32);
      part(iron, x, h + 0.52, z - 0.38, w + 0.27, 0.24, 2.1).rotation.x = 0.83;
      for (const s of sides) {
        part(brick, x + s * w * 0.39, h + 0.84, z - 2, 0.62, 3.16, 0.82);
        part(iron, x + s * w * 0.39, h + 2.32, z - 2, 0.73, 0.21, 0.94);
        for (let y = 5; y < h; y += 2.25)
          windowPane(
            x + s * w * 0.25,
            y,
            z + 0.06,
            w * 0.205,
            1.55,
            pick([0xffbc63, 0xffdb87, 0x4b4351, 0x302837]),
          );
        windowPane(x + s * w * 0.26, 1.87, z + 0.16, w * 0.34, 2.26, 0xffbd5a);
        part(iron, x + s * w * 0.456, 1.76, z + 0.06, 0.34, 3.49, 0.42);
        halo(x + s * w * 0.26, 1.97, z + 0.33, 4.4, 4.46, 0xa5470f);
      }
      part(iron, x, 3.38, z + 0.14, w, 0.71, 0.24);
      part(copper, x, 3.14, z + 0.32, w, 0.073, 0.14);
      part(gold, x, 3.67, z + 0.32, w, 0.063, 0.14);
      flag(x, 4.24, z + 0.54, 1.28);
    }
    if (!palace) {
      for (const s of sides) {
        for (const [x, z, h] of [
          [10.32, -4, 8.35],
          [11.72, -11, 6.34],
          [9.46, -18.93, 8.71],
          [13, -27, 7],
          [17.27, -17.45, 11],
          [21, -24, 8.17],
        ])
          townhouse(s * x, z, 6.4, h);
        for (let j = 0; j < 12; j++) {
          const x = (5 + j * 3.39) * s,
            z = -42 - rand() * 9,
            h = 3.09 + rand() * 5;
          part(0x563f47, x, h / 2, z, 3.62, h, 5);
          part(iron, x, h + 0.56, z, 3.88, 2.11, 6, peak);
          part(0x523641, x + 0.73, h, z, 0.46, 4.68, 0.46);
        }
      }
      // Parliament spires, railings and lights at the end of the street.
      part(0x4b3740, -3.61, 1.75, -47, 15, 3.52, 4);
      part(iron, -3.61, 3.59, -47, 15.3, 0.24, 4.47);
      for (let j = 0; j < 9; j++) {
        const q = 1.86 - 1.59 * j,
          h = j % 3 ? 3.48 : 4.61;
        part(iron, q, h * 0.5, -44.98, 1.08, h, 0.42);
        part(slate, q, h + 0.68, -44.87, 1.27, 1.53, 1.13, peak);
        for (const s of sides)
          warm(q + s * 0.24, 2.22, -44.71, 0.15, 1.53, 0.072, 0xffc86d);
      }
      for (const s of sides) {
        const x = s * 3.69;
        part(iron, x, 0.59, -23, 7.52, 1.16, 0.25);
        part(copper, x, 2.27, -22.92, 7.64, 0.093, 0.36);
        for (let j = 0; j < 12; j++) {
          const u = s * (0.23 + 0.62 * j);
          part(iron, u, 2.16, -23, 0.073, 2.44, 0.082);
          part(gold, u, 3.35, -23, 0.16, 0.37, 0.21, peak);
        }
        part(copper, s * 0.13, 1.77, -22.84, 0.18, 3.7, 0.31);
        part(iron, s * 6.51, 2.17, -23, 1.26, 4.31, 1.32);
        flag(s * 6.51, 4.36, -22.13, 1.45);
      }
      // Cast-iron clock tower with a luminous dial and etched minute track.
      const x = 5.41,
        z = -35.2;
      part(0x97755a, x, 4.27, z, 6.09, 8.73, 4.9);
      for (const s of sides)
        for (const dx of [0.32, 1.42, 2.72]) {
          part(iron, x + s * dx, 1.62, z + 2.46, 0.39, 3.23, 0.25);
          part(gold, x + s * dx, 1.6, z + 2.67, 0.073, 3.23, 0.25);
        }
      for (const y of [3.16, 3.48, 8.48, 8.81, 10.74])
        part(
          y === 3.48 || y === 8.81 ? copper : slate,
          x,
          y,
          z,
          6.46,
          0.21,
          5.21,
        );
      part(iron, x, 9.77, z, 5.68, 1.92, 4.72);
      for (let j = -5; j <= 5; j++)
        warm(x + j * 0.46, 9.79, z + 2.4, 0.18, 1.63, 0.09, 0xffac42);
      for (const s of sides) {
        part(copper, x + s * 2.74, 7, z + 2.51, 0.29, 8.24, 0.35);
        part(iron, x + s * 2.74, 11.64, z + 2.51, 0.76, 2.17, 0.81, peak);
      }
      part(slate, x, 13.57, z, 7.18, 6.44, 6.3, peak);
      roundel(x, 6.01, z + 2.53, 4.98, (c) => {
        c.fillStyle = "#241e2c";
        c.beginPath();
        c.arc(0, 0, 192, 0, tau);
        c.fill();
        c.fillStyle = "#ffe694";
        c.beginPath();
        c.arc(0, 0, 168, 0, tau);
        c.fill();
        c.fillStyle = "#1d1822";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.font = "bold 36px serif";
        const nums = [
          "XII",
          "I",
          "II",
          "III",
          "IV",
          "V",
          "VI",
          "VII",
          "VIII",
          "IX",
          "X",
          "XI",
        ];
        for (let k = 0; k < 60; k++) {
          c.fillRect(-2, -163, 4, k % 5 ? 6 : 14);
          if (k % 5 === 0) c.fillText(nums[k / 5], 0, -124);
          c.rotate(tau / 60);
        }
        c.rotate(1.04);
        c.fillRect(-6, -122, 12, 147);
        c.rotate(-2.15);
        c.fillRect(-9, -91, 18, 121);
        c.beginPath();
        c.arc(0, 0, 15, 0, tau);
        c.fill();
      });
      halo(x, 6.03, z + 2.67, 9.7, 9.7, 0x8a3b08);
      for (const s of sides) {
        let a = [s * 8, 6.04, -8];
        for (let j = 1; j <= 12; j++) {
          const t = j / 12,
            b = [s * (8 - 1.57 * t), 6.04 - 5 * t * (1 - t), -8 - 15 * t];
          beam(iron, a, b, 0.043);
          a = b;
          if (j % 2) {
            warm(b[0], b[1] - 0.21, b[2], 0.14, 0.34, 0.14, 0xffc148);
            halo(b[0], b[1] - 0.2, b[2] + 0.11, 1.76);
          }
        }
      }
    } else {
      // Scarlet carpet leads up a ceremonial flight beneath the gilded crown.
      const ivory = 0xbe9d7e,
        red = 0xa80e17;
      for (let i = 0; i < 11; i++) {
        part(ivory, 0, 0.152 * i, -11.66 - 0.47 * i, 15.31, 0.193, 0.51);
        part(red, 0, 0.152 * i + 0.012, -11.65 - 0.47 * i, 2.62, 0.19, 0.52);
      }
      part(0x75382c, 0, 0.86, -19.53, 37, 1.7, 5.89);
      part(red, 0, 1.72, -19.53, 2.62, 0.06, 5.89);
      part(0x643135, 0, 6.66, -23, 43, 11.67, 4);
      for (const h of [1.72, 2.08, 6.92, 7.45, 11.82])
        part(gold, 0, h, -19.26, 40, 0.22, 3.43);
      for (let j = -6; j <= 6; j++) {
        const x = 3.1 * j;
        if (j) {
          windowPane(x, 4.25, -20.84, 1.69, 4.17, 0xffb54a);
          halo(x, 4.23, -20.56, 4.74, 7.87, 0xb34709);
        }
        windowPane(x, 9.32, -20.88, 1.61, 2.83, 0xffdc88);
      }
      part(iron, 0, 4.05, -20.69, 3.43, 5.33, 0.58);
      for (const s of sides) {
        const x = s * 1.35;
        part(copper, x, 4.19, -20.27, 0.166, 4.58, 0.25);
        for (let j = 0; j < 6; j++) {
          const u = (2.39 + j * 3.1) * s;
          part(ivory, u, 4.23, -18.31, 0.83, 5.53, 0.83, rod);
          for (const h of [1.79, 2.24, 6.44, 6.82])
            part(gold, u, h, -18.31, 1.14, 0.32, 1.14, rod);
          if (j % 2 === 1) flag(u, 6.51, -17.56, 2.17);
        }
        for (let j = 0; j < 4; j++) {
          const u = s * (7.86 + j * 0.29),
            z = -1 - j * 4.07;
          part(0x742933, u, 3.53, z, 2.35, 7.03, 2.38);
          for (const y of [0.35, 1.36, 4.34, 5.03])
            part(copper, u, y, z, 2.53, 0.22, 2.61);
          for (const t of sides)
            part(ivory, u + 0.99 * t, 2.83, z + 1.19, 0.23, 5.77, 0.36, rod);
          flag(u, 5.26, z + 1.37, 1.79);
        }
        for (const j of [0, 1, 2]) {
          const u = (3.24 + j * 1.03) * s,
            z = -12.94 - 1.39 * j;
          part(iron, u, 1.36, z, 0.48, 2.73, 0.48, rod);
          for (const y of [0.84 + j * 0.44, 1.16 + j * 0.44, 2.31])
            part(copper, u, y, z, 0.71, 0.19, 0.71, rod);
          for (const t of sides)
            part(gold, u + t * 0.123, 1.79, z + 0.224, 0.049, 1.39, 0.058);
          part(gold, u, 2.62, z, 1.18, 0.3, 1.18, rod);
          warm(u, 3.19, z, 0.86, 1.21, 0.67, 0xff8e21, leaf);
          warm(u, 3.14, z + 0.21, 0.52, 0.93, 0.57, flame, leaf);
          halo(u, 3.25, z + 0.48, 3.71, 3.93, 0xe7480e);
        }
      }
      // Royal device built in relief above the great doors.
      for (const s of sides) {
        for (const [dx, dy] of [
          [1, 1.09],
          [0, 1.49],
        ]) {
          beam(gold, [0.78 * s, 4.31, -20], [dx * s, 4.31 + dy, -20], 0.21);
          warm(dx * s, 4.31 + dy, -19.88, 0.33, 0.33, 0.29, 0xffd974, leaf);
        }
        beam(gold, [0, 4.31, -20], [s, 5.33, -20], 0.19);
        for (let j = 0; j < 4; j++)
          beam(
            gold,
            [1.24 * s, 4.57 + j * 0.16, -19.94],
            [(3.55 + 0.17 * j) * s, 4.88 + j * 0.31, -19.71],
            0.117,
          );
      }
      part(gold, 0, 4.17, -20, 1.79, 0.32, 0.33);
      halo(0, 4.53, -19.4, 6.82, 4.79, 0xb3370d);
    }
  }
  // Local contact shading, a lithographic grain and rain-darkened masonry.
  lit.customProgramCacheKey = () => "realm-walls";
  lit.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, { site: { value: index } });
    s.vertexShader =
      "varying vec3 pt;\n" +
      s.vertexShader.replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\npt=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;",
      );
    s.fragmentShader =
      common +
      "uniform float site; varying vec3 pt;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
   #include <color_fragment>
   vec2 uv=vec2(pt.x+.79*pt.z,pt.y);
   vec2 grainA=texture2D(grain,uv*vec2(.34,.071)).rg;
   vec2 grainB=texture2D(grain,uv*vec2(.71,.96)).rg;
   diffuseColor.rgb*=(.32+.72*grainA.r+.4*grainB.g+.23*grainB.r)*(.48+.52*smoothstep(-.35,.84,pt.y));
   if(site==7.||site==9.||site==10.){
    vec2 q=(uv+.033*grainB.x)/vec2(.93,.44);
    q.x+=.5*mod(floor(q.y),2.);
    vec2 e=(.5-abs(fract(q)-.5))*vec2(.93,.44);
    float joint=min(e.x,e.y);
    float block=texture2D(grain,floor(q)*.081).g;
    diffuseColor.rgb*=vec3((.81+.39*block)*(.68+.32*smoothstep(.002,.016,joint)));
    if(site==7.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.034,.073,.012),smoothstep(.69,.91,grainA.r+.29*grainB.x));
   }
  `,
      );
  };
  // Brush the edges with branches low enough to frame the outpost and keep.
  if (weald) {
    for (const s of sides) {
      for (let i = 0; i < 23; i++) {
        const x = s * (6.5 + rand() * 5),
          z = rand() * 16 - 18,
          y = 4.7 + rand() * 2;
        part(
          hollow
            ? pick([0x9d2807, 0xf9700b, 0xb35b16])
            : pick([0x456927, 0x253523, 0x5e9037]),
          x,
          y,
          z,
          2.9,
          1.73,
          3.49,
          leaf,
        );
        if (keep)
          for (let j = 0; j < 6; j++)
            part(
              0x466521,
              x + rand(),
              y - 1.24,
              z,
              0.234,
              rand() * 2.59 + 0.4,
              0.29,
              leaf,
            );
      }
    }
    if (hollow)
      for (const s of sides)
        for (let j = 0; j < 13; j++)
          oak(s * (2.5 + rand() * 6), -29 - rand() * 10, 4 + rand() * 4, true);
  }
  const dust = new T.BufferGeometry();
  const dots = new Float32Array(132 * 3);
  for (let j = 0; j < dots.length; j += 3) {
    dots[j] = rand() * 26 - 13;
    dots[j + 1] = rand() * 9;
    dots[j + 2] = rand() * 26 - 23;
  }
  dust.setAttribute("position", new T.BufferAttribute(dots, 3));
  const flecks = new T.Points(
    dust,
    new T.ShaderMaterial({
      uniforms: {
        clock,
        dye: {
          value: new T.Color(hollow ? 0xfca529 : fens ? 0xc997fe : 0xffb34c),
        },
        fall: { value: hollow ? 1 : -1 },
      },
      transparent: true,
      depthWrite: false,
      vertexShader: `uniform float clock,fall; varying float fade;
  void main(){
   vec3 p=position;
   p.x+=.8*sin(clock*.39+p.z)+.6*cos(clock*.68+p.y);
   p.y=mod(p.y-clock*.48*fall,9.);
   fade=smoothstep(.0,1.7,p.y)*(.7+.3*cos(p.y*3.));
   vec4 v=modelViewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*v;
   gl_PointSize=clamp((fall>0.?72.:43.)/-v.z,1.,6.);
  }`,
      fragmentShader: `uniform vec3 dye; varying float fade;
   void main(){
    float a=fade*(1.-smoothstep(.18,.51,length(gl_PointCoord-.5)));
    gl_FragColor=vec4(dye,a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`,
    }),
  );
  S.add(flecks);
  for (const [m, group] of batches)
    for (const [g, items] of group) {
      const mesh = new T.InstancedMesh(g, m, items.length);
      items.forEach(([o, c], i) => {
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
        mesh.setColorAt(i, new T.Color(c));
      });
      mesh.castShadow = mesh.receiveShadow = m === lit;
      S.add(mesh);
    }
  batches.clear();
  return (time, camera, low) => {
    key.castShadow = R.shadowMap.enabled;
    sky.position.copy(camera.position);
    clock.value = time;
    flecks.visible = !low;
    if (sails) sails.rotation.z = 0.37 + time * 0.18;
  };
}
