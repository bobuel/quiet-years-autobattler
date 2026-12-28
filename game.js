import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
const $ = (id) => document.getElementById(id),
  C = $("scene"),
  ctx = $("marks").getContext("2d"),
  R = new T.WebGLRenderer({ canvas: C, antialias: true, alpha: true }),
  S = new T.Scene(),
  cam = new T.PerspectiveCamera(50, 1, 0.06, 160),
  V = (...a) => new T.Vector3(...a);
let seed = 127,
  rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  pick = (a) => a[Math.floor(rand() * a.length)],
  clamp = T.MathUtils.clamp;
const box = new T.BoxGeometry(),
  ball = new T.DodecahedronGeometry(0.55),
  cone = new T.ConeGeometry(0.5, 1, 7),
  cy = new T.CylinderGeometry(0.5, 0.5, 1, 12),
  mats = new Map();
function group(p, x = 0, y = 0, z = 0) {
  let g = new T.Group();
  p.add(g);
  g.position.set(x, y, z);
  return g;
}
function obj(p, c, x, y, z, w, h, d, geo = box, rot = 0) {
  if (!mats.has(c))
    mats.set(
      c,
      new T.MeshStandardMaterial({
        color: c,
        flatShading: true,
        roughness: 0.83,
      }),
    );
  let o = new T.Mesh(geo, mats.get(c));
  o.scale.set(w, h, d);
  o.position.set(x, y, z);
  o.rotation.z = rot;
  p.add(o);
  return o;
}
const vertex = new T.MeshStandardMaterial({
  vertexColors: true,
  flatShading: true,
});
function batch(p) {
  let list = [];
  p.updateMatrixWorld(true);
  let inv = p.matrixWorld.clone().invert();
  p.traverse((o) => {
    if (!o.isMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    let c = o.material.color,
      ar = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < ar.length; i += 3) c.toArray(ar, i);
    g.setAttribute("color", new T.BufferAttribute(ar, 3));
    list.push(g);
  });
  p.clear();
  let mesh = new T.Mesh(mergeGeometries(list), vertex);
  p.add(mesh);
  mesh.receiveShadow = mesh.castShadow = true;
  return mesh;
}
const world = group(S),
  b = (...a) => obj(world, ...a);
function light(s) {
  s.add(new T.HemisphereLight(0xe0f2ff, 0xb08872, 1.95));
  let sun = new T.DirectionalLight(0xffd395, 4);
  sun.position.set(-18, 21, -14);
  s.add(sun);
  return sun;
}
let sun = light(S);
sun.castShadow = true;
Object.assign(sun.shadow.camera, {
  left: -22,
  right: 22,
  top: 22,
  bottom: -22,
  far: 75,
});
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.normalBias = 0.035;
R.shadowMap.enabled = true;
R.shadowMap.type = T.PCFSoftShadowMap;
R.toneMapping = T.ACESFilmicToneMapping;
S.fog = new T.FogExp2(0xb9bcb0, 0.026);
const sky = new T.Mesh(
  new T.SphereGeometry(124, 40, 24),
  new T.ShaderMaterial({
    side: T.BackSide,
    vertexShader:
      "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 v;void main(){vec3 d=normalize(v);float a=length(d- normalize(vec3(-.125,.075,-1.)));vec3 c=mix(vec3(.82,.83,.73),vec3(.095,.23,.32),smoothstep(-.02,.48,d.y));c+=vec3(1.,.6,.21)*exp(-4.*a)+vec3(2.)*(1.-smoothstep(.034,.037,a));gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`,
  }),
);
S.add(sky);
function sign(p, label, x, y, z, w, h, bg, fg) {
  let cv = document.createElement("canvas");
  cv.width = 1024;
  cv.height = 192;
  let g = cv.getContext("2d");
  g.fillStyle = bg;
  g.fillRect(0, 0, 1024, 192);
  g.fillStyle = fg;
  g.font = "bold 148px sans-serif";
  g.textAlign = "center";
  g.fillText(label, 512, 148, 980);
  let map = new T.CanvasTexture(cv);
  map.colorSpace = T.SRGBColorSpace;
  let o = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map }),
  );
  p.add(o);
  o.position.set(x, y, z);
}
b(0x42494a, 0, -0.11, -5, 95, 0.2, 100);
for (let i = 0; i < 1100; i++) {
  let x = rand() * 40 - 20,
    z = rand() * 37 - 21;
  b(
    pick([0x393e3d, 0x555955, 0x676960]),
    x,
    0.002,
    z,
    0.05 + rand() ** 5 * 1.8,
    0.006,
    0.02 + rand() * 0.14,
    ball,
  );
}
for (let i = -5; i < 7; i++) {
  for (let x of [-4.9, 4.9, 0])
    b(0xbcb798, x, 0.008, i * 3, 0.11, 0.012, x ? 2.97 : 1.4);
}
for (let i = 0; i < 76; i++) {
  let x = rand() * 104 - 52,
    z = -24 - rand() * 32;
  b(0x344646, x, -4, z - 16, 16, rand() * 10 + 11, 20, ball);
}
for (let i = 0; i < 130; i++) {
  let x = rand() * 85 - 42,
    z = -19 - rand() * 25,
    h = 2 + rand() * 6 + Math.abs(x) * 0.26;
  b(0x433a33, x, h / 3, z, 0.34, h * 0.7, 0.34);
  for (let j = 0; j < 3; j++)
    b(
      pick([0x203f3a, 0x193634, 0x304639]),
      x,
      h * (0.4 + j * 0.2),
      z,
      h * (0.39 - j * 0.06),
      h * 0.59,
      h * (0.39 - j * 0.06),
      cone,
    );
}
for (let i = 0; i < 1050; i++) {
  let x = (rand() > 0.5 ? -1 : 1) * (5.4 + rand() * 10),
    z = -24 + rand() * 37,
    h = rand() * 0.58;
  b(
    pick([0x786d3b, 0x516343, 0x455432, 0xa88850]),
    x,
    h * 0.34,
    z,
    0.16,
    h,
    0.13,
    cone,
    rand() - 0.5,
  );
}
// double decker
let bus = group(S, -8.8, 0, -6);
bus.rotation.y = -0.32;
let body = group(bus),
  red = 0x922c22,
  dark = 0x18292d,
  cream = 0xe4c789;
let B = (...a) => obj(body, ...a);
B(red, 0, 2.42, 0, 2.96, 4.16, 8);
B(0x501e19, 0, 4.53, 0, 3, 0.16, 8.05);
for (let y of [1.83, 3.54]) {
  B(dark, 0, y, 4, 2.75, 1, 0.08);
  B(red, 0, y, 4.06, 0.1, 1, 0.08);
  for (let i = 0; i < 6; i++) {
    B(dark, 1.49, y, i * 1.29 - 3.25, 0.05, 1, 1.15);
    B(0x526569, 1.53, y + 0.32, i * 1.29 - 3.25, 0.04, 0.2, 1.15);
  }
  B(cream, 0, y - 0.62, 0, 3.05, 0.088, 8.1);
}
for (let z of [-2.5, 2.45]) {
  B(0x141919, 1.44, 0.59, z, 1.22, 0.39, 1.22, cy, 1.57);
  B(0x494338, 1.65, 0.59, z, 0.6, 0.04, 0.6, cy, 1.57);
}
B(0x222727, 0, 0.33, 4.1, 3, 0.22, 0.32);
B(dark, 0, 0.76, 4.04, 1.2, 0.55, 0.1);
for (let x of [-1, 1]) B(cream, x, 0.84, 4.1, 0.32, 0.3, 0.12, ball);
batch(body);
sign(bus, "MILLBROOK", 0, 2.72, 4.08, 2.52, 0.47, "#162020", "#ffdc96");
for (let i = 0; i < 4; i++) {
  let x = 7.5 + i * 2.9;
  b(0x716b5b, x, 1.9, -10, 2.88, 3.8, 4);
  b(dark, x, 1.88, -7.96, 2.48, 2, 0.08);
  b(0x564936, x, 1.8, -7.87, 2.6, 0.28, 0.08, box, 0.26);
}
b(0x952a15, 11.8, 4.15, -7, 13, 0.85, 8);
b(cream, 11.8, 3.7, -7, 13, 0.15, 8);
sign(S, "MILLBROOK", 8.1, 4.16, -2.97, 5.3, 0.73, "#772f21", "#fff2cd");
for (let x of [6, 11, 17]) {
  b(0x725744, x, 1.9, -4, 0.32, 3.8, 0.32);
  b(red, x, 0.68, -3.3, 1, 1.36, 0.78);
  b(cream, x, 1.7, -3.3, 1, 0.76, 0.78);
  b(dark, x, 1.74, -2.87, 0.8, 0.42, 0.06);
}
for (let x of [-8, 5.8, 19]) {
  b(0x453932, x, 4.5, -15, 0.21, 9, 0.21);
  b(0x493f38, x, 8.45, -15, 2, 0.14, 0.18);
  if (x < 19) {
    for (let j = 0; j < 2; j++) {
      let points = [];
      for (let k = 0; k <= 16; k++)
        points.push(
          V(
            x + j,
            8.5 - (j + 1) * 0.78 * Math.sin((k * Math.PI) / 16),
            -15,
          ).add(V(k * 0.85, 0, 0)),
        );
      S.add(
        new T.Line(
          new T.BufferGeometry().setFromPoints(points),
          new T.LineBasicMaterial({ color: 0x222222 }),
        ),
      );
    }
  }
}
function barrier(x, z) {
  b(0x727265, x, 0.41, z, 2.18, 0.82, 0.55);
  b(0x918d7c, x, 0.15, z, 2.26, 0.3, 0.8);
  for (let i = -2; i < 3; i++)
    b(
      i % 2 ? 0x333b37 : 0xc5a04f,
      x + i * 0.34,
      0.59,
      z + 0.28,
      0.21,
      0.37,
      0.03,
      box,
      -0.44,
    );
}
for (let x of [-5.1, -1.7, 1.7, 5.1]) barrier(x, -7.7);
for (let x of [-6.6, 6.6])
  for (let z of [0, 2]) {
    b(0x745138, x, 0.65, z, 1.46, 1.3, 1.41);
    for (let j of [-0.54, 0.54])
      b(0x987451, x + j, 0.65, z + 0.71, 0.12, 1.28, 0.12);
    b(0x937453, x, 0.63, z + 0.71, 0.13, 1.64, 0.1, box, 0.75);
  }
for (let i = 0; i < 120; i++) {
  let x = (rand() - 0.5) * 42,
    z = -17 - rand() * 8;
  b(
    pick([0x354931, 0x4a5626, 0x785933]),
    x,
    0.42,
    z,
    rand() * 2 + 1,
    rand() * 1.75,
    2,
    ball,
  );
}
for (let i = 0; i < 60; i++) {
  let x = rand() * 10 - 5,
    z = rand() * 15 - 8;
  b(0x566264, x, 0.012, z, 0.35 + rand() * 1.8, 0.003, rand() * 0.64, ball);
}
for (let i = 0; i < 10; i++)
  b(0x63523c, 8 + i * 0.88, 3.1, -7.9, 0.09, 1.4, 0.1);
batch(world);
let rain = new Float32Array(320 * 6);
for (let i = 0; i < rain.length; i += 6) {
  rain[i] = rand() * 28 - 14;
  rain[i + 1] = rand() * 15;
  rain[i + 2] = rand() * 22 - 13;
  rain[i + 3] = rain[i] - 0.04;
  rain[i + 4] = rain[i + 1] - 0.24;
  rain[i + 5] = rain[i + 2];
}
let rg = new T.BufferGeometry();
rg.setAttribute("position", new T.BufferAttribute(rain, 3));
let shower = new T.LineSegments(
  rg,
  new T.LineBasicMaterial({
    color: 0xeef7ff,
    transparent: true,
    opacity: 0.19,
  }),
);
S.add(shower);
// Shared rig, per-character appearance and portrait renders
const names = ["Arthur", "Rosie", "Nathan"],
  roles = ["Guard", "Medic", "Scout"],
  special = ["Shield", "Heal", "Volley"],
  hp = [160, 105, 120],
  heroes = [],
  foes = [];
function actor(i, x, z) {
  let enemy = i === 3,
    g = group(S, x, 0, z),
    torso = group(g),
    head = group(torso, 0, 1.62, 0),
    arms = group(torso, 0, 1.24, 0),
    legs = [],
    skin = [0xb87754, 0xf7b082, 0x965a39, 0x343a40][i],
    hair = [0xb3b0a6, 0x963716, 0x27211d, 0x212426][i],
    coat = [0x427077, 0xe49721, 0x427e54, 0x552627][i],
    leather = 0x593926;
  let H = (...a) => obj(head, ...a),
    A = (...a) => obj(arms, ...a),
    D = (...a) => obj(torso, ...a);
  H(skin, 0, 0.01, 0, 0.42, 0.51, 0.39, ball);
  H(hair, 0, 0.14, 0.04, 0.47, 0.35, 0.43, ball);
  for (let x of [-1, 1]) {
    H(hair, 0.18 * x, 0.065, 0, 0.073, 0.19, 0.23, ball);
    H(0x231e1d, x * 0.081, 0.011, -0.181, 0.034, 0.033, 0.03);
    H(hair, x * 0.088, 0.057, -0.18, 0.104, 0.027, 0.024, box, x * 0.13);
    H(skin, 0.191 * x, -0.013, 0, 0.078, 0.11, 0.07, ball);
  }
  H(skin, 0, -0.032, -0.194, 0.069, 0.084, 0.072, ball);
  if (i !== 1) {
    H(hair, 0, -0.136, -0.04, 0.404, 0.29, 0.36, ball);
    H(0x312627, 0, -0.113, -0.206, 0.115, 0.016, 0.02);
  } else {
    H(0xa53f25, 0, 0.08, 0.218, 0.28, 0.31, 0.21, ball);
    for (let j = 0; j < 5; j++)
      H(
        hair,
        0.024 * Math.cos(j * 3),
        -0.019 - j * 0.093,
        0.254 + j * 0.017,
        0.16 - j * 0.014,
        0.18,
        0.15,
        ball,
      );
  }
  if (i === 0 || enemy) {
    H(enemy ? 0x242c2e : 0x85512f, 0, 0.21, 0, 0.505, 0.26, 0.5, ball);
    H(enemy ? 0x333938 : 0x915835, 0, 0.13, 0, 0.48, 0.09, 0.48, cy);
  }
  if (enemy) H(0xff3f1c, 0, 0.02, -0.2, 0.36, 0.074, 0.046);
  if (i === 2)
    for (let j = 0; j < 8; j++)
      H(
        hair,
        rand() * 0.31 - 0.155,
        0.21 + rand() * 0.08,
        rand() * 0.23 - 0.14,
        0.2,
        0.2,
        0.2,
        ball,
      );
  batch(head);
  let core = group(torso);
  D = (...a) => obj(core, ...a);
  D(coat, 0, 1.05, 0, 0.56, 0.77, 0.38, ball);
  D(coat, 0, 0.82, 0, 0.48, 0.27, 0.32);
  D(0x302b28, 0, 0.815, 0, 0.51, 0.1, 0.37);
  D(enemy ? red : 0x402e24, 0, 1.386, 0, 0.54, 0.19, 0.47, ball);
  for (let j of [-1, 1])
    D(leather, 0.17 * j, 1.14, 0, 0.065, 0.49, 0.41, box, 0.11 * j);
  D(0x44372c, 0, 1.08, 0.264, 0.425, 0.55, 0.2);
  D(0x876043, 0, 1.09, 0.36, 0.39, 0.43, 0.12);
  D(0x9c7450, 0, 1.24, 0.41, 0.422, 0.16, 0.09);
  for (let j of [-1, 1]) D(0x382f27, 0.133 * j, 1.08, 0.45, 0.047, 0.5, 0.03);
  D(i === 1 ? 0xffefd0 : coat, 0, 1.28, 0.461, 0.135, 0.075, 0.011);
  if (i === 1) D(0xffefd0, 0, 1.28, 0.461, 0.075, 0.135, 0.012);
  batch(core);
  for (let j of [-1, 1]) {
    A(coat, j * 0.31, 0, -0.11, 0.245, 0.265, 0.44, ball);
    A(0x393c39, j * 0.3, -0.04, -0.36, 0.18, 0.19, 0.39, ball);
    let leg = group(g, j * 0.145, 0.73, 0);
    legs.push(leg);
    obj(leg, 0x29343a, 0, -0.29, 0, 0.228, 0.66, 0.26);
    obj(leg, leather, 0, -0.59, -0.046, 0.235, 0.25, 0.36);
    batch(leg);
  }
  A(0x1c282b, 0.248, 0.04, -0.56, 0.145, 0.17, 0.82);
  A(0x684934, 0.248, 0.048, -0.73, 0.156, 0.125, 0.32);
  A(0x172124, 0.248, 0.045, -1, 0.074, 0.08, 0.32);
  A(0x202328, 0.248, 0.17, -0.48, 0.084, 0.095, 0.24);
  batch(arms);
  let flash = new T.Mesh(ball, new T.MeshBasicMaterial({ color: 0xffbf47 }));
  arms.add(flash);
  flash.position.set(0.248, 0.04, -1.23);
  flash.visible = false;
  let max = hp[i] || 70;
  return {
    i,
    g,
    head,
    torso,
    legs,
    arms,
    flash,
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
  };
}
for (let i = 0; i < 3; i++)
  heroes.push(actor(i, (i - 1) * 3.25, i === 1 ? 4.6 : 3.55));
for (let i = 0; i < 4; i++) foes.push(actor(3, (i - 1.5) * 3.4, -8.3));
let all = heroes.concat(foes),
  icons = {
    pause: "M8 5v14M16 5v14",
    sound: "M3 9H7L12 4V20L7 15H3Z M16 8Q20 12 16 16 M19 5Q26 12 19 19",
    mute: "M3 9H7L12 4V20L7 15H3Z M16 9l6 6m0-6-6 6",
    go: "M6 4l12 8-12 8Z",
    auto: "M3 12a9 9 0 1 1 2 6M3 6v6h6 M10 9l5 3-5 3Z",
  };
let svg = (id) =>
  '<svg viewBox="0 0 24 24"><path d="' + icons[id] + '"/></svg>';
$("pause").innerHTML = svg("pause");
$("sound").innerHTML = svg("mute");
$("auto").innerHTML = svg("auto") + "Auto";
$("go").innerHTML = "Start battle " + svg("go");
R.setSize(160, 180, false);
let portrait = new T.Scene(),
  pc = new T.PerspectiveCamera(29, 160 / 180, 0.01, 8);
light(portrait);
pc.position.set(-0.51, 1.66, -1.45);
pc.lookAt(0, 1.55, 0);
heroes.forEach((h, i) => {
  portrait.add(h.g);
  h.p.set(0, 0, 0);
  h.arms.rotation.x = -1;
  R.render(portrait, pc);
  let button = document.createElement("button");
  button.innerHTML =
    '<img src="' +
    C.toDataURL() +
    '"><span>' +
    names[i] +
    "<small>" +
    roles[i] +
    "</small></span><i></i><b>" +
    (i + 1) +
    "</b>";
  $("team").append(button);
  h.button = button;
  button.onclick = () => select(h);
  S.add(h.g);
  h.p.set(h.home, 0, h.start);
});
function resize() {
  let w = innerWidth,
    h = innerHeight;
  R.setPixelRatio(Math.min(devicePixelRatio, 1.6, 1500 / w));
  R.setSize(w, h, false);
  cam.aspect = w / h;
  cam.fov = cam.aspect < 1 ? 64 : 48;
  cam.updateProjectionMatrix();
  ctx.canvas.width = w;
  ctx.canvas.height = h;
}
resize();
onresize = resize;
// Input ownership and battle HUD
let time = 0,
  wave = 1,
  mode = "ready",
  paused = false,
  player = null,
  lock = null,
  shield = 0,
  keys = {},
  mx = 0,
  mz = 0,
  firing = false,
  delay = 0,
  msg = 0,
  kills = 0,
  fx = [],
  audio,
  muted = true;
const alive = (a) => a.hp > 0,
  living = (a) => a.filter(alive);
function tone(f, t = 0.09, type = "sine") {
  if (!audio || muted) return;
  let a = audio.createOscillator(),
    v = audio.createGain(),
    n = audio.currentTime;
  a.type = type;
  a.frequency.value = f;
  a.frequency.exponentialRampToValueAtTime(f * 0.32, n + t);
  v.gain.value = 0.045;
  v.gain.exponentialRampToValueAtTime(0.001, n + t);
  a.connect(v).connect(audio.destination);
  a.start();
  a.stop(n + t);
}
$("sound").onclick = () => {
  audio ??= new AudioContext();
  audio.resume();
  muted = !muted;
  $("sound").innerHTML = svg(muted ? "mute" : "sound");
  tone(700);
};
function say(t) {
  $("toast").textContent = t;
  msg = 1.8;
}
function clear() {
  keys = {};
  mx = mz = 0;
  firing = false;
  $("joy").firstChild.style.transform = "";
}
function select(h) {
  if (paused || (h && !alive(h))) return;
  clear();
  player = h;
  lock = living(foes).sort(
    (a, b) => Math.abs(a.p.x - (h?.p.x || 0)) - Math.abs(b.p.x - (h?.p.x || 0)),
  )[0];
  tone(520);
  ui();
}
function ui() {
  let manual = !!player && mode === "play";
  $("auto").style.height = manual ? "3.7em" : "4.2em";
  $("skill").style.height = "3.7em";
  $("manual").hidden = $("joy").hidden = $("skill").hidden = !manual;
  $("tip").hidden = $("go").hidden = mode !== "ready";
  $("auto").classList.toggle("active", !player);
  heroes.forEach((h) => {
    h.button.disabled = !alive(h);
    h.button.classList.toggle("active", player === h);
    h.button.querySelector("i").style.width = (h.hp / h.max) * 100 + "%";
  });
  $("wave").innerHTML =
    "WAVE 0" +
    wave +
    " / 03<br>" +
    [1, 2, 3]
      .map(
        (i) =>
          '<i style="background:' +
          (i <= wave ? "#ffca5c" : "#ffffff55") +
          '"></i>',
      )
      .join("");
  if (manual) {
    $("skill").textContent =
      special[player.i] +
      (player.skill > 0 ? " · " + Math.ceil(player.skill) + "s" : " [E]");
    $("skill").disabled = player.skill > 0;
  }
}
function start() {
  if (paused || mode !== "ready") return;
  mode = "play";
  clear();
  ui();
  say(
    player
      ? names[player.i] + " · Hold Fire to shoot"
      : "Auto · Tap a portrait to take control",
  );
}
function panel(end = false, win = false) {
  paused = true;
  clear();
  $("toast").textContent = "";
  $("panel").hidden = false;
  $("title").textContent = end
    ? win
      ? "Millbrook held"
      : "Squad down"
    : "Field guide";
  $("desc").innerHTML = end
    ? kills +
      " hostiles stopped in " +
      Math.round(time) +
      "s. " +
      (win ? "The road is open." : "Try Rosie’s Heal when your squad is low.")
    : "Survive three waves. Tap a portrait or press 1–3 to take control. The other two keep fighting. Auto hands everyone back to AI.<br><br>Move with the stick or WASD. Tap a hostile or press Q to change target. Hold Fire or Space to shoot. E triggers your ability.<br><br>Arthur shields the squad. Rosie heals it. Nathan hits all enemies. P pauses.";
  $("resume").hidden = end;
  $("resume").textContent = "Continue";
}
function resume() {
  paused = false;
  $("panel").hidden = true;
}
$("go").onclick = start;
$("help").onclick = $("pause").onclick = () => panel();
$("resume").onclick = resume;
$("restart").onclick = () => location.reload();
$("auto").onclick = () => select(null);
function cycle() {
  let l = living(foes);
  lock = l[(l.indexOf(lock) + 1) % l.length];
}
$("target").onclick = cycle;
function ability(a) {
  if (a.skill > 0 || !alive(a)) return;
  a.skill = [13, 12, 10][a.i];
  tone(840, 0.27);
  if (a.i === 0) shield = 4;
  if (a.i === 1)
    for (let h of living(heroes)) h.hp = Math.min(h.max, h.hp + 38);
  if (a.i === 2) for (let t of living(foes)) shoot(a, t, 26);
  say(names[a.i] + " · " + special[a.i]);
  ui();
}
$("skill").onclick = () => ability(player);
let joy = $("joy"),
  jp = null;
joy.onpointerdown = (e) => {
  jp = e.pointerId;
  joy.setPointerCapture(jp);
  joy.onpointermove(e);
};
joy.onpointermove = (e) => {
  if (jp !== e.pointerId) return;
  let b = joy.getBoundingClientRect(),
    x = e.clientX - b.left - b.width / 2,
    z = e.clientY - b.top - b.height / 2,
    l = Math.max(b.width * 0.35, Math.hypot(x, z));
  mx = x / l;
  mz = z / l;
  joy.firstChild.style.transform =
    "translate(" + mx * 70 + "%," + mz * 70 + "%)";
};
joy.onlostpointercapture = () => {
  jp = null;
  mx = mz = 0;
  joy.firstChild.style.transform = "";
};
$("fire").onpointerdown = (e) => {
  $("fire").setPointerCapture(e.pointerId);
  firing = true;
  if (player.cd <= 0 && lock && alive(lock)) attack(player, lock);
};
$("fire").onlostpointercapture = () => (firing = false);
C.onpointerdown = (e) => {
  if (!player || paused) return;
  let best = 90;
  for (let t of living(foes)) {
    let [x, y] = screen(t, 1.4),
      r = Math.hypot(x - e.clientX, y - e.clientY);
    if (r < best) {
      lock = t;
      best = r;
    }
  }
};
onkeydown = (e) => {
  if (e.code === "Space") e.preventDefault();
  if (e.repeat) return;
  let k = e.key.toLowerCase();
  if (k === "p" || k === "escape") {
    if (!paused) panel();
    else if (!$("resume").hidden) resume();
    return;
  }
  if (paused) return;
  if ("123".includes(k)) select(heroes[+k - 1]);
  if (k === "0") select(null);
  if (mode === "ready" && e.code === "Space") return start();
  keys[k] = true;
  if (mode === "play" && player) {
    if (k === "q") cycle();
    if (k === "e") ability(player);
  }
};
onkeyup = (e) => (keys[e.key.toLowerCase()] = false);
onblur = () => {
  if (!paused && mode === "play") panel();
};
// Tracers carry pending damage until impact.
function shoot(a, t, dmg) {
  let start = a.flash.getWorldPosition(V()),
    end = t.p.clone().add(V(0, 1.26, 0)),
    o = new T.Mesh(
      box,
      new T.MeshBasicMaterial({ color: a.enemy ? 0xff6a38 : 0xffdd78 }),
    );
  S.add(o);
  o.position.copy(start);
  o.lookAt(end);
  o.scale.set(0.035, 0.035, 1.7);
  fx.push({ start, end, o, t, life: 0, dmg, enemy: a.enemy });
  a.recoil = 0.14;
  tone(a.enemy ? 92 : 155, 0.11, "triangle");
}
function attack(a, t) {
  a.cd = a.enemy ? 1.5 + Math.random() * 0.42 : [0.65, 0.55, 0.88][a.i];
  shoot(
    a,
    t,
    a.enemy ? 7 + wave * 3 : [8, 6, 12][a.i] * (a === player ? 1.65 : 1),
  );
}
function tick(dt) {
  time += dt;
  shield -= dt;
  msg -= dt;
  if (msg < 0) $("toast").textContent = "";
  for (let f of [...fx]) {
    f.life += dt * 6;
    f.o.position.lerpVectors(f.start, f.end, Math.min(1, f.life));
    if (f.life >= 1) {
      S.remove(f.o);
      f.o.material.dispose();
      fx.splice(fx.indexOf(f), 1);
      let t = f.t;
      if (!alive(t) || (f.enemy && Math.abs(f.end.x - t.p.x) > 0.46)) continue;
      t.hp = Math.max(0, t.hp - f.dmg * (f.enemy && shield > 0 ? 0.2 : 1));
      t.hit = 0.26;
      if (!alive(t)) {
        if (t.enemy) kills++;
        if (player === t) {
          select(null);
          say("Survivor down · Auto engaged");
        }
      }
      ui();
    }
  }
  let squad = living(heroes),
    bad = living(foes);
  if (!squad.length) return panel(true, false);
  if (!bad.length) {
    if (!delay) {
      delay = 2.6;
      say(wave === 3 ? "Area secure" : "Wave clear · Regroup");
    }
    delay -= dt;
    if (delay <= 0) {
      if (wave === 3) return panel(true, true);
      wave++;
      delay = 0;
      for (let a of squad) a.hp = Math.min(a.max, a.hp + 24);
      foes.forEach((f, i) => {
        f.hp = f.max = 58 + wave * 16;
        f.g.rotation.x = 0;
        f.cd = i * 0.45 + 0.9;
        f.recoil = f.hit = 0;
      });
      say("Wave 0" + wave);
      ui();
    }
  }
  if (!lock || !alive(lock)) lock = bad[0];
  for (let a of all) {
    if (!alive(a)) {
      a.g.rotation.x = T.MathUtils.damp(a.g.rotation.x, 1.52, 7, dt);
      a.flash.visible = false;
      continue;
    }
    let manual = a === player,
      side = a.enemy ? squad : bad;
    a.cd -= dt;
    a.skill = Math.max(0, a.skill - dt);
    a.recoil -= dt;
    a.hit -= dt;
    let target = manual
      ? lock
      : side.reduce(
          (u, v) =>
            !u || Math.abs(v.p.x - a.p.x) < Math.abs(u.p.x - a.p.x) ? v : u,
          null,
        );
    let x = a.p.x,
      z = a.p.z;
    if (manual) {
      let vx = mx + (keys.d ? 1 : 0) - (keys.a ? 1 : 0),
        vz = mz + (keys.s ? 1 : 0) - (keys.w ? 1 : 0),
        l = Math.max(1, Math.hypot(vx, vz));
      a.p.x = clamp(x + (vx * dt * 4) / l, -5, 5);
      a.p.z = clamp(z + (vz * dt * 4) / l, -3.8, 6);
    } else if (!a.enemy) {
      a.p.x = T.MathUtils.damp(
        x,
        a.home + 0.46 * Math.sin(time * 1.5 + a.i),
        2,
        dt,
      );
      a.p.z = T.MathUtils.damp(z, a.start, 2, dt);
    } else
      a.p.x = a.home + (0.35 + wave * 0.16) * Math.sin(time * 1.3 + a.home);
    let walk = Math.min(1, Math.hypot(x - a.p.x, z - a.p.z) / dt);
    a.legs.forEach(
      (o, j) =>
        (o.rotation.x =
          (j ? 1 : -1) * (0.13 + walk * 0.42 * Math.sin(time * 10))),
    );
    if (target) a.g.rotation.y = Math.atan2(x - target.p.x, z - target.p.z);
    a.torso.position.y =
      Math.sin(time * 3 + x) * 0.018 + Math.sin(time * 17) * walk * 0.03;
    a.torso.rotation.x = a.hit > 0 ? 0.16 : 0;
    a.arms.rotation.x = Math.max(0, a.recoil) * 0.88;
    a.flash.visible = a.recoil > 0.055;
    a.flash.scale.setScalar(0.25);
    if (
      !manual &&
      !a.enemy &&
      bad.length &&
      a.skill <= 0 &&
      ((a.i === 0 && time > 2) ||
        (a.i === 1 && squad.some((h) => h.hp < h.max - 35)) ||
        (a.i === 2 && time > 4 && bad.length >= 2))
    )
      ability(a);
    if (
      target &&
      alive(target) &&
      a.cd <= 0 &&
      (!manual || firing || keys[" "])
    )
      attack(a, target);
  }
  if (player && Math.ceil(player.skill) !== lastCD) {
    lastCD = Math.ceil(player.skill);
    ui();
  }
}
let lastCD = -1;
// Project world-space health and targeting cues.
function screen(a, y) {
  let p = V(a.p.x, y, a.p.z).project(cam);
  return [((p.x + 1) * innerWidth) / 2, ((1 - p.y) * innerHeight) / 2];
}
function draw() {
  let w = innerWidth,
    h = innerHeight,
    port = w / h < 1,
    close = mode === "play" ? player : null;
  if (close) {
    let p = player.p,
      back = port ? 4 : 2.85,
      out = (lock?.p.x ?? 0) > p.x ? 1 : -1;
    cam.position.set(p.x + out * 0.94, 2.12, p.z + back);
    cam.lookAt(lock?.p.x ?? 0, 1.13, -8.4);
  } else {
    cam.position.set(0, port ? 5.8 : 3.15, port ? 16 : 11.1);
    cam.lookAt(0, port ? 0.8 : 1.12, -4);
  }
  shower.position.y = (-time * 7) % 7;
  sky.position.copy(cam.position);
  R.render(S, cam);
  ctx.clearRect(0, 0, w, h);
  let u = clamp(h / 750, 0.68, 1.36);
  for (let a of living(all)) {
    if (close === a) continue;
    let [x, y] = screen(a, 2.08),
      l = (a.enemy ? 42 : 53) * u;
    ctx.fillStyle = "#0a141bcc";
    ctx.fillRect(x - l / 2 - 1, y - 1, l + 2, 6 * u);
    ctx.fillStyle = a.enemy ? "#ff664a" : shield > 0 ? "#63d9ff" : "#82e3b8";
    ctx.fillRect(x - l / 2, y, (l * a.hp) / a.max, 4 * u);
    if (a.enemy) {
      ctx.fillStyle = "#ff6742";
      ctx.save();
      ctx.translate(x, y - 10 * u);
      ctx.rotate(0.785);
      ctx.fillRect(-4 * u, -4 * u, 8 * u, 8 * u);
      ctx.restore();
    } else {
      ctx.font = "bold " + 15 * u + "px B";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff";
      ctx.shadowBlur = 4;
      ctx.shadowColor = "#000";
      ctx.fillText(names[a.i].toUpperCase(), x, y - 5);
      ctx.shadowBlur = 0;
    }
    if (a.hit > 0) {
      ctx.font = "bold 16px Arial";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff";
      ctx.fillText("✦", x, y - 19);
    }
    if (close && lock === a) {
      let [cx, yy] = screen(a, 1.28);
      ctx.strokeStyle = "#ffd575";
      ctx.lineWidth = 2;
      for (let j = 0; j < 4; j++) {
        ctx.beginPath();
        ctx.arc(cx, yy, 22 * u, j * 1.57 + 0.2, j * 1.57 + 1.34);
        ctx.stroke();
      }
    }
  }
}
let last = 0;
function loop(ms) {
  let dt = Math.min(0.08, (ms - last) / 1000);
  last = ms;
  if (!paused) {
    if (mode === "play") tick(dt);
    draw();
  }
  requestAnimationFrame(loop);
}
foes.forEach((a, i) => {
  a.g.rotation.y = Math.PI;
  a.cd = 1.3 + 0.35 * i;
});
heroes.forEach((a, i) => {
  a.arms.rotation.x = -0.24;
  a.cd = 0.2 + i * 0.25;
});
ui();
loop(0);
