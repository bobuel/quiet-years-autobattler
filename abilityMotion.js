// Presentation follows the combat clock rather than cooldown, which a perk
// or a team attack can shorten mid-cast. A new battle gets new hero objects.
import { MathUtils, Vector3, Quaternion } from "three";

const casts = new WeakMap();
const { smoothstep: ease, lerp } = MathUtils;
const goal = new Vector3();
const inverse = new Quaternion();
export const toss = 0.22,
  slam = 0.32,
  rainRelease = 0.25;
// Lead the damage ticks by the actual flight time. Shared by the caster and
// each projectile, including shorter chains when there are few targets.
export const flight = {
  barrage: 0.095,
  harpoon: 0.16,
  meltdown: 0.25,
  hunt: 0.24,
  siphon: 0.19,
  edict: 0.12,
};

export function startAbility(hero, time, effect) {
  casts.set(hero, {
    start: time,
    move: effect?.source === hero ? effect : null,
    hand: new Vector3(),
  });
}

// A held pose with eased entry and exit. Pulse peaks after contact so there
// is no recoil displacement at the muzzle on the release frame.
function hold(t, enter, until, end) {
  return ease(t, 0, enter) * (1 - ease(t, until, end));
}
function kick(t, span) {
  return hold(t, span * 0.24, span * 0.32, span);
}

// Lean from the hip and counter-turn the head. Preserve movement and cover
// height, and let the shared IK solver reconnect the planted feet.
function brace(r, w, dip, lean, twist, bank, look = 0) {
  const { torso, pelvis, head } = r;
  pelvis.position.y -= dip * w * Math.min(1, pelvis.position.y / 0.76);
  pelvis.position.x -= 0.24 * bank * w;
  pelvis.position.z += (dip * 0.33 + lean * 0.19) * w;
  torso.rotation.x = lerp(torso.rotation.x, lean, w);
  torso.rotation.y = lerp(torso.rotation.y, twist, w);
  torso.rotation.z = lerp(torso.rotation.z, bank, w);
  head.rotation.x = lerp(head.rotation.x, look - lean * 0.85, w);
  head.rotation.y = lerp(head.rotation.y, -twist * 0.82, w);
  head.rotation.z = lerp(head.rotation.z, -bank * 0.53, w);
}

// Point in the rig's aiming frame. Torso width varies with armour and build.
function point(r, w, pitch, yaw, cant, height = 0.45, reach = 0, side = 0.15) {
  const { arms, torso } = r;
  goal
    .set(
      -Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      -Math.cos(yaw) * Math.cos(pitch),
    )
    .applyQuaternion(inverse.copy(torso.quaternion).invert())
    .divide(torso.scale)
    .normalize();
  arms.rotation.x = lerp(arms.rotation.x, Math.asin(goal.y), w);
  arms.rotation.y = lerp(arms.rotation.y, Math.atan2(-goal.x, -goal.z), w);
  arms.rotation.z = lerp(arms.rotation.z, cant - torso.rotation.z * 0.6, w);
  arms.position.lerp(goal.set(side, height, -0.12 - reach), w);
}

// One-handed skills leave the primary free for gunplay. Bring the barrel
// back to the sight if the player fires during the gesture.
function carry(r, hero, w, pitch, yaw, cant, height, side) {
  const aim = ease(hero.aim, 0, 0.82);
  point(
    r,
    w,
    lerp(pitch, r.pitch ?? 0, aim),
    yaw * (1 - aim),
    cant,
    lerp(height, 0.46, aim),
    0,
    side,
  );
}

// The support hand is independent of the receiver for one-handed gestures.
function reach(r, cast, w, x, y, z) {
  r.freeHand = cast.hand
    .copy(r.support.position)
    .applyQuaternion(r.arms.quaternion)
    .add(r.arms.position)
    .lerp(goal.set(x, y, z), w);
}

export function abilityPose(r, hero, time, reduced) {
  const cast = casts.get(hero);
  if (!cast) return false;
  const t = time - cast.start;
  const { move } = cast;
  const gain = reduced ? 0.35 : 1;
  // Only a delayed Volley or sustained Rampage can outlast the longest
  // one-shot gesture (Meltdown's three shots and the last recoil recovery).
  if (t < 0 || (t > 1.66 && hero.kind !== 2 && hero.kind !== 9)) return false;
  let w, u, v;
  switch (hero.kind) {
    case 0: // Shield. Drive the left forearm across the chest, then brace.
      w = gain * hold(t, 0.12, 0.48, 0.82);
      u = ease(t, 0.11, 0.22);
      brace(r, w, 0.11, -0.15 - 0.15 * u, 0.25 - 0.62 * u, 0.13);
      carry(r, hero, w, 0.43, -0.39, -0.42, 0.34, 0.32);
      reach(r, cast, w, -0.04 - 0.35 * u, 0.6, -0.22 - 0.36 * u);
      break;
    case 1: // Heal. Hand to heart, then an upward sweep to the team.
      w = gain * hold(t, 0.14, 0.49, 0.82);
      u = ease(t, 0.13, 0.37);
      brace(
        r,
        w,
        0.12 - 0.1 * u,
        -0.24 + 0.33 * u,
        -0.35 + 0.6 * u,
        0.17 - 0.24 * u,
        0.21 * u,
      );
      carry(r, hero, w, -0.14, -0.53, -0.5, 0.34, 0.26);
      reach(r, cast, w, -0.08 - 0.59 * u, 0.29 + 0.52 * u, -0.28);
      break;
    case 2: // Volley can wait for a reload. Recoil starts on the actual salvo.
      if (hero.volley) return false;
      cast.fired ??= t;
      u = t - cast.fired;
      if (u >= 0.48) return false;
      w = gain * hold(u, 0.067, 0.13, 0.48);
      brace(r, w, 0.086, 0.12, -0.54, -0.21);
      point(r, w, 0.32, -0.07, -0.31, 0.53, -0.079);
      break;
    case 3: // Grenade. Wind the left shoulder back and roll over the top.
      w = gain * hold(t, 0.107, 0.34, 0.68);
      u = ease(t, 0.12, 0.32);
      v = ease(t, 0.13, toss);
      brace(
        r,
        w,
        0.026 + 0.11 * u,
        0.15 - 0.59 * u,
        0.61 - 1.15 * u,
        -0.27 + 0.36 * u,
      );
      carry(r, hero, w, -0.09, -0.58, -0.49, 0.35, 0.33);
      reach(
        r,
        cast,
        w,
        -0.54 + 0.28 * u,
        0.82 + 0.17 * Math.sin(Math.PI * v) - 0.37 * u,
        0.23 - 0.79 * v,
      );
      break;
    case 4: // Airstrike. Listen on the headset, then mark the target.
      w = gain * hold(t, 0.13, 0.63, 0.93);
      u = ease(t, 0.29, 0.44);
      brace(
        r,
        w,
        0.045,
        -0.04 - 0.2 * u,
        0.32 - 0.71 * u,
        0.18 - 0.29 * u,
        0.32 - 0.4 * u,
      );
      carry(r, hero, w, -0.12, -0.5, -0.42, 0.35, 0.26);
      reach(r, cast, w, -0.19 - 0.38 * u, 0.71 - 0.02 * u, -0.03 - 0.45 * u);
      break;
    case 5: // Leap owns the airborne pose. Compress on return and rebound.
      w = gain * hold(t - 1.2, 0.071, 0.1, 0.39);
      brace(r, w, 0.29, -0.67, -0.56, 0.21);
      point(r, w, -0.18, 0.57, 0.46, 0.27);
      reach(r, cast, w, -0.65, 0.14, -0.32);
      break;
    case 6: // Flock. Throw the arm wide as the ravens fan out, then direct the dive.
      w = gain * hold(t, 0.143, 0.6, 0.85);
      u = ease(t, 0.31, 0.56);
      brace(
        r,
        w,
        0.037 + 0.08 * u,
        0.084 - 0.42 * u,
        0.41 - 0.85 * u,
        -0.24 + 0.34 * u,
        0.18 - 0.27 * u,
      );
      carry(r, hero, w, -0.09, -0.75, -0.58, 0.34, 0.32);
      reach(r, cast, w, -0.79 + 0.56 * u, 0.69 - 0.22 * u, -0.16 - 0.48 * u);
      if (r.bird) r.bird.rotation.x -= 0.41 * w * (1 - u);
      break;
    case 7: // Tempest. Lift the staff, snap down to the first bolt, channel.
      w =
        gain *
        hold(t, 0.14, move?.duration ?? 0.65, (move?.duration ?? 0.65) + 0.35);
      u = ease(t, 0.15, 0.27);
      brace(
        r,
        w,
        0.029 + 0.082 * u,
        0.16 - 0.47 * u,
        -0.56 + 0.61 * u,
        -0.16 + 0.26 * u,
        0.21 * (1 - u),
      );
      point(
        r,
        w,
        1.14 - 1.01 * u,
        -0.42 + 0.31 * u,
        -0.3,
        0.54,
        0.07 * u,
        0.34,
      );
      reach(r, cast, w, -0.72 + 0.27 * u, 0.35 + 0.22 * u, -0.21 - 0.35 * u);
      break;
    case 8: // Rain and Hunt. Lift for a high volley or draw level from the hip.
    case 15: {
      const high = hero.kind === 8;
      const release = high ? rainRelease : 0.48 - flight.hunt;
      w = gain * hold(t, 0.142, release + 0.1, release + 0.39);
      u = ease(t, 0.083, release);
      v = kick(t - release, 0.24);
      brace(
        r,
        w,
        0.047,
        high ? 0.16 : -0.19,
        -0.42 - 0.37 * u + 0.28 * v,
        high ? -0.15 : 0.21,
        high ? 0.43 : -0.04,
      );
      point(
        r,
        w,
        (high ? 0.97 : 0.09) + 0.12 * v,
        0,
        high ? 1.04 - 0.44 * v : -1.27 + 0.38 * v,
        0.59,
        -0.062 * u,
        0.101,
      );
      const loose = ease(t, release, release + 0.045);
      r.bowDraw = lerp(r.draw, u * (1 - loose), w);
      r.bowFollow = w * loose;
      r.bowLoose = t >= release && t < release + 0.19;
      break;
    }
    case 9: // Rampage. Sink into a sustained hip-fire stance, keep each kick.
      if (!hero.rampage) return false;
      w =
        gain * ease(t, 0, 0.18) * ease(hero.rampage, 0, 0.31) * (1 - hero.duck);
      u = reduced ? 0 : kick(0.14 - hero.recoil, 0.104);
      brace(r, w, 0.106, -0.32 + 0.09 * u, -0.16 - 0.19 * u, -0.18);
      point(r, w, 0.04 + 0.086 * u, 0, -0.24, 0.28, -0.067 * u, 0.23);
      break;
    case 10: // Hack. Touch the implant and project the link through the palm.
      w = gain * hold(t, 0.11, 0.54, 0.85);
      u = ease(t, 0.15, 0.31);
      brace(r, w, 0.092, 0.073 - 0.38 * u, -0.12 - 0.42 * u, 0.14 - 0.24 * u);
      carry(r, hero, w, -0.07, -0.54, -0.49, 0.35, 0.31);
      reach(r, cast, w, -0.2 - 0.36 * u, 0.74 - 0.1 * u, -0.11 - 0.42 * u);
      break;
    case 11: // Quake. Rack the heavy gauntlet up before driving it down.
      w = gain * hold(t, 0.18, 0.56, 1.03);
      u = ease(t, 0.22, slam);
      v = kick(t - slam, 0.26);
      brace(
        r,
        w,
        0.034 + 0.29 * u + 0.055 * v,
        0.15 - 0.69 * u,
        -0.39 + 0.56 * u,
        -0.19 + 0.27 * u,
        -0.24 * u,
      );
      point(r, w, 0.86 - 1.47 * u, -0.12, -0.12, 0.52 - 0.3 * u, 0.008, 0.27);
      reach(r, cast, w, -0.62 - 0.1 * u, 0.21 + 0.24 * u, -0.31 + 0.52 * u);
      break;
    case 12: // Barrage, Harpoon, Meltdown and Siphon each repeat on their
    case 13: // own schedule. A short chain settles after its last live shot.
    case 14:
    case 16: {
      if (!move?.times) return false;
      const lead = flight[move.type];
      w = gain * hold(t, lead * 0.66, move.duration, move.duration + 0.31);
      u = 0;
      if (!reduced)
        for (const hit of move.times)
          u = Math.max(
            u,
            kick(t - hit + lead, hero.kind === 12 ? 0.14 : 0.268),
          );
      if (hero.kind === 12) {
        brace(
          r,
          w,
          0.125 - 0.057 * u,
          -0.25 + 0.19 * u,
          -0.3 - 0.28 * u,
          0.23 - 0.09 * u,
        );
        point(r, w, 0.046 + 0.16 * u, 0, 0.26, 0.47, -0.067 * u);
      } else if (hero.kind === 13) {
        brace(
          r,
          w,
          0.092,
          -0.35 + 0.47 * u,
          -0.48 + 0.34 * u,
          -0.15 + 0.27 * u,
        );
        point(r, w, 0.06 + 0.21 * u, 0, -0.29, 0.48, 0.04 - 0.14 * u);
      } else if (hero.kind === 14) {
        brace(r, w, 0.14 + 0.061 * u, -0.19 + 0.24 * u, -0.23, -0.19);
        point(r, w, 0.42 + 0.28 * u, 0, 0.14, 0.39, -0.093 * u, 0.21);
      } else {
        brace(r, w, 0.057, -0.19 + 0.31 * u, -0.21 - 0.35 * u, 0.19 - 0.31 * u);
        point(r, w, 0.19 + 0.52 * u, -0.12 * u, 0.21, 0.48, -0.13 * u, 0.36);
        reach(r, cast, w, -0.62 - 0.15 * u, 0.48 + 0.21 * u, -0.45 + 0.4 * u);
      }
      break;
    }
    case 17: // Edict. Raise a fist and cut across to give the firing order.
      w = gain * hold(t, 0.104, 0.5, 0.83);
      u = ease(t, 0.154, 0.36);
      brace(
        r,
        w,
        0.028 + 0.069 * u,
        0.12 - 0.36 * u,
        0.41 - 0.83 * u,
        -0.15 + 0.34 * u,
      );
      point(r, w, 0.06, 0, 0.09, 0.47);
      reach(r, cast, w, -0.44 + 0.26 * u, 1.02 - 0.53 * u, -0.07 - 0.48 * u);
      break;
  }
  return w > 0;
}
