import { buildKit, roster } from "./battle.mjs";
import {
  progress,
  available,
  ids,
  slots,
  nextReward,
  pathTier,
  unlocked,
  memberLoadout,
  equipItem,
  restoreStock,
} from "./progress.mjs";

export const finishes = ["Service issue", "Burnished copper", "Glacier steel"];
export const categories = {
  weapon: [
    "Weapon",
    "M2 11h14v3h-4l-1 3H8l1-3H7l-3 5H2zM14 11V9h4v2h4M8 7h5m-3 0v4",
  ],
  mod: ["Mod", "M8 7h10l3-3v16l-3-3H8l-4 2V5zM11 7v10m5-10v10"],
  armour: [
    "Armour",
    "M6 3l3-1q3 9 6 0l3 1 3 6-3 2v9l-6 2-6-2v-9L3 9zM9 12h6m-6 4h6",
  ],
  gear: [
    "Pack",
    "M5 21V8q0-4 4-4h6q4 0 4 4v13zM9 4V2h6v2M5 11h14M8 21v-6h8v6M5 12H2v7h3m14-7h3v7h-3",
  ],
  perk: [
    "Perk",
    "M12 2l3 6.5 7 .8-5.3 4.9 1.5 7L12 17.5l-6.2 3.7 1.5-7L2 9.3l7-.8Z",
  ],
  path: ["Skills", "M9 16h6v6H9zM2 2h6v6H2zM16 2h6v6h-6zM5 8v4h14V8M12 12v4"],
  finish: [
    "Finish",
    "M12 2S4 12 4 15a8 7 0 0 0 16 0C20 12 12 2 12 2M8 15q0 3 3 3",
  ],
};
const items = {
  weapon: [
    [
      ["Carbine", "Accurate, short bursts from cover."],
      ["Drum LMG", "Sustained fire with a longer reload."],
    ],
    [
      ["SMG", "Rapid fire to pin a single enemy."],
      ["Burst rifle", "Three rounds per trigger pull."],
    ],
    [
      ["Marksman", "Heavy single shots with high precision."],
      ["Lever rifle", "Faster follow-up shots with less damage."],
    ],
  ],
  mod: [
    [
      ["Standard fit", "Original barrel and magazine."],
      ["Braced barrel", "35% tighter spread."],
      ["Box magazine", "+8 rounds. Adds 0.35s to each reload."],
    ],
    [
      ["Standard fit", "Original magazine and reload speed."],
      ["Quick magazine", "4 fewer rounds. Reload 0.4s faster."],
      ["Extended magazine", "+8 rounds. Adds 0.4s to each reload."],
    ],
    [
      ["Standard fit", "Original barrel and scope."],
      ["Precision scope", "45% tighter spread."],
      ["Light barrel", "20% shorter shot interval. 25% wider spread."],
    ],
  ],
  armour: [
    ["Field jacket", "Standard movement and protection."],
    ["Light webbing", "Roll again 0.6s sooner."],
    ["Heavy plating", "+24 health. Walk 15% slower."],
  ],
  gear: [
    ["Tool pack", "Shield repairs 25 HP on each intact barrier."],
    ["Trauma bag", "Heal restores 25 extra HP to the weakest ally."],
    ["Rangefinder", "+20% shot damage against aiming enemies."],
  ],
  perk: [
    [
      ["Bastion", "Shield lasts 6 seconds instead of 4."],
      [
        "Covering fire",
        "The first ally hit under Shield recovers 4s of ability cooldown.",
      ],
    ],
    [
      [
        "Target marking",
        "Pin a foe to give the next teammate hit +25% damage for 2s.",
      ],
      ["Aftercare", "Heal restores 6 more HP per second for 4s."],
    ],
    [
      ["Deadeye", "Your first headshot per magazine returns one round."],
      ["Disruptor", "Volley delays each target’s shot by 1s."],
    ],
  ],
  finish: finishes.map((name, i) => [
    name,
    [
      "Original paint and metalwork.",
      "Rare warm metal trim. Cosmetic only.",
      "Rare cold steel trim. Cosmetic only.",
    ][i],
  ]),
};
items.weapon.push(
  [
    ["Breach gun", "Heavy single shots at close range."],
    ["Drum cannon", "More rounds and faster fire with less damage per shot."],
  ],
  [
    ["Pulse rifle", "Precise three-round bursts."],
    ["Compact SMG", "Rapid automatic fire with a wider spread."],
  ],
  [
    ["Machine pistol", "Short magazine with rapid automatic fire."],
    ["Silent carbine", "Slower, steadier fire with heavier hits."],
  ],
);
items.mod.push(
  [
    ...items.mod[0].slice(0, 2),
    ["Box magazine", "+4 rounds. Adds 0.35s to each reload."],
  ],
  items.mod[0],
  items.mod[1],
);
items.gear.push(
  ["Blast pouch", "Extends grenade radius from 4.4 to 7 metres."],
  ["Drone battery", "Drone fires every 1s instead of 1.6s."],
  ["Field wrap", "Restore 18 HP on a successful slash."],
);
items.perk.push(
  [
    ["Shrapnel", "+20 grenade damage to nearby enemies."],
    ["Shockwave", "Delay each blast victim’s next shot by 1s."],
  ],
  [
    ["Overclock", "Double drone damage."],
    ["Payload", "+15 airstrike damage per enemy."],
  ],
  [
    ["Keen edge", "+35 damage on a successful slash."],
    ["Quickdraw", "Reload automatically on landing."],
  ],
);
items.weapon.push(
  [
    ["Rook carbine", "Accurate bursts at medium range."],
    ["Twilight SMG", "Faster, wider volleys from a larger magazine."],
  ],
  [
    ["Storm staff", "Heavy bolts of lightning."],
    ["Ember staff", "Faster casts with less damage per hit."],
  ],
  [
    ["Longbow", "Heavy arrows with low spread."],
    ["Shortbow", "Draw and loose faster for less damage."],
  ],
  [
    ["Tommy gun", "Drum-fed automatic fire."],
    ["Trench SMG", "Fast handling with a smaller magazine."],
  ],
  [
    ["Plasma rifle", "Focused plasma bolts."],
    ["Ion repeater", "Faster shots for sustained fire."],
  ],
  [
    ["Arm cannon", "Heavy shells with a slow cycle."],
    ["Gatling gun", "Faster fire with less damage per hit."],
  ],
);
const longMod = (first, second) => [
  ["Standard fit", "Original accuracy and speed."],
  [first, "45% tighter spread."],
  [second, "20% shorter shot interval. 25% wider spread."],
];
items.mod.push(
  items.mod[0],
  longMod("Focus lens", "Quick cast"),
  longMod("Horn sight", "Light string"),
  items.mod[1],
  items.mod[0],
  items.mod[3],
);
items.gear.push(
  ["Caller’s whistle", "Flock deals +10 per pass to your target."],
  ["Focus orb", "+20 lightning damage to the first target."],
  ["Deep quiver", "Carry three more arrows."],
  ["Ammo sling", "Rampage lasts one second longer."],
  ["Relay pack", "+10 damage per hacked shot."],
  ["Repair kit", "Quake restores 25 HP to intact cover."],
);
items.perk.push(
  [
    ["Black wings", "+5 damage per Flock hit."],
    ["Shriek", "The last pass pins enemies again."],
  ],
  [
    ["Charged", "+10 damage per lightning hit."],
    ["Siphon", "Recover 8 HP per foe struck by Tempest."],
  ],
  [
    ["Fire arrows", "+5 damage per Arrow rain hit."],
    ["Bodkin", "Arrow rain pierces armour."],
  ],
  [
    ["Vendetta", "Rampage doubles shot damage."],
    ["Iron nerve", "Take half damage during Rampage."],
  ],
  [
    ["Feedback", "Each forced shot shocks its shooter for 15."],
    ["Override", "Hacked shots pierce armour."],
  ],
  [
    ["Aftershock", "+15 damage per Quake hit."],
    ["Piston", "Restore 10 HP per foe hit by Quake."],
  ],
);

// A recruited commander has the same equipment slots as the rest of the squad.
items.weapon.push(
  [
    ["Repeater", "Five-round bursts with a steady kick."],
    ["Drum rifle", "Longer bursts from a forty-round drum."],
  ],
  [
    ["Harpoon gun", "Heavy single spears with a narrow spread."],
    ["Twin spears", "Fire in pairs with a faster reload."],
  ],
  [
    ["Forge cannon", "Heavy shells fired in pairs on Auto."],
    ["Slag launcher", "Faster three-round bursts with a wider spread."],
  ],
  [
    ["Greatbow", "High damage and pinpoint accuracy."],
    ["Crossbow", "Fast, light bolts fired in pairs on Auto."],
  ],
  [
    ["Veil staff", "Paired bolts of spirit energy."],
    ["Spirit wand", "Lighter three-bolt volleys and a faster reload."],
  ],
  [
    ["Royal rifle", "Three-round bursts with high precision."],
    ["Gilded SMG", "Rapid fire from a thirty-round magazine."],
  ],
);
items.mod.push(
  items.mod[0],
  longMod("Range sight", "Light shaft"),
  items.mod[3],
  longMod("Horn sight", "Light string"),
  longMod("Focus lens", "Quick cast"),
  items.mod[0],
);
items.gear.push(
  ["Hot rounds", "Each Barrage round deals 5 extra damage."],
  ["Barbed tips", "Each Harpoon deals 20 extra damage."],
  ["Fuel tank", "Meltdown deals 10 extra damage per pulse to the main target."],
  ["Broadheads", "Hunt deals 30 extra damage."],
  ["Soul crystal", "Siphon drains 10 extra HP per target."],
  ["Royal seal", "Each Edict shot deals 12 extra damage."],
);
items.perk.push(
  [
    ["Last word", "The final Barrage round deals 45 extra damage."],
    ["Steel jacket", "Barrage pierces armour."],
  ],
  [
    ["Anchor chain", "Harpoon pins both foes instead of delaying their shots."],
    ["Deep hooks", "Harpoon delays attacks for 2s instead of 1s."],
  ],
  [
    ["White heat", "Meltdown deals 8 extra damage per hit."],
    ["Molten core", "Meltdown ignores armour."],
  ],
  [
    ["Quarry", "Hunt marks grant 50% bonus damage instead of 25%."],
    ["Snare", "Hunt also pins the target."],
  ],
  [
    ["Blood pact", "Siphon heals for 75% of the damage dealt."],
    ["Wither", "Siphon ignores armour."],
  ],
  [
    ["Royal guard", "Edict protects the squad for 3s instead of 2s."],
    ["Decree", "Every shot ordered by Edict pierces armour."],
  ],
);
const glyph = (p) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + p + '"/></svg>';
const checkmark = glyph("M4 12l5 5L20 6"),
  lock = glyph("M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 15v2");
const $ = (id) => document.getElementById(id);

export function options(slot, i, level) {
  const rank = Math.max(1, pathTier(level));
  if (slot === "gear")
    return [
      ["Standard pack", "Basic field supplies."],
      ["Ammo satchel", "Reload 20% faster."],
      items.gear[i],
    ];
  if (slot === "perk")
    return [
      ["No perk", roster[i].ability + " uses its standard effect."],
      ...items.perk[i],
    ];
  if (slot === "path")
    return [
      ["Unassigned", "Ranks advance at levels 6, 8 and 10."],
      ["Assault", "+" + rank * 5 + "% weapon damage  ·  5 / 10 / 15%"],
      ["Support", "−" + rank * 10 + "% ability cooldown  ·  10 / 20 / 30%"],
    ];
  return ["weapon", "mod"].includes(slot) ? items[slot][i] : items[slot];
}

export function createArmoury(studio, profile, cards, back) {
  let bench,
    selected = 0,
    slot = "weapon",
    inspect = 0,
    angle = -0.21,
    pointer = null,
    time = 0;
  const layer = $("locker");
  const portraits = cards.map((card, i) => {
    const b = document.createElement("button");
    b.innerHTML =
      '<img alt="" src="' +
      card.querySelector("img").src +
      '"><span>' +
      roster[i].name +
      "<small></small></span>";
    b.dataset.hero = i;
    b.onclick = () => choose(i);
    $("crew").append(b);
    return b;
  });
  const tabs = Object.entries(categories).map(([key, [name, path]]) => {
    const b = document.createElement("button");
    b.dataset.slot = key;
    b.innerHTML = glyph(path) + name;
    b.onclick = () => openSlot(key);
    $("tabs").append(b);
    return b;
  });
  const category = (i) => Math.floor(i / 6);
  const crewPages = () =>
    [0, 1, 2]
      .map((page) =>
        ids
          .map((_, i) => i)
          .filter((i) => available(profile, i) && category(i) === page),
      )
      .filter((page) => page.length);
  const pageIds = () => crewPages().find((page) => page.includes(selected));
  $("moreCrew").onclick = () => {
    const pages = crewPages(),
      index = pages.findIndex((page) => page.includes(selected));
    choose(pages[(index + 1) % pages.length][0]);
  };
  function choose(i) {
    if (!available(profile, i)) return;
    const pages = crewPages(),
      index = pages.findIndex((page) => page.includes(i));
    $("moreCrew").hidden = pages.length < 2;
    $("moreCrew").innerHTML =
      index + 1 + "/" + pages.length + glyph("M8 4l8 8-8 8");
    $("moreCrew").setAttribute(
      "aria-label",
      "Next armoury page · " +
        ["Starters", "Mercenaries", "Bosses"][
          category(pages[(index + 1) % pages.length][0])
        ],
    );
    selected = i;
    angle = -0.21;
    const m = profile.members[ids[i]];
    const { level, xp, need, fill } = progress(m);
    $("survivor").textContent = roster[i].name;
    $("role").textContent = roster[i].role + "   /   " + roster[i].ability;
    $("xp").textContent = need ? xp + " / " + need + " XP" : "Max level";
    $("xpBar").style.width = fill * 100 + "%";
    $("next").textContent = need
      ? "Lv " + (level + 1) + " · " + nextReward(level + 1)
      : "Mastery complete";
    portraits.forEach((card, j) => {
      card.hidden = !pages[index].includes(j);
      card.setAttribute("aria-pressed", String(i === j));
      card.querySelector("small").textContent =
        "LV " + progress(profile.members[ids[j]]).level;
    });
    openSlot(slot);
  }
  function openSlot(key) {
    slot = key;
    tabs.forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.slot === key)),
    );
    const m = profile.members[ids[selected]];
    const opts = options(key, selected, progress(m).level);
    const list = $("pieces");
    list.replaceChildren();
    opts.forEach(([title, desc], i) => {
      const b = document.createElement("button");
      b.innerHTML =
        '<span class="partIcon">' +
        glyph(categories[key][1]) +
        "</span><span><b>" +
        title +
        "</b><small>" +
        desc +
        "</small></span><em></em>";
      b.onclick = () => preview(i);
      if (key === "finish" && i)
        b.classList.add(i === 1 ? "copper" : "glacier");
      list.append(b);
    });
    preview(m[slot]);
  }
  function preview(index) {
    inspect = index;
    const member = profile.members[ids[selected]],
      base = memberLoadout(profile, selected),
      draft = { ...base, [slot]: index };
    if (slot === "gear") angle = -Math.PI + 0.44;
    else if (Math.abs(angle) > 1.7 && slot !== "armour") angle = -0.21;
    bench.show(selected, draft);
    const current = buildKit(selected, base),
      next = buildKit(selected, draft);
    const equipped = base[slot] === index,
      available = unlocked(member, slot, index);
    Array.from($("pieces").children).forEach((b, i) => {
      const locked = !unlocked(member, slot, i);
      b.classList.toggle("worn", base[slot] === i);
      b.classList.toggle("locked", locked);
      b.setAttribute("aria-pressed", String(i === index));
      b.querySelector("em").innerHTML = locked
        ? lock + " Lv " + slots[slot][i]
        : base[slot] === i
          ? checkmark + " On"
          : "";
    });
    const stats = [
      ["Health", "hp", ""],
      ["Damage", "damage", ""],
      ["Rounds", "mag", ""],
      ["Reload", "load", "s"],
      [current.ability, "cooldown", "s"],
    ];
    $("stats").innerHTML = stats
      .map(([label, key, unit]) => {
        const v = Number(next[key].toFixed(2)),
          now = Number(current[key].toFixed(2)),
          diff = v !== now;
        const good = v > now !== ["load", "cooldown"].includes(key);
        return (
          "<div><small>" +
          label +
          '</small><b class="' +
          (diff ? (good ? "better" : "worse") : "") +
          '">' +
          (diff ? "<del>" + now + "</del> " : "") +
          v +
          unit +
          "</b></div>"
        );
      })
      .join("");
    $("wear").disabled = equipped || !available;
    $("wear").innerHTML = equipped
      ? checkmark + " Equipped"
      : available
        ? "Equip"
        : lock + " Level " + slots[slot][index];
    $("saveState").textContent = !profile.stored
      ? "Session only · Storage unavailable"
      : !available
        ? slot === "finish"
          ? "Rare drop or level " + slots[slot][index]
          : "Preview · Earn XP to unlock"
        : equipped
          ? "Saved on this device"
          : "Preview · Free to swap";
    $("standard").disabled = Object.keys(slots).every((k) => !member[k]);
    // Portrait phones stack the turntable above a list of two or three items.
    // Switching tabs changes the space available for the survivor.
    fit();
  }
  $("wear").onclick = () => {
    if (equipItem(profile, selected, slot, inspect)) preview(inspect);
  };
  $("standard").onclick = () => {
    restoreStock(profile, selected);
    choose(selected);
  };
  $("leave").onclick = back;
  $("rotate").onclick = () => {
    angle += Math.PI;
  };
  const pad = $("model");
  pad.onpointerdown = (e) => {
    if (pointer || e.target.closest("button")) return;
    pointer = { id: e.pointerId, x: e.clientX, angle };
    pad.setPointerCapture(e.pointerId);
  };
  pad.onpointermove = (e) => {
    if (pointer?.id === e.pointerId)
      angle = pointer.angle + (e.clientX - pointer.x) * 0.015;
  };
  pad.onlostpointercapture = () => (pointer = null);
  function fit() {
    if (!layer.hidden) bench.fit($("model").getBoundingClientRect());
  }
  return {
    get active() {
      return !layer.hidden;
    },
    open(i, category = "weapon", item) {
      bench ||= studio();
      layer.hidden = false;
      slot = category;
      choose(i);
      if (item != null) preview(item);
      $("rack").scrollTop = 0;
      $("leave").focus({ preventScroll: true });
    },
    hide() {
      layer.hidden = true;
      pointer = null;
    },
    key(k) {
      if (k === "escape" || k === "b") back();
      else if (/^[1-6]$/.test(k)) choose(pageIds()[+k - 1]);
      else if (k === "arrowleft" || k === "arrowright")
        angle += k === "arrowleft" ? -0.39 : 0.39;
    },
    fit,
    draw(dt, reduced) {
      if (!reduced) time += dt;
      bench.draw(angle, time);
    },
  };
}
