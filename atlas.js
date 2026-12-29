// Relief chart of the fictional campaign. Paint once at chart resolution so
// the map remains readable at any DPR without updating it every combat frame.
export function paintAtlas(canvas) {
  const ctx = canvas.getContext("2d"),
    w = (canvas.width = 1200),
    h = (canvas.height = 1000);
  let seed = 91057;
  const rand = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const grid = Float32Array.from({ length: 65536 }, rand);
  function noise(x, y) {
    const i = Math.floor(x),
      j = Math.floor(y),
      n = (i & 255) + ((j & 255) << 8);
    let a = x - i,
      b = y - j;
    a = a * a * (3 - 2 * a);
    b = b * b * (3 - 2 * b);
    return (
      (grid[n] * (1 - a) + grid[(n + 1) & 65535] * a) * (1 - b) +
      (grid[(n + 256) & 65535] * (1 - a) + grid[(n + 257) & 65535] * a) * b
    );
  }
  // The high northern ridge slopes into woodland, river valleys and a
  // scalloped coastline. Contours and raking light come from the same height.
  const elevation = new Float32Array(w * h);
  const pixels = ctx.createImageData(w, h);
  for (let j = 0, k = 0; j < h; j++)
    for (let i = 0; i < w; i++, k++) {
      const x = i / w,
        y = j / h;
      let f = 0,
        a = 1,
        r = 3.8;
      for (let n = 0; n < 7; n++) {
        f += a * (noise(x * r + 5, y * r + 9) - 0.5);
        a *= 0.56;
        r *= 2.11;
      }
      const high = Math.exp(-18 * (y - 0.09) ** 2);
      const coast =
        Math.min(
          0.91 - y + 0.064 * Math.sin(x * 7),
          0.81 - x + 0.09 * Math.sin(y * 12),
          x - 0.08 - 0.071 * Math.sin(12 * y),
        ) +
        0.126 * f;
      elevation[k] = Math.min(
        coast * 3,
        0.27 +
          0.085 * Math.sin(x * 15) +
          0.74 * high +
          f * (high * 0.92 + 0.31),
      );
    }
  for (let i = 0; i < w * h; i++) {
    const a = elevation[i],
      dx = a - (elevation[i - 1] ?? a),
      dy = a - (elevation[i - w] ?? a);
    const k = i * 4;
    let rgb;
    if (a <= 0) {
      const d = Math.exp(a * 6.3),
        rim = Math.exp(a * 23);
      const band =
        a > -0.38 && Math.floor(-a * 15) !== Math.floor(-(a - dx) * 15)
          ? 14
          : 0;
      rgb = [
        12 + 24 * d + band,
        39 + 48 * d + band + 25 * rim,
        57 + 51 * d + band + 15 * rim,
      ];
    } else if (a < 0.029) rgb = [205, 188, 135];
    else if (a < 0.12) rgb = [127, 145, 101];
    else if (a < 0.235) rgb = [99, 124, 85];
    else if (a < 0.42) rgb = [69, 102, 79];
    else if (a < 0.61) rgb = [52, 81, 73];
    else if (a < 0.84) rgb = [71, 91, 99];
    else if (a < 1.03) rgb = [118, 135, 140];
    else rgb = [191, 211, 214];
    const light = Math.min(1.43, Math.max(0.58, 1 + (dx + dy) * 14));
    const ink =
      a > 0 && Math.floor(a * 16) !== Math.floor((a - dy) * 16) ? -15 : 0;
    const grain = rand() * 15 - 7 + ink;
    for (let q = 0; q < 3; q++) pixels.data[k + q] = rgb[q] * light + grain;
    pixels.data[k + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  ctx.scale(1.25, 1.25);
  const path = (d, fill, stroke, width = 1) => {
    const p = new Path2D(d);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(p);
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke(p);
    }
  };
  const box = (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  const spot = (x, y, r, c) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  const gold = "#ffd076",
    light = "#e5d7ae",
    ink = "#152b31",
    snow = "#e2ece4";
  for (let n = 0; n < 1700; n++) {
    const x = rand() * 960,
      y = rand() * 800,
      a = elevation[Math.floor(y * 1.25) * w + Math.floor(x * 1.25)];
    if (a < -0.12) box(x, y, 4 + rand() * 22, rand() * 1.5, "#b4f3ff26");
    else if (a > 0.15 && a < 0.69 && y < 715) {
      const s = 4 + rand() * 12;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      path("M-.2 0L.9 .1L.2 -.26Z", "#091e2060");
      path(
        "M0 -1L-.31 -.37L-.14 -.42L-.43 0L.44 0L.2 -.48L.29 -.4Z",
        "#173e39ba",
      );
      path(
        "M0 -1L-.31 -.37L-.14 -.42L-.43 0L.03 -.16Z",
        y < 225 ? "#d2e1cc8a" : "#99ae7569",
      );
      ctx.restore();
    }
  }
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 9; i++) {
      const x = 114 + i * 69 + j * 13,
        y = 65 + j * 36 + rand() * 22;
      ctx.save();
      ctx.translate(x, y);
      const s = 0.38 + rand() * 0.62;
      ctx.scale(s, s);
      path(
        "M-89 15L-48 -25L-37 -23L0 -106L40 -40L56 -41L98 17L13 5Z",
        "#5b7884",
      );
      path("M0 -106L40 -40L56 -41L98 17L44 -8L33 -31L15 -26Z", "#294554");
      path(
        "M-59 -15L-37 -23L0 -106L40 -40L11 -65L16 -36L-6 -66L-32 -16L-34 -26Z",
        snow,
      );
      ctx.restore();
    }
  const river =
    "M480 103C402 225 541 259 484 342S463 423 536 457S599 540 692 535L813 531";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  path(river, null, "#9ba782", 13);
  path(river, null, "#295c68", 10);
  path(river, null, "#8fced8", 2);
  const roads = [
    "M70 400Q276 412 339 326T494 273L583 49",
    "M238 155L241 308Q132 358 215 473L314 619L423 680",
    "M412 152L394 269Q398 433 522 508L712 642",
  ];
  for (const p of roads) {
    path(p, null, "#1420208c", 6);
    path(p, null, "#d5c3978c", 2.7);
  }
  ctx.save();
  for (let x = 0; x <= 960; x += 80) box(x, 0, 1.2, 800, "#e6efc11c");
  for (let y = 0; y <= 800; y += 80) box(0, y, 960, 1.2, "#e6efc11c");
  ctx.restore();
  // Tiny illustrated landmarks sit around the selectable region flags.
  function village(x, y, n) {
    for (let i = 0; i < n; i++) {
      const xx = Math.round(x + rand() * 80 - 40),
        yy = Math.round(y + rand() * 42 - 21);
      box(xx, yy, 15, 8, "#10212577");
      box(xx, yy - 5, 11, 10, light);
      box(xx + 7, yy - 5, 5, 10, ink);
      path("M" + (xx - 2) + " " + (yy - 4) + "l4 -5h7l5 5Z", "#823d27");
      box(xx + 2, yy, 2, 5, ink);
    }
  }
  for (const [x, y, n] of [
    [213, 363, 14],
    [440, 623, 17],
    [286, 224, 9],
    [585, 480, 11],
    [459, 294, 9],
  ])
    village(x, y, n);
  // Radar dish, a factory skyline, an old rail bridge and the coastal light.
  path("M227 244L259 170L292 244Z", ink, light, 3);
  path("M225 170Q191 242 284 203Z", "#768691", ink, 6);
  path("M220 166Q240 198 295 208M251 200L276 160", null, light, 6);
  spot(276, 158, 6, "#ff6439");
  for (let i = 0; i < 3; i++) {
    const x = 550 + 31 * i,
      y = 178 + i * 13;
    for (let q = 0; q < 10; q++)
      spot(x + q * 6, y - 46 - q * 8, 7 + q * 1.6, "#f0bd8860");
    box(x - 7, y - 44, 14, 100, ink);
    box(x - 7, y - 40, 14, 8, "#d85c31");
    box(x - 7, y - 19, 14, 8, "#d85c31");
  }
  path("M514 250V207L552 191V207L590 191V207L625 191V250Z", ink, "#dda26a", 3);
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 7; i++)
      box(524 + 14 * i, 215 + j * 14, 7, 7, "#ffad42");
  ctx.save();
  ctx.translate(344, 425);
  ctx.rotate(-0.24);
  box(-65, -15, 135, 36, "#1c3336");
  box(-70, -20, 145, 8, light);
  for (let i = 0; i < 5; i++) {
    spot(i * 27 - 51, 13, 9, "#627d69");
    box(i * 27 - 60, 13, 18, 9, "#627d69");
  }
  ctx.restore();
  path("M703 516L813 590L668 538Z", "#0d2635a1");
  path("M703 501L915 377L939 464Z", "#ffe6963d");
  path("M686 541L695 469H709L719 541Z", light, ink, 4);
  path("M689 524L691 506H713L716 524Z", "#b33d2d");
  box(688, 466, 29, 20, ink);
  box(695, 467, 15, 12, "#ffdf7b");
  path("M683 466L702 452L721 466Z", ink);
  path("M533 608L550 541H563L577 608M526 552L601 538V564", null, ink, 7);
  box(593, 561, 16, 12, "#bd6234");
  // Hartwood's crenellations, the bell tower and the London clock.
  path(
    "M99 570v-61h10v9h10v-9h10v30h25v-30h10v9h10v-9h10v61Z",
    ink,
    "#b2c898",
    3,
  );
  for (const x of [113, 168]) box(x, 532, 5, 10, gold);
  path("M133 570v-14q8-13 16 0v14Z", "#a79865");
  path("M140 537v-62l31 9-31 9", "#b83b22", light, 3);
  path("M626 293V251l25-17v-27l14-49 14 49v27l25 17v42Z", ink, "#bca9c0", 3);
  for (let i = 0; i < 3; i++) box(640 + 20 * i, 256, 8, 23, "#b18ac9");
  spot(665, 219, 8, "#dbafe8");
  path("M386 553v-74l18-31 18 31v74Z", ink, gold, 3);
  path("M378 554h52M384 516h41", null, light, 4);
  spot(404, 496, 14, gold);
  path("M404 485v11l7 4", null, ink, 3);
  for (let i = 0; i < 3; i++) box(392 + 10 * i, 525, 5, 17, "#cb9349");
  const line =
    "M230 384C322 579 562 675 692 648C839 395 522 249 298 128C50 308 148 473 230 648C515 645 428 333 689 128C807 243 692 327 649 392";
  path(line, null, "#05162791", 9);
  ctx.setLineDash([7, 12]);
  path(line, null, gold, 4);
  ctx.setLineDash([]);
  // Compass rose and chart marks.
  ctx.save();
  ctx.translate(854, 127);
  for (let i = 0; i < 8; i++) {
    const s = i % 2 ? 0.6 : 1;
    ctx.save();
    ctx.scale(s, s);
    path("M0 -62L13 0H-13Z", ink, "#c3b990", 1.7);
    path("M0 -62L0 0H-13Z", light);
    ctx.restore();
    ctx.rotate(Math.PI / 4);
  }
  spot(0, 0, 9, gold);
  spot(0, 0, 5, ink);
  ctx.textAlign = "center";
  ctx.font = "bold 23px B,sans-serif";
  ctx.fillStyle = light;
  ctx.fillText("N", 0, -70);
  ctx.restore();
  const dim = ctx.createRadialGradient(453, 388, 214, 460, 405, 638);
  dim.addColorStop(0, "#06141e00");
  dim.addColorStop(1, "#040d1ed9");
  box(0, 0, 960, 800, dim);
}
