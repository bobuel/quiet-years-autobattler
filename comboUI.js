import { roster } from "./battle.mjs";
import { combos, resolveCombo } from "./combos.mjs";
import {
  available,
  comboTeam,
  equipCombo,
  ids,
  memberLoadout,
} from "./progress.mjs";

const $ = (id) => document.getElementById(id);
const name = (kind) => roster[kind].name;
const partners = (c) => c.members.map(name).join(" + ");
const size = (c) => (c.members.length === 3 ? "Trio" : "Duo");

// The same insignia follows a technique from the squad preview to the firing line.
export const styles = {
  guard: ["#ffcf76", "M6 7l6-2 6 2v5q0 4-6 7-6-3-6-7ZM9 11.5h6M12 8.5v6"],
  storm: ["#76e9ff", "M13 4 6 13h5l-1 7 8-10h-6zM6 7l1.2.6M18 17l-1-.6"],
  hunt: ["#a6ed86", "M6 18 17 7m-5 1 6-2-2 6m-9 2 3 3m-1-5 3 3M5 9q8-8 12 10"],
  fire: [
    "#ff9970",
    "M12 4Q7 9 7 14a5 5 0 0 0 10 0l-1-6-2 3zM12 12l-2 4 2 3 2-3z",
  ],
  drain: [
    "#d8a0ff",
    "M12 4q-8 9-4 13a5.6 5.6 0 0 0 8 0q2-2.3.3-5.2M12 4q0 7 4 4M11 11q-3 5 2 5",
  ],
  salvo: ["#ffdc8a", "M5 15l5-8m-2 11 8-13m-2 12 5-8M6 8h2m8 8h2"],
  team: ["#91dded", "M5 12l4-5 4 5-4 5ZM11 12l4-5 4 5-4 5Z"],
};
export function emblem(c) {
  const [ink, d] = styles[c?.style ?? "team"];
  return (
    '<svg aria-hidden="true" class="insignia" style="color:' +
    ink +
    '" viewBox="0 0 24 24"><path stroke-width="1.1" opacity=".75" d="M2 8V6l10-5 10 5v12l-10 5-10-5V8Z"/><path stroke-width="1.7" d="' +
    d +
    '"/></svg>'
  );
}
const tint = (node, c) =>
  node.style.setProperty("--ink", styles[c?.style ?? "team"][0]);
const html = (c, label) =>
  emblem(c) +
  "<span><small>" +
  label +
  "</small><b>" +
  (c?.name ?? "Find a combo") +
  "</b></span>";

export function comboHud(cards, svg) {
  const button = $("combo");
  let battle,
    recipe,
    state,
    last,
    until = 0;
  function cast(game, v) {
    until = game.time + v.duration + 0.68;
  }
  function active(game) {
    return battle === game && game.time < until && game.mode === "play";
  }
  function update(game) {
    const c = game.combo,
      ready = game.mode === "ready";
    if (battle !== game) {
      battle = game;
      recipe = null;
      until = 0;
      last = state = null;
    }
    const firing = active(game);
    const hide = !ready && (game.mode !== "play" || !c);
    if (button.hidden !== hide) button.hidden = hide;
    if (hide) return;
    const status = ready
      ? "menu"
      : firing
        ? "firing"
        : game.comboUsed
          ? "spent"
          : !game.comboMembers.every((h) => h.hp)
            ? "down"
            : game.comboReady
              ? "ready"
              : "charging";
    const pct = ready ? 0 : Math.min(100, Math.floor(100 * game.comboCharge));
    if (recipe === c && state === status && last === pct) return;
    if (recipe !== c || state !== status) {
      button.dataset.status = status;
      button.disabled = !ready && status !== "ready";
      button.innerHTML = html(c, "") + (ready ? svg("go") : "<i></i>");
      button.title = ready ? "Browse team combos (X)" : "Team combo (X)";
      if (c) button.title += " · " + partners(c) + " · " + c.description;
      tint(button, c);
      // Switch the existing control into a single cast notice. Keep the
      // centre of the screen free for flight paths and enemy warnings.
      if (firing) {
        const team = document.createElement("div");
        team.setAttribute("aria-hidden", "true");
        for (const id of c.members)
          team.append(cards[id].querySelector("img").cloneNode());
        button.append(team);
      }
      recipe = c;
      state = status;
    }
    const label = {
      menu: "Combos",
      firing: firing ? size(c) + " combo" : "",
      spent: "Combo used",
      down: "Partner down",
      ready: "Fire combo",
      charging: "Combo · " + pct + "%",
    }[status];
    button.querySelector("small").textContent = label;
    button.setAttribute(
      "aria-label",
      label + " · " + (c?.name ?? "Find a team combo"),
    );
    button.style.setProperty(
      "--fill",
      (status === "spent" || status === "down" ? 0 : pct) + "%",
    );
    last = pct;
  }
  return { cast, update, active };
}

const attacks = (n) => combos.filter((c) => c.members.length === n);
const lists = { Trios: attacks(3), Duos: attacks(2) };
// For duos the third slot is a real preview of the teammate who will remain.
export function comboBoard({
  profile,
  studio,
  btn,
  svg,
  refresh,
  exit,
  back,
  recruit,
}) {
  const link = $("opsCombo"),
    strip = $("lineup"),
    body = $("briefBody"),
    foot = $("briefFoot");
  let choice, filter, inspect;
  const equipped = () => resolveCombo(profile.team, profile.comboId);
  const missing = (c) => c.members.filter((id) => !available(profile, id));
  function options(key) {
    if (lists[key]) return lists[key];
    const active = equipped();
    if (inspect != null)
      return combos.filter((c) => c.members.includes(inspect));
    // Include nearby teams even when the current lineup has no combo.
    const score = (c) =>
      (c === active ? 100 : 0) -
      10 * c.members.filter((id) => !profile.team.includes(id)).length -
      missing(c).length;
    return [...combos].sort((a, b) => score(b) - score(a)).slice(0, 6);
  }
  function open(kind) {
    inspect = kind;
    const active = equipped();
    filter = kind != null || !active ? "Squad" : size(active) + "s";
    const pool = options(filter);
    choice = pool.includes(active)
      ? active
      : (pool.find((c) => !missing(c).length) ?? pool[0]);
  }
  function shortcut(tab, kind, show) {
    link.hidden = tab !== "orders" && tab !== "roster";
    if (link.hidden) return;
    const inspectOne = tab === "roster";
    const c = equipped();
    link.innerHTML =
      (inspectOne
        ? emblem(null) +
          "<span><small>" +
          name(kind) +
          "</small><b>Combos</b></span>"
        : html(c, "Combos")) + svg("go");
    link.onclick = show;
    tint(link, inspectOne ? null : c);
  }
  function show(c) {
    choice = c;
    refresh();
  }
  const preview = () =>
    comboTeam(profile, choice)
      .map((id, i) => ({
        ...memberLoadout(profile, id),
        lane: profile.members[ids[profile.team[i]]].lane,
      }))
      .sort((a, b) => a.lane - b.lane);
  function draw() {
    const active = equipped(),
      c = choice,
      locked = missing(c),
      pool = options(filter),
      page = Math.floor(pool.indexOf(c) / 6),
      pages = Math.ceil(pool.length / 6);
    const builds = preview();
    const swaps = builds.filter((b) => !profile.team.includes(b.kind)).length;
    const ink = styles[c.style][0];
    studio().formation(builds, -1, { members: c.members, color: ink });
    tint($("display"), c);
    tint(body, c);
    $("legend").innerHTML =
      "<small>" +
      (active === c ? "Equipped" : "Preview") +
      " · " +
      ["Alpha", "Bravo", "Charlie"][profile.active] +
      "</small><b>" +
      c.name +
      "</b>";
    strip.replaceChildren();
    for (const { kind } of builds) {
      const known = available(profile, kind);
      const part = c.members.includes(kind);
      const tile = btn(strip, "", () => {
        if (!known) return recruit(kind);
        inspect = kind;
        filter = "Squad";
        if (!part) choice = options(filter)[0];
        refresh();
      });
      tile.classList.toggle("partner", part);
      tile.dataset.member = kind;
      tile.innerHTML =
        "<span>" +
        name(kind) +
        "<small>" +
        (!known ? "Recruit ›" : part ? "Combo" : "Support") +
        "</small></span>";
      tile.title = known ? name(kind) + "'s combos" : "Recruit " + name(kind);
    }
    body.innerHTML =
      '<div id="comboHead"><div><small class="over">Team combos</small><b>' +
      combos.filter((x) => !missing(x).length).length +
      " / " +
      combos.length +
      ' unlocked</b></div><div id="comboFilters"></div></div>';
    for (const key of ["Squad", "Trios", "Duos"]) {
      btn(
        $("comboFilters"),
        key === "Squad" ? (inspect != null ? name(inspect) : "Top picks") : key,
        () => {
          filter = key;
          const list = options(filter);
          show(list.includes(c) ? c : list.includes(active) ? active : list[0]);
        },
        key === filter,
        "combo" + key,
      );
    }
    const grid = document.createElement("div");
    grid.id = "comboList";
    body.append(grid);
    for (const r of pool.slice(page * 6, page * 6 + 6)) {
      const locked = missing(r).length;
      const b = btn(
        grid,
        emblem(r) +
          "<span><b>" +
          r.name +
          "</b><small>" +
          partners(r) +
          "</small></span>" +
          (r === active ? svg("check") : locked ? svg("locked") : ""),
        () => show(r),
        c === r,
      );
      b.dataset.combo = r.id;
      b.classList.toggle("waiting", !!locked);
      b.title = partners(r) + " · " + r.description;
      b.setAttribute(
        "aria-label",
        r.name +
          " · " +
          partners(r) +
          (locked ? " · Locked" : r === active ? " · Active" : ""),
      );
    }
    if (pages > 1) {
      const nav = document.createElement("div");
      nav.id = "comboPages";
      foot.append(nav);
      for (const dir of [-1, 1]) {
        const cap = dir < 0 ? "Previous" : "Next";
        const b = btn(
          nav,
          svg("back"),
          () => show(pool[((page + dir + pages) % pages) * 6]),
          null,
          "combo" + cap,
        );
        b.setAttribute("aria-label", cap + " duos");
        if (dir === -1)
          nav.insertAdjacentHTML("beforeend", page + 1 + " / " + pages);
      }
    }
    body.insertAdjacentHTML(
      "beforeend",
      '<div id="comboDetail">' +
        emblem(c) +
        "<div><small>" +
        size(c) +
        " · " +
        (active === c
          ? "Equipped"
          : locked.length
            ? "Recruit " + locked.map(name).join(" + ")
            : swaps
              ? "Swap " + swaps + (swaps === 1 ? " fighter" : " fighters")
              : "Ready to equip") +
        "</small><h2>" +
        c.name +
        '</h2></div></div><p class="effect">' +
        c.description +
        '</p><p class="note">Land hits to charge. Tap or press X once per wave. Auto fires for you.</p>',
    );
    if (pages === 1) btn(foot, svg("back") + " Back", back, null, "comboBack");
    const label = locked.length
      ? "Recruit " + name(locked[0])
      : active === c
        ? "Done"
        : swaps
          ? "Field squad"
          : "Equip combo";
    const action = btn(
      foot,
      label + " " + svg(locked.length ? "go" : "check"),
      () => {
        if (locked.length) return recruit(locked[0]);
        if (active === c || equipCombo(profile, c.id)) exit();
      },
      null,
      "comboAction",
    );
    action.className = "primary";
    action.title = label + " · " + builds.map((b) => name(b.kind)).join(" / ");
  }
  function cycle(d) {
    const pool = options(filter);
    show(pool[(pool.indexOf(choice) + d + pool.length) % pool.length]);
  }
  return { shortcut, open, draw, cycle };
}
