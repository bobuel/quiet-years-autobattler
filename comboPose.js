import { Vector3, Quaternion, Euler, MathUtils } from "three";
import { leapPose, solveGrip, solveLegs } from "./actors.js";

const { lerp, smoothstep: ease } = MathUtils;
const point = new Vector3(),
  direction = new Vector3(),
  hand = new Vector3();
const local = new Quaternion(),
  weapon = new Quaternion(),
  angles = new Euler();

// Pose in the frame of the shot. A braced rifle stays on target when its
// owner's shoulders turn. The left glove is free to signal or cast, otherwise
// the regular two-arm solver constrains it to the equipped weapon.
export function comboPose(r, kind, cue, duck) {
  const { arms, torso, head, pelvis } = r;
  const { id, mix, t, load, drive, follow, kick, settle } = cue;
  const scale = r.reduced ? 0.45 : 1;
  const wind = load * (1 - drive);
  const hold = 1 - settle;
  const press = drive * hold;
  const snap = kick * scale;
  let turn = -0.38,
    lean = -0.07,
    dip = 0.1,
    thrust = 0.11;
  let tilt = 0,
    swing = 0,
    cant = 0,
    shoulder = 0.46,
    grip = 0.18;
  let reach = -0.11,
    signal = false;
  const gesture = (x, y, z) => {
    signal = true;
    hand.set(x, y, z);
  };

  switch (kind) {
    case 0: // Arthur plants a shoulder, then punches his shield hand out.
      turn = -0.61 + 0.62 * drive;
      dip = 0.19 - 0.1 * press;
      lean = 0.21 - 0.18 * drive;
      tilt = 0.59 * wind + 0.2 * snap;
      cant = -0.46 * wind;
      gesture(-0.45 - 0.13 * wind, 0.83 - 0.39 * drive, -0.1 - 0.41 * press);
      break;
    case 1: // Rosie opens the ampoule, raising her palm on the heal.
      r.comboTip = r.support;
      turn = 0.34 - 0.66 * drive;
      tilt = 0.66 * wind + 0.08 * snap;
      lean = -0.28 + 0.18 * drive;
      gesture(
        -0.37 - 0.34 * press,
        0.31 + (id === "second-wind" ? 0.48 : 0.35) * press,
        -0.27,
      );
      break;
    case 2: // Nathan tucks his cheek beneath the high stock.
      turn = -0.72 + 0.13 * snap;
      shoulder = 0.555;
      grip = 0.117;
      lean = -0.29 + 0.16 * drive;
      dip = id === "deadeye" ? 0.23 : 0.165;
      tilt = 0.43 * wind + 0.39 * snap;
      cant = -0.61 * wind - 0.16;
      reach += 0.125 * snap;
      break;
    case 3: // Malik rocks back to loft explosives over the parapet.
      turn = -0.74 + 0.63 * follow;
      lean = 0.23 - 0.45 * follow;
      dip = 0.23 - 0.2 * drive + 0.115 * follow;
      tilt =
        1.11 * wind + (id === "flashpoint" ? 0.17 : 0.42) * press + 0.31 * snap;
      swing = -0.5 * wind;
      cant = -0.59 * wind;
      thrust = 0.24;
      break;
    case 4: // Priya sights the sky and points out a ground target.
      tilt = (id === "black-sky" ? 1.08 : 0.86) * load - 0.53 * follow;
      turn = 0.35 - 0.69 * drive;
      lean = -0.22 + 0.33 * follow;
      gesture(-0.4 - 0.14 * press, 0.96 - 0.46 * drive, -0.06 - 0.49 * press);
      break;
    case 5: // Rei cuts through the middle of her arc on the cue.
      turn = -0.83 + 1.5 * ease(t, -0.1, 0.108);
      lean = -0.26 + 0.5 * follow;
      dip = 0.255 - 0.19 * drive + 0.146 * follow;
      thrust = 0.245;
      break;
    case 6: // Wren casts the flock off her left wrist.
      turn = -0.52 + 0.83 * follow;
      dip = 0.17 - 0.15 * drive;
      lean = 0.27 - 0.46 * drive;
      r.comboTip = r.support;
      swing = -0.69 * wind;
      tilt = 0.19 * wind + 0.42 * press - 0.2 * follow;
      gesture(-0.4 - 0.37 * drive, 0.29 + 0.55 * drive - 0.32 * follow, -0.25);
      break;
    case 7:
    case 16: {
      // Silas strikes down. Oracle hooks the energy back.
      const draw = kind === 16;
      turn = (draw ? 0.29 : -0.74) + (draw ? -0.83 : 0.86) * drive;
      dip = 0.05 + (draw ? 0.08 : 0.19) * follow;
      shoulder = 0.49 + 0.11 * wind;
      tilt = 1.46 * wind + 0.12 * press + (draw ? 0.68 : -0.16) * follow * hold;
      swing = (draw ? 0.29 : -0.52) * wind;
      lean = (draw ? -1 : 1) * (0.29 - 0.42 * drive);
      reach = -0.19 + (draw ? 0.115 * follow : 0);
      break;
    }
    case 8:
    case 15: {
      // Opposing cants separate the two bows, even in silhouette.
      const stag = kind === 15;
      const side = stag ? -1 : 1;
      const slack = ease(t, 0, 0.052);
      turn = -0.68 - 0.32 * load + 0.63 * follow;
      dip = (stag ? 0.17 : 0.08) + 0.06 * follow;
      lean = -side * (0.25 - 0.31 * follow + 0.14 * snap);
      tilt =
        (stag ? 1.04 : 0.88) * wind +
        (id === "storm-of-wings" ? 0.25 : 0.075) * press +
        0.18 * snap;
      swing = (stag ? -0.53 : 0.37) * wind + side * 0.39 * follow * hold;
      cant =
        stag && r.alt
          ? -1.36
          : side * (1.34 * wind + 0.42 * drive + 0.72 * follow);
      shoulder = 0.55 + 0.161 * wind + 0.035 * snap;
      grip = 0.037;
      reach = -0.23 + 0.128 * load;
      r.bowDraw = lerp(r.draw, load * (1 - slack), mix);
      r.bowFollow = slack * hold * mix;
      r.bowLoose = t >= -1e-6 && !settle;
      break;
    }
    case 9: // Vince fans from the hip and rides a short burst.
      turn = -0.78 + (id === "crossfire" ? 1.04 : 0.59) * follow;
      dip = 0.22;
      lean = -0.28 + 0.39 * follow;
      shoulder = 0.24;
      grip = 0.34;
      swing = -0.88 * wind + 0.34 * follow;
      tilt = 0.27 * wind + 0.21 * snap + 0.075 * Math.sin(82 * t) * snap;
      cant = -0.62;
      break;
    case 10: // Echo closes a circuit with a sweeping offhand.
      turn = -0.47 + 0.69 * drive;
      lean = 0.27 - 0.45 * follow;
      tilt = 0.78 * wind;
      cant = 0.78 * wind;
      gesture(-0.73 + 0.54 * drive, 0.58 - 0.245 * drive, -0.19 - 0.4 * press);
      break;
    case 11:
    case 14: {
      // Atlas anchors a rail shot. Furnace swings a hot barrel up.
      const forge = kind === 14;
      turn = -0.57 + (forge ? 0.79 : 0.29) * drive;
      lean = (forge ? 0.28 : -0.21) * (1 - 1.48 * follow);
      dip = 0.23 - 0.146 * press + 0.093 * follow;
      tilt = (forge ? -0.18 : 0.71) * wind + (forge ? 0.36 : 0.47) * snap;
      swing = (forge ? -0.72 : -0.26) * wind;
      shoulder = 0.41;
      grip = 0.28;
      reach = -0.19 + 0.155 * snap;
      thrust = 0.21;
      break;
    }
    case 12:
    case 13: {
      // Rook rakes the line. Kraken lunges and hauls the hook back.
      const hook = kind === 13;
      turn = -0.77 + 0.73 * drive - (hook ? 0.54 : -0.24) * follow;
      dip = 0.15 + 0.085 * wind;
      lean = 0.25 - 0.42 * follow;
      tilt = (hook ? 0.62 : 0.35) * wind + 0.23 * snap;
      swing = -0.67 * wind + (hook ? 0 : 0.44 * follow);
      reach = -0.1 - 0.176 * press + 0.15 * follow;
      thrust = hook ? 0.265 : 0.15;
      break;
    }
    case 17: // Regent gives the order with one hand held high.
      turn = 0.35 - 0.73 * drive;
      tilt = 0.94 * wind + 0.18 * snap;
      gesture(-0.47 - 0.31 * drive, 0.99 - 0.48 * drive, -0.11 - 0.16 * drive);
      break;
  }

  // Keep the foot contacts from locomotion. Weight shifts around those
  // contacts, independently of the root the simulation uses for collisions.
  const weight = mix * scale;
  pelvis.position.x += weight * (0.095 * lean + 0.064 * (press - wind));
  pelvis.position.y -= weight * dip;
  pelvis.position.z += weight * (0.067 * wind - 0.046 * press + 0.055 * snap);
  solveLegs(r, duck);
  const chest = -0.115 + 0.125 * wind - thrust * press + 0.19 * snap;
  torso.rotation.x = lerp(torso.rotation.x, chest, weight);
  torso.rotation.y = lerp(torso.rotation.y, turn, weight);
  torso.rotation.z = lerp(torso.rotation.z, lean, weight);
  head.rotation.set(
    lerp(head.rotation.x, -chest + 0.2 * tilt - 0.08, weight),
    lerp(head.rotation.y, -0.81 * turn, weight),
    lerp(head.rotation.z, -lean * 0.57 - 0.1, weight),
  );
  if (kind === 5) {
    const phase =
      t < 0
        ? 0.3 * load + 0.2 * ease(t, -0.103, 0)
        : 0.5 + 0.21 * ease(t, 0, 0.11) + 0.29 * settle;
    leapPose(r, phase, true);
    r.slash = phase;
    if (r.sword.visible) r.comboTip = r.edge;
    return;
  }
  direction
    .set(
      -Math.sin(swing * scale) * Math.cos(tilt * scale),
      Math.sin(tilt * scale),
      -Math.cos(swing * scale) * Math.cos(tilt * scale),
    )
    .applyQuaternion(local.copy(torso.quaternion).invert())
    .divide(torso.scale)
    .normalize();
  angles.set(
    Math.asin(direction.y),
    Math.atan2(-direction.x, -direction.z),
    cant * scale,
    "YXZ",
  );
  arms.quaternion.slerp(weapon.setFromEuler(angles), mix);
  arms.position.lerp(point.set(grip, shoulder, reach), mix);
  if (signal) {
    r.freeHand = point
      .copy(r.support.position)
      .applyQuaternion(arms.quaternion)
      .add(arms.position)
      .lerp(hand, weight);
  }
  solveGrip(r);
  r.freeHand = null;
}
