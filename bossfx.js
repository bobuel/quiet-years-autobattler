import * as T from "three";
import { isBoss, guarded, intercept, behind } from "./battle.mjs";
import { regionOf, regions } from "./campaign.mjs";

const phaseNames = [
  "Six-round barrage",
  "Double harpoon",
  "Overheated core",
  "Quick draw",
  "Triple siphon",
  "Royal salvo",
];
const instructions = [
  "Roll out of the burst",
  "Roll to evade harpoons",
  "Shoot the open core",
  "Fire when he stops",
  "Duck to stop healing",
  "Clear the escort",
];

function cue(game, f, index) {
  if (f.hacked > 0) return "Hacked · Friendly fire";
  if (f.pinned) return "Pinned · Open fire";
  const mark = f.mark;
  if (mark?.target.hp) {
    const h = mark.target;
    const check = intercept(mark);
    const action =
      check === "dodge"
        ? "Clear"
        : index === 2
          ? "Hit core"
          : index === 3
            ? "Fire"
            : index >= 4 && behind(h)
              ? check === "hit"
                ? "Duck"
                : "Hold"
              : !h.rollCD && (game.destination(h, -1) || game.destination(h, 1))
                ? "Roll"
                : "Move";
    return mark.move + " → " + mark.target.kit.name + " · " + action;
  }
  if (index === 5 && !guarded(f, game.foes)) return "Guard broken · Open fire";
  if (index === 2) return "Armoured · Aim for head";
  if (game.elapsed < 1.55) return regions[index].faction + " · Boss";
  return instructions[index];
}

// Single shared pool. Sparks orbit at the boss's feet and burst on phase changes.
export function createBossFX(scene, svg) {
  const $ = (id) => document.getElementById(id);
  const hud = $("bossHud"),
    bar = $("bossBar").firstElementChild;
  let last = null,
    previous = "",
    phaseAt = -10,
    deathAt = -10;
  const impacts = [];
  const halo = new T.Group();
  const glow = new T.MeshBasicMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const ring = new T.Mesh(new T.RingGeometry(1.21, 1.27, 48), glow);
  ring.rotation.x = -Math.PI / 2;
  halo.add(ring);
  const spark = new T.InstancedMesh(new T.OctahedronGeometry(1), glow, 40),
    node = new T.Object3D();
  spark.frustumCulled = false;
  halo.add(spark);
  const flash = new T.Mesh(
    new T.IcosahedronGeometry(1, 1),
    new T.MeshBasicMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  scene.add(halo, flash);
  function reset() {
    flash.visible = halo.visible = false;
    last = null;
    previous = "";
    phaseAt = deathAt = -10;
    impacts.length = 0;
    hud.hidden = true;
  }
  reset();
  return {
    reset,
    event(type, unit, game, wall) {
      if ((type === "impact" || type === "block") && unit.move) {
        const { x, y, z, move, source } = unit;
        const blocked = type === "block";
        const drain =
          move === "Siphon" && !blocked && source.hp && source.hp < source.max;
        impacts.push({
          x,
          y: blocked ? 0.99 : y,
          z: blocked ? wall.z - 0.18 : z,
          source,
          drain,
          move,
          time: game.time,
        });
        if (impacts.length > 12) impacts.shift();
      }
      if (type === "bossPhase") phaseAt = game.time;
      if (type === "fall" && isBoss(unit)) deathAt = game.time;
    },
    // Siphon returns stolen health along the line to its caster.
    // A blocked bolt dissipates on the near face of the barrier.
    impacts(ctx, game, project, glint, ring) {
      for (const p of impacts) {
        const t = (game.time - p.time) / (p.drain ? 0.5 : 0.24);
        if (t >= 1) continue;
        const tint = regions[regionOf(game.mission)].color;
        const [x, y] = project(p.x, p.y, p.z);
        if (!Number.isFinite(x + y)) continue;
        ctx.globalAlpha = 1 - t;
        const radius = p.move === "Meltdown" ? 52 : 23;
        glint(x, y, radius * (1 - t), tint);
        ring(x, y, radius * (0.15 + t), tint, 2.4);
        if (p.drain && p.source.hp) {
          ctx.globalAlpha = 1;
          for (let n = 0; n < 3; n++) {
            const a = Math.max(0, t - 0.085 * n);
            const [u, v] = project(
              p.x + (p.source.x - p.x) * a,
              p.y + (1.8 - p.y) * a + Math.sin(a * Math.PI) * (0.8 + 0.24 * n),
              p.z + (p.source.z - p.z) * a,
            );
            glint(u, v, 16 - 3 * n, "#d978ff");
          }
        }
        ctx.globalAlpha = 1;
      }
    },
    draw(game, rigs, reduced, low) {
      const f = game.foes.find(isBoss);
      const alive = f?.hp > 0 && game.mode === "play";
      flash.visible = halo.visible = false;
      if (!alive && !hud.hidden) {
        hud.hidden = true;
        $("wave").hidden = game.mode === "ready";
      }
      if (!f || (!alive && game.time - deathAt > 0.75)) return;
      const i = regionOf(game.mission),
        region = regions[i];
      if (last !== f) {
        glow.color.set(region.color);
        flash.material.color.copy(glow.color);
        hud.style.setProperty("--faction", region.color);
        $("insignia").innerHTML = svg(region.emblem);
        $("bossName").textContent = f.role;
        last = f;
      }
      const phase = game.time - phaseAt;
      const dying = game.time - deathAt;
      if (alive) {
        if (hud.hidden) {
          hud.hidden = false;
          $("wave").hidden = true;
        }
        const move = phase < 1.25 && !f.mark ? phaseNames[i] : cue(game, f, i);
        const key = [f.hp, move, f.enraged, !!f.mark].join("/");
        if (key !== previous) {
          previous = key;
          $("bossPhase").textContent = f.enraged ? "Phase II" : "Phase I";
          $("bossHP").textContent = Math.ceil(f.hp) + " / " + f.max;
          $("bossMove").textContent = move;
          hud.classList.toggle("charge", !!f.mark);
          hud.classList.toggle("rage", f.enraged);
          bar.style.transform = "scaleX(" + f.hp / f.max + ")";
        }
      }
      if (reduced) return;
      halo.visible = true;
      halo.position.set(f.x, 0.048, f.z);
      const burst = Math.max(
        0,
        1 - Math.min(game.elapsed, phase, dying) / 0.75,
      );
      glow.opacity = alive ? 0.52 + burst * 0.45 : burst;
      ring.scale.setScalar(1 + burst * 0.63);
      spark.count = low ? 10 : f.enraged || burst ? 40 : 18;
      for (let n = 0; n < spark.count; n++) {
        const u = (n * 0.618 + game.time * (0.47 + (n % 4) * 0.046)) % 1;
        const a = n * 2.4 + game.time * 0.76;
        const r = 1.13 + 0.16 * Math.sin(n * 13.2) + burst * u * 1.5;
        node.position.set(
          r * Math.cos(a),
          u * (f.enraged ? 2.92 : 1.68) + burst * 0.85,
          r * Math.sin(a),
        );
        const size = (0.024 + 0.04 * burst) * Math.sin(u * Math.PI);
        node.scale.set(size, size * 2.5, size);
        node.updateMatrix();
        spark.setMatrixAt(n, node.matrix);
      }
      spark.instanceMatrix.needsUpdate = true;
      if (f.mark && alive) {
        const wind = 1 - f.mark.left / f.mark.duration;
        rigs[f.i].muzzle.getWorldPosition(flash.position);
        flash.visible = true;
        flash.scale.setScalar(0.08 + wind * 0.21);
        flash.material.opacity = 0.44 + 0.38 * wind;
      }
    },
  };
}

// Give projectiles a readable profile along the same ray as the hit test.
// The trail is projected by the game so it stops at intact cover.
export function drawSpecialRound(ctx, move, tint, x, y, angle, small) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (small) ctx.scale(0.72, 0.72);
  ctx.strokeStyle = "#05101e";
  ctx.fillStyle = tint;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (move === "Hunt" || move === "Harpoon") {
    const barb = move === "Harpoon";
    ctx.moveTo(4, 0);
    ctx.lineTo(-10, barb ? 8 : 5);
    ctx.lineTo(-7, 1.5);
    ctx.lineTo(-27, 1.5);
    ctx.lineTo(-33, 5);
    ctx.lineTo(-30, 0);
    ctx.lineTo(-33, -5);
    ctx.lineTo(-27, -1.5);
    ctx.lineTo(-7, -1.5);
    ctx.lineTo(-10, barb ? -8 : -5);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.fillStyle = "#fffbe6";
    ctx.fillRect(-26, -0.8, 27, 1.6);
  } else if (
    move === "Meltdown" ||
    move === "Scorch" ||
    move === "Slag" ||
    move === "Siphon"
  ) {
    const drain = move === "Siphon",
      radius = move === "Meltdown" ? 11 : 7;
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fill();
    ctx.fillStyle = drain ? "#210f49" : "#fffad1";
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.63, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = drain ? "#fff2ff" : "#ff9012";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, radius * side);
      ctx.quadraticCurveTo(-14, side * radius, -29, side * 3);
      ctx.stroke();
    }
  } else {
    ctx.fillRect(-19, -2.5, 20, 5);
    ctx.fillStyle = "#fff9d7";
    ctx.fillRect(-13, -1.4, 16, 2.8);
  }
  ctx.restore();
}
