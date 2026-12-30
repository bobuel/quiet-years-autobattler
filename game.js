import { createSquadHome } from "./squadHome.js";
import { comboHud } from "./comboUI.js";
import { comboDirector } from "./comboMotion.mjs";
import { bladeTrail } from "./bladeTrail.js";
import { comboPose } from "./comboPose.js";
import { startAbility, abilityPose } from "./abilityMotion.js";
import { createComboFX } from "./combofx.js";
import { buildRealm } from "./realms.js";
import { createBossFX, drawSpecialRound } from "./bossfx.js";
import { buildWhitecliff } from "./whitecliff.js";
import { createOps, inviteHTML } from "./operations.js";
import { workbench } from "./workbench.js";
import { buildFrontier } from "./frontier.js";
import { createArmoury, finishes } from "./armoury.js";
import {
  restore,
  available,
  trialLoadouts,
  loadouts,
  award,
  nextReward,
  progress,
  ids,
} from "./progress.mjs";
import {
  missions,
  route,
  regionOf,
  bossAt,
  regions,
  nextSite,
  regionStatus,
  supplies,
  decisionTime,
  offer,
  equip,
  records,
  save,
  score,
} from "./campaign.mjs";
import {
  trialsAt,
  isBossTrial,
  forKind,
  canPlay,
  contracts,
} from "./contracts.mjs";
import { createRecruitFX } from "./recruitfx.js";
import { buildDistrict } from "./districts.js";
import { squadFrame } from "./framing.mjs";
import * as T from "three";
import { createGunFX } from "./gunfx.js";
import { createMercFX, leapPoint } from "./mercfx.js";
import {
  actor,
  survivor,
  leapPose,
  pose,
  dress,
  solveGrip,
  solveLegs,
} from "./actors.js";
import { buildArena } from "./arena.js";
import { buildCover } from "./cover.js";
import {
  Battle,
  isBoss,
  guarded,
  shieldRaised,
  coordinating,
  center,
  height,
  sight,
  hitZone,
  barriers,
  behind,
  intercept,
  warningOrder,
  danger,
  roster,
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
// Construct scenery on first visit only. The cast, cover and effects are shared.
const maps = [],
  stars = records(),
  profile = restore(stars);
let hard = false;
let backdrop,
  weather,
  pack = null;
function locationScene(index) {
  if (!maps[index]) {
    const stage = new T.Scene();
    const update =
      index >= 6
        ? buildRealm(stage, R, index)
        : index === 5
          ? buildWhitecliff(stage, R)
          : index >= 3
            ? buildFrontier(stage, R, index)
            : index
              ? buildDistrict(stage, R, index)
              : buildArena(stage, R);
    maps[index] = { stage, update };
  }
  const { stage, update } = maps[index];
  if (backdrop === stage) return;
  if (backdrop) S.remove(backdrop);
  S.add(stage);
  backdrop = stage;
  S.background = stage.background;
  S.fog = stage.fog;
  weather = update;
}
locationScene(0);
const updateCover = buildCover(S, barriers),
  fx = createGunFX(S),
  mercFX = createMercFX(S),
  recruitFX = createRecruitFX(S),
  comboFX = createComboFX(S),
  choreography = comboDirector();
let game = new Battle(
    event,
    0,
    loadouts(profile),
    false,
    null,
    profile.comboId,
  ),
  anim = 0,
  paused = false,
  muted = true,
  closeView = false,
  zoom = false,
  aimCursor = null,
  trigger = null,
  swipe = null,
  confirmation = 0,
  headTime = 0,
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
// Each mercenary has a persistent rig. Slots 0–2 are the current deployment.
const party = roster.map((_, kind) => survivor(kind, 0, 0));
const sweep = bladeTrail(S);
const blade = party[5];
blade.edge = new T.Object3D();
blade.edge.position.set(0, 0.092, -1.024);
blade.sword.add(blade.edge);
const rigs = game.all.map((a) =>
  a.i < 3 ? party[a.kind] : actor(3, a.x, a.z),
);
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
for (const rig of [...party, ...rigs.slice(3)]) {
  rig.shadow = footprint.clone();
  rig.shadow.rotation.x = -Math.PI / 2;
  if (rig.enemy) S.add(rig.g, rig.shadow);
}
const icons = {
  locked: "M5 11h14v10H5ZM8 11V7a4 4 0 0 1 8 0v4M12 15v2",
  jack: "M4 21h16l-2-4H6Zm3-4-1-7-2-1V3h3v3h3V3h4v3h3V3h3v6l-2 1-1 7m-5-6-2 2 2 2 2-2Z",
  trident:
    "M12 22V2L9 6m3-4 3 4M4 5v3a8 8 0 0 0 16 0V5M2 7l2-3 2 3m12 0 2-3 2 3",
  anvil: "M2 8h5V6h15c0 4-4 6-7 7v2l4 5H6l4-5v-2H8L2 8Zm8 5h5M8 2l3 2m5-2-2 2",
  antlers:
    "M2 6l3 5 4 2m13-7-3 5-4 2M5 2l1 6 5 3m8-9-1 6-5 3M8 5l3 6-3 4 4 7 4-7-3-4 3-6m-7 9 3 2 3-2",
  veil: "M2 12Q12 0 22 12Q12 24 2 12ZM12 8l3 4-3 4-3-4ZM12 2v2m0 16v2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2",
  crown: "M3 6l5 5 4-8 4 8 5-5-2 11H5ZM5 20h14m-7-9v2",
  tree: "M12 2 6 9h2l-5 6h4l-4 4h18l-4-4h4l-5-6h2ZM12 19v4",
  keep: "M3 21V4h2v3h3V4h2v6h4V4h2v3h3V4h2v17H3ZM10 21v-5a2 2 0 0 1 4 0v5",
  reeds:
    "M3 21q3-3 6 0t6 0q3-3 6 0M8 18 6 6l-2-2v4l2 1m6 8V2l2 2v3l-2 2m4 9 3-9 2-1V5l-2 1v3",
  abbey: "M3 21V10l5 3V8l4-6 4 6v5l5-3v11ZM10 21v-4l2-3 2 3v4m-2-12v1",
  clock:
    "M7 21V8l5-6 5 6v13M4 21h16M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M12 10v2h1",
  palace: "M2 21h20M4 18V9h16v9M2 9l10-6 10 6ZM8 12v6m4-6v6m4-6v6",
  Barrage: "M2 18l5-12h3L6 18H2ZM9 18l5-12h3l-4 12H9Zm7 0 4-12h2l-2 12h-4Z",
  Harpoon: "M3 21 20 4M11 6l10-3-3 10-2-5ZM3 16v5h5M6 13v5h5",
  Meltdown: "M13 2Q4 9 5 15a7 7 0 0 0 14-1l-1-6-4 3ZM12 12l-3 6 3 3 3-3Z",
  Hunt: "M4 4Q20 4 20 20L4 4ZM2 22 21 3m-6 0h6v6M6 14v4h4",
  Siphon: "M12 2Q5 10 5 15a7 7 0 1 0 14 0Q19 10 12 2ZM9 15h6m-3-3v6",
  Edict: "M3 6l5 5 4-8 4 8 5-5-2 11H5ZM5 20h14m-7-9v2",
  recruits:
    "M4 20v-2a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v2H4ZM14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm5-5v7m-3-3.5h6",
  Flock: "M2 5l8 3 2 4 3-4 7-3-3 8-5 2-2 5-2-5-5-2ZM7 10l3 3m7-3-3 3",
  Tempest: "M13 2L5 14h6l-1 8 9-13h-7ZM3 5l3 2m15 10-3-1",
  "Arrow rain": "M9 2 2 13m0-5v5h5M16 4 7 18m0-5v5h5M22 8l-9 14m0-5v5h5",
  Rampage: "M3 12l5-9v6l5-5v6l6-7-2 9h4l-9 10 1-7-6 5 2-7Z",
  Hack: "M5 5h14v14H5ZM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3M10 10l-2 2 2 2m4-4 2 2-2 2",
  Quake: "M2 14h4l2-6 4 12 4-12 2 6h4M8 2l4 4 4-4M3 19h3m12 0h3",

  roster:
    "M3 4h18v16H3zM8 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm-4 5c0-6 8-6 8 0m2-10h4m-4 4h4m-4 4h3",
  Grenade:
    "M12 7V4h5l4 5M8 6h6v3M6 9h10l3 5-4 7H7l-4-7ZM3 14h16M9 10v10m4-10v10M8 5a2 2 0 1 0 -4 0 2 2 0 1 0 4 0Z",
  Airstrike:
    "M12 2c-1 0-2 2-2 4v3L2 14v2l8-2v4l-3 3v1l5-1 5 1v-1l-3-3v-4l8 2v-2l-8-5V6c0-2-1-4-2-4Z",
  Leap: "M4 21l6-6m-4-4 7 7M8 13l6-7 8-4-4 8-7 6M3 8L9 2M2 5l3-3",

  regions: "M2 6l6-3 8 3 6-3v15l-6 3-8-3-6 3zM8 3v15M16 6v15",
  orders:
    "M6 21v-3a6 6 0 0 1 12 0v3M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 18v-2a5 5 0 0 1 4-5M3 5a3 3 0 0 0 1 5M22 18v-2a5 5 0 0 0-4-5M21 5a3 3 0 0 1-1 5",
  intel: "M2 12Q12 -4 22 12Q12 28 2 12ZM16 12a4 4 0 1 0-8 0a4 4 0 1 0 8 0Z",
  back: "M20 12H3m8-8-8 8 8 8",
  turn: "M7 14c-3-1-5-2-5-4 0-5 20-5 20 0 0 2-2 3-6 4m4 3-5-3 4-4",
  check: "M4 12l5 5L20 6",
  coast:
    "M4 21h16M8 21L10 9h4l2 12M9 9V5l3-3 3 3v4ZM6 5l-4-2M6 8l-4 2M18 5l4-2M18 8l4 2",

  north: "M2 19l6-11 4 7m-2-4 4-8 8 16H2M13 9l2 2 2-2",
  forge: "M2 21V10l7-4v5l7-5v5l4 1V3h2v18H2zm4-6h2m3 0h2m3 0h2",
  difficulty: "M4 18l8-6 8 6M4 12l8-6 8 6",
  armoury: "M4 21V7l4-4h8l4 4v14H4Zm0-9h16M9 21v-5h6v5M9 8h6",

  star: "M12 2l3 6.5 7 .8-5.3 4.9 1.5 7L12 17.5l-6.2 3.7 1.5-7L2 9.3l7-.8Z",
  station:
    "M3 21h13M5 21V4a1 1 0 011-1h7a1 1 0 011 1v17M5 11h9m0 2h2q1 0 1 1v3a2 2 0 004 0V8l-3-3m.5 1V9l2.5 2",
  yard: "M6 17l-3 5m15-5 3 5M5 20h14M7 3h10a3 3 0 013 3v8a3 3 0 01-3 3H7a3 3 0 01-3-3V6a3 3 0 013-3M4 10h16M12 3v7m-4 3.5h.7m6.6 0h.7",
  docks:
    "M12 2v16m-8-7 8-3 8 3-2.2 6M6.2 17 4 11m3-1V5h10v5M2 19q2 3 5 0 2.5 3 5 0 2.5 3 5 0 3 3 5 0",

  roll: "M13 5l-7 7 7 7M20 5l-7 7 7 7",
  zoom: "M4 12a8 8 0 1 1 16 0a8 8 0 1 1-16 0M12 1v7m0 8v7M1 12h7m8 0h7 M12 12h.01",
  reload: "M20 10a8 8 0 1 0-1 6M20 4v6h-6 M10 16V9l2-2 2 2v7z",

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
const bossFX = createBossFX(S, svg);
for (const id of ["auto", "target", "duck", "fire", "pause"])
  $(id).innerHTML = svg(id) + (id === "pause" ? "" : id);
$("go").innerHTML = "Start battle " + svg("go");
$("sound").innerHTML = svg("mute");
$("left").innerHTML = $("right").innerHTML = svg("roll");
$("zoom").innerHTML = svg("zoom") + "Aim";
$("reload").insertAdjacentHTML("beforeend", svg("reload"));
function portraits() {
  R.setSize(180, 200, false);
  const booth = new T.Scene(),
    pc = new T.PerspectiveCamera(25, 0.9, 0.02, 8);
  const key = new T.DirectionalLight(0xffdda6, 3.2),
    rim = new T.DirectionalLight(0xffbc75, 4.2);
  key.position.set(3, 4, -3);
  rim.position.set(-3, 2, 2);
  booth.add(new T.HemisphereLight(0xe4f2ff, 0x887466, 1.8), key, rim);
  return roster.map((k, i) => {
    const rig = party[i],
      el = document.createElement("button");
    const tall = i === 7 || i === 11;
    pc.position.set(
      tall ? -0.7 : -0.62,
      tall ? 1.72 : 1.67,
      tall ? -1.68 : -1.38,
    );
    if (i >= 12) pc.position.set(-0.72, 1.76, -2.21);
    pc.lookAt(0, i >= 12 ? 1.71 : tall ? 1.68 : 1.59, 0);
    booth.add(rig.g);
    rig.p.set(0, 0, 0);
    rig.portrait = true;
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
    rig.portrait = false;
    booth.remove(rig.g);
    return el;
  });
}
const portraitsByKind = portraits(),
  comboPanel = comboHud(portraitsByKind, svg),
  cards = [];
function outfit(builds = loadouts(profile)) {
  for (const rig of party) S.remove(rig.g, rig.shadow);
  cards.length = 0;
  builds.forEach((v, i) => {
    const rig = (rigs[i] = party[v.kind]),
      card = portraitsByKind[v.kind];
    S.add(rig.g, rig.shadow);
    dress(rig, v);
    card.querySelector("b").textContent = i + 1;
    card.onclick = () => select(game.heroes[i]);
    cards.push(card);
  });
  $("team").replaceChildren(...cards);
}
outfit();
let returnMission = 0,
  returnPlayer;
let room,
  editingSquad = false;
const studio = () => (room ??= workbench(R));
const armoury = createArmoury(studio, profile, portraitsByKind, () => {
  armoury.hide();
  document.querySelector("main").hidden = false;
  $("marks").hidden = $("shade").hidden = false;
  reset(returnMission, returnPlayer);
  if (editingSquad === "home") {
    editingSquad = false;
    showHome(returnMission, { keep: true, view: "gear" });
  } else if (editingSquad) {
    const tab = editingSquad;
    editingSquad = false;
    openOps(
      tab,
      Number($("crew").querySelector("[aria-pressed=true]").dataset.hero),
    );
  } else showHome(returnMission);
});
function inspectKit(
  i = game.player?.kind ?? profile.team[0],
  slot = "weapon",
  item,
) {
  if (!["won", "lost", "ready"].includes(game.mode)) return;
  if (!available(profile, i)) i = profile.team[0];
  const end = game.mode !== "ready";
  returnMission =
    game.mode === "won" && game.recruit == null
      ? (nextSite(game.mission) ?? game.mission)
      : game.mission;
  returnPlayer = end ? undefined : game.player?.i;
  paused = true;
  clear();
  $("panel").hidden = true;
  $("marks").hidden = $("shade").hidden = true;
  document.querySelector("main").hidden = true;
  armoury.open(i, slot, item);
}
$("squad").innerHTML = svg("armoury") + "Armoury";
$("squad").onclick = () => inspectKit();
$("hard").onclick = () => {
  if (game.mode !== "ready" || paused) return;
  hard = !hard;
  reset(game.mission, game.player?.i);
};

function starsHTML(n) {
  return [1, 2, 3]
    .map(
      (i) =>
        '<i class="' + (i <= n ? "earned" : "") + '">' + svg("star") + "</i>",
    )
    .join("");
}
const ops = createOps({
  renderer: R,
  studio,
  cards: portraitsByKind,
  svg,
  starsHTML,
  profile,
  stars,
  finish({
    what,
    site,
    hard: difficulty,
    selected,
    live,
    tab,
    candidate,
    fromDesk,
  }) {
    document.querySelector("main").hidden = false;
    $("marks").hidden = $("shade").hidden = false;
    if (live) {
      resume();
      return;
    }
    if (fromDesk) {
      document.querySelector("main").hidden = true;
      $("marks").hidden = $("shade").hidden = true;
      home.returnFromDetails({ site, difficulty, what, fromDesk, candidate });
      return;
    }
    hard = difficulty;
    if (what === "trial") return launchTrial(candidate);
    reset(site, what === "campaign" ? undefined : game.player?.i);
    if (what === "campaign") return start();
    if (what === "gear") {
      editingSquad = tab;
      inspectKit(selected);
    }
  },
});
// One home for planning. Enter combat only after rebuilding the battle from
// the committed plan, with a stable fighter ID even after a lane change.
const home = createSquadHome({
  studio,
  profile,
  stars,
  portraits: portraitsByKind,
  onPlay(site, difficulty, leader) {
    hard = difficulty;
    const pilot = profile.team.indexOf(leader);
    reset(site, pilot < 0 ? undefined : pilot);
    start();
  },
  onTrial(kind, difficulty) {
    hard = difficulty;
    launchTrial(kind);
  },
  onInspect(kind, slot, site, difficulty) {
    hard = difficulty;
    reset(site);
    editingSquad = "home";
    inspectKit(kind, slot);
  },
  onLegacy(key, site, difficulty, origin) {
    ops.open(key, site, difficulty, profile.team[0], null, origin);
  },
  onHelp(site, difficulty) {
    hard = difficulty;
    reset(site);
    panel();
  },
  onSound: () => $("sound").click(),
  isMuted: () => muted,
});
function showHome(site = game.mission, options = {}) {
  paused = true;
  clear();
  pack = null;
  $("drop").hidden = $("panel").hidden = true;
  document.querySelector("main").hidden = true;
  $("marks").hidden = $("shade").hidden = true;
  home.open(site, hard, options);
}
function openOps(
  tab,
  i = game.player?.kind ?? (tab === "roster" ? 3 : profile.team[0]),
) {
  const live = game.mode === "play";
  if (!live && game.mode !== "ready") return;
  if (live && tab !== "intel") return;
  paused = true;
  clear();
  document.querySelector("main").hidden = true;
  $("marks").hidden = $("shade").hidden = $("panel").hidden = true;
  ops.open(tab, game.mission, hard, i, live ? game : null);
}
for (const [id, name] of Object.entries({
  regions: "Regions",
  recruits: "Recruits",
  roster: "Roster",
  orders: "Squad",
  intel: "Intel",
})) {
  const b = $(id + "Btn");
  b.innerHTML = svg(id) + "<span>" + name + "</span>";
  b.onclick = () => openOps(id);
}
$("recon").onclick = () => openOps("intel");
function campaignHeader() {
  const ready = game.mode === "ready";
  $("missions").hidden = $("hard").hidden = $("squad").hidden = !ready;
  $("auto").hidden = ready;
  $("hard").setAttribute("aria-pressed", String(hard));
  $("hard").innerHTML = svg("difficulty") + (hard ? "Hard" : "Normal");
  const scores = hard ? profile.hardStars : stars;
  $("wave").hidden = ready || !$("bossHud").hidden;
  $("kicker").textContent = ready
    ? (hard ? "Hard" : "Campaign") +
      "   ·   " +
      scores.reduce((a, b) => a + b, 0) +
      " / " +
      missions.length * 3 +
      " stars"
    : (hard ? "Hard · " : "") + regions[regionOf(game.mission)].faction;
  const trial = forKind(game.recruit);
  $("location").textContent = trial?.title ?? missions[game.mission].name;
  $("wavesTotal").textContent = "0" + game.waves;
  $("bars").lastElementChild.hidden = !!trial;
  if (trial)
    $("kicker").textContent =
      (hard ? "Hard · " : "") +
      (isBossTrial(trial) ? "Boss trial · " : "Recruit ") +
      roster[game.recruit].name;
  $("recruitsBtn").classList.toggle(
    "offered",
    contracts.some(
      (c) => canPlay(c, profile, stars) && !available(profile, c.kind),
    ),
  );
  if (!ready) return;
  const zone = regions[regionOf(game.mission)];
  $("regionsBtn").title =
    zone.name + " · " + regionStatus(zone, scores).total + " / 6 stars (M)";
  cards.forEach((el, i) => (el.style.order = game.heroes[i].lane));
}
const supplyButtons = supplies.map(({ name, detail, icon }, i) => {
  const button = document.createElement("button");
  button.innerHTML =
    svg(icon) +
    "<b>" +
    name +
    "</b><span>" +
    detail +
    "</span><kbd>" +
    (i + 1) +
    "</kbd>";
  button.onclick = () => chooseSupply(i);
  $("packs").append(button);
  return button;
});
function showSupplies() {
  clear(true);
  zoom = false;
  pack = offer(game);
  $("drop").hidden = false;
  document.querySelector("main").inert = true;
  $("cleared").textContent =
    (forKind(game.recruit)?.title ?? missions[game.mission].name) +
    "  /  Wave 0" +
    game.wave +
    " clear";
  const upcoming =
    game.wave === 2 && game.recruit == null && bossAt(game.mission);
  const scout = $("bossPreview");
  scout.hidden = !upcoming;
  if (upcoming) {
    const region = regions[regionOf(game.mission)];
    scout.style.setProperty("--faction", region.color);
    scout.innerHTML =
      svg(region.emblem) +
      "<div><b>Next up · " +
      upcoming +
      "</b><span>" +
      missions[game.mission].tip +
      "</span></div>";
  }
  supplyButtons.forEach((b, i) =>
    b.classList.toggle("suggested", i === pack.auto),
  );
  showTimer();
}
function showTimer() {
  $("countdown").firstChild.style.transform =
    "scaleX(" + pack.left / decisionTime + ")";
  const left = Math.ceil(pack.left);
  if (pack.label !== left) {
    $("timer").textContent =
      "Auto picks " + supplies[pack.auto].name + " in " + left + "s";
    pack.label = left;
  }
}
function chooseSupply(i) {
  if (paused || !equip(game, pack, i)) return;
  pack = null;
  clear(true);
  $("drop").hidden = true;
  document.querySelector("main").inert = false;
  say(supplies[i].name + "  ·  " + supplies[i].detail, 1.45);
}
function changeView() {
  closeView = !closeView;
  $("view").textContent =
    "Camera · " + (closeView ? "Shoulder" : "Squad") + "  (V)";
  if (!paused) say(closeView ? "Shoulder camera" : "Squad camera", 1);
}
$("view").onclick = changeView;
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
  if (home.active) home.fit();
  if (armoury.active) armoury.fit();
  ops.fit();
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
  let { x, y, z, tx, ty, tz, fov } = squadFrame(game, w, h, reduced);
  if (p && closeView) {
    let distance;
    fov = narrow
      ? 58
      : Math.max(
          39,
          (Math.atan(6.88 / (4 + p.z + 8.45) / aspect) * 360) / Math.PI,
        );
    const span = Math.tan((fov * Math.PI) / 360) * aspect;
    const roll = p.roll && !reduced ? Math.sin(Math.PI * p.roll.phase) : 0;
    distance = Math.max(4, 6.88 / span - p.z - 8.45) + 1.95 * roll;
    z = p.z + distance;
    x = p.x;
    for (let j = 0; j < 5; j++)
      x = p.x + distance * (x / (z + 8.45) + Math.min(0.21, 0.33 * span));
    x = clamp(x, -5.7, 5.7);
    tz = -8.45;
    tx = 0;
    const crouch = reduced ? 0 : p.duck;
    y = 2.58 + 0.145 * (distance - 4) - 0.56 * crouch;
    ty = 0.45 - 0.85 * crouch - 2.12 * roll;
    if (reduced) {
      y -= 0.24;
      ty -= 0.88;
    }
  }
  if (p && zoom && game.mode === "play" && game.lock?.hp && !p.roll) {
    const target = game.lock;
    x = clamp(p.x + 0.46, -5.68, 5.68);
    y = 1.84;
    z = p.z - 0.15;
    tx = target.x;
    ty = 1.2;
    tz = target.z;
    const mag = p.kind === 2 ? 2.95 : 4.18;
    fov =
      (Math.atan(
        (mag * Math.max(1, 0.85 / aspect)) / (2 * Math.hypot(tz - z, tx - x)),
      ) *
        360) /
      Math.PI;
  }
  const a = cut || reduced ? 1 : 1 - Math.exp(-dt * 14);
  cam.position.lerp(V(x, y, z), a);
  look.lerp(V(tx, ty, tz), a);
  cam.fov += (fov - cam.fov) * a;
  cam.lookAt(look);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
}
$("sound").onclick = () => {
  muted = !muted;
  comboFX.sound(!muted, fx.sound(!muted));
  mercFX.sound(!muted);
  recruitFX.sound(!muted);
  $("sound").innerHTML = svg(muted ? "mute" : "sound");
  $("sound").setAttribute("aria-pressed", String(!muted));
};
function say(text, duration = 1.45) {
  notice = text;
  until = game.time + duration;
}
function event(type, v, n) {
  if (type === "combo" || type === "comboHit") {
    choreography.event(type, v, game.time);
    comboFX.event(type, v, n, game.time);
    if (type === "combo") comboPanel.cast(game, v);
    return;
  }
  if (type === "ability") startAbility(v, game.time, game.abilities.at(-1));
  if (type === "impact") {
    const rig = rigs[v.target.i];
    rig.hitSide =
      Math.sign(v.x - v.target.x) || Math.sign(v.source?.x - v.target.x) || 1;
    rig.hitScale = v.head ? 1.35 : Math.min(1.26, 0.72 + n / 80);
  }
  mercFX.event(type, v, n, game.time);
  if (type === "ability" && v.leap && v === game.player) {
    zoom = false;
    aimCursor = null;
    fireQueue = 0;
  }
  if (type === "tagHit") say("Mark hit  ·  +" + (n ?? 25) + "% damage", 0.9);
  if (type === "refund") say("Deadeye  ·  +1 round", 0.9);
  if (type === "rage") say("Warden · Five-round bursts", 2.1);
  if (type === "enemyHeal") type = "heal";
  if (type === "switch") {
    clear();
    zoom = false;
    confirmation = headTime = 0;
    fx.event(type, v, n);
    return;
  }
  if (type === "shot") {
    const a = v.source;
    if (a === game.player) fireQueue = 0;
    position(a, 0);
    v.origin = rigs[a.i].muzzle.getWorldPosition(V());
  }
  if (
    type === "tempest" ||
    type === "hack" ||
    type === "signatureHit" ||
    (v?.source?.kind >= 12 && v?.times)
  ) {
    position(v.source, 0);
    v.origin = rigs[v.source.i].muzzle.getWorldPosition(V());
  }
  recruitFX.event(type, v, n, game.time);
  if (type !== "warning" || v.mark.target === game.player) fx.event(type, v, n);
  if (type === "impact" && v.manual && v.source === game.player) {
    confirmation = 0.17;
    if (v.head) headTime = 0.64;
  }
  if (type === "ability") {
    // Keep flight paths and the first spell impacts clear of labels.
    say(
      v.kit.name + " · " + v.kit.ability,
      !reduced && [6, 7, 8, 10].includes(v.kind)
        ? 0.29
        : v.kind === 4 && !reduced
          ? 0.48
          : 1.45,
    );
  }
  if (type === "breakCover") say("Cover destroyed", 1.1);
  if (type === "roll" && v === game.player) {
    zoom = false;
    aimCursor = null;
    trigger = null;
    delete hold.scene;
  }
  if (type === "fall" && v.i < 3) say(v.kit.name + " down");
  if (type === "fall" && isBoss(v)) say(v.role + " down");
  if (type === "wave" && !game.foes.some(isBoss))
    say("Wave 0" + v + "   /   0" + game.waves);
  bossFX.event(type, v, game, n);

  if (["impact", "block", "dodge", "heal"].includes(type)) {
    const p = type === "heal" ? v : v.target;
    const point =
      type === "heal"
        ? V(p.x, 1.75, p.z)
        : type === "block"
          ? V(v.x, 0.99, n.z - 0.18)
          : V(v.x, v.y, v.z);

    // Stack rapid confirmed hits into one legible total per target.
    const last = bursts.find(
      (b) => b.type === type && b.id === p.i && b.age < 0.24,
    );
    if (last && type === "impact") {
      last.value = v.head && v.manual ? n : last.value + n;
      last.age = 0;
      last.point = point;
    } else bursts.push({ type, age: 0, point, id: p.i, value: n });
    if (bursts.length > 28) bursts.shift();
  }
}
function select(h) {
  if (!paused) {
    game.select(game.mode === "ready" && game.player === h ? null : h);
    ui();
  }
}
function clear(keepSpace = false) {
  mx = mz = fireQueue = 0;
  stick = null;
  swipe = null;
  trigger = null;
  aimCursor = null;
  hold = {};
  keys = keepSpace && keys[" "] ? { " ": true } : {};
  $("joy").firstChild.style.transform = "";
}
function ui() {
  comboPanel.update(game);
  const { mode, player: p, wave } = game,
    manual = !!p && mode !== "ready";
  if (ui.mode !== mode || ui.mission !== game.mission) {
    campaignHeader();
    ui.mode = mode;
    ui.mission = game.mission;
  }
  const piercing =
    p &&
    (game.foes.some(
      (f) =>
        f.mark?.pierceCover &&
        f.mark.target === p &&
        intercept(f.mark) === "hit",
    ) ||
      game.shots.some(
        (s) => s.pierceCover && s.target === p && intercept(s) === "hit",
      ));
  const signature = [
    piercing,
    game.mission,
    mode,
    p?.i,
    zoom,
    p?.ammo,
    Math.ceil((p?.reload || 0) * 20),
    p?.roll?.index,
    p?.rollCD > 0,
    p?.x && Math.round(p.x * 20),
    p?.z && Math.round(p.z * 20),
    game.walls.map((w) => w.hp),
    wave,
    p?.duck >= 0.78,
    p && !!behind(p),
    game.shield > 0,
    ...game.heroes.flatMap((h) => [
      h.leap ? (h.leap.phase < 0.5 ? 1 : 2) : 0,
      h.hp,
      danger(game, h),
      Math.ceil(h.skill),
      Math.ceil(h.rampage || 0),
      h.reload > 0,
      !!h.roll,
    ]),
  ].join("/");
  if (ui.previous === signature) return;
  ui.previous = signature;
  $("movement").hidden = $("manual").hidden = $("gear").hidden = !manual;
  document.body.classList.toggle("precision", manual);
  $("zoom").classList.toggle("active", zoom);
  $("zoom").setAttribute("aria-pressed", String(zoom));
  $("go").hidden = mode !== "ready";
  $("auto").classList.toggle("active", !p);
  $("auto").setAttribute("aria-pressed", String(!p));
  $("hint").textContent =
    mode === "ready"
      ? p
        ? p.kit.name + " selected · Start in control"
        : hard
          ? "Hard  ·  +50% XP  ·  Stronger enemies"
          : missions[game.mission].level +
            "  ·  " +
            (game.mission
              ? missions[game.mission].tip
              : "Pick a survivor or start on Auto")
      : !p
        ? "Tap a portrait to take control"
        : p.rampage > 0
          ? "Rampage · " + Math.ceil(p.rampage) + "s"
          : p.leap
            ? p.leap.phase < 0.5
              ? "Leaping · Dodging shots"
              : "Returning to cover"
            : p.roll
              ? "Changing cover"
              : piercing
                ? "Harpoon · Move sideways"
                : p.reload
                  ? "Reloading · Switch or take cover"
                  : p.duck >= 0.78 && behind(p)
                    ? "In cover · Release to fire"
                    : danger(game, p)
                      ? behind(p)
                        ? "Incoming · Hold Duck or dodge"
                        : "Incoming · Move sideways"
                      : Math.abs(p.x) > 4.65 && p.z < 3.12
                        ? "Flanking · +25% damage"
                        : zoom
                          ? "Drag to aim · Fire for a burst"
                          : "Hold Fire · Drag to aim";
  $("count").textContent = "0" + wave;
  Array.from($("bars").children).forEach((bar, i) =>
    bar.classList.toggle("on", i < wave),
  );
  cards.forEach((el, i) => {
    const a = game.heroes[i],
      member = profile.members[ids[a.kind]];
    const lobby = mode === "ready";
    const xp = progress(member);
    el.querySelector("small").classList.toggle("grade", lobby);
    el.disabled = !a.hp;
    el.classList.toggle("active", a === p);
    el.classList.toggle("threat", danger(game, a));
    el.setAttribute("aria-pressed", String(a === p));
    const bar = el.querySelector("i");
    bar.classList.toggle("levelBar", lobby);
    bar.style.transform = "scaleX(" + (lobby ? xp.fill : a.hp / a.max) + ")";
    bar.style.backgroundColor =
      game.shield > 0 ? "#89cdff" : a.hp < a.max * 0.35 ? "#ff7961" : "";
    el.classList.toggle("load", !!a.reload);
    el.querySelector("small").textContent = a.hp
      ? mode === "ready"
        ? "Lv " + xp.level + " · " + a.kit.role
        : a.leap
          ? "Leaping"
          : a.roll
            ? "Rolling"
            : a.reload
              ? "Reload"
              : a === p
                ? "You"
                : a.kit.ability +
                  (a.skill ? " " + Math.ceil(a.skill) + "s" : "")
      : "Down";
    el.setAttribute(
      "aria-label",
      a.kit.name + ", " + a.hp + " of " + a.max + " health",
    );
  });
  if (manual) {
    const k = p.kit,
      button = $("skill");
    const label = p.skill > 0 ? Math.ceil(p.skill) + "s" : k.ability;
    $("weapon").textContent = p.reload ? "Reloading" : k.weapon;
    $("rounds").textContent = p.reload
      ? p.reload.toFixed(1) + "s"
      : String(p.ammo).padStart(2, "0");
    $("capacity").textContent = p.reload ? "" : " / " + k.mag;
    $("reload").querySelector("i").style.width =
      (p.reload ? 1 - p.reload / k.load : p.ammo / k.mag) * 100 + "%";
    $("reload").classList.toggle("loading", !!p.reload);
    $("reload").disabled =
      !!p.leap || !!p.reload || p.ammo === k.mag || mode !== "play";
    $("left").disabled =
      !!p.leap || !!p.rollCD || !game.destination(p, -1) || mode !== "play";
    $("right").disabled =
      !!p.leap || !!p.rollCD || !game.destination(p, 1) || mode !== "play";
    $("zoom").disabled = !!p.leap || !!p.roll || mode !== "play";
    if (button.dataset.label !== label + k.ability) {
      button.innerHTML = svg(k.ability) + label;
      button.dataset.label = label + k.ability;
    }
    button.disabled =
      (p.kind === 5 && !!p.roll) || p.skill > 0 || mode !== "play";
    $("duck").disabled = !!p.leap || !behind(p);
    $("fire").disabled = !!p.leap;
    $("duck").classList.toggle("active", p.duck >= 0.78);
  }
}
function start() {
  if (paused || game.mode !== "ready") return;
  game.start();
  clear();
  ui();
}
function results() {
  const report = award(profile, game);
  const { members, loot } = report;
  $("xpRows").replaceChildren();
  members.forEach((m, i) => {
    const b = document.createElement("button");
    const upgraded = m.level > m.before;
    const label = upgraded
      ? "Unlocked · " +
        Array.from({ length: m.level - m.before }, (_, j) =>
          nextReward(m.before + 1 + j),
        ).join(" + ")
      : m.need
        ? m.xp + " / " + m.need + " XP" + (m.specialty ? " · Role bonus" : "")
        : "Mastery complete";
    b.innerHTML =
      '<img alt="" src="' +
      cards[i].querySelector("img").src +
      '"><span><b>+' +
      m.gained +
      " XP</b>" +
      roster[m.kind].name +
      " · Lv " +
      m.level +
      '<i><i style="width:' +
      m.fill * 100 +
      '%"></i></i><small>' +
      label +
      "</small></span>" +
      svg("go");
    b.onclick = () =>
      inspectKit(
        m.kind,
        upgraded
          ? [
              "",
              "weapon",
              "mod",
              "gear",
              "armour",
              "perk",
              "path",
              "finish",
              "path",
              "finish",
              "path",
            ][m.level]
          : "weapon",
      );
    if (!available(profile, m.kind)) {
      b.disabled = true;
      b.querySelector("small").textContent = "Win the trial to recruit";
    }
    $("xpRows").append(b);
  });
  $("salvage").textContent = [
    loot
      ? "Rare finish  ·  " +
        roster[loot.i].name +
        "  /  " +
        finishes[loot.index]
      : "",
    !profile.stored ? "Storage unavailable · Progress lasts this session" : "",
  ]
    .filter(Boolean)
    .join(" · ");
  if (loot) {
    const inspect = document.createElement("button");
    inspect.textContent = $("salvage").textContent + " ›";
    inspect.onclick = () => inspectKit(loot.i, "finish", loot.index);
    $("salvage").replaceChildren(inspect);
  }
  return report;
}
function panel(end = false) {
  paused = true;
  clear();
  const won = game.mode === "won";
  $("panel").hidden = false;
  $("panel").classList.toggle("debrief", end);
  // Put the pause actions above the scrollable field guide, even in landscape.
  const actions = document.querySelector("#panel nav");
  actions.parentElement.insertBefore(actions, end ? null : $("guide"));
  $("rewards").hidden = !end;
  $("equipReward").hidden = game.mode === "ready";
  $("equipReward").textContent = "Squad";
  $("restart").hidden = game.mode === "ready";
  $("resume").textContent =
    game.mode === "ready" ? "Back to squad" : "Continue";
  $("drop").inert = true;
  $("guide").hidden = end;
  $("recon").hidden = end || game.mode !== "play";
  $("resume").hidden = end;
  document.querySelector("main").inert = true;
  const m = missions[game.mission],
    trial = forKind(game.recruit),
    boss = trial ? null : bossAt(game.mission);
  $("chapter").textContent =
    (game.hard ? "Hard  /  " : "The Quiet Years  /  ") + m.name;
  $("title").textContent = end
    ? won
      ? boss
        ? boss + " down"
        : "Mission clear"
      : "Squad down"
    : "Field guide";
  const zone = regions[regionOf(game.mission)];
  $("tactics").textContent =
    zone.faction +
    "  /  " +
    (boss ? "Boss · " + boss : zone.specialist) +
    " — " +
    m.tip;
  $("result").hidden = $("medals").hidden = !end;
  $("options").hidden = $("view").hidden = end;
  const next = won && !trial && nextSite(game.mission) != null;
  $("offer").hidden = true;
  $("nextMission").hidden = !next;
  if (end) {
    const st = game.stats,
      alive = living(game.heroes).length;
    if (won && !game.hard && !trial) save(stars, game);
    const report = results();
    if (won && !trial) {
      const open = trialsAt(game.mission).filter(
        (c) => !available(profile, c.kind) && canPlay(c, profile, stars),
      );
      const invites = $("offer");
      invites.replaceChildren();
      invites.hidden = !open.length;
      invites.style.setProperty("--faction", zone.color);
      for (const c of open) {
        const button = document.createElement("button");
        button.className = "invite" + (isBossTrial(c) ? " bossInvite" : "");
        button.dataset.kind = c.kind;
        button.innerHTML = inviteHTML(
          c,
          portraitsByKind,
          svg,
          isBossTrial(c) ? "Boss trial ready" : "Trial ready",
          open.length > 1,
        );
        button.onclick = () => showHome(game.mission, { trial: c.kind });
        invites.append(button);
      }
    }
    if (won) {
      const region = regions[regionOf(game.mission)];
      const status = regionStatus(region, hard ? profile.hardStars : stars);
      $("chapter").textContent =
        (hard ? "Hard · " : "") +
        region.name +
        "  /  " +
        status.title +
        " · " +
        status.total +
        "/6 stars";
      if (report.crest) {
        $("chapter").innerHTML =
          svg(region.emblem) +
          (hard ? "Hard · " : "") +
          region.faction +
          " crest earned";
      }
    }
    $("medals").innerHTML = starsHTML(score(game));
    $("result").textContent =
      game.kills +
      " foes stopped   ·   " +
      Math.round(game.time) +
      "s   ·   " +
      alive +
      "/3 alive\n" +
      st.blocks +
      " blocked   ·   " +
      st.dodges +
      " dodged" +
      (st.combos
        ? "   ·   " + st.combos + (st.combos === 1 ? " combo" : " combos")
        : "") +
      (st.shots
        ? "\nYour shots   " +
          st.hits +
          " / " +
          st.shots +
          "   ·   " +
          st.heads +
          (st.heads === 1 ? " headshot" : " headshots")
        : "") +
      "\n" +
      (won
        ? score(game) === 3
          ? "Perfect run. All three stars earned."
          : "Three stars · Win with all three alive and land 3 headshots."
        : m.tip);
    if (trial) {
      const name = roster[trial.kind].name;
      $("title").textContent = won
        ? report.recruited
          ? name + " recruited"
          : "Trial clear"
        : "Trial failed";
      $("medals").hidden = true;
      $("result").textContent =
        (won
          ? report.recruited
            ? name + " is in reserve. Preview them in your squad."
            : "Trial complete. Your saved squad is ready."
          : "Try again to win both waves.") +
        "\n" +
        game.kills +
        " raiders stopped · " +
        Math.round(game.time) +
        "s · " +
        alive +
        "/3 alive";
    }
    if (next)
      $("nextMission").innerHTML =
        "Next · " + missions[nextSite(game.mission)].short + svg("go");
  }
  if (trial) {
    $("chapter").textContent =
      trial.title + "  /  " + m.short + (hard ? " · Hard" : "");
    $("tactics").textContent = trial.move;
    $("nextMission").hidden = false;
    $("nextMission").innerHTML =
      (end
        ? won
          ? "Deploy " + roster[trial.kind].name
          : "Trials"
        : "Trials") +
      " " +
      svg("go");
  }
  $("restart").textContent = end
    ? next || (trial && won)
      ? "Replay"
      : "Play again"
    : "Restart";
  $("restart").classList.toggle("primary", end && !next && !(trial && won));
  $("nextMission").classList.toggle("primary", !trial || won);
  $("equipReward").onclick = () => showHome(game.mission);
  $("panel").scrollTop = 0;
}
function resume() {
  paused = false;
  $("panel").hidden = true;
  $("drop").inert = false;
  document.querySelector("main").inert = !!pack;
  last = performance.now();
  acc = 0;
}
$("pause").onclick = $("help").onclick = () => panel();
$("restart").onclick = () => {
  if (game.recruit != null) return launchTrial(game.recruit);
  reset(game.mission);
  start();
};
$("nextMission").onclick = () => {
  const kind = game.recruit;
  if (kind == null) return showHome(nextSite(game.mission));
  showHome(
    game.mission,
    game.mode === "won" ? { focus: kind } : { trial: kind },
  );
};
function launchTrial(kind) {
  const c = forKind(kind);
  if (!canPlay(c, profile, stars)) return;
  const builds = trialLoadouts(profile, kind);
  reset(
    c.site,
    builds.findIndex((b) => b.kind === kind),
    kind,
    builds,
  );
  start();
  say(roster[kind].name + " · " + roster[kind].ability + " ready", 1.8);
}
function reset(index, selected, recruit = null, builds = loadouts(profile)) {
  home.hide();
  document.querySelector("main").hidden = false;
  $("shade").hidden = $("marks").hidden = false;
  locationScene(index);
  game = new Battle(event, index, builds, hard, recruit, profile.comboId);
  outfit(builds);
  if (selected != null) game.select(game.heroes[selected]);
  pack = null;
  $("drop").hidden = true;
  ui.mode = null;
  ui.previous = null;
  bossFX.reset();
  fx.reset();
  mercFX.reset();
  recruitFX.reset();
  comboFX.reset();
  choreography.reset();
  sweep.reset();
  zoom = false;
  confirmation = headTime = 0;
  bursts = [];
  anim = until = 0;
  rigs.forEach((r) => {
    r.phase = 0;
    r.previousX = r.previousZ = r.stepX = r.stepZ = undefined;
  });
  clear();
  camera(0, true);
  ui();
  resume();
}
$("resume").onclick = () =>
  game.mode === "ready" ? showHome(game.mission, { keep: true }) : resume();
$("go").onclick = start;
function comboAction() {
  if (paused || pack) return;
  if (game.mode === "ready") return openOps("combos");
  if (game.useCombo()) ui();
}
$("combo").onclick = comboAction;
$("auto").onclick = () => select(null);
$("skill").onclick = () => {
  game.use(game.player);
  ui();
};
$("target").onclick = () => game.cycle();
function toggleZoom() {
  if (
    game.mode !== "play" ||
    !game.player ||
    game.player.roll ||
    game.player.leap ||
    paused
  )
    return;
  zoom = !zoom;
  aimCursor = null;
  ui();
}
function moveCover(dir) {
  if (paused || !game.player) return;
  if (game.shift(game.player, dir)) ui();
}
$("zoom").onclick = toggleZoom;
$("reload").onclick = () => game.reload(game.player);
$("left").onclick = () => moveCover(-1);
$("right").onclick = () => moveCover(1);
const joy = $("joy");
joy.onpointerdown = (e) => {
  if (stick !== null) return;
  stick = e.pointerId;
  swipe = { x: e.clientX, y: e.clientY, started: e.timeStamp };
  joy.setPointerCapture(stick);
  joy.onpointermove(e);
};
joy.onpointermove = (e) => {
  if (stick !== e.pointerId) return;
  if (
    swipe &&
    e.timeStamp - swipe.started < 290 &&
    Math.abs(e.clientX - swipe.x) > 53 &&
    Math.abs(e.clientY - swipe.y) < 44
  ) {
    moveCover(Math.sign(e.clientX - swipe.x));
    swipe = null;
    mx = mz = 0;
  }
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
// Map the cursor through the same camera used to render the sight.
// While assisted fire follows the selected torso, free fire can miss.
function aimPoint() {
  if (!aimCursor) return null;
  const ray = V((2 * aimCursor.x) / w - 1, 1 - (2 * aimCursor.y) / h, 0.5)
    .unproject(cam)
    .sub(cam.position)
    .normalize();
  const p = ray
    .multiplyScalar((-8.45 - cam.position.z) / Math.min(-0.01, ray.z))
    .add(cam.position);
  return { x: clamp(p.x, -8.9, 8.9), y: clamp(p.y, 0.26, 4.6) };
}
for (const id of ["fire", "duck"]) {
  $(id).onpointerdown = (e) => {
    hold[id] = e.pointerId;
    if (id === "fire") {
      fireQueue = 0.35;
      trigger = { x: e.clientX, y: e.clientY };
    }
    $(id).setPointerCapture(e.pointerId);
  };
  $(id).onlostpointercapture = (e) => {
    if (hold[id] !== e.pointerId) return;
    delete hold[id];
    if (id === "fire") {
      trigger = null;
      aimCursor = null;
    }
  };
}
$("fire").onpointermove = (e) => {
  const t = game.lock;
  if (!trigger || hold.fire !== e.pointerId || !t) return;
  const dx = e.clientX - trigger.x,
    dy = e.clientY - trigger.y;
  if (!aimCursor && Math.hypot(dx, dy) < 4) return;
  const [x, y] = project(t.x, center(t), t.z);
  aimCursor = { x: x + dx, y: y + dy };
};
C.oncontextmenu = (e) => e.preventDefault();
C.onpointerdown = (e) => {
  if (!game.player || paused) return;
  if (e.button === 2) {
    toggleZoom();
    return;
  }
  if (hold.scene != null) return;
  let best = Math.max(32, Math.min(75, w / 7)),
    choice;
  for (const f of living(game.foes)) {
    const [x, y] = project(f.x, 1.45 * height(f), f.z);
    const d = Math.hypot(x - e.clientX, y - e.clientY);
    if (d < best) {
      choice = f;
      best = d;
    }
  }
  if (choice) game.target(choice);
  if (game.mode !== "play") return;
  // Buffer brief desktop clicks through the short raise-to-fire animation.
  // A quick touch still selects without spending a round.
  if (e.pointerType === "mouse") fireQueue = 0.3;
  hold.scene = e.pointerId;
  aimCursor = { x: e.clientX, y: e.clientY };
  C.setPointerCapture(e.pointerId);
};
C.onpointermove = (e) => {
  if (hold.scene === e.pointerId) aimCursor = { x: e.clientX, y: e.clientY };
};
C.onlostpointercapture = (e) => {
  if (hold.scene === e.pointerId) {
    delete hold.scene;
    if (!fireQueue) aimCursor = null;
  }
};
window.onkeydown = (e) => {
  const k = e.key.toLowerCase();
  if (home.active) return home.key(e);
  if (armoury.active) {
    if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) armoury.key(k);
    return;
  }
  if (ops.active) {
    if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) ops.key(k);
    return;
  }
  if (
    !e.repeat &&
    !e.metaKey &&
    !e.ctrlKey &&
    !e.altKey &&
    ["m", "i", "g", "t", "u"].includes(k)
  ) {
    if (
      (!paused && game.mode === "ready") ||
      (k === "i" && game.mode === "play")
    )
      openOps(
        { m: "regions", i: "intel", g: "orders", t: "roster", u: "recruits" }[
          k
        ],
      );
    return;
  }
  if (
    k === "b" &&
    !paused &&
    game.mode === "ready" &&
    !e.repeat &&
    !e.ctrlKey &&
    !e.metaKey
  )
    return inspectKit();
  if (k === " " && !paused) e.preventDefault();
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  if (k === "escape" || k === "p") {
    if (!paused) panel();
    else if (!$("resume").hidden) $("resume").click();
    return;
  }
  if (paused) return;
  if (pack) {
    if (/^[123]$/.test(k)) chooseSupply(+k - 1);
    return;
  }
  if (game.mode === "ready" && (k === "arrowleft" || k === "arrowright")) {
    e.preventDefault();
    return reset(
      route[
        (route.indexOf(game.mission) +
          (k === "arrowleft" ? route.length - 1 : 1)) %
          route.length
      ],
      game.player?.i,
    );
  }
  if (k === "x") return comboAction();
  if (k === " " && game.mode === "ready") return start();
  if (/^[123]$/.test(k)) select(game.heroes[+k - 1]);
  if (k === "0") select(null);
  if (k === "v" && !pack) changeView();
  if (k === " " && game.player) fireQueue = 0.22;
  keys[k] = true;
  if (game.player) {
    if (k === "q") game.cycle();
    if (k === "r") game.reload(game.player);
    if (k === "f") toggleZoom();
    if (k === "arrowleft" || k === "arrowright") {
      e.preventDefault();
      moveCover(k === "arrowleft" ? -1 : 1);
    }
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
    f = a === game.player && !a.roll && aimCursor ? aimPoint() : a.focus,
    foe = a.i >= 3;
  const drop = clamp(a.down * 2.65, 0, 1);
  const cue = foe ? null : choreography.sample(a, game.time);
  const mix = cue?.mix || 0;
  r.down = a.down;
  r.mark = a.mark;
  r.weaponKick = a.kit?.kick;
  r.interval = a.kit?.interval;
  r.slash = null;
  r.comboTip = null;
  r.castWeight = mix;
  r.reloadPhase = a.reload ? 1 - a.reload / a.kit.load : null;
  r.rollPhase = a.roll?.phase ?? null;
  r.rollDir = a.roll?.dir ?? 1;
  r.reduced = reduced;
  r.pitch = a.pitch;
  r.lean = a.lean;
  r.role = a.role;
  if (foe) r.faction = regionOf(game.mission);
  r.shieldRaised = shieldRaised(a);
  r.enraged = foe ? a.enraged : a.kind >= 12 && a.skill > a.kit.cooldown - 1.86;
  r.aid = a.aid;
  r.hit = a.hit;
  r.recoil = a.recoil * (1 - mix);
  r.p.set(a.x, 0, a.z);
  const yaw = a.leap
    ? Math.atan2(a.x - a.leap.x, a.z - a.leap.z)
    : a.roll
      ? 0
      : f
        ? Math.atan2(a.x - f.x, a.z - f.z)
        : foe
          ? Math.PI
          : 0;
  const facing = cue?.target
    ? Math.atan2(a.x - cue.target.x, a.z - cue.target.z)
    : yaw;
  r.g.rotation.set(
    -drop * 1.42,
    yaw + (facing - yaw) * mix,
    drop * 0.28,
    "YXZ",
  );
  const size = height(a);
  r.g.scale.setScalar(size);
  r.g.visible = r.shadow.visible = drop < 1;
  r.shadow.position.set(a.x, 0.028, a.z);
  if (!r.g.visible) return;
  // Let the cast interrupt a visual reload or peek. The underlying timers,
  // cover state, collision shape, manual input and ammunition keep advancing.
  const duck = a.duck * (1 - mix);
  pose(r, anim, dt, a.speed, duck, a.aim + mix * (1 - a.aim));
  if (a.leap) {
    leapPoint(r.p, a);
    r.shadow.position.set(r.p.x, 0.028, r.p.z);
    leapPose(r, a.leap.phase);
    r.slash = a.leap.phase;
    if (r.sword.visible) r.comboTip = r.edge;
  } else if (cue) {
    comboPose(r, a.kind, cue, duck);
  } else if (!foe && a.hp && !a.roll && abilityPose(r, a, game.time, reduced)) {
    solveGrip(r);
    solveLegs(r, duck);
  }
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
  if (zoom && p && mode === "play") {
    const mask = ctx.createRadialGradient(
      w / 2,
      h / 2,
      0,
      w / 2,
      h / 2,
      Math.max(w, h) * 0.64,
    );
    mask.addColorStop(0, "#02091000");
    mask.addColorStop(0.39, "#02091000");
    mask.addColorStop(1, "#01080ace");
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, w, h);
    if (p.kind === 2) {
      // Optic graduations stay on the lens. The dynamic sight below shows barrel aim.
      const r = Math.min(w, h) * 0.455,
        x = w / 2,
        y = h * 0.47;
      ctx.fillStyle = "#020b148a";
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.arc(x, y, r, 0, 2 * Math.PI, true);
      ctx.fill("evenodd");
      ring(x, y, r, "#071116c4", 5);
      ring(x, y, r - 4, "#f5e5bd3d", 1);
      const ink = "#0b1621ac";
      for (const a of [-1, 1]) {
        line(x + a * r, y, x + a * r * 0.28, y, ink, 2);
        for (let i = 3; i <= 9; i++) {
          let t = x + (r * a * i) / 10,
            l = i % 5 === 0 ? 8 : 4;
          line(t, y - l, t, y + l, ink, 1.5);
        }
      }
    }
  }
  if (!reduced && !zoom) bossFX.impacts(ctx, game, project, glint, ring);
  // Sight line follows the locked point, including after the target moves away.
  const warned = new Set();
  for (const f of living(game.foes).sort(warningOrder)) {
    if (f.aid?.target.hp && !zoom) {
      const t = f.aid.target;
      const [x, y] = project(f.x, 1.54, f.z),
        [u, v] = project(t.x, center(t), t.z);
      ctx.setLineDash([4, 5]);
      line(x, y, u, v, mint, 2.5);
      ctx.setLineDash([]);
      ring(x, y, radius, ink, 4);
      ring(x, y, radius, mint, 2, 1 - f.aid.left / f.aid.duration);
      glint(u, v, 14, mint);
    }
    const mark = f.mark;
    if (!mark || !mark.target.hp) continue;
    if (p && p !== mark.target) continue;
    if (zoom && p) {
      if (!warned.has(p)) {
        const safe = intercept(mark) !== "hit";
        label(
          safe ? "CLEAR" : mark.pierceCover ? "ROLL SIDEWAYS" : "!   INCOMING",
          w * 0.5,
          h * 0.665,
          safe ? mint : red,
          size + 1,
          true,
        );
      }
      warned.add(p);
      continue;
    }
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
    if (!safe && mark.pierceCover) label("ROLL", u, v, white, size, true);
    else if (!safe) label("!", u, v, white, size + 5);
    else label(check === "dodge" ? "CLEAR" : "COVER", u, v, mint, size, true);
  }
  for (const s of game.shots) {
    if ([7, 8, 10, 13, 14, 15, 16].includes(s.source.kind) || s.hacker)
      continue;
    if (zoom && p && s.source !== p) continue;
    const check = intercept(s);
    const pos = clamp(1 - s.left / 0.15, 0, 1),
      [x, y] = screen(s.origin),
      [u, v] =
        typeof check === "object"
          ? project(s.x, 0.99, check.z - 0.18)
          : screen(s);
    if (
      !Number.isFinite(x + y + u + v) ||
      Math.abs(x) > w * 4 ||
      Math.abs(y) > h * 4
    )
      continue;
    const color = s.move
      ? regions[regionOf(game.mission)].color
      : s.source.i >= 3
        ? red
        : gold;
    const a = Math.max(0, pos - 0.38),
      b = Math.min(1, pos + 0.15);
    const X = x + (u - x) * b,
      Y = y + (v - y) * b;
    ctx.globalAlpha = 0.48;
    line(x + (u - x) * a, y + (v - y) * a, X, Y, color, 4);
    ctx.globalAlpha = 1;
    line(x + (u - x) * a, y + (v - y) * a, X, Y, white, 1.4);
    if (!reduced && !low) glint(X, Y, s.move ? 13 : 7, color);
    if (s.move)
      drawSpecialRound(
        ctx,
        s.move,
        color,
        X,
        Y,
        Math.atan2(v - y, u - x),
        small,
      );
  }
  for (const f of living(game.foes)) {
    const boss = isBoss(f),
      tint = regions[regionOf(game.mission)].color;
    const [x, y] = project(f.x, 1.4, f.z),
      top = project(f.x, (boss ? 2.33 : 2.07) * height(f), f.z)[1] - 7;
    if (x < 0 || x > w || y < 0 || y > h) continue;
    const marked = f === lock,
      aim = f.mark && (!p || p === f.mark.target);
    const bar =
        boss || f.role === "Warden"
          ? clamp(w * 0.12, 41, 90)
          : clamp(w * 0.074, 34, 55),
      c = marked ? gold : boss ? tint : red;
    if (boss && top < (aspect < 1 ? 148 : h <= 480 ? 52 : 92)) continue;
    const left = clamp(x - bar / 2, 3, w - 3 - bar);
    ctx.fillStyle = ink;
    ctx.fillRect(left - 2, top - 2, bar + 4, 8);
    ctx.fillStyle = c;
    ctx.fillRect(left, top, (bar * f.hp) / f.max, 4);
    if (boss || f.role === "Warden") {
      // The central notch marks the second phase.
      ctx.fillStyle = ink;
      ctx.fillRect(left + bar / 2 - 1, top - 1, 2, 6);
    }
    // The boss HUD already displays name and move. Give small screens
    // room above tall silhouettes, especially in landscape.
    if (boss && top - size * 1.7 < (aspect < 1 ? 148 : h <= 480 ? 56 : 96))
      continue;
    if (
      f.hacked > 0 ||
      aim ||
      f.role !== "Raider" ||
      marked ||
      f.pinned ||
      f.tag > 0
    ) {
      label(
        f.hacked > 0
          ? "HACKED"
          : f.tag > 0
            ? "MARKED"
            : f.aid
              ? "HEALING"
              : f.pinned
                ? "PINNED"
                : (aim ? "!  " : "") +
                  (boss
                    ? (aim ? f.mark.move : f.role).toUpperCase()
                    : guarded(f, game.foes)
                      ? "GUARDED"
                      : f.enraged
                        ? w > 750
                          ? "WARDEN · FURY"
                          : "FURY"
                        : f.role === "Bulwark"
                          ? shieldRaised(f)
                            ? "SHIELDED"
                            : "EXPOSED"
                          : coordinating(f)
                            ? "SPOTTER"
                            : f.role === "Rifle"
                              ? "SNIPER"
                              : f.role.toUpperCase()),
        x,
        top - size,
        f.hacked > 0
          ? "#ff88e4"
          : f.tag > 0
            ? gold
            : shieldRaised(f)
              ? "#93dcff"
              : coordinating(f)
                ? "#ffcf4b"
                : boss
                  ? tint
                  : f.aid
                    ? mint
                    : aim || f.enraged
                      ? "#ff9076"
                      : marked
                        ? gold
                        : white,
        size,
        true,
      );
    }
  }
  if (p && lock?.hp && mode !== "break" && !p.roll && !p.leap) {
    const aim = sight(p, aimPoint() || { x: lock.x, y: center(lock) }, zoom);
    const [x, y] = screen(aim);
    const spread = Math.abs(project(aim.x + aim.spread, aim.y, aim.z)[0] - x);
    const r = clamp(spread + 6, 9, 35);
    const isHead = living(game.foes).some(
      (f) => hitZone(f, aim.x, aim.y) === "head",
    );
    const tint = isHead ? red : gold;
    for (const sign of [-1, 1]) {
      for (const [color, weight] of [
        [ink, 4],
        [tint, 2],
      ]) {
        line(x + sign * r, y, x + sign * (r + 9), y, color, weight);
        line(x, y + sign * r, x, y + sign * (r + 9), color, weight);
      }
      if (confirmation)
        for (const side of [-1, 1])
          line(
            x + sign * 4,
            y + side * 4,
            x + sign * 10,
            y + side * 10,
            headTime ? red : white,
            2.5,
          );
    }
    ring(x, y, 1.7, ink, 3);
    ring(x, y, 1.7, white, 2);
    if (headTime > 0) label("HEADSHOT", x, y + r + 24, gold, size, true);
  }
  for (const b of bursts) {
    if (zoom && b.id < 3) continue;
    const t = b.age / 0.52;
    const [x, y] = screen(b.point);
    const hit = b.type === "impact",
      c = hit ? (b.id >= 3 ? gold : red) : mint;
    ctx.globalAlpha = clamp((1 - t) * 2, 0, 1);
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
  if (p && !p.leap && !zoom && !closeView && mode !== "break") {
    // A small grounded compass arc makes possession readable at squad scale.
    const base = rigs[p.i].p;
    const [x, y] = project(base.x, 0.03, base.z);
    const r = clamp(
      Math.abs(project(base.x + 0.53, 0.03, base.z)[0] - x),
      9,
      61,
    );
    for (const [color, width] of [
      [ink, 4.7],
      [gold, 2.6],
    ]) {
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.44, 0, -0.35, Math.PI + 0.35);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }
  if (game.shield > 0)
    label(
      "SHIELD   " + Math.ceil(game.shield) + "s",
      w / 2,
      h * (aspect < 1 && p ? 0.651 : 0.7),
      "#9ad9ff",
      size,
      true,
    );
  const text =
    game.time < until
      ? notice.toUpperCase()
      : mode === "break"
        ? "NEXT WAVE IN " + Math.ceil(game.rest)
        : "";
  if (
    text &&
    !pack &&
    !comboPanel.active(game) &&
    ($("bossHud").hidden || h > 480)
  )
    label(
      text,
      w * 0.5,
      h * (aspect < 1 ? 0.26 : h <= 460 ? 0.184 : 0.165),
      white,
      size + 2,
      true,
    );
}
function tick() {
  if (!reduced) anim += step;
  if (pack) {
    pack.left = Math.max(0, pack.left - step);
    showTimer();
    if (pack.left <= 0) chooseSupply(pack.auto);
    // Let the squad reload while deciding. Hold just before the next wave.
    if (pack && game.rest <= 0.8) return;
  }
  const previous = game.mode;
  for (let i = bursts.length - 1; i >= 0; i--)
    if ((bursts[i].age += step) > 0.52) bursts.splice(i, 1);
  confirmation = Math.max(0, confirmation - step);
  headTime = Math.max(0, headTime - step);
  fireQueue = Math.max(0, fireQueue - step);
  game.tick({
    x: mx + (keys.d ? 1 : 0) - (keys.a ? 1 : 0),
    z: mz + (keys.s ? 1 : 0) - (keys.w ? 1 : 0),
    duck: keys.c || keys.shift || hold.duck != null,
    fire: fireQueue > 0 || keys[" "] || hold.fire != null || hold.scene != null,
    point: aimPoint(),
    zoom,
  });
  // Sample on simulation ticks so that a low draw rate cannot skip a
  // release or bridge the whole sword arc with one straight segment.
  comboFX.capture(game.time, rigs, position);
  const rei = game.heroes.find((h) => h.kind === 5);
  if (
    !reduced &&
    !zoom &&
    rei?.hp &&
    (rei.leap || choreography.sample(rei, game.time))
  ) {
    position(rei, 0);
    sweep.sample(blade);
  } else sweep.reset();
  if (!fireQueue && hold.scene == null && hold.fire == null) aimCursor = null;
  if (game.mode === "break" && previous !== "break") showSupplies();
  camera(step);
  fx.update(step, cam, low, reduced);
  if (game.mode === "won" || game.mode === "lost") panel(true);
}
function draw(dt) {
  if (home.active) return home.draw(dt, reduced);
  if (ops.active) {
    ops.draw(dt, reduced);
    return;
  }
  if (armoury.active) {
    armoury.draw(dt, reduced);
    return;
  }
  for (const a of game.all) position(a, dt);
  updateCover(game.walls);
  fx.update(0, cam, low, reduced);
  weather(anim, cam, low || reduced, dt);
  mercFX.update(game, cam, dt, low, reduced, rigs);
  recruitFX.update(game, cam, dt, low, reduced, rigs);
  comboFX.update(game, cam, rigs, low, reduced);
  bossFX.draw(game, rigs, reduced, low);
  R.render(S, cam);
  markers();
  ui();
}
let last = performance.now(),
  acc = 0;
function loop(now) {
  const delta = (now - last) / 1000;
  last = now;
  if (armoury.active || ops.active || home.active) draw(Math.min(delta, 0.1));
  else if (!paused) {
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
showHome(0);
document.fonts.ready.then(() => home.fit());
requestAnimationFrame(loop);
