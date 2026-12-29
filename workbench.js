import { isBoss } from "./battle.mjs";
import * as T from "three";
import {
  survivor,
  actor,
  dress,
  displayPose,
  enemyDisplayPose,
} from "./actors.js";

// Build only on the first visit. Reuse one renderer, one camera and a roster of rigs.
export function workbench(renderer) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(31, 1, 0.05, 70);
  scene.fog = new T.FogExp2(0x304d5a, 0.084);
  scene.background = new T.Color(0x142530);
  const beam = (tint, power, x, y, z) => {
    const light = new T.DirectionalLight(tint, power);
    light.position.set(x, y, z);
    scene.add(light);
    return light;
  };
  scene.add(new T.HemisphereLight(0xddeaff, 0x9b7568, 1.64));
  const key = beam(0xffdeac, 3.5, -3, 5, -4),
    fill = beam(0x91d8ff, 1.22, 3, 3, -2),
    rim = beam(0x97dcff, 4.7, 2, 3, 4),
    kicker = beam(0xff9f50, 2.9, -4, 1, 3);
  const flat = new T.MeshBasicMaterial(),
    paint = new T.MeshLambertMaterial();
  const block = new T.BoxGeometry(),
    drum = new T.CylinderGeometry(1, 1, 1, 72);
  const room = new Map(),
    podium = new Map(),
    turning = new T.Group();
  scene.add(turning);
  let batches = room;
  function piece(color, x, y, z, w, h, d, geo = block, mat = paint, angle = 0) {
    if (!batches.has(mat)) batches.set(mat, new Map());
    const parts = batches.get(mat);
    if (!parts.has(geo)) parts.set(geo, []);
    const object = new T.Object3D();
    object.position.set(x, y, z);
    object.rotation.y = angle;
    object.scale.set(w, h, d);
    object.updateMatrix();
    parts.get(geo).push([object.matrix, color]);
  }
  // A backlit steel shutter, brick piers, tool chests and a recessed inspection pit.
  piece(0x121c20, 0, -0.23, 2, 32, 0.22, 29);
  piece(0x182126, 0, 2.1, 4.3, 26, 11, 0.6);
  for (let i = -10; i <= 10; i++) {
    piece(0x32444a, 0, -0.115, i * 1.1, 23, 0.005, 0.015);
    piece(0x32444a, i * 1.1, -0.115, 0, 0.015, 0.005, 23);
  }
  for (let i = 0; i < 27; i++) {
    piece(
      i % 5 === 0 ? 0x28383d : 0x293d45,
      0,
      i * 0.17,
      3.72,
      3.2,
      0.16,
      0.06,
    );
    piece(0x172b34, 0, i * 0.17 - 0.052, 3.671, 3.2, 0.02, 0.04);
  }
  for (const s of [-1, 1]) {
    piece(0x121a1d, 1.65 * s, 2, 3.65, 0.22, 6, 0.6);
    piece(0x688087, 1.65 * s, 2, 3.32, 0.035, 6, 0.04);
    for (let j = 0; j < 3; j++)
      for (let k = 0; k < 5; k++)
        piece(
          k === 0 ? 0x375d6b : 0x528496,
          s * (2.15 + 0.62 * j),
          1.28 + 0.55 * k,
          3.97,
          0.57,
          0.49,
          0.04,
          block,
          flat,
        );
    for (let j = 0; j < 6; j++) {
      piece(0x1d2c33, s * 2.13, 0.295 + j * 0.332, 2.29, 0.85, 0.309, 0.9);
      piece(0x36464b, s * 2.13, 0.314 + j * 0.33, 1.815, 0.74, 0.264, 0.06);
      piece(0x101b1c, s * 2.13, 0.365 + j * 0.33, 1.773, 0.26, 0.048, 0.05);
    }
    piece(0x122229, s * 1.54, 1.62, 2.66, 0.13, 2.85, 0.15);
    for (let y = 0; y < 3; y++)
      piece(
        0x85daff,
        s * 1.54,
        0.84 + 0.79 * y,
        2.57,
        0.036,
        0.72,
        0.02,
        block,
        flat,
      );
    for (let j = 0; j < 2; j++) {
      const x = s * (1.46 + j * 0.65),
        z = 0.7 - j * 0.12;
      piece(0x2a3229, x, 0.177, z, 0.58, 0.58, 0.76);
      for (const sign of [-1, 1]) {
        piece(0x171e19, x + sign * 0.195, 0.186, z, 0.056, 0.605, 0.786);
        piece(0x404232, x, 0.185 + sign * 0.213, z, 0.594, 0.056, 0.79);
      }
      piece(0x8f7643, x, 0.22, z - 0.39, 0.21, 0.057, 0.018);
    }
    for (let j = 0; j < 7; j++)
      piece(
        0xfaac47,
        s * (1.18 + j * 0.15),
        0.018,
        1.53,
        0.098,
        0.053,
        0.04,
        block,
        flat,
      );
    piece(0xffbe57, s * 1.86, 0.84, 1.34, 0.31, 0.075, 0.068, block, flat);
  }
  batches = podium;
  for (const [radius, y, height, color] of [
    [0.91, -0.1, 0.064, 0x10181c],
    [0.892, -0.063, 0.029, 0x414349],
    [0.89, -0.044, 0.013, 0xbd8945],
    [0.887, -0.022, 0.029, 0x141f23],
    [0.81, -0.012, 0.021, 0x39464c],
    [0.786, -0.006, 0.011, 0x253338],
  ])
    piece(color, 0, y, 0, radius, height, radius, drum);
  for (let n = 0; n < 96; n++) {
    const angle = (n * Math.PI) / 48;
    piece(
      n % 8 === 0 ? 0xffc75f : 0x718487,
      0.737 * Math.sin(angle),
      0.002,
      0.737 * Math.cos(angle),
      0.013,
      0.004,
      n % 8 === 0 ? 0.079 : 0.022,
      block,
      flat,
      angle,
    );
  }
  for (const [items, parent] of [
    [room, scene],
    [podium, turning],
  ])
    for (const [mat, group] of items)
      for (const [geo, parts] of group) {
        const m = new T.InstancedMesh(geo, mat, parts.length);
        parts.forEach(([matrix, color], i) => {
          m.setMatrixAt(i, matrix);
          m.setColorAt(i, new T.Color(color));
        });
        parent.add(m);
      }
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const ctx = cv.getContext("2d"),
    grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "#fff");
  grad.addColorStop(0.23, "#ffffffb0");
  grad.addColorStop(1, "#ffffff00");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const map = new T.CanvasTexture(cv);
  const flares = [];
  function glow(x, y, z, w, h, color, opacity) {
    const p = new T.Sprite(
      new T.SpriteMaterial({
        map,
        color,
        opacity,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        fog: false,
      }),
    );
    p.position.set(x, y, z);
    p.scale.set(w, h, 1);
    scene.add(p);
    flares.push({ p, opacity });
    return p;
  }
  glow(0, 1.35, 2.25, 5.4, 4.1, 0x6398b5, 0.46);
  for (const s of [-1, 1]) {
    glow(s * 1.54, 1.63, 2.43, 0.65, 4.2, 0x61caff, 0.42);
    glow(s * 1.85, 0.84, 1.19, 1.24, 0.74, 0xff820f, 0.72);
  }
  const contact = new T.Mesh(
    new T.PlaneGeometry(1.13, 0.82),
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      color: 0x000000,
      opacity: 0.9,
      depthWrite: false,
    }),
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.009;
  scene.add(contact);
  const library = new Map();
  function getRig(kind) {
    if (!library.has(kind)) library.set(kind, survivor(kind, 0, 0));
    return library.get(kind);
  }
  let rigs = [getRig(0)];
  let rig = rigs[0],
    opponent,
    role,
    group = false;
  const discs = [0, 1, 2].map((i) => {
    const obj = new T.Group(),
      paint = new T.MeshBasicMaterial({ color: 0x89999b });
    for (const [r, y, height, material] of [
      [0.65, -0.049, 0.098, new T.MeshLambertMaterial({ color: 0x162127 })],
      [0.64, 0.008, 0.017, paint],
      [0.61, 0.024, 0.022, new T.MeshLambertMaterial({ color: 0x1d2b34 })],
    ]) {
      const m = new T.Mesh(drum, material);
      m.scale.set(r, height, r);
      m.position.y = y;
      obj.add(m);
    }
    const s = contact.clone();
    s.position.y = 0.037;
    obj.add(s);
    obj.position.x = (1 - i) * 1.18;
    obj.scale.set(0.87, 1, 0.87);
    scene.add(obj);
    return { obj, paint };
  });
  // Home shows three full silhouettes, so keep the room behind them dim.
  // Other views share these lights, materials and rigs. Restore them on exit.
  const halo = glow(0, 1.05, 1.15, 2.8, 3, 0xffc168, 0.48);
  halo.visible = false;
  const pool = contact.clone();
  pool.material = new T.MeshBasicMaterial({
    map,
    color: 0xffab42,
    opacity: 0.5,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  pool.scale.set(2.4, 3.2, 1);
  pool.visible = false;
  function lighting(home) {
    if (pool.visible === home) return;
    pool.visible = halo.visible = home;
    scene.fog.density = home ? 0.019 : 0.084;
    paint.color.setScalar(home ? 0.37 : 1);
    flat.color.setScalar(home ? 0.27 : 1);
    for (const { p, opacity } of flares)
      p.material.opacity = opacity * (home ? 0.6 : 1);
    key.position.x = home ? 3 : -3;
    fill.position.x = home ? -3 : 3;
    key.intensity = home ? 4 : 3.5;
    fill.intensity = home ? 1.45 : 1.22;
    rim.intensity = home ? 6.25 : 4.7;
    kicker.intensity = home ? 5.4 : 2.9;
    if (!home) {
      // A boss scaled down for a previous preview may now be in reserve.
      library.forEach((r) => r.g.scale.setScalar(1));
      discs.forEach(({ obj }, i) => {
        obj.position.x = (1 - i) * 1.18;
        obj.scale.set(0.87, 1, 0.87);
      });
    }
  }
  function mount(builds) {
    group = true;
    turning.visible = contact.visible = false;
    scene.remove(...rigs.map((r) => r.g), rig.g);
    if (opponent) scene.remove(opponent.g);
    rigs = builds.map((b) => {
      const r = getRig(b.kind);
      dress(r, b);
      scene.add(r.g);
      discs[b.lane].obj.visible = true;
      return r;
    });
  }
  function solo(model) {
    lighting(false);
    group = false;
    turning.visible = true;
    for (const d of discs) d.obj.visible = false;
    scene.remove(...rigs.map((r) => r.g), rig.g);
    rig = model;
    scene.add(rig.g);
    rig.p.set(0, 0, 0);
    contact.visible = true;
  }
  return {
    home(builds, selectedKind) {
      lighting(true);
      // Opening positions can differ from hotkey order.
      mount([...builds].sort((a, b) => a.lane - b.lane));
      rigs.forEach((r, i) => {
        const picked = selectedKind === r.kind;
        discs[i].paint.color.set(picked ? 0xffcf62 : 0x527487);
        if (picked) discs[i].obj.add(pool, halo);
      });
    },
    drawHome(time, boxes) {
      const centre = boxes[1];
      if (!centre?.width || !centre.height) return;
      // Off-axis projection: a metre at the podium is exactly "scale" CSS
      // pixels. The same camera works above a mobile sheet or beside a grid.
      const scale = Math.min(centre.width / 1.59, centre.height / 2.4),
        cx = centre.left + centre.width / 2,
        distance = 8.2,
        eye = 1.46,
        z = -0.72,
        horizon = centre.top + centre.height - scale * (eye + 0.21),
        frame =
          2 * distance * Math.tan(T.MathUtils.degToRad(camera.fov / 2)) * scale;
      camera.position.set(0, eye, z - distance);
      camera.lookAt(0, eye, z);
      camera.setViewOffset(
        frame,
        frame,
        frame / 2 - cx,
        frame / 2 - horizon,
        innerWidth,
        innerHeight,
      );
      rigs.forEach((r, i) => {
        const rect = boxes[i],
          x = (cx - rect.left - rect.width / 2) / scale,
          disc = discs[i].obj;
        disc.position.set(x, 0, z);
        disc.scale.set(1.07, 1, 0.95);
        r.p.set(x, 0.035, z);
        // Angle long weapons across the body. Allow for Kraken's tentacles,
        // Stag's antlers, Oracle's halo and Regent's pauldrons.
        const angle =
          r.kind === 8 || r.kind === 7
            ? -0.12
            : r.kind >= 12
              ? -0.42
              : -0.22 + (i - 1) * 0.15;
        r.g.rotation.set(0, angle + Math.atan2(x, distance), 0);
        r.g.scale.setScalar(
          r.kind === 13 ? 0.78 : r.kind === 15 ? 0.89 : r.kind >= 12 ? 0.93 : 1,
        );
        displayPose(r, time + i * 0.92);
      });
      renderer.render(scene, camera);
    },
    show(i, params) {
      solo(getRig(i));
      dress(rig, params);
    },
    enemy(type, faction, enraged) {
      opponent ??= actor(3, 0, 0);
      opponent.faction = faction;
      opponent.enraged = enraged;
      role = type;
      solo(opponent);
    },
    formation(builds, selected, combo = null) {
      lighting(false);
      mount(builds);
      for (const [i, r] of rigs.entries()) {
        const b = builds[i],
          d = discs[b.lane];
        const linked = combo?.members.includes(b.kind);
        d.obj.position.z =
          linked || i === selected ? -0.25 : combo ? 0.54 : 0.15;
        d.paint.color.set(
          linked ? combo.color : i === selected ? 0xffbc47 : 0x568194,
        );
        r.p.set(d.obj.position.x, 0.034, d.obj.position.z);
        r.g.rotation.set(0, (b.lane - 1) * 0.18 - 0.15, 0);
      }
    },
    fit(box) {
      const w = box.width,
        h = box.height;
      if (!w || !h) return;
      const boss =
        !group && ((rig === opponent && isBoss({ role })) || rig.kind >= 12);
      const bossTeam = group && rigs.some((r) => r.kind >= 12);
      const width = group ? 1.63 : 0.74;
      camera.position.set(
        0,
        group ? 1.57 : boss ? 1.4 : 1.31,
        -(group ? (bossTeam ? 4.93 : 4.67) : boss ? 4.72 : 4.35) *
          Math.max(1, (width * h) / w),
      );
      const tall = group
        ? rigs.some((r) => r.kind === 7 || r.kind === 11)
        : rig.kind === 7 || rig.kind === 11;
      camera.lookAt(
        0,
        group
          ? bossTeam
            ? 1.06
            : tall
              ? 0.97
              : 0.875
          : boss
            ? 1.055
            : tall
              ? 1.04
              : 0.915,
        0,
      );
      camera.setViewOffset(w, h, -box.left, -box.top, innerWidth, innerHeight);
    },
    draw(angle, time) {
      if (group) rigs.forEach((r, i) => displayPose(r, time + i * 0.92));
      else {
        rig.g.rotation.set(0, angle, 0);
        if (rig === opponent) enemyDisplayPose(rig, role, time);
        else displayPose(rig, time);
      }
      renderer.render(scene, camera);
    },
  };
}
