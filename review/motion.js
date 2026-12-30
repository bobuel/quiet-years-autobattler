// A separate, save-free player for the same shots used by the replay checks.
// Only imported by review/replay.cjs. The game has no playback controls.
import { combos } from "../combos.mjs";
import { roster } from "../battle.mjs";
import { releaseTime } from "../comboMotion.mjs";

export function motionPlayer({ prepare, advance, render, calm }) {
  document.title = "The Quiet Years · Combat replay";
  const viewer = document.createElement("section");
  viewer.id = "playback";
  viewer.innerHTML = `
<style>
  main, #marks {display:none !important}
  #scene {pointer-events:none}
  #playback {position:fixed;inset:0;display:flex;flex-direction:column;justify-content:space-between;
    padding:max(env(safe-area-inset-top),3vh) max(env(safe-area-inset-left),3vw)
    max(env(safe-area-inset-bottom),3vh);font:700 clamp(14px,2vh,21px)/1.1 B,sans-serif}
  #playback div{display:flex;align-items:center;gap:.6em}
  #playback button,#playback select{white-space:nowrap;font:inherit;letter-spacing:.025em;
    text-transform:uppercase;min-height:42px;border:var(--line);border-radius:5px;color:#fff9ed;
    background:#101f2df5;padding:0 .75em;cursor:pointer}
  #playback #play{background:var(--g);color:#131d25;min-width:5.4em}
  #playback #move{font-size:1.25em;border-color:#ffca6699;color:var(--g)}
  #playback small{font-size:.92em;display:block;letter-spacing:.11em;color:var(--g);
    text-transform:uppercase;margin-bottom:.24em}
  #playback #people{text-shadow:0 1px 4px #000;flex:1}
  #playback #transport{background:#07131bee;padding:.6em;border:var(--line);
    border-radius:8px;align-self:center;width:min(100%,860px)}
  #playback input{min-width:32px;flex:1;accent-color:var(--g);cursor:pointer}
  #playback output{color:var(--g);width:6.25em;text-align:center;white-space:nowrap}
  @media(max-width:570px) {
    #playback #topbar {flex-wrap:wrap;justify-content:space-between}
    #playback #people{order:3;flex:auto;width:100%}
    #playback #transport{flex-wrap:wrap;justify-content:space-between}
    #playback input{order:-1;flex:auto;width:100%;margin:0;height:32px}
    #playback #move{max-width:62vw;font-size:1.04em}
  }
  @media(max-height:460px) {
    #playback #transport{padding:.24em}
    #playback button,#playback select{min-height:36px}
  }
</style>
<div id="topbar">
  <select id="move" aria-label="Team attack"></select>
  <span id="people"></span>
  <button id="effects" aria-pressed="true">Combo FX on</button>
</div>
<div id="transport">
  <button id="play">Play</button>
  <input type="range" min="0" max="84" step="1" aria-label="Frame" value="0">
  <output></output>
  <select id="rate" aria-label="Playback speed">
    <option value=".25">¼ speed</option><option value=".5" selected>½ speed</option>
    <option value="1">Full speed</option>
  </select>
</div>`;
  document.body.append(viewer);
  const find = (q) => viewer.querySelector(q);
  const choice = find("#move"),
    play = find("#play"),
    rate = find("#rate"),
    slider = find("input"),
    fx = find("#effects"),
    label = find("output");
  for (const n of [3, 2]) {
    const list = document.createElement("optgroup");
    list.label = n === 3 ? "Trios" : "Duos";
    for (const c of combos.filter((c) => c.members.length === n))
      list.append(new Option(c.name, c.id));
    choice.append(list);
  }
  choice.value = "skyfall";
  let last,
    index = -1,
    progress = 0,
    running = !calm,
    effects = true;
  let cues;
  function start() {
    const c = combos.find((c) => c.id === choice.value);
    const names = c.members.map((i) => roster[i].name);
    find("#people").innerHTML =
      "<small>The Quiet Years · Combat replay</small>" + names.join("  +  ");
    cues = c.members
      .map((k, j) => [Math.round(60 * releaseTime(c, k)), names[j]])
      .sort((a, b) => a[0] - b[0]);
    prepare(c, effects);
    index = 0;
  }
  function seek(frame) {
    if (frame < index || index < 0) start();
    advance(frame - index);
    render((frame - index) / 60);
    slider.value = index = frame;
    const actor = cues.findLast(([at]) => at <= frame)?.[1];
    const beat =
      frame < 36 ? actor || "Wind-up" : frame < 42 ? "Impact" : "Recovery";
    label.textContent = beat + " · " + String(frame).padStart(2, "0");
    slider.setAttribute("aria-valuetext", label.textContent);
  }
  function toggle(on) {
    running = on;
    play.textContent = on ? "Pause" : "Play";
    last = 0;
  }
  function animate(now) {
    if (running && last) {
      progress += Math.min(0.1, (now - last) / 1000) * 60 * Number(rate.value);
      if (progress >= 88) progress = 0;
      const frame = Math.min(84, Math.floor(progress));
      if (frame !== index) seek(frame);
    }
    last = now;
    requestAnimationFrame(animate);
  }
  play.onclick = () => toggle(!running);
  slider.oninput = () => {
    toggle(false);
    progress = Number(slider.value);
    seek(progress);
  };
  choice.onchange = () => {
    index = -1;
    progress = running ? 0 : 30;
    seek(progress);
    last = 0;
  };
  fx.onclick = () => {
    effects = !effects;
    fx.textContent = effects ? "Combo FX on" : "Combo FX off";
    fx.setAttribute("aria-pressed", String(effects));
    const frame = index;
    index = -1;
    seek(frame);
    last = 0;
  };
  window.onblur = () => toggle(false);
  window.onkeydown = null;
  window.onkeyup = null;
  toggle(running);
  progress = running ? 0 : 30;
  seek(progress);
  requestAnimationFrame(animate);
}
