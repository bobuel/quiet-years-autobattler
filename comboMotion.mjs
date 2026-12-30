// Cues are authored in 60 Hz battle ticks, in recipe order (not lane order).
// All shots converge on the existing damage tick, 36. A slow projectile or
// a signal to a partner goes first. The finisher has the shortest flight.
const cues = {
  "hold-the-line": [17, 21, 26],
  skyfall: [20, 16, 26],
  "storm-of-wings": [17, 25, 21],
  overdrive: [18, 22, 26],
  crownfire: [21, 25, 17],
  "wild-hunt": [18, 22, 26],
  lifeline: [24, 18],
  "second-wind": [17, 25],
  "soul-storm": [24, 18],
  thunderbirds: [25, 17],
  "black-sky": [22, 16],
  "carpet-bomb": [17, 23],
  flashpoint: [18, 25],
  ironclad: [24, 18],
  "power-surge": [25, 18],
  "ghost-blade": [17, 26],
  shadowstep: [24, 18],
  "twin-fangs": [20, 25],
  deadeye: [18, 26],
  "double-tap": [25, 18],
  crossfire: [17, 23],
  "royal-salute": [24, 17],
  undertow: [25, 18],
  breakwater: [23, 17],
};
export function releaseTime(recipe, kind) {
  return cues[recipe.id][recipe.members.indexOf(kind)] / 60;
}

function ease(t, a, b) {
  const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

// A presentation track, never a second attack or timer in the simulation.
// The simulation may replace the targets at impact or cancel the cast.
export function comboDirector() {
  let cast;
  function event(type, effect, now) {
    if (type === "combo") {
      cast = {
        effect,
        start: now,
        end: now + effect.duration,
        cancelled: false,
        tracks: effect.members.map((actor, i) => ({
          actor,
          release: releaseTime(effect.recipe, actor.kind),
          target: effect.targets[i % effect.targets.length],
        })),
      };
    } else if (type === "comboHit" && cast?.effect === effect) {
      cast.end = now;
      cast.cancelled = !effect.targets.length;
    }
  }
  function sample(a, now) {
    if (!cast || !a.hp || a.leap || a.roll) return null;
    const age = now - cast.start;
    const past = now - cast.end;
    if (past >= 0.42 || age < 0) {
      cast = null;
      return null;
    }
    const track = cast.tracks.find((t) => t.actor === a);
    if (!track) return null;
    const { release, target } = track;
    const t = age - release;
    const mix =
      ease(age, 0, 0.145) *
      (1 - ease(past, 0.015, cast.cancelled ? 0.17 : 0.42));
    if (!mix) return null;
    return {
      id: cast.effect.recipe.id,
      target,
      mix,
      age,
      t,
      // The weapon drives through the release, the chest follows it and
      // then the hips catch the weight. A short hold lets the hit register.
      load: ease(age, 0, release * 0.65),
      drive: ease(t, -0.115, 0),
      follow: ease(t, -0.018, 0.124),
      kick: ease(t, 0, 0.055) * (1 - ease(t, 0.068, 0.225)),
      settle: ease(past, 0.04, 0.31),
    };
  }
  return {
    event,
    sample,
    reset() {
      cast = null;
    },
  };
}
