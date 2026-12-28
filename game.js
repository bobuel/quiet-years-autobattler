import * as T from "three";
import { actor, pose } from "./actors.js";
import { buildArena } from "./arena.js";
import { buildCover } from "./cover.js";
import {
  Battle,
  barriers,
  behind,
  intercept,
  danger,
  kit,
  living,
  step,
} from "./battle.mjs";

const $ = (id) => document.getElementById(id),
  C = $("scene"),
  ctx = $("marks").getContext("2d");
const R = new T.WebGLRenderer({ canvas: C, alpha: true, antialias: true }),
  S = new T.Scene();
const V = (...args) => new T.Vector3(...args),
  cam = new T.PerspectiveCamera(46, 1, 0.07, 175);
const clamp = T.MathUtils.clamp;
const weather = buildArena(S, R);
buildCover(S, barriers);
let game = new Battle(event),
  anim = 0,
  paused = false,
  muted = true,
  audio,
  low = false,
  reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
let notice = "",
  until = 0,
  keys = {},
  stick = null,
  mx = 0,
  mz = 0,
  hold = {},
  bursts = [],
  fireQueue = 0;
const rigs = game.all.map((a) => actor(Math.min(3, a.i), a.x, a.z));
// Soft contact at the feet even when dynamic shadow maps are off.
const cv = document.createElement("canvas");
cv.width = cv.height = 64;
const brush = cv.getContext("2d"),
  shade = brush.createRadialGradient(32, 32, 0, 32, 32, 32);
shade.addColorStop(0, "#03090dfa");
shade.addColorStop(0.49, "#03090d92");
shade.addColorStop(1, "#03090d00");
brush.fillStyle = shade;
brush.fillRect(0, 0, 64, 64);
const footprint = new T.Mesh(
  new T.PlaneGeometry(1.45, 0.98),
  new T.MeshBasicMaterial({
    map: new T.CanvasTexture(cv),
    depthWrite: false,
    transparent: true,
  }),
);
for (const rig of rigs) {
  rig.shadow = footprint.clone();
  rig.shadow.rotation.x = -Math.PI / 2;
  S.add(rig.g, rig.shadow);
}
const icons = {
  pause: "M8 5v14M16 5v14",
  sound: "M3 9H7L12 4V20L7 15H3Z M16 8Q20 12 16 16 M19 5Q26 12 19 19",
  mute: "M3 9H7L12 4V20L7 15H3Z M16 9l6 6m0-6-6 6",
  go: "M6 4l12 8-12 8Z",
  auto: "M3 12a9 9 0 1 1 2 6M3 6v6h6 M10 9l5 3-5 3Z",
  target: "M4 12a8 8 0 1 1 16 0a8 8 0 1 1-16 0M12 1v6M12 17v6M1 12h6M17 12h6",
  fire: "M3 20l3-5 3 3-3 3z M7 14l8-9 6-2-2 6-9 8zM13 7l4 4M3 13l6-7M12 21l6-6",
  duck: "M2 15h20v6H2zM7 7l5 5 5-5M12 12V2",
  Shield: "M4 6l8-3 8 3v6q0 5-8 10-8-5-8-10Z M12 7v10",
  Heal: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z",
  Volley:
    "M12 20V3m-3 3 3-3 3 3 M8 20 3 8m-1 4 1-4 4 2 M16 20l5-12m-4 2 4-2 1 4",
};
const svg = (icon) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' +
  icons[icon] +
  '"/></svg>';
for (const id of ["auto", "target", "duck", "fire", "pause"])
  $(id).innerHTML = svg(id) + (id === "pause" ? "" : id);
$("go").innerHTML = "Start battle " + svg("go");
$("sound").innerHTML = svg("mute");
function portraits() {
  R.setSize(180, 200, false);
  const booth = new T.Scene(),
    pc = new T.PerspectiveCamera(25, 0.9, 0.02, 8);
  const key = new T.DirectionalLight(0xffdda6, 3.2),
    rim = new T.DirectionalLight(0xffbc75, 4.2);
  key.position.set(3, 4, -3);
  rim.position.set(-3, 2, 2);
  booth.add(new T.HemisphereLight(0xe4f2ff, 0x887466, 1.8), key, rim);
  pc.position.set(-0.62, 1.67, -1.38);
  pc.lookAt(0, 1.59, 0);
  return kit.map((k, i) => {
    const rig = rigs[i],
      el = document.createElement("button");
    booth.add(rig.g);
    rig.p.set(0, 0, 0);
    pose(rig, 0, 0, 0, 0, 0);
    R.render(booth, pc);
    el.innerHTML =
      '<img alt="" src="' +
      C.toDataURL() +
      '"><span>' +
      k.name +
      "<small>" +
      k.role +
      "</small></span><i></i><b>" +
      (i + 1) +
      "</b>";
    $("team").append(el);
    el.onclick = () => select(game.heroes[i]);
    S.add(rig.g);
    return el;
  });
}
const cards = portraits();
let extraScale = 1;
let w,
  h,
  aspect,
  slow = 0,
  fast = 0;
function resize() {
  w = innerWidth;
  h = innerHeight;
  aspect = w / h;
  const dpr = Math.min(devicePixelRatio, 2);
  R.setPixelRatio(
    extraScale *
      Math.min(
        devicePixelRatio,
        low ? 1 : 1.8,
        Math.sqrt((low ? 650000 : 2130000) / (w * h)),
      ),
  );
  R.shadowMap.enabled = !low;
  R.setSize(w, h, false);
  ctx.canvas.width = w * dpr;
  ctx.canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cam.aspect = aspect;
  camera(1, true);
}
function quality(useLow, scale = 1) {
  low = useLow;
  extraScale = scale;
  slow = fast = 0;
  resize();
}
$("quality").onchange = () => quality($("quality").value === "low");
function motion() {
  $("motion").textContent = "Motion · " + (reduced ? "Reduced" : "Full");
}
motion();
$("motion").onclick = () => {
  reduced = !reduced;
  motion();
};
function track(delta) {
  if ($("quality").value !== "auto" || paused || document.hidden) return;
  if (delta > 0.035) {
    slow += Math.min(delta, 0.1);
    fast = 0;
  } else {
    slow = Math.max(0, slow - delta);
    fast = delta < 0.022 ? fast + delta : 0;
  }
  // Cut shadows and scenery first. Only lower the 3D buffer further after
  // sustained misses on Low. The controls and projected warnings stay sharp.
  if (slow > 2) {
    if (!low) quality(true);
    else if (extraScale === 1) quality(true, 0.7);
  }
  if (low && fast > 12) quality(extraScale < 1);
}
const look = V();
function camera(dt, cut = false) {
  const p = game.player;
  const narrow = aspect < 1;
  // A consistent right shoulder. Aim selection never rotates the camera.
  let fov = narrow ? 58 : 45;
  const s = Math.tan((fov * Math.PI) / 360) * aspect;
  let distance = Math.max(7.35, 4.28 / s),
    x = 0,
    y = 3.05,
    z = 3.65 + distance,
    tx = 0,
    ty = 1.2,
    tz = -3.6;
  if (narrow) {
    y += Math.min(4, (distance - 7) * 0.31);
    ty = 1.15;
  }
  if (p) {
    fov = narrow
      ? 58
      : Math.max(
          39,
          (Math.atan(6.88 / (4 + p.z + 8.45) / aspect) * 360) / Math.PI,
        );
    const span = Math.tan((fov * Math.PI) / 360) * aspect;
    distance = Math.max(4, 6.88 / span - p.z - 8.45);
    z = p.z + distance;
    x = p.x;
    for (let j = 0; j < 5; j++)
      x = p.x + distance * (x / (z + 8.45) + Math.min(0.21, 0.33 * span));
    x = clamp(x, -5.7, 5.7);
    tz = -8.45;
    tx = 0;
    const crouch = reduced ? 0 : p.duck;
    y = 2.58 + 0.145 * (distance - 4) - 0.56 * crouch;
    ty = 0.45 - 0.85 * crouch;
    if (reduced) {
      y -= 0.24;
      ty -= 0.62;
    }
  }
  const a = cut || reduced ? 1 : 1 - Math.exp(-dt * 14);
  cam.position.lerp(V(x, y, z), a);
  look.lerp(V(tx, ty, tz), a);
  cam.fov += (fov - cam.fov) * a;
  cam.lookAt(look);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
}
function tone(freq, t = 0.1, pan = 0) {
  if (muted || !audio) return;
  const o = audio.createOscillator(),
    vol = audio.createGain(),
    stereo = audio.createStereoPanner(),
    now = audio.currentTime;
  o.type = freq < 220 ? "triangle" : "sine";
  o.frequency.setValueAtTime(freq, now);
  o.frequency.exponentialRampToValueAtTime(freq * 0.26, now + t);
  vol.gain.setValueAtTime(0.065, now);
  vol.gain.exponentialRampToValueAtTime(0.0001, now + t);
  stereo.pan.value = clamp(pan, -1, 1);
  o.connect(vol).connect(stereo).connect(audio.destination);
  o.start();
  o.stop(now + t);
}
$("sound").onclick = () => {
  audio ??= new AudioContext();
  audio.resume();
  muted = !muted;
  $("sound").innerHTML = svg(muted ? "mute" : "sound");
  tone(675);
};
function say(text, duration = 1.45) {
  notice = text;
  until = game.time + duration;
}
function event(type, v, n) {
  if (type === "switch") {
    clear();
    tone(550);
    return;
  }
  if (type === "shot") {
    const a = v.source;
    if (a === game.player) fireQueue = 0;
    position(a, 0);
    v.origin = rigs[a.i].muzzle.getWorldPosition(V());
    tone(a.i >= 3 ? 95 : 167, 0.12, a.x / 6);
  }
  if (type === "warning" && v.mark.target === game.player)
    tone(430, 0.18, v.x / 6);
  if (type === "ability") {
    say(kit[v.i].name + " · " + kit[v.i].ability);
    tone(820, 0.24);
  }
  if (type === "fall" && v.i < 3) say(kit[v.i].name + " down");
  if (type === "wave") say("Wave 0" + v + "   /   03");
  if (["impact", "block", "dodge", "heal"].includes(type)) {
    const p = type === "heal" ? v : v.target;
    const point =
      type === "heal"
        ? V(p.x, 1.75, p.z)
        : type === "block"
          ? V(v.x, 0.99, n.z - 0.18)
          : V(v.x, v.y, v.z);
    if (type === "dodge") tone(305, 0.108, v.x - p.x);
    if (type === "block") tone(210, 0.12);
    // Stack rapid confirmed hits into one legible total per target.
    const last = bursts.find(
      (b) => b.type === type && b.id === p.i && b.age < 0.24,
    );
    if (last && type === "impact") {
      last.value += n;
      last.age = 0;
      last.point = point;
    } else bursts.push({ type, age: 0, point, id: p.i, value: n });
    if (bursts.length > 28) bursts.shift();
  }
}
function select(h) {
  if (!paused) {
    game.select(h);
    ui();
  }
}
function clear() {
  mx = mz = fireQueue = 0;
  stick = null;
  hold = {};
  keys = {};
  $("joy").firstChild.style.transform = "";
}
function ui() {
  const { mode, player: p, wave } = game,
    manual = !!p && mode !== "ready";
  const signature = [
    mode,
    p?.i,
    wave,
    p?.duck >= 0.78,
    p && !!behind(p),
    game.shield > 0,
    ...game.heroes.flatMap((h) => [h.hp, danger(game, h), Math.ceil(h.skill)]),
  ].join("/");
  if (ui.previous === signature) return;
  ui.previous = signature;
  $("joy").hidden = $("manual").hidden = !manual;
  $("go").hidden = mode !== "ready";
  $("auto").classList.toggle("active", !p);
  $("auto").setAttribute("aria-pressed", String(!p));
  $("hint").textContent =
    mode === "ready"
      ? p
        ? kit[p.i].name + " selected · Start in control"
        : "Choose a survivor or start on Auto"
      : !p
        ? "Tap a portrait to take control"
        : p.duck >= 0.78 && behind(p)
          ? "In cover · Release to fire"
          : danger(game, p)
            ? behind(p)
              ? "Incoming · Hold Duck or dodge"
              : "Incoming · Move sideways"
            : "Hold Fire to shoot · Tap a target";
  $("count").textContent = "0" + wave;
  Array.from($("bars").children).forEach((bar, i) =>
    bar.classList.toggle("on", i < wave),
  );
  cards.forEach((el, i) => {
    const a = game.heroes[i];
    el.disabled = !a.hp;
    el.classList.toggle("active", a === p);
    el.classList.toggle("threat", danger(game, a));
    el.setAttribute("aria-pressed", String(a === p));
    const bar = el.querySelector("i");
    bar.style.transform = "scaleX(" + a.hp / a.max + ")";
    bar.style.backgroundColor =
      game.shield > 0 ? "#89cdff" : a.hp < a.max * 0.35 ? "#ff7961" : "";
    el.querySelector("small").textContent = a.hp
      ? mode === "ready"
        ? kit[i].role
        : a === p
          ? "You"
          : kit[i].ability + (a.skill ? " " + Math.ceil(a.skill) + "s" : "")
      : "Down";
    el.setAttribute(
      "aria-label",
      kit[i].name + ", " + a.hp + " of " + a.max + " health",
    );
  });
  if (manual) {
    const k = kit[p.i],
      button = $("skill");
    const label = p.skill > 0 ? Math.ceil(p.skill) + "s" : k.ability;
    if (button.dataset.label !== label) {
      button.innerHTML = svg(k.ability) + label;
      button.dataset.label = label;
    }
    button.disabled = p.skill > 0 || mode !== "play";
    $("duck").disabled = !behind(p);
    $("duck").classList.toggle("active", p.duck >= 0.78);
  }
}
function start() {
  if (paused || game.mode !== "ready") return;
  game.start();
  clear();
  ui();
}
function panel(end = false) {
  paused = true;
  clear();
  const won = game.mode === "won";
  $("panel").hidden = false;
  $("guide").hidden = end;
  $("resume").hidden = end;
  document.querySelector("main").inert = true;
  $("title").textContent = end
    ? won
      ? "Millbrook held"
      : "Squad down"
    : "Field guide";
  $("result").hidden = !end;
  $("result").textContent =
    game.kills +
    " raiders stopped in " +
    Math.round(game.time) +
    " seconds. " +
    (won
      ? "The road is clear."
      : "Try switching to Rosie when the team needs healing.");
  $("restart").textContent = end ? "Play again" : "Restart";
  $("restart").classList.toggle("primary", end);
}
function resume() {
  paused = false;
  $("panel").hidden = true;
  document.querySelector("main").inert = false;
  last = performance.now();
  acc = 0;
}
$("pause").onclick = $("help").onclick = () => panel();
$("restart").onclick = () => {
  game = new Battle(event);
  bursts = [];
  anim = until = 0;
  rigs.forEach((r) => (r.phase = 0));
  clear();
  camera(0, true);
  ui();
  resume();
};
$("resume").onclick = resume;
$("go").onclick = start;
$("auto").onclick = () => select(null);
$("skill").onclick = () => {
  game.use(game.player);
  ui();
};
$("target").onclick = () => game.cycle();
const joy = $("joy");
joy.onpointerdown = (e) => {
  if (stick !== null) return;
  stick = e.pointerId;
  joy.setPointerCapture(stick);
  joy.onpointermove(e);
};
joy.onpointermove = (e) => {
  if (stick !== e.pointerId) return;
  const b = joy.getBoundingClientRect(),
    x = e.clientX - b.left - b.width * 0.5,
    z = e.clientY - b.top - b.height * 0.5,
    l = Math.max(b.width * 0.34, Math.hypot(x, z));
  mx = x / l;
  mz = z / l;
  joy.firstChild.style.transform =
    "translate(" + mx * 66 + "%," + mz * 66 + "%)";
};
joy.onlostpointercapture = (e) => {
  if (stick === e.pointerId) {
    stick = null;
    mx = mz = 0;
    joy.firstChild.style.transform = "";
  }
};
for (const id of ["fire", "duck"]) {
  $(id).onpointerdown = (e) => {
    hold[id] = e.pointerId;
    if (id === "fire") fireQueue = 0.22;
    $(id).setPointerCapture(e.pointerId);
  };
  $(id).onlostpointercapture = (e) => {
    if (hold[id] === e.pointerId) delete hold[id];
  };
}
C.onpointerdown = (e) => {
  if (!game.player || paused) return;
  let best = Math.max(48, Math.min(94, w / 7)),
    choice;
  for (const f of living(game.foes)) {
    const [x, y] = project(f.x, 1.45, f.z);
    const d = Math.hypot(x - e.clientX, y - e.clientY);
    if (d < best) {
      choice = f;
      best = d;
    }
  }
  if (choice) game.target(choice);
};
window.onkeydown = (e) => {
  const k = e.key.toLowerCase();
  if (k === " " && !paused) e.preventDefault();
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  if (k === "escape" || k === "p") {
    if (!paused) panel();
    else if (!$("resume").hidden) resume();
    return;
  }
  if (paused) return;
  if (k === " " && game.mode === "ready") return start();
  if (/^[123]$/.test(k)) select(game.heroes[+k - 1]);
  if (k === "0") select(null);
  if (k === " " && game.player) fireQueue = 0.22;
  keys[k] = true;
  if (game.player) {
    if (k === "q") game.cycle();
    if (k === "e") game.use(game.player);
  }
};
window.onkeyup = (e) => delete keys[e.key.toLowerCase()];
window.onblur = () => {
  clear();
  if (!paused && game.mode !== "ready") panel();
};
document.onvisibilitychange = () => {
  if (document.hidden) window.onblur();
};
function position(a, dt) {
  const r = rigs[a.i],
    f = a.focus,
    foe = a.i >= 3;
  const drop = clamp(a.down * 2.65, 0, 1);
  r.role = a.role;
  r.hit = a.hit;
  r.recoil = a.recoil;
  r.p.set(a.x, 0, a.z);
  const yaw = f ? Math.atan2(a.x - f.x, a.z - f.z) : foe ? Math.PI : 0;
  r.g.rotation.set(-drop * 1.42, yaw, drop * 0.28, "YXZ");
  const size = a.role === "Captain" ? 1.09 : 1;
  r.g.scale.setScalar(size);
  r.g.visible = r.shadow.visible = drop < 1;
  r.shadow.position.set(a.x, 0.028, a.z);
  if (r.g.visible) pose(r, anim, dt, a.speed, a.duck, a.aim);
}
const pt = V(),
  gold = "#ffcf68",
  red = "#ff684d",
  mint = "#99f1c7",
  white = "#fff8e5",
  ink = "#081620";
function project(x, y, z) {
  pt.set(x, y, z).project(cam);
  return [(1 + pt.x) * w * 0.5, (1 - pt.y) * h * 0.5];
}
function screen(v) {
  return project(v.x, v.y, v.z);
}
function line(x, y, X, Y, color, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(X, Y);
  ctx.stroke();
}
function ring(x, y, r, color, width = 2, amount = 1) {
  ctx.beginPath();
  ctx.arc(x, y, r, -Math.PI * 0.5, Math.PI * (amount * 2 - 0.5));
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}
function label(text, x, y, color, size = 15, bg = false) {
  ctx.font = "700 " + size + "px B, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  x = Math.round(x);
  y = Math.round(y);
  if (bg) {
    const bw = ctx.measureText(text).width + 14;
    x = clamp(x, bw * 0.5 + 3, w - bw * 0.5 - 3);
    ctx.fillStyle = "#07131eef";
    ctx.beginPath();
    ctx.roundRect(x - bw * 0.5, y - size * 0.7, bw, size * 1.4, 3);
    ctx.fill();
  } else {
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#051219dd";
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
function glint(x, y, size, color) {
  const radial = ctx.createRadialGradient(x, y, 0, x, y, size);
  radial.addColorStop(0, "#fffbe7");
  radial.addColorStop(0.16, color);
  radial.addColorStop(1, color + "00");
  ctx.fillStyle = radial;
  ctx.fillRect(x - size, y - size, size * 2, size * 2);
}
function markers() {
  ctx.clearRect(0, 0, w, h);
  ctx.lineJoin = "round";
  const { player: p, mode, lock } = game,
    small = h < 480 || w < 620;
  const size = small ? 12 : 15,
    radius = small ? 13 : 18;
  // Sight line follows the locked point, including after the target moves away.
  const warned = new Set();
  for (const f of living(game.foes).sort(
    (a, b) => (a.mark?.left ?? 9) - (b.mark?.left ?? 9),
  )) {
    const mark = f.mark;
    if (!mark || !mark.target.hp) continue;
    if (p && p !== mark.target) continue;
    const [x, y] = screen(rigs[f.i].muzzle.getWorldPosition(pt)),
      [u, v] = screen(mark);
    const check = intercept(mark),
      safe = check !== "hit";
    const color = safe ? mint : red;
    ctx.globalAlpha = 0.7;
    ctx.setLineDash([5, 5]);
    line(x, y, u, v, color, 1.8);
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    glint(x, y, 9 + (1 - mark.left / mark.duration) * 6, color);
    if (warned.has(mark.target)) continue;
    warned.add(mark.target);
    ring(u, v, radius + 1, ink, 5);
    ring(u, v, radius + 1, color, 3, 1 - mark.left / mark.duration);
    if (!safe) label("!", u, v, white, size + 5);
    else label(check === "dodge" ? "CLEAR" : "COVER", u, v, mint, size, true);
  }
  for (const s of game.shots) {
    const check = intercept(s);
    const pos = clamp(1 - s.left / 0.15, 0, 1),
      [x, y] = screen(s.origin),
      [u, v] =
        typeof check === "object"
          ? project(s.x, 0.99, check.z - 0.18)
          : screen(s);
    const color = s.source.i >= 3 ? red : gold;
    const a = Math.max(0, pos - 0.38),
      b = Math.min(1, pos + 0.15);
    const X = x + (u - x) * b,
      Y = y + (v - y) * b;
    ctx.globalAlpha = 0.48;
    line(x + (u - x) * a, y + (v - y) * a, X, Y, color, 4);
    ctx.globalAlpha = 1;
    line(x + (u - x) * a, y + (v - y) * a, X, Y, white, 1.4);
    if (!reduced && !low) glint(X, Y, 7, color);
    if (pos < 0.55) glint(x, y, (1 - pos) * (reduced ? 9 : 22), color);
  }
  for (const f of living(game.foes)) {
    const [x, y] = project(f.x, 1.4, f.z),
      top = project(f.x, f.role === "Captain" ? 2.2 : 2.03, f.z)[1] - 7;
    const marked = f === lock,
      aim = f.mark && (!p || p === f.mark.target);
    const bar = clamp(w * 0.074, 34, 55),
      c = marked ? gold : red;
    const left = clamp(x - bar / 2, 3, w - 3 - bar);
    ctx.fillStyle = ink;
    ctx.fillRect(left - 2, top - 2, bar + 4, 8);
    ctx.fillStyle = c;
    ctx.fillRect(left, top, (bar * f.hp) / f.max, 4);
    if (aim || f.role !== "Raider" || marked) {
      label(
        (aim ? "!  " : "") +
          (f.role === "Rifle" ? "SNIPER" : f.role.toUpperCase()),
        x,
        top - size,
        aim ? "#ff9076" : marked ? gold : white,
        size,
        true,
      );
    }
    if (marked) {
      const r = radius;
      for (const k of [-1, 1])
        for (const j of [-1, 1]) {
          for (const [color, thick] of [
            [ink, 4],
            [gold, 2],
          ]) {
            line(
              x + k * r,
              y + j * r,
              x + k * r,
              y + j * (r - 7),
              color,
              thick,
            );
            line(
              x + k * r,
              y + j * r,
              x + k * (r - 7),
              y + j * r,
              color,
              thick,
            );
          }
        }
      ring(x, y, 2, white, 1.6);
    }
  }
  for (const b of bursts) {
    const t = b.age / 0.52;
    const [x, y] = screen(b.point);
    const hit = b.type === "impact",
      c = hit ? (b.id >= 3 ? gold : red) : mint;
    ctx.globalAlpha = clamp((1 - t) * 2, 0, 1);
    if (hit && t < 0.47) {
      if (!reduced) glint(x, y, (1 - t * 2) * 26, c);
      for (let j = 0; j < (low ? 4 : 8); j++) {
        const th = j * Math.PI * 0.25 + 0.36,
          d = 4 + t * (j % 2 ? 48 : 72);
        line(
          x + d * Math.cos(th),
          y + d * Math.sin(th),
          x + (d + 6) * Math.cos(th),
          y + (d + 6) * Math.sin(th),
          c,
          2,
        );
      }
    }
    const what = hit
      ? "−" + b.value
      : b.type === "heal"
        ? "+" + b.value
        : b.type === "dodge"
          ? "DODGE"
          : "BLOCK";
    // The missed shot can project behind the left thumb after a long strafe.
    // Keep its confirmation beside the survivor, away from both touch zones.
    const dodged = b.type === "dodge" && b.id === p?.i;
    const tx = dodged
      ? clamp(x, w * 0.23, w * 0.77)
      : clamp(x + (hit && b.id >= 3 ? radius + 13 : 0), 22, w - 22);
    const ty = dodged
      ? Math.min(h * 0.59, y - 32)
      : y - (hit && b.id < 3 ? 32 : 0);
    if (dodged || (x >= 0 && x <= w))
      label(what, tx, ty - (reduced ? 8 : t * 30), c, size + 3, dodged);
    ctx.globalAlpha = 1;
  }
  if (game.shield > 0)
    label(
      "SHIELD   " + Math.ceil(game.shield) + "s",
      w / 2,
      h * 0.7,
      "#9ad9ff",
      size,
      true,
    );
  const text =
    mode === "break"
      ? "WAVE CLEAR   /   NEXT IN " + Math.ceil(game.rest)
      : game.time < until
        ? notice.toUpperCase()
        : "";
  if (text)
    label(text, w * 0.5, h * (small ? 0.26 : 0.19), white, size + 2, true);
}
function tick() {
  if (!reduced) anim += step;
  for (let i = bursts.length - 1; i >= 0; i--)
    if ((bursts[i].age += step) > 0.52) bursts.splice(i, 1);
  fireQueue = Math.max(0, fireQueue - step);
  game.tick({
    x: mx + (keys.d ? 1 : 0) - (keys.a ? 1 : 0),
    z: mz + (keys.s ? 1 : 0) - (keys.w ? 1 : 0),
    duck: keys.c || keys.shift || hold.duck != null,
    fire: fireQueue > 0 || keys[" "] || hold.fire != null,
  });
  camera(step);
  if (game.mode === "won" || game.mode === "lost") panel(true);
}
function draw(dt) {
  for (const a of game.all) position(a, dt);
  weather(anim, cam, low || reduced, dt);
  R.render(S, cam);
  markers();
  ui();
}
let last = performance.now(),
  acc = 0;
function loop(now) {
  const delta = (now - last) / 1000;
  last = now;
  if (!paused) {
    track(delta);
    acc += Math.min(delta, 0.2);
    while (acc >= step && !paused) {
      tick();
      acc -= step;
    }
    draw(Math.min(delta, 0.2));
  }
  requestAnimationFrame(loop);
}
window.onresize = () => {
  resize();
  draw(0);
};
resize();
ui();
requestAnimationFrame(loop);
