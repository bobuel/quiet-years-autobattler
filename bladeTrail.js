import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  MeshBasicMaterial,
  Vector3,
} from "three";

// A short sweep through the actual sword poses. The outer strip traces the
// tip, the inner strip fades towards the grip. One draw only during a cut.
export function bladeTrail(scene) {
  const count = 9,
    geometry = new BufferGeometry();
  const positions = new BufferAttribute(
    new Float32Array(count * 9),
    3,
  ).setUsage(DynamicDrawUsage);
  const colors = new BufferAttribute(new Float32Array(count * 12), 4);
  const indices = [];
  for (let j = 0; j < count; j++) {
    const i = j * 3,
      fade = (1 - j / (count - 1)) ** 1.5;
    colors.setXYZW(i, 0.33, 0.035, 1, 0);
    colors.setXYZW(i + 1, 0.48, 0.112, 1, 0.63 * fade);
    colors.setXYZW(i + 2, 1, 0.72, 1, 0.93 * fade);
    if (j > 0)
      for (let k = i; k < i + 2; k++)
        indices.push(k - 3, k - 2, k, k, k - 2, k + 1);
  }
  geometry.setAttribute("position", positions);
  geometry.setAttribute("color", colors);
  geometry.setIndex(indices);
  const mesh = new Mesh(
    geometry,
    new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      side: DoubleSide,
      depthWrite: false,
      blending: AdditiveBlending,
      forceSinglePass: true,
    }),
  );
  mesh.frustumCulled = mesh.visible = false;
  scene.add(mesh);
  let used = 0,
    prev = 0;
  function reset() {
    mesh.visible = false;
    used = prev = 0;
  }
  const hilt = new Vector3(),
    tip = new Vector3(),
    rim = new Vector3();
  function sample(r) {
    if (r.slash < 0.305 || r.slash > 0.76 || !r.sword.visible) return reset();
    r.edge.getWorldPosition(tip);
    if (
      used &&
      (r.slash < prev ||
        rim.fromBufferAttribute(positions, 2).distanceToSquared(tip) > 2.25)
    )
      reset();
    r.sword.getWorldPosition(hilt);
    positions.array.copyWithin(9, 0);
    rim.lerpVectors(hilt, tip, 0.28);
    positions.setXYZ(0, rim.x, rim.y, rim.z);
    rim.lerpVectors(hilt, tip, 0.93);
    positions.setXYZ(1, rim.x, rim.y, rim.z);
    positions.setXYZ(2, tip.x, tip.y, tip.z);
    positions.needsUpdate = true;
    used = Math.min(used + 1, count);
    prev = r.slash;
    geometry.setDrawRange(0, (used - 1) * 12);
    mesh.material.opacity = Math.min(1, (0.76 - r.slash) * 10);
    mesh.visible = used > 1;
  }
  return { sample, reset };
}
