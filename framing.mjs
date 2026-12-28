// Keep both flanks in view, even when a survivor rolls forward or falls back.
// The scope and optional close camera use their own framing.
export function squadFrame(game, width, height, reduced = false) {
  const aspect = width / height,
    p = game.player;
  const portrait = aspect < 1;
  const fov = portrait ? 50 : p ? 39 : 41;
  const tan = Math.tan((fov * Math.PI) / 360),
    span = tan * aspect;
  const side = p && !reduced ? 0.29 * p.x + 0.27 : 0;
  const available = portrait
    ? 0.91
    : width < 480
      ? 0.84
      : p && width <= 860
        ? 0.59
        : 0.74;
  let z = height <= 460 && !portrait ? 12.85 : p ? 11.4 : 12.35,
    rear = 4.62;
  // Reserve width for shoulders, rifles and a small amount of camera lag.
  for (const a of game.heroes) {
    if (!a.hp) continue;
    const extent = Math.abs(a.x - side * 0.61) + 0.68;
    z = Math.max(z, a.z + extent / (span * available));
    rear = Math.max(rear, a.z);
  }
  z = Math.max(z, 6.44 / span - 8.45, rear + 6.75);
  const y = (portrait ? 4 : 3.52) + (z - 12.35) * (portrait ? 0.48 : 0.26);
  // Set pitch from the feet of the rearmost survivor. Leave room for touch
  // controls below the squad and for the warning labels above the enemies.
  const foot = portrait
    ? p && width <= 610
      ? 0.615
      : 0.66
    : height <= 460
      ? 0.74
      : 0.79;
  const tilt = Math.atan(y / (z - rear)) - Math.atan((2 * foot - 1) * tan);
  return {
    x: side,
    y,
    z,
    tx: 0,
    ty: y - Math.tan(tilt) * (z + 8.45),
    tz: -8.45,
    fov,
  };
}
