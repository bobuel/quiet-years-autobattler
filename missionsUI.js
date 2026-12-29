import { roster, enemyIntel } from "./battle.mjs";
import { missions, route, regionOf, regions, bossAt } from "./campaign.mjs";
import {
  contracts,
  nextRecruit,
  forKind,
  canPlay,
  isBossTrial,
  trialsAt,
} from "./contracts.mjs";
import { available, hasCrest, trialLoadouts } from "./progress.mjs";

const btn = (act, label, selected) =>
  `<button data-act="${act}"${selected == null ? "" : ` aria-pressed="${selected}"`}>${label}</button>`;
const rating = (score) =>
  `<span class="medals" aria-label="${score} of 3 stars">${"★".repeat(score)}<span>${"★".repeat(3 - score)}</span></span>`;

// Mission and difficulty changes stay local until the player selects a fight.
// Trials use mercenary IDs. They share locations but never campaign scores.
export function missionDesk({
  profile,
  stars,
  portrait,
  onSelect,
  onLaunch,
  onIntel,
  onReturn,
  onMap,
}) {
  const dialog = document.createElement("dialog");
  dialog.className = "missionDesk";
  dialog.setAttribute("aria-label", "Missions");
  dialog.innerHTML = `
    <div class="deskHeading">
      <h2>Missions</h2>
      ${btn("map", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17m6-14v17"/></svg>Map')}
      <button data-act="back" aria-label="Back to squad" autofocus>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>
      </button>
    </div>
    <div class="deskTabs" role="group" aria-label="Mission type"></div>
    <div class="deskOptions" role="group" aria-label="Choose a mission"></div>
    <div class="deskInfo" aria-live="polite"></div>
    <div class="deskButtons">
      <div class="deskMode" role="group" aria-label="Difficulty">
        ${btn("normal", "Normal")}${btn("hard", "Hard")}
      </div>
      <div class="deskAction"></div>
    </div>`;
  document.body.append(dialog);
  const find = (selector) => dialog.querySelector(selector),
    tabs = find(".deskTabs"),
    options = find(".deskOptions"),
    info = find(".deskInfo"),
    action = find(".deskAction");
  let site, hard, trial;

  function list() {
    const scores = hard ? profile.hardStars : stars;
    const ready = contracts.filter(
      (c) => canPlay(c, profile, stars) && !available(profile, c.kind),
    );
    tabs.innerHTML =
      btn(
        "campaign",
        `Campaign <small>${scores.reduce((n, v) => n + v, 0)}/${missions.length * 3} ★</small>`,
        !trial,
      ) +
      btn(
        "trials",
        ready.length ? `Trials <small>${ready.length} ready</small>` : "Trials",
        !!trial,
      );
    if (trial) {
      options.innerHTML = contracts
        .map((c) => {
          const status = available(profile, c.kind)
            ? "Hired"
            : canPlay(c, profile, stars)
              ? "Ready"
              : "Locked";
          return `<button data-choice="${c.kind}" data-state="${status}" aria-pressed="${c === trial}">
          ${portrait(c.kind)}
          <span><small>${roster[c.kind].name} · ${status}</small><strong>${c.title}</strong></span>
        </button>`;
        })
        .join("");
    } else {
      options.innerHTML = route
        .map((i) => {
          const r = regionOf(i),
            region = regions[r],
            crest = bossAt(i) && hasCrest(profile, r, hard);
          return `<button data-choice="${i}" aria-pressed="${site === i}">
          <i style="background:${region.color}"></i>
          <span><small>${region.name}${rating(scores[i])}</small>
            <strong>${missions[i].name}${crest ? '<em title="Crest earned" aria-label="Crest earned">✓</em>' : ""}</strong>
          </span>
        </button>`;
        })
        .join("");
    }
  }

  function guest(c) {
    const k = roster[c.kind],
      place = missions[c.site].name;
    let tip;
    if (canPlay(c, profile, stars)) {
      const lineup = trialLoadouts(profile, c.kind)
        .sort((a, b) => a.lane - b.lane)
        .map(({ kind }) =>
          kind === c.kind ? `<b>${roster[kind].name}</b>` : roster[kind].name,
        );
      tip = `Play as ${k.name} · ${lineup.join(" / ")}`;
    } else {
      tip = isBossTrial(c)
        ? `Defeat ${k.name} at ${place} to earn the crest.`
        : `Win ${place} to unlock this trial.`;
    }
    return `<p class="deskTip">${tip}</p><p>${c.story}</p><p><b>${k.ability}</b> · ${c.move}</p>`;
  }

  function briefing() {
    const region = regions[regionOf(site)],
      m = missions[site];
    let waves = "";
    for (let w = 1; w <= (trial ? 2 : 3); w++) {
      const foes = enemyIntel(site, w, hard, trial?.kind);
      waves += `<div class="deskWave"><small>Wave ${w}</small><span>${foes.map((f) => f.role).join(" · ")}</span></div>`;
    }
    const rewards = trialsAt(site).filter((c) => !available(profile, c.kind));
    const rewardText = rewards.length
      ? rewards.map((c) => roster[c.kind].name).join(" & ") +
        (rewards.length > 1 ? " trials" : " trial")
      : "";
    const crest = bossAt(site)
      ? hasCrest(profile, regionOf(site), hard)
        ? "✓ Crest earned"
        : "Win to earn the crest"
      : "";
    const hint = [crest, rewardText].filter(Boolean).join(" · ");
    info.innerHTML = `<small>${trial ? `${m.name} · ${roster[trial.kind].name}` : `${region.faction} · ${m.level}`}</small>
      <h2>${trial?.title ?? m.name}</h2>
      ${trial ? guest(trial) : `<p>${m.tip}</p>${hint ? `<p class="deskTip">${hint}</p>` : ""}`}${waves}`;
    info.scrollTop = 0;
    find('[data-act="hard"]').setAttribute("aria-pressed", hard);
    find('[data-act="normal"]').setAttribute("aria-pressed", !hard);
    let play = btn("select", "Select mission");
    if (trial) {
      play = canPlay(trial, profile, stars)
        ? btn(
            "launch",
            available(profile, trial.kind) ? "Replay trial" : "Start trial",
          )
        : btn("unlock", "View " + m.short);
    }
    action.innerHTML = btn("intel", "Enemy intel") + play;
  }

  function render() {
    const previous = document.activeElement?.dataset.act;
    list();
    briefing();
    const chosen = options.querySelector('[aria-pressed="true"]');
    options.scrollTop =
      chosen.offsetTop - (options.clientHeight - chosen.offsetHeight) / 2;
    if (previous)
      find(`[data-act="${previous}"]`)?.focus({ preventScroll: true });
  }
  function close() {
    dialog.close();
  }
  function leave() {
    close();
    onReturn();
  }
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    leave();
  });
  dialog.addEventListener("keydown", (e) => e.stopPropagation());
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) {
      const box = dialog.getBoundingClientRect();
      if (
        e.clientX < box.left ||
        e.clientX > box.right ||
        e.clientY < box.top ||
        e.clientY > box.bottom
      )
        leave();
      return;
    }
    const target = e.target.closest("button");
    if (!target) return;
    if (target.dataset.choice != null) {
      const id = Number(target.dataset.choice);
      trial = trial ? forKind(id) : null;
      site = trial?.site ?? id;
      options
        .querySelector('[aria-pressed="true"]')
        .setAttribute("aria-pressed", false);
      target.setAttribute("aria-pressed", true);
      target.scrollIntoView({ block: "nearest" });
      return briefing();
    }
    switch (target.dataset.act) {
      case "back":
        return leave();
      case "map":
        close();
        return onMap(site, hard);
      case "intel":
        close();
        return onIntel(site, hard, trial?.kind ?? null);
      case "select":
        close();
        return onSelect(site, hard);
      case "launch":
        if (!canPlay(trial, profile, stars)) return;
        close();
        return onLaunch(trial.kind, hard);
      case "unlock":
      case "campaign":
        trial = null;
        break;
      case "trials":
        if (!trial) {
          const here = trialsAt(site);
          trial =
            here.find(
              (c) => !available(profile, c.kind) && canPlay(c, profile, stars),
            ) ??
            here.find((c) => !available(profile, c.kind)) ??
            here[0] ??
            nextRecruit(site, profile, stars);
        }
        site = trial.site;
        break;
      case "normal":
      case "hard":
        hard = target.dataset.act === "hard";
        break;
    }
    render();
  });
  return {
    open(index, difficulty, trialKind = null) {
      trial = forKind(trialKind) ?? null;
      site = trial?.site ?? index;
      hard = difficulty;
      dialog.showModal();
      render();
    },
    close,
  };
}
