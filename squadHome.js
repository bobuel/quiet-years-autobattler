import sheet from "./squadHome.css";
import { buildKit, roster as M, orders } from "./battle.mjs";
import { resolveCombo, matches, combos } from "./combos.mjs";
import { emblem, styles } from "./comboUI.js";
import { missions, regions, regionOf, route } from "./campaign.mjs";
import { canPlay, forKind, nextRecruit } from "./contracts.mjs";
import { categories, options } from "./armoury.js";
import { orderInfo, descriptions, lanes, planNames } from "./operations.js";
import { missionDesk } from "./missionsUI.js";
import {
  memberLoadout,
  ids,
  progress,
  available,
  switchPlan,
  setLane,
  setOrder,
  slots,
  unlocked,
  equipItem,
  substitute,
  comboTeam,
  equipCombo,
  rememberPlans,
  undoPlans,
  nextReward,
} from "./progress.mjs";

const paths = {
  arrow: "M9 5l7 7-7 7",
  down: "M5 9l7 7 7-7",
  undo: "M4 10h11a6 6 0 1 1 0 12H9 M10 4l-6 6 6 6",
  info: "M12 2a10 10 0 1 0 .1 0M12 11v6m0-10v.3",
  x: "M5 5l14 14M19 5L5 19",
  swap: "M3 7h17l-5-5M21 17H4l5 5",
  orders: "M4 21V3l6-1 6 3 5-1v11l-5 1-6-3-6 1",
  gear: "M3 6h18v14H3zM8 6V3h8v3M3 12h7m4 0h7m-11-2h4v4h-4z",
  link: "M8 12l-3 3a4 4 0 1 0 6 6l4-4a4 4 0 0 0 0-6M16 12l3-3a4 4 0 1 0-6-6L9 7a4 4 0 0 0 0 6M8 16l8-8",
  map: "M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17m6-14v17",
  go: "M3 12h17m-7-7 7 7-7 7",
  auto: "M18 7h4V3M3 11a9 9 0 0 1 17-3l2-1M6 17H2v4m19-10A9 9 0 0 1 4 16l-2 1",
  check: "M3 12l6 6L21 5",
  lock: "M6 10h12v11H6zM8 10V7a4 4 0 1 1 8 0v3",
  target: "M12 2v5m0 10v5M2 12h5m10 0h5M12 4a8 8 0 1 0 .1 0M12 12v.1",
  bolt: "M14 2L4 14h7l-1 8 10-12h-7z",
};
const ic = (k) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' +
  (paths[k] || k) +
  '"/></svg>';
const b = (action, content, cl = "", extra = "") =>
  '<button type="button" data-do="' +
  action +
  '" class="' +
  cl +
  '" ' +
  extra +
  ">" +
  content +
  "</button>";
const active = (v) => 'aria-pressed="' + !!v + '"';
const title = (s) => 'aria-label="' + s + '" title="' + s + '"';
const name = (i) => M[i].name,
  names = (v) => v.map(name).join(" + ");
const namesOf = ["Swap", "Gear", "Orders"];

// The simulation owns hero slots. The bench and its controls always use
// physical left-to-right order, including when a plan has moved a fighter.
export function createSquadHome({
  studio,
  profile,
  stars,
  portraits,
  onPlay,
  onTrial,
  onInspect,
  onLegacy,
  onHelp,
  onSound,
  isMuted,
}) {
  const host = document.createElement("section");
  host.id = "squadHome";
  host.hidden = true;
  host.setAttribute("aria-label", "Squad planning");
  document.body.append(host);
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>${sheet}</style><main>
<section id="field"><header></header><div id="formation" role="group" aria-label="Select a fighter"></div><div id="link"></div></section>
<aside><nav aria-label="Manage fighter"></nav><div id="panel"></div></aside><footer></footer>
</main><dialog aria-labelledby="dialogTitle"></dialog><div id="announce" aria-live="polite" class="sr"></div>`;
  const $ = (s) => root.querySelector(s),
    pop = $("dialog");
  const crest = document.querySelector("#brand svg").outerHTML;
  const photos = portraits.map((card) => card.querySelector("img").outerHTML);
  const photo = (i) => photos[i];
  const member = (i) => profile.members[ids[i]],
    kit = (i) => memberLoadout(profile, i),
    actor = (i) => buildKit(i, kit(i));
  const owned = (i) => available(profile, i);
  let lane = 0,
    tab = "swap",
    filter = false,
    draft = null,
    history = [],
    mission = 0,
    leader = -1,
    hard = false,
    cat = "weapon",
    mode = "all";
  let inspection;
  let boxes,
    clock = 0,
    dirty = true,
    lastFrame = -1;
  const byLane = (team) => {
    const result = [];
    profile.team.forEach(
      (id, index) => (result[member(id).lane] = team[index]),
    );
    return result;
  };
  const squad = () => byLane(profile.team),
    selected = () => squad()[lane],
    shown = () => draft?.team || squad();
  const equipped = () => resolveCombo(squad(), profile.comboId);
  const preview = () =>
    draft ? resolveCombo(draft.team, draft.comboId) : equipped();
  const withMerc = (i) => squad().map((j, s) => (s === lane ? i : j));
  const says = (s) => ($("#announce").textContent = s);
  const save = () => {
    history.push({
      plans: rememberPlans(profile),
      lane,
      mission,
      leader,
      hard,
    });
    if (history.length > 30) history.shift();
  };
  function undo() {
    if (!history.length || draft) return;
    const last = history.pop();
    undoPlans(profile, last.plans);
    ({ lane, mission, leader, hard } = last);
    filter = false;
    resetScroll();
    says("Change undone");
  }
  function selectMission(site, difficulty) {
    if (mission !== site || hard !== difficulty) save();
    mission = site;
    hard = difficulty;
    draw();
  }
  const desk = missionDesk({
    profile,
    stars,
    portrait: photo,
    onSelect(site, difficulty) {
      selectMission(site, difficulty);
    },
    onLaunch(kind, difficulty) {
      if (canPlay(forKind(kind), profile, stars)) {
        hide();
        onTrial(kind, difficulty);
      }
    },
    onIntel(site, difficulty, trial) {
      hide();
      onLegacy("intel", site, difficulty, { trial, picker: true });
    },
    onMap(site, difficulty) {
      hide();
      onLegacy("regions", site, difficulty, { picker: true });
    },
    onReturn() {
      if (!host.hidden)
        $('[data-do="mission"]')?.focus({ preventScroll: true });
    },
  });
  const hue = [
    "#a76343",
    "#b3583c",
    "#759654",
    "#df7242",
    "#3eabbf",
    "#9761d1",
    "#3aab97",
    "#4789d5",
    "#e35342",
    "#d9a553",
    "#bd4e89",
    "#ffc448",
    "#e94030",
    "#349baf",
    "#dd632e",
    "#89bd5b",
    "#b05ded",
    "#d54730",
  ];
  function header() {
    $("header").innerHTML =
      b(
        "plans",
        crest +
          "<span><small>The Quiet Years</small><strong>Squad " +
          planNames[profile.active] +
          ic("down") +
          "</strong></span>",
        "plan",
        title("Switch squad plan • " + planNames[profile.active]),
      ) +
      "<div>" +
      b(
        "undo",
        ic("undo") + "<span>Undo</span>",
        "minor",
        title("Undo last change") +
          (!history.length || draft ? " disabled" : ""),
      ) +
      b("about", ic("info"), "minor info", title("Guide and settings")) +
      "</div>";
  }
  function paintSquad() {
    const c = preview(),
      old = equipped(),
      changed = draft && old !== c,
      p = shown();
    studio().home(
      p.map((kind, lane) => ({ ...kit(kind), lane })),
      p[lane],
    );
    dirty = true;
    boxes = null;
    $("#formation").innerHTML = p
      .map((i, z) => {
        const selected = lane === z,
          altered = i !== squad()[z];
        return b(
          "slot " + z,
          '<div class="model"></div><div class="tag"><strong>' +
            name(i) +
            "</strong><small>Lv " +
            kit(i).level +
            " <i>·</i> " +
            M[i].role +
            "</small></div>",
          "hero " + (altered ? "ghost" : ""),
          active(selected) +
            " " +
            title(
              lanes[z] +
                " · " +
                name(i) +
                " · " +
                M[i].role +
                " · Level " +
                kit(i).level,
            ),
        );
      })
      .join("");
    let text = changed
      ? (old?.name || "No combo") + " → " + (c?.name || "No combo")
      : c?.name || "Find a combo";
    $("#link").innerHTML = b(
      "combos",
      emblem(c) +
        "<span><small>" +
        (changed
          ? "Combo change"
          : draft
            ? "Combo preview"
            : c
              ? c.members.length === 3
                ? "Trio combo"
                : "Duo combo"
              : "Team combos") +
        "</small><strong>" +
        text +
        '</strong></span><div class="description">' +
        (c?.description ||
          "Pick a duo or trio to see who can fight together.") +
        "</div>" +
        (draft ? ic("info") : ic("arrow")),
      "linkBar " + (changed ? "difference" : ""),
      'style="--accent:' +
        styles[c?.style || "team"][0] +
        '" ' +
        " " +
        title(
          (draft ? "Preview" : "Browse combos") +
            " · " +
            text +
            " · " +
            (c?.description || "No move available"),
        ),
    );
  }
  function nav() {
    $("nav").innerHTML = namesOf
      .map((v) =>
        b(
          "tab " + v.toLowerCase(),
          ic(v.toLowerCase()) + v,
          "",
          active(tab === v),
        ),
      )
      .join("");
  }

  function mercGrid() {
    const pool = M.map((v, i) => i)
      .filter((i) => !squad().includes(i))
      .sort((a, b) => Number(owned(b)) - Number(owned(a)));
    const links = (i) =>
      matches(withMerc(i)).filter((c) => c.members.includes(i));
    const pals = pool.filter((i) => links(i).length);
    const intro = draft
      ? "Preview " + name(shown()[lane])
      : "Swap " + name(selected());
    const sub = filter ? pals : pool;
    const grid = sub
      .map((i) => {
        const move = links(i)[0],
          text = move
            ? " · " +
              move.name +
              " with " +
              names(move.members.filter((x) => x !== i))
            : "";
        const locked = !owned(i),
          ready = locked && canPlay(forKind(i), profile, stars);
        const badge = locked ? ic("lock") : kit(i).level;
        const label =
          (locked
            ? ready
              ? "Start recruitment for "
              : "How to recruit "
            : "Preview ") +
          name(i) +
          " · " +
          M[i].role +
          (locked ? "" : " · Lv " + kit(i).level) +
          text;
        return b(
          "merc " + i,
          photo(i) +
            '<span class="rank">' +
            badge +
            "</span>" +
            (move ? "<i>" + ic("link") + "</i>" : "") +
            "<strong>" +
            name(i) +
            "<small>" +
            (locked ? (ready ? "Trial ready" : "Trial") : M[i].role) +
            "</small></strong>",
          "merc" + (locked ? " locked" : "") + (ready ? " ready" : ""),
          'style="--tone:' +
            hue[i] +
            '" ' +
            title(label) +
            " " +
            active(shown()[lane] === i),
        );
      })
      .join("");
    const i = shown()[lane],
      k = actor(i);
    return (
      '<div class="reserves"><div class="label"><h2>' +
      intro +
      "</h2>" +
      b(
        "filter",
        ic("link") +
          (filter
            ? "Show all " + pool.length
            : "Combo partners · " + pals.length),
        "filter",
        active(filter),
      ) +
      '</div><div class="grid">' +
      grid +
      "</div>" +
      (filter
        ? '<p class="tip">These mercenaries can pair up with someone who stays on the team. Select a lock to find their trial.</p>'
        : "") +
      '<div class="ability"><div>' +
      ic("bolt") +
      "<strong>" +
      k.ability +
      "</strong><small>" +
      k.cooldown +
      's</small><small class="wep">' +
      k.weapon +
      "</small></div><p>" +
      descriptions[i] +
      "</p></div></div>"
    );
  }
  function gear() {
    const i = selected(),
      k = actor(i),
      load = kit(i),
      opts = options(cat, i, k.level),
      xp = progress(member(i));
    const xpText = xp.need
      ? xp.xp + " / " + xp.need + " XP · Next · " + nextReward(xp.level + 1)
      : "Mastery complete";
    return (
      '<div class="detail"><div class="label"><h2>' +
      name(i) +
      " <small>Level " +
      k.level +
      " · " +
      k.role +
      "</small></h2>" +
      b(
        "inspect",
        "Armoury" + ic("arrow"),
        "minor",
        title("Inspect gear and rotate " + name(i)),
      ) +
      '</div><p class="xp">' +
      xpText +
      '</p><div class="gearTabs">' +
      Object.keys(categories)
        .map((t) =>
          b(
            "cat " + t,
            ic(categories[t][1]) + categories[t][0],
            "",
            active(cat === t),
          ),
        )
        .join("") +
      '</div><div class="choices">' +
      opts
        .map(([v, d], n) => {
          const on = load[cat] === n,
            lock = !unlocked(member(i), cat, n);
          return b(
            "equip " + n,
            "<div><strong>" +
              v +
              "</strong><p>" +
              d +
              "</p></div>" +
              (on
                ? ic("check")
                : lock
                  ? "<small>" + ic("lock") + " Lv " + slots[cat][n] + "</small>"
                  : ""),
            "choice",
            active(on) + (lock ? " disabled" : ""),
          );
        })
        .join("") +
      '</div><div class="stats">' +
      [
        ["HP", k.hp],
        ["Damage", +k.damage.toFixed(1)],
        ["Rounds", k.mag],
        ["Reload", k.load + "s"],
      ]
        .map(
          ([t, v]) =>
            "<span><small>" + t + "</small><strong>" + v + "</strong></span>",
        )
        .join("") +
      "</div></div>"
    );
  }
  function ordersTab() {
    const i = selected();
    return (
      '<div class="detail"><h2>' +
      name(i) +
      " <small>" +
      M[i].role +
      '</small></h2><div class="cap">Opening position</div><div class="segments">' +
      lanes.map((v, j) => b("lane " + j, v, "", active(lane === j))).join("") +
      '</div><p class="tip">The centre position draws an opening shot.</p><div class="cap">Auto targeting</div><div class="choices">' +
      orders
        .map((o, j) =>
          b(
            "order " + j,
            "<div><strong>" +
              orderInfo[o][0] +
              "</strong><p>" +
              orderInfo[o][1] +
              "</p></div>" +
              (kit(i).order === o ? ic("check") : ""),
            "choice",
            active(kit(i).order === o),
          ),
        )
        .join("") +
      "</div></div>"
    );
  }
  function comboPanel() {
    const missing = (c) => c.members.some((i) => !owned(i));
    const sorted = combos
      .slice()
      .sort(
        (a, b) =>
          b.members.filter((k) => squad().includes(k)).length /
            b.members.length -
          a.members.filter((k) => squad().includes(k)).length /
            a.members.length,
      );
    return (
      '<div class="detail comboList"><div class="label"><h2>Team combos</h2>' +
      b("back", ic("x"), "minor", title("Close combos")) +
      '</div><div class="segments">' +
      ["All", "Trios", "Duos"]
        .map((v, i) =>
          b("mode " + v.toLowerCase(), v, "", active(mode === v.toLowerCase())),
        )
        .join("") +
      '</div><div class="choices">' +
      sorted
        .filter(
          (c) =>
            mode === "all" || c.members.length === (mode === "trios" ? 3 : 2),
        )
        .map((c) =>
          b(
            "move " + combos.indexOf(c),
            emblem(c) +
              "<div><strong>" +
              c.name +
              "</strong><small>" +
              names(c.members) +
              "</small>" +
              (c === preview() ? "<p>" + c.description + "</p>" : "") +
              "</div>" +
              (missing(c)
                ? ic("lock")
                : c === equipped()
                  ? ic("check")
                  : ic("arrow")),
            "choice",
            active(c === preview()),
          ),
        )
        .join("") +
      "</div></div>"
    );
  }
  function foot() {
    const current = missions[mission],
      reg = regions[regionOf(mission)];
    let content =
      b(
        "mission",
        ic("map") +
          "<span><small>" +
          reg.name +
          " · " +
          (hard ? "Hard" : "Normal") +
          "</small><strong>" +
          current.name +
          "</strong></span>" +
          ic("arrow"),
        "mission",
        title("Change mission or view intel · " + current.name),
      ) +
      b(
        "leader",
        (leader < 0 ? ic("auto") : photo(leader)) +
          "<span><small>Start on</small><strong>" +
          (leader < 0 ? "Auto" : name(leader)) +
          "</strong></span>" +
          ic("down"),
        "leader",
        title("Choose who you control at the start"),
      ) +
      b("start", "Start battle" + ic("go"), "primary");
    if (draft)
      content =
        '<div class="before">' +
        (draft.type === "swap"
          ? photo(selected()) + ic("go") + photo(shown()[lane])
          : emblem(preview())) +
        "<span><small>" +
        (draft.type === "swap"
          ? name(selected()) + " → " + name(shown()[lane])
          : "New lineup") +
        "</small><strong>" +
        (draft.type === "swap"
          ? M[shown()[lane]].role + " · " + M[shown()[lane]].ability
          : names(shown())) +
        "</strong></span></div>" +
        b("cancel", "Cancel", "cancel") +
        b(
          "confirm",
          (draft.type === "swap"
            ? "Swap in " + name(shown()[lane])
            : "Equip combo") + ic("check"),
          "primary",
        );
    $("footer").innerHTML = content;
    $("footer").classList.toggle("preview", !!draft);
  }
  function draw() {
    const last = root.activeElement?.dataset?.do,
      o = $("#panel"),
      y = o.scrollTop;
    header();
    paintSquad();
    nav();
    o.innerHTML =
      tab === "swap"
        ? mercGrid()
        : tab === "gear"
          ? gear()
          : tab === "orders"
            ? ordersTab()
            : comboPanel();
    foot();
    o.scrollTop = y;
    if (last && !root.activeElement)
      $('[data-do="' + last + '"]')?.focus({ preventScroll: true });
  }
  function dialog(heading, body, cl = "") {
    pop.className = cl;
    pop.innerHTML =
      '<div class="dialogTop"><h2 id="dialogTitle">' +
      heading +
      "</h2>" +
      b("close", ic("x"), "minor", title("Close")) +
      '</div><div class="dialogBody">' +
      body +
      "</div>";
    if (!pop.open) pop.showModal();
  }

  function showPlans() {
    const storage = profile.stored
      ? "Changes save automatically on this device."
      : "Storage unavailable. Changes last for this session.";
    dialog(
      "Squad plan",
      '<div class="choices">' +
        profile.plans
          .map((p, i) =>
            b(
              "plan " + i,
              "<div><strong>" +
                planNames[i] +
                "</strong><small>" +
                (i === profile.active
                  ? names(squad())
                  : p
                    ? names(
                        p.team
                          .slice()
                          .sort((a, b) => p.items[a].lane - p.items[b].lane),
                      )
                    : "Copy current squad") +
                "</small></div>" +
                (profile.active === i ? ic("check") : ic("arrow")),
              "choice",
              active(i === profile.active),
            ),
          )
          .join("") +
        "</div><p>Each plan remembers its lineup, gear, orders and combo. " +
        storage +
        "</p>",
    );
  }
  function leaderSelect() {
    dialog(
      "Start in control",
      '<div class="choices">' +
        [-1, ...squad()]
          .map((i) =>
            b(
              "startAs " + i,
              (i < 0 ? ic("auto") : photo(i)) +
                "<div><strong>" +
                (i < 0 ? "Auto" : name(i)) +
                "</strong><small>" +
                (i < 0
                  ? "The squad fights on its own"
                  : M[i].role + " · " + M[i].ability) +
                "</small></div>" +
                (i === leader ? ic("check") : ""),
              "choice",
              active(i === leader),
            ),
          )
          .join("") +
        "</div><p>In battle you can take over any fighter with one tap.</p>",
    );
  }
  const resetScroll = () => ($("#panel").scrollTop = 0);
  function act(action) {
    const [key, val] = action.split(" "),
      n = Number(val);
    switch (key) {
      case "close":
        return pop.close();

      case "about":
        return dialog(
          "Squad guide",
          '<p>Pick a fighter, then tap a reserve to preview a swap. A chain marks a combo partner. A lock opens a recruitment trial.</p><p>Tap your combo to see all 24 moves. Change your starting fighter with <b>Start on</b>. Tap the mission to see waves, trials and regions.</p><div class="choices">' +
            b("sound", isMuted() ? "Turn sound on" : "Mute sound", "choice") +
            b("help", "Field guide & settings" + ic("arrow"), "choice") +
            "</div>",
        );
      case "sound":
        onSound();
        return act("about");
      case "help":
        hide();
        onHelp(mission, hard);
        return;
      case "inspect":
        inspection = rememberPlans(profile);
        hide();
        onInspect(selected(), cat, mission, hard);
        return;
      case "plans":
        return showPlans();
      case "leader":
        return leaderSelect();
      case "startAs":
        if (leader !== n) {
          save();
          leader = n;
        }
        pop.close();
        break;
      case "mission":
        return desk.open(mission, hard);
      case "trials":
        return desk.open(
          mission,
          hard,
          nextRecruit(mission, profile, stars).kind,
        );
      case "intel":
        hide();
        onLegacy("intel", mission, hard, {});
        return;
      case "start":
        if (!draft) {
          hide();
          onPlay(mission, hard, leader);
        }
        return;
      case "undo":
        undo();
        break;
      case "plan":
        if (profile.active !== n) {
          save();
          switchPlan(profile, n);
          lane = 0;
          draft = null;
          filter = false;
          leader = -1;
          resetScroll();
        }
        pop.close();
        break;
      case "slot": {
        // A recruit can be moved to another lane before committing the swap.
        const incoming = draft?.type === "swap" ? shown()[lane] : null;
        lane = n;
        draft =
          incoming == null ? null : { type: "swap", team: withMerc(incoming) };
        if (tab === "combos") tab = "swap";
        resetScroll();
        break;
      }
      case "tab":
        tab = val;
        draft = null;
        resetScroll();
        break;
      case "filter":
        draft = null;
        filter = !filter;
        resetScroll();
        break;
      case "merc":
        if (!owned(n)) return desk.open(mission, hard, n);
        draft =
          shown()[lane] === n ? null : { type: "swap", team: withMerc(n) };
        says(
          draft
            ? name(n) +
                " in place of " +
                name(selected()) +
                ". " +
                (preview()?.name || "No combo")
            : "Preview cancelled",
        );
        break;
      case "cancel":
        draft = null;
        break;
      case "confirm": {
        if (!draft) return;
        save();
        const c = preview(),
          incoming = shown();
        const applied =
          draft.type === "swap"
            ? substitute(profile, selected(), incoming[lane])
            : equipCombo(profile, draft.comboId);
        if (!applied) {
          history.pop();
          return;
        }
        if (!incoming.includes(leader)) leader = -1;
        says(
          "Squad updated. " + names(incoming) + ". " + (c?.name || "No combo"),
        );
        tab = "swap";
        filter = false;
        draft = null;
        resetScroll();
        break;
      }
      case "combos":
        if (draft) {
          const c = preview(),
            prev = equipped();
          return dialog(
            "Combo preview",
            '<div class="summary">' +
              emblem(c) +
              "<strong>" +
              (c?.name || "No combo") +
              "</strong><small>" +
              (c ? names(c.members) : names(shown())) +
              "</small><p>" +
              (c?.description ||
                "These three fighters have no shared attack. Their personal abilities still work.") +
              "</p>" +
              (prev && c !== prev
                ? "<p>Replaces " +
                  prev.name +
                  " with " +
                  names(prev.members) +
                  ".</p>"
                : "") +
              b("close", "Back to preview", "primary") +
              "</div>",
          );
        }
      case "back":
        tab = tab === "combos" ? "swap" : "combos";
        mode = "all";
        draft = null;
        resetScroll();
        break;

      case "move": {
        const c = combos[n],
          missing = c.members.find((i) => !owned(i));
        if (missing != null) return desk.open(mission, hard, missing);
        draft =
          c === equipped() || draft?.comboId === c.id
            ? null
            : {
                type: "combo",
                team: byLane(comboTeam(profile, c)),
                comboId: c.id,
              };
        break;
      }
      case "mode":
        mode = val;
        draft = null;
        resetScroll();
        break;
      case "cat":
        cat = val;
        resetScroll();
        break;
      case "equip":
        if (kit(selected())[cat] !== n) {
          save();
          equipItem(profile, selected(), cat, n);
          says(
            "Equipped " + options(cat, selected(), kit(selected()).level)[n][0],
          );
        }
        break;
      case "order":
        if (kit(selected()).order !== orders[n]) {
          save();
          setOrder(profile, selected(), orders[n]);
        }
        break;
      case "lane":
        if (lane !== n) {
          save();
          setLane(profile, selected(), n);
          lane = n;
        }
        break;
    }
    draw();
  }
  root.addEventListener("click", (e) => {
    const el = e.target.closest("[data-do]");
    if (el) act(el.dataset.do);
  });
  pop.addEventListener("click", (e) => {
    if (e.target === pop) pop.close();
  });
  function hide() {
    if (pop.open) pop.close();
    desk.close();
    host.hidden = true;
  }
  function open(site, difficulty, { focus, trial, keep = false, view } = {}) {
    host.hidden = false;
    mission = site;
    hard = difficulty;
    if (!keep) {
      history = [];
      lane = 0;
      leader = -1;
      filter = false;
      cat = "weapon";
      tab = "swap";
      mode = "all";
      resetScroll();
    }
    if (inspection) {
      if (
        keep &&
        JSON.stringify(inspection) !== JSON.stringify(rememberPlans(profile))
      ) {
        save();
        history[history.length - 1].plans = inspection;
      }
      inspection = null;
    }
    if (view) tab = view;
    if (!profile.team.includes(leader)) leader = -1;
    draft = null;
    if (focus != null && owned(focus)) {
      if (squad().includes(focus)) lane = member(focus).lane;
      else draft = { type: "swap", team: withMerc(focus) };
    }
    draw();
    if (trial != null) desk.open(site, hard, trial);
  }
  function key(e) {
    if (pop.open || document.querySelector(".missionDesk[open]")) return;
    if (e.repeat || e.altKey || e.metaKey || e.ctrlKey) return;
    const k = e.key.toLowerCase();
    if (k === " " && root.activeElement?.tagName === "BUTTON") return;
    const shortcut = {
      x: "combos",
      m: "mission",
      u: "trials",
      t: "tab swap",
      g: "tab orders",
      b: "tab gear",
      i: "intel",
      p: "help",
      " ": "start",
    }[k];
    if (k === "escape")
      act(draft ? "cancel" : tab === "combos" ? "back" : "tab swap");
    else if (/^[0-3]$/.test(k) && !draft)
      act("startAs " + (k === "0" ? -1 : profile.team[Number(k) - 1]));
    else if (shortcut) {
      e.preventDefault();
      act(shortcut);
    } else if ((k === "arrowleft" || k === "arrowright") && !draft) {
      e.preventDefault();
      save();
      mission =
        route[
          (route.indexOf(mission) +
            (k === "arrowleft" ? route.length - 1 : 1)) %
            route.length
        ];
      draw();
    }
  }
  return {
    get active() {
      return !host.hidden;
    },
    returnFromDetails({ site, difficulty, what, fromDesk, candidate }) {
      host.hidden = false;
      if (what === "selected") return selectMission(site, difficulty);
      if (what === "orders" || what === "combos" || what === "roster") {
        tab = what === "roster" ? "swap" : what;
        draft = null;
        resetScroll();
      }
      draw();
      if (what === "recruits") desk.open(site, difficulty, candidate);
      else if (fromDesk.picker && what === "back")
        desk.open(site, difficulty, fromDesk.trial);
    },
    get site() {
      return mission;
    },
    get difficulty() {
      return hard;
    },
    open,
    hide,
    key,
    fit() {
      boxes = null;
      dirty = true;
    },
    draw(dt, reduced) {
      if (!boxes)
        boxes = Array.from(root.querySelectorAll(".model"), (el) =>
          el.getBoundingClientRect(),
        );
      if (reduced && !dirty) return;
      if (!reduced) clock += dt;
      if (!dirty && clock - lastFrame < 1 / 35) return;
      studio().drawHome(clock, boxes);
      lastFrame = clock;
      dirty = false;
    },
  };
}
