import { comboBoard } from "./comboUI.js";
import * as T from "three";
import { actor, enemyDisplayPose } from "./actors.js";
import {
  roster,
  buildKit,
  orders,
  enemyIntel,
  liveIntel,
  coordinating,
  guarded,
  isBoss,
  specialistRoles,
  shieldRaised,
} from "./battle.mjs";
import {
  available,
  hasCrest,
  trialLoadouts,
  memberLoadout,
  deployTeam,
  substitute,
  loadouts,
  setLane,
  setOrder,
  switchPlan,
} from "./progress.mjs";
import {
  regions,
  regionOf,
  bossAt,
  regionStatus,
  missions,
  route,
} from "./campaign.mjs";
import {
  contracts,
  trialsAt,
  bossTrials,
  mercenaryTrials,
  isBossTrial,
  forKind,
  canPlay,
  nextRecruit,
} from "./contracts.mjs";
import { paintAtlas } from "./atlas.js";

const $ = (id) => document.getElementById(id);
const files = {
  Scorcher: [
    "Scorcher",
    "Incendiary rifle",
    "Incendiary rounds strip 65 HP from a barrier.",
    "Roll sideways before impact to save your cover.",
  ],
  Harpooner: [
    "Harpooner",
    "Piercing shot",
    "The harpoon passes straight through cover.",
    "Move sideways when the harpoon locks on.",
  ],
  Welder: [
    "Welder",
    "Armour repair",
    "Repairs 100 HP on a wounded heavy unit.",
    "Pin the Welder when you see the green repair beam.",
  ],
  Hunter: [
    "Hunter",
    "Skirmisher",
    "Sidesteps between shots and stops to draw a bead.",
    "Wait for the warning line, then take a headshot.",
  ],
  Hexer: [
    "Hexer",
    "Life drain",
    "Each hit drains health from your squad and heals the Hexer.",
    "Duck behind intact cover to deny the heal.",
  ],
  Sentinel: [
    "Sentinel",
    "Royal escort",
    "Takes half damage to the body while an ally is alive.",
    "Aim for the head to bypass the guard.",
  ],
  Rook: [
    "Rook",
    "Boss · Barrage",
    "A three-round burst targets one spot. At half health Rook fires six rounds.",
    "Roll out of the line of fire as the ring fills.",
  ],
  Kraken: [
    "Kraken",
    "Boss · Harpoon",
    "Harpoons pierce cover. Below half health Kraken fires a pair.",
    "Dodge sideways. Stay clear until both shots pass.",
  ],
  Furnace: [
    "Furnace",
    "Boss · Meltdown",
    "Armour cuts body damage by 65% between attacks. Meltdown shatters cover.",
    "Shoot the core while Furnace aims. After half health, exposed hits deal 50% extra.",
  ],
  Stag: [
    "Stag",
    "Boss · Hunt",
    "Bounds across the keep. At half health Stag doubles his speed and draws faster.",
    "Pin him mid-dash or take a headshot as he draws.",
  ],
  Oracle: [
    "Oracle",
    "Boss · Siphon",
    "Each hit heals Oracle. At half health one draining bolt becomes three.",
    "Stay down for the entire burst to deny healing.",
  ],
  Regent: [
    "Regent",
    "Boss · Edict",
    "The escort halves body damage. At half health Regent fires five-round bursts.",
    "Eliminate the escort or shoot the head to bypass the guard.",
  ],
  Raider: [
    "Raider",
    "Line infantry",
    "Fires a single shot at a fixed position.",
    "Duck as the warning ring fills or move out of the line of fire.",
  ],
  Rifle: [
    "Sniper",
    "Long rifle",
    "A long wind-up ends in a high-damage shot. Your squad takes cover when targeted.",
    "Line up a headshot during the wind-up to interrupt the shot.",
  ],
  Gunner: [
    "Gunner",
    "Suppressive fire",
    "Fires three rounds at the same position. Each blocked round chips your cover.",
    "Roll clear of the burst or stay down until all three rounds have landed.",
  ],
  Captain: [
    "Captain",
    "Cover breaker",
    "Each blocked shot takes 48 points off a barrier. Fresh cover can withstand only three.",
    "Pin the Captain or dodge sideways to preserve the barrier.",
  ],
  Medic: [
    "Medic",
    "Field support",
    "Treats a wounded ally. A green line shows who will recover health.",
    "Pin the Medic during the 1.5s treatment to interrupt it.",
  ],
  Warden: [
    "Warden",
    "Armoured commander",
    "40% less body damage. Fires five-round bursts below half health.",
    "Aim at the visor. Roll clear when health crosses the notch.",
  ],
  Bulwark: [
    "Bulwark",
    "Shield infantry",
    "The shield cuts body damage by 60% and drops while aiming.",
    "Shoot the head or wait for the shield to drop.",
  ],
  Spotter: [
    "Spotter",
    "Fire control",
    "The yellow goggles signal a 20% cut to allies’ aim time.",
    "Pin the Spotter to slow new attacks. Existing shots keep their timing.",
  ],
};
export const descriptions = [
  "Cut squad damage by 80%. Raise the shield just before shots land.",
  "Restore up to 40 health to each living teammate.",
  "Hit every enemy at once. Fire early while all four are standing.",
  "Lob a grenade into a group. Aim at the middle enemy to hit both neighbours.",
  "Bomb the line. Your target takes extra damage. Your drone fires automatically.",
  "Leap in, slash through armour and spring back. Dodge shots while airborne.",
  ...contracts.map((c) => c.move),
];
export const orderInfo = {
  auto: ["Balanced", "Choose targets by threat, range and health."],
  medic: ["Support", "Target medics, welders, hexers and spotters."],
  heavy: ["Heavies", "Prioritise armoured enemies and bosses."],
  assist: ["Assist", "Help your shooter focus fire. Balanced on full Auto."],
};
const tabs = {
  regions: "Regions",
  recruits: "Recruits",
  roster: "Roster",
  orders: "Squad",
  intel: "Intel",
};
export const lanes = ["Left", "Centre", "Right"],
  planNames = ["Alpha", "Bravo", "Charlie"];
const siteEmblems = [
  "station",
  "yard",
  "docks",
  "north",
  "forge",
  "coast",
  "tree",
  "keep",
  "reeds",
  "abbey",
  "clock",
  "palace",
];
function portraits(renderer) {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(28, 1, 0.02, 10);
  const r = actor(3, 0, 0),
    key = new T.DirectionalLight(0xffdda6, 3.2),
    rim = new T.DirectionalLight(0x66e8ff, 3.8);
  key.position.set(3, 4, -3);
  rim.position.set(-3, 2, 2);
  scene.add(r.g, new T.HemisphereLight(0xe4f2ff, 0x887466, 1.83), key, rim);
  const images = new Map();
  // One temporary drawing buffer for all uncached portraits on this page.
  return (faction, roles) => {
    const missing = new Set(
      roles.filter((role) => !images.has(faction + role)),
    );
    if (missing.size) {
      const size = renderer.getSize(new T.Vector2()),
        pr = renderer.getPixelRatio();
      try {
        renderer.setDrawingBufferSize(120, 120, 1);
        r.faction = faction;
        for (const role of missing) {
          const boss = isBoss({ role });
          if (boss) cam.position.set(-0.68, 1.76, -2.04);
          else if (specialistRoles.includes(role))
            cam.position.set(-0.59, 1.66, -1.65);
          else cam.position.set(-0.55, 1.68, -1.42);
          cam.lookAt(0, boss ? 1.7 : 1.6, 0);
          enemyDisplayPose(r, role, 0);
          renderer.render(scene, cam);
          images.set(faction + role, renderer.domElement.toDataURL());
        }
      } finally {
        renderer.setDrawingBufferSize(size.x, size.y, pr);
      }
    }
    return roles.map((role) => images.get(faction + role));
  };
}

export function inviteHTML(c, cards, svg, status, compact) {
  const name = roster[c.kind].name;
  return (
    '<img alt="" src="' +
    cards[c.kind].querySelector("img").src +
    '"><span><small>' +
    status +
    "</small>" +
    name +
    (compact ? "" : " · " + c.title) +
    "</span>" +
    svg("go")
  );
}
export function createOps({
  renderer,
  studio,
  cards,
  svg,
  starsHTML,
  profile,
  stars,
  finish,
}) {
  const root = $("ops"),
    body = $("briefBody"),
    foot = $("briefFoot"),
    bar = $("opsTabs");
  let seen = false,
    tab,
    fromDesk = null,
    site = 0,
    hard = false,
    selected = 0,
    candidate = 6,
    intelTrial = null,
    reservePage = 0,
    wave = 1,
    opponent = 0,
    live = null,
    images,
    angle = -0.25,
    drag = null,
    t = 0;
  function btn(parent, html, fn, active, id) {
    const b = document.createElement("button");
    if (id) b.id = id;
    b.innerHTML = html;
    if (active != null) b.setAttribute("aria-pressed", String(active));
    b.onclick = fn;
    parent.append(b);
    return b;
  }
  const heading = (over, title) =>
    '<small class="over">' + over + "</small><h2>" + title + "</h2>";
  const row = (id, label) => {
    const e = document.createElement("div");
    e.id = id;
    e.className = "optRow";
    e.setAttribute("role", "group");
    e.setAttribute("aria-label", label);
    body.append(e);
    return e;
  };
  const stats = (values) =>
    '<div class="numbers">' +
    values
      .map(
        ([key, value]) =>
          "<div><small>" + key + "</small><b>" + value + "</b></div>",
      )
      .join("") +
    "</div>";
  function exit(what = "back") {
    root.hidden = true;
    drag = null;
    finish({ what, site, hard, selected, live, tab, candidate, fromDesk });
  }
  $("opsBack").innerHTML = svg("back") + "<span>Back</span>";
  $("opsBack").onclick = () => (tab === "combos" ? closeCombos() : exit());
  $("opsMode").onclick = () => {
    if (live) return;
    hard = !hard;
    refresh();
  };
  $("spin").innerHTML = svg("turn") + "Turn";
  $("spin").onclick = () => {
    angle += Math.PI;
  };
  let comboOrigin = null;
  function closeCombos() {
    if (comboOrigin) openTab(comboOrigin);
    else exit();
  }
  const board = comboBoard({
    profile,
    studio,
    btn,
    svg,
    refresh,
    exit,
    back: closeCombos,
    recruit(kind) {
      candidate = kind;
      openTab("recruits");
    },
  });
  function openTab(key, boss = false) {
    if (fromDesk && ["roster", "orders", "combos", "recruits"].includes(key))
      return exit(key);
    if (key === "combos") {
      comboOrigin = tab;
      board.open(tab === "roster" ? selected : null);
    }
    if (live && key !== "intel") return;
    if (key === "intel")
      intelTrial =
        live?.recruit ??
        (tab === "recruits"
          ? candidate
          : tab == null
            ? (fromDesk?.trial ?? null)
            : null);
    if (key === "roster" && !available(profile, selected))
      selected = profile.team[0];
    tab = key;
    if (tab === "intel" && !live) {
      wave = boss ? 3 : 1;
      opponent = boss ? 2 : 0;
    }
    $("brief").scrollTop = 0;
    refresh();
  }
  function pickMission(i) {
    site = i;
    candidate = nextRecruit(site, profile, stars).kind;
    wave = 1;
    opponent = 0;
    refresh();
  }
  function drawMap() {
    if (!seen) {
      paintAtlas($("atlas"));
      seen = true;
    }
    const rIndex = regionOf(site),
      region = regions[rIndex],
      scores = hard ? profile.hardStars : stars;
    const flags = $("flags");
    flags.replaceChildren();
    regions.forEach((r, i) => {
      const a = regionStatus(r, scores);
      const b = btn(
        flags,
        svg(r.emblem) +
          "<span>" +
          r.name +
          "<small>" +
          (hasCrest(profile, i, hard) ? "✓ Crest" : a.title) +
          " · " +
          a.total +
          "/6</small></span>",
        () =>
          pickMission(
            i === rIndex
              ? site
              : (r.sites.find((k) => !scores[k]) ?? r.sites[0]),
          ),
        i === rIndex,
      );
      b.dataset.region = i;
      b.style.setProperty("--faction", r.color);
      b.title = r.faction + " · " + r.boss + " · " + a.title;
    });
    const earned = hasCrest(profile, rIndex, hard);
    const count = regions.filter((_, i) => hasCrest(profile, i, hard)).length;
    const finale = bossAt(site);
    body.style.setProperty("--faction", region.color);
    body.innerHTML =
      heading(
        "Region 0" +
          (rIndex + 1) +
          "  /  0" +
          regions.length +
          "  ·  " +
          count +
          "/" +
          regions.length +
          " crests",
        region.name,
      ) +
      '<p class="story">' +
      region.story +
      "</p>";
    const sites = row("sites", "Select mission");
    for (const i of region.sites) {
      const m = missions[i];
      const b = btn(
        sites,
        svg(siteEmblems[i]) +
          "<span><small>" +
          String(route.indexOf(i) + 1).padStart(2, "0") +
          "  /  " +
          (bossAt(i)
            ? "Boss · " + region.boss + (earned ? " ✓" : "")
            : region.specialist) +
          "</small>" +
          m.name +
          '</span><span class="rating">' +
          starsHTML(scores[i]) +
          "</span>",
        () => pickMission(i),
        site === i,
      );
      b.dataset.mission = i;
    }
    const trials = trialsAt(site);
    // When a new region has no trial at its first site, show how to reach its boss.
    if (!trials.length) trials.push(bossTrials[rIndex]);
    const list = document.createElement("div");
    list.className = "invitations";
    body.append(list);
    for (const c of trials) {
      const owned = available(profile, c.kind),
        ready = canPlay(c, profile, stars);
      const state = owned
        ? "Recruited"
        : ready
          ? "Trial ready"
          : isBossTrial(c)
            ? "Earn crest"
            : "Win mission";
      const invite = btn(
        list,
        inviteHTML(c, cards, svg, state, trials.length > 1),
        () => {
          candidate = c.kind;
          openTab("recruits");
        },
        null,
        isBossTrial(c) ? "siteBoss" : "siteRecruit",
      );
      invite.className = "invite";
      invite.setAttribute(
        "aria-label",
        roster[c.kind].name + " · " + c.title + " · " + state,
      );
    }
    btn(
      foot,
      svg("intel") + (finale ? "Boss intel" : "Intel"),
      () => openTab("intel", !!finale),
      null,
      "mapIntel",
    );
    btn(
      foot,
      "Select mission " + svg("go"),
      () => exit(fromDesk ? "selected" : "back"),
      null,
      "pickSite",
    ).className = "primary";
  }
  function drawRecruits() {
    const c = forKind(candidate);
    const owned = available(profile, candidate),
      ready = canPlay(c, profile, stars);
    const b = memberLoadout(profile, candidate),
      k = buildKit(candidate, b);
    const squad = trialLoadouts(profile, candidate).sort(
      (a, b) => a.lane - b.lane,
    );
    studio().show(candidate, b);
    $("legend").innerHTML =
      "<small>" +
      k.role +
      " &nbsp; / &nbsp; " +
      k.weapon +
      "</small><b>" +
      k.name +
      "</b>";
    body.innerHTML =
      '<div class="trialHeading"><div>' +
      heading(
        regions[regionOf(c.site)].name + " · " + missions[c.site].short,
        c.title,
      ) +
      '</div><div id="trialPool" role="group" aria-label="Recruitment categories"></div></div>';
    const pool = isBossTrial(c) ? bossTrials : mercenaryTrials;
    const region = regions[regionOf(c.site)];
    body.style.setProperty("--faction", region.color);
    body.classList.toggle("bossTrials", isBossTrial(c));
    for (const group of [mercenaryTrials, bossTrials]) {
      const boss = group === bossTrials;
      const count = group.filter((trial) =>
        available(profile, trial.kind),
      ).length;
      const pending = group.find(
        (t) => canPlay(t, profile, stars) && !available(profile, t.kind),
      );
      const switcher = btn(
        $("trialPool"),
        (boss ? "Bosses" : "Mercs") +
          "<small>" +
          count +
          " / " +
          group.length +
          "</small>",
        () => {
          if (group === pool) return;
          candidate = (
            pending ??
            group.find((t) => t.site === site) ??
            group.find((t) => !available(profile, t.kind)) ??
            group[0]
          ).kind;
          angle = -0.25;
          refresh();
        },
        group === pool,
        boss ? "bossesTab" : "mercsTab",
      );
      switcher.classList.toggle("pending", !!pending && group !== pool);
    }
    const gallery = row("candidates", "Choose recruitment mission");
    for (const entry of pool) {
      const i = entry.kind,
        hired = available(profile, i),
        open = canPlay(entry, profile, stars);
      const choice = btn(
        gallery,
        '<img alt="" src="' +
          cards[i].querySelector("img").src +
          '"><span>' +
          roster[i].name +
          "<small>" +
          (hired ? "Hired" : open ? "Ready" : "Locked") +
          "</small></span>",
        () => {
          candidate = i;
          angle = -0.25;
          refresh();
        },
        i === candidate,
      );
      choice.dataset.kind = i;
      if (isBossTrial(entry))
        choice.style.setProperty("--banner", regions[entry.region].color);
      choice.dataset.status = hired ? "hired" : open ? "ready" : "locked";
      choice.title = missions[entry.site].short + " · " + entry.title;
    }
    body.insertAdjacentHTML(
      "beforeend",
      '<p class="story">' +
        c.story +
        '</p><h3 id="signature"><b>' +
        svg(k.ability) +
        k.ability +
        " · " +
        k.cooldown +
        's</b><span>2 waves</span></h3><p class="note">' +
        c.move +
        "</p>",
    );
    if (ready) {
      body.insertAdjacentHTML(
        "beforeend",
        '<div class="trialLine">' +
          squad
            .map((x) =>
              x.kind === candidate
                ? "<b>" + k.name + "</b>"
                : roster[x.kind].name,
            )
            .join(" &nbsp; / &nbsp; ") +
          "<small>" +
          (owned ? "Replay" : "Win to recruit") +
          "</small></div>",
      );
    } else {
      body.insertAdjacentHTML(
        "beforeend",
        '<div class="trialLine">' +
          (isBossTrial(c)
            ? "Defeat " +
              k.name +
              " at " +
              missions[c.site].name +
              " to unlock."
            : "Win " + missions[c.site].name + " to open this trial.") +
          "</div>",
      );
    }
    if (owned) {
      btn(
        foot,
        svg("roster") + "Roster",
        () => {
          selected = candidate;
          openTab("roster");
        },
        null,
        "toRoster",
      );
    } else
      btn(
        foot,
        svg("intel") + "Intel",
        () => openTab("intel"),
        null,
        "trialIntel",
      );
    btn(
      foot,
      (ready
        ? owned
          ? "Replay trial"
          : "Start trial"
        : "Play " + missions[c.site].short) +
        " " +
        svg("go"),
      () => {
        if (!ready) {
          site = c.site;
          return exit("campaign");
        }
        exit("trial");
      },
      null,
      "beginTrial",
    ).className = "primary";
  }
  function drawRoster() {
    const b = memberLoadout(profile, selected),
      k = buildKit(selected, b);
    const team = profile.team,
      active = team.includes(selected);
    const specialists = team.every((i) => i >= 3 && i < 6);
    studio().show(selected, b);
    $("legend").innerHTML =
      "<small>" +
      k.role +
      " &nbsp; / &nbsp; Level " +
      k.level +
      "</small><b>" +
      k.name +
      "</b>";
    body.innerHTML =
      '<div id="rosterTop"><div>' +
      heading("Squad " + planNames[profile.active], "Roster") +
      "</div></div>";
    btn(
      $("rosterTop"),
      svg("orders") + (specialists ? "Field originals" : "Field specialists"),
      () => {
        deployTeam(profile, specialists ? [0, 1, 2] : [3, 4, 5]);
        selected = profile.team[0];
        refresh();
      },
      null,
      "fieldTrio",
    );
    const pool = roster
      .map((_, i) => i)
      .filter((i) => available(profile, i) && !team.includes(i));
    const pages = Math.ceil(pool.length / 3);
    if (!active) reservePage = Math.floor(pool.indexOf(selected) / 3);
    if (reservePage >= pages) reservePage = 0;
    if (pages > 1) {
      btn(
        $("rosterTop"),
        "Reserves " + (reservePage + 1) + "/" + pages + " " + svg("go"),
        () => {
          reservePage = (reservePage + 1) % pages;
          selected = pool[reservePage * 3];
          refresh();
        },
        null,
        "moreReserves",
      );
    }
    const people = row("people", "Inspect mercenary");
    const reserves = pool.slice(reservePage * 3, reservePage * 3 + 3);
    for (const i of [...team, ...reserves]) {
      const slot = team.indexOf(i);
      const el = btn(
        people,
        '<img alt="" src="' +
          cards[i].querySelector("img").src +
          '"><span>' +
          roster[i].name +
          "<small>" +
          (slot < 0 ? "Reserve" : "Active " + (slot + 1)) +
          "</small></span>",
        () => {
          selected = i;
          angle = -0.25;
          refresh();
        },
        selected === i,
      );
      el.dataset.kind = i;
      el.classList.toggle("deployed", slot >= 0);
      el.title = roster[i].role + " · " + roster[i].ability;
    }
    body.insertAdjacentHTML(
      "beforeend",
      '<h3 id="signature"><b>' +
        svg(k.ability) +
        k.ability +
        " · " +
        k.cooldown +
        "s</b><span>" +
        k.weapon +
        '</span></h3><p class="note">' +
        descriptions[selected] +
        "</p><h3>" +
        (active
          ? "Replace " + k.name + " with"
          : "Deploy " + k.name + " in place of") +
        "</h3>",
    );
    const swaps = row("swaps", "Swap mercenaries");
    for (const i of active ? reserves : team) {
      const incoming = active ? i : selected,
        outgoing = active ? selected : i;
      const swap = btn(swaps, roster[i].name, () => {
        substitute(profile, outgoing, incoming);
        selected = incoming;
        refresh();
      });
      swap.dataset.kind = i;
      swap.setAttribute(
        "aria-label",
        "Replace " + roster[outgoing].name + " with " + roster[incoming].name,
      );
    }
    planActions();
  }
  function drawSquad() {
    if (!profile.team.includes(selected)) selected = profile.team[0];
    const builds = loadouts(profile),
      b = memberLoadout(profile, selected),
      k = buildKit(selected, b);
    studio().formation(builds, profile.team.indexOf(selected));
    const strip = $("lineup");
    strip.replaceChildren();
    for (let n = 0; n < 3; n++) {
      const slot = builds.findIndex((m) => m.lane === n),
        i = builds[slot].kind;
      const el = btn(
        strip,
        '<img alt="" src="' +
          cards[i].querySelector("img").src +
          '"><span>' +
          roster[i].name +
          "<small>" +
          orderInfo[builds[slot].order][0] +
          "</small></span>",
        () => {
          selected = i;
          refresh();
        },
        i === selected,
      );
      el.dataset.hero = i;
    }
    $("legend").innerHTML =
      "<small>Formation &nbsp; / &nbsp; " +
      planNames[profile.active] +
      "</small>";
    body.innerHTML =
      heading(k.role + " · Level " + k.level, k.name) +
      '<span class="subhead">' +
      k.weapon +
      " &nbsp; / &nbsp; " +
      k.ability +
      "</span>";
    body.insertAdjacentHTML(
      "beforeend",
      stats([
        ["Health", k.hp],
        ["Damage", +k.damage.toFixed(2)],
        ["Rounds", k.mag],
        ["Reload", k.load + "s"],
      ]) +
        "<h3>Squad plan <span>" +
        (profile.stored ? "Auto-saved" : "Session only") +
        "</span></h3>",
    );
    const plans = row("plans", "Squad plan");
    planNames.forEach(
      (name, i) =>
        (btn(
          plans,
          name,
          () => {
            switchPlan(profile, i);
            refresh();
          },
          i === profile.active,
        ).title = "Switch lineup, equipment, formation and orders"),
    );
    body.insertAdjacentHTML(
      "beforeend",
      "<h3>Starting position <span>Centre draws fire</span></h3>",
    );
    const positions = row("positions", "Starting position");
    lanes.forEach((name, i) =>
      btn(
        positions,
        name,
        () => {
          setLane(profile, selected, i);
          refresh();
        },
        i === b.lane,
      ),
    );
    body.insertAdjacentHTML("beforeend", "<h3>Auto targeting</h3>");
    const priority = row("priority", "Auto targeting");
    orders.forEach(
      (key) =>
        (btn(
          priority,
          orderInfo[key][0],
          () => {
            setOrder(profile, selected, key);
            refresh();
          },
          key === b.order,
        ).dataset.order = key),
    );
    body.insertAdjacentHTML(
      "beforeend",
      '<p class="note">' + orderInfo[b.order][1] + "</p>",
    );
    planActions();
  }
  function planActions() {
    btn(foot, svg("armoury") + "Armoury", () => exit("gear"), null, "planGear");
    btn(
      foot,
      "Done " + svg("check"),
      () => exit(),
      null,
      "planDone",
    ).className = "primary";
  }
  function intel() {
    images ??= portraits(renderer);
    const briefingSite = forKind(intelTrial)?.site ?? site;
    const lineup = enemyIntel(briefingSite, wave, hard, intelTrial),
      enemy = lineup[opponent];
    const [name, type, behavior, counter] = files[enemy.role];
    const faction = regionOf(briefingSite),
      region = regions[faction],
      finale = intelTrial == null && bossAt(briefingSite);
    const active = wave === live?.wave ? live.foes[opponent] : null;
    studio().enemy(enemy.role, faction, !!active?.enraged);
    body.style.setProperty("--faction", region.color);
    const action = !active
      ? type
      : active.hacked > 0
        ? "Hacked"
        : !active.hp
          ? "Down"
          : active.pinned
            ? "Pinned"
            : active.aid
              ? "Healing"
              : active.mark
                ? "Aiming at " + active.mark.target.kit.name
                : guarded(active, live.foes)
                  ? "Guarded"
                  : shieldRaised(active)
                    ? "Shield raised"
                    : coordinating(active)
                      ? "Directing fire"
                      : active.enraged
                        ? isBoss(active)
                          ? "Phase II"
                          : "Fury"
                        : "Holding position";
    $("legend").innerHTML = "<small>" + action + "</small><b>" + name + "</b>";
    body.innerHTML = heading(
      (hard ? "Hard" : "Normal") + "  /  " + region.faction,
      forKind(intelTrial)?.title ?? missions[site].name,
    );
    const waves = row("waves", "Choose enemy wave");
    for (let j = 1; j <= (intelTrial == null ? 3 : 2); j++)
      btn(
        waves,
        j === 3 && finale ? "Boss · 03" : "Wave 0" + j,
        () => {
          wave = j;
          opponent = finale && j === 3 ? 2 : 0;
          refresh();
        },
        wave === j,
      );
    const targets = row("hostiles", "Enemy firing line");
    const faces = images(
      faction,
      lineup.map((f) => f.role),
    );
    lineup.forEach(({ role }, i) => {
      const b = btn(
        targets,
        '<img src="' +
          faces[i] +
          '" alt=""><span>' +
          files[role][0] +
          "</span>",
        () => {
          opponent = i;
          angle = -0.25;
          refresh();
        },
        i === opponent,
      );
      b.dataset.enemy = role;
      if (isBoss({ role })) b.classList.add("boss");
      if (role.length >= 8) b.classList.add("long");
      b.setAttribute(
        "aria-label",
        "Position " + (i + 1) + ", " + files[role][0],
      );
    });
    const hp = active ? active.hp + " / " + enemy.hp : enemy.hp;
    const buff =
      !active && lineup.some((f, i) => f.role === "Spotter" && i !== opponent);
    const attack = active ? liveIntel(live, active) : enemy;
    body.insertAdjacentHTML(
      "beforeend",
      stats([
        ["Health", hp],
        [
          "Damage",
          attack.rounds > 1
            ? attack.damage + " × " + attack.rounds
            : attack.damage,
        ],
        [active ? "Aim" : "Base aim", +attack.wind.toFixed(2) + "s"],
        ["Cover hit", attack.cover],
      ]) +
        "<h3>" +
        name +
        " <span>" +
        action +
        "</span></h3><p>" +
        behavior +
        '</p><p class="note">' +
        counter +
        "</p>" +
        (buff
          ? '<small class="buff">An active Spotter cuts aim time by 20%.</small>'
          : ""),
    );
    if (!live && intelTrial == null)
      btn(foot, svg("orders") + "Squad", () => openTab("orders"));
    btn(
      foot,
      (live
        ? "Return to fight"
        : intelTrial != null
          ? "Back to trial"
          : "Done") +
        " " +
        svg("check"),
      () => (!live && intelTrial != null ? openTab("recruits") : exit()),
      null,
      "intelDone",
    ).className = "primary";
  }
  function refresh() {
    const isMap = tab === "regions";
    body.classList.remove("bossTrials");
    root.dataset.page = tab;
    $("chart").hidden = !isMap;
    $("display").hidden = isMap;
    $("spin").hidden =
      tab !== "intel" && tab !== "roster" && tab !== "recruits";
    $("lineup").hidden = tab !== "orders" && tab !== "combos";
    $("opsMode").innerHTML = svg("difficulty") + (hard ? "Hard" : "Normal");
    $("opsMode").disabled = !!live;
    $("opsMode").setAttribute("aria-pressed", String(hard));
    bar.replaceChildren();
    for (const [key, name] of Object.entries(tabs)) {
      if (live && key !== "intel") continue;
      if (fromDesk && key === "roster") continue;
      btn(bar, svg(key) + name, () => openTab(key), tab === key).dataset.tab =
        key;
    }
    body.scrollTop = 0;
    foot.replaceChildren();
    if (isMap) drawMap();
    else if (tab === "recruits") drawRecruits();
    else if (tab === "roster") drawRoster();
    else if (tab === "orders") drawSquad();
    else if (tab === "combos") board.draw();
    else intel();
    board.shortcut(tab, selected, () => openTab("combos"));
    fit();
  }
  function fit() {
    if (!root.hidden && tab !== "regions")
      studio().fit($("displayBox").getBoundingClientRect());
  }
  const pad = $("displayBox");
  pad.onpointerdown = (e) => {
    if (tab === "combos") return;
    if (tab === "intel" || tab === "roster" || tab === "recruits") {
      drag = { id: e.pointerId, x: e.clientX, angle };
      pad.setPointerCapture(e.pointerId);
    } else {
      const bounds = pad.getBoundingClientRect();
      const lane = Math.min(
        2,
        Math.max(0, Math.floor(((e.clientX - bounds.left) / bounds.width) * 3)),
      );
      selected = loadouts(profile).find((m) => m.lane === lane).kind;
      refresh();
    }
  };
  pad.onpointermove = (e) => {
    if (drag?.id === e.pointerId)
      angle = drag.angle + (e.clientX - drag.x) * 0.014;
  };
  pad.onlostpointercapture = () => (drag = null);
  return {
    get active() {
      return !root.hidden;
    },
    open(key, mission, difficulty, hero = 0, battle = null, origin = null) {
      fromDesk = origin;
      site = mission;
      hard = difficulty;
      live = battle;
      tab = null;
      selected = available(profile, hero) ? hero : profile.team[0];
      candidate =
        origin?.trial ??
        (key === "recruits" && forKind(hero)
          ? hero
          : nextRecruit(mission, profile, stars).kind);
      reservePage = 0;
      wave = live?.wave ?? 1;
      angle = -0.25;
      const boss = live?.foes.find((f) => isBoss(f) && f.hp);
      const target = live?.lock?.hp ? live.lock : boss;
      opponent = target ? live.foes.indexOf(target) : 0;
      root.hidden = false;
      openTab(key);
      $("opsBack").focus({ preventScroll: true });
    },
    fit,
    draw(dt, reduced) {
      if (tab !== "regions") {
        if (!reduced) t += dt;
        studio().draw(angle, t);
      }
    },
    key(k) {
      if (k === "escape" || (k === "x" && tab === "combos"))
        return tab === "combos" ? closeCombos() : exit();
      if (k === "x") return openTab("combos");
      const page = {
        i: "intel",
        g: "orders",
        m: "regions",
        t: "roster",
        u: "recruits",
      }[k];
      if (page) return page === tab ? exit() : openTab(page);
      if (tab === "orders" && /^[123]$/.test(k)) {
        selected = profile.team[+k - 1];
        refresh();
      }
      if (tab === "recruits" && /^[1-6]$/.test(k)) {
        candidate = (candidate >= 12 ? bossTrials : mercenaryTrials)[+k - 1]
          .kind;
        refresh();
      }
      if (
        tab === "roster" &&
        /^[1-6]$/.test(k) &&
        $("people").children[+k - 1]
      ) {
        selected = +$("people").children[+k - 1].dataset.kind;
        refresh();
      }
      if (tab === "intel" && /^[1234]$/.test(k)) {
        opponent = +k - 1;
        refresh();
      }
      if (k === "arrowleft" || k === "arrowright") {
        const d = k === "arrowleft" ? -1 : 1;
        if (tab === "combos") board.cycle(d);
        if (tab === "regions")
          pickMission(
            route[(route.indexOf(site) + d + route.length) % route.length],
          );
        if (tab === "intel" || tab === "roster" || tab === "recruits")
          angle += d * 0.35;
        if (tab === "orders") {
          selected = profile.team[(profile.team.indexOf(selected) + d + 3) % 3];
          refresh();
        }
      }
    },
  };
}
