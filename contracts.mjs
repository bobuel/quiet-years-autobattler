// IDs match roster and save order. Locations have stable IDs independent of route order.
export const contracts = [
  {
    kind: 6,
    site: 0,
    title: "The Rookery",
    story:
      "A sniper line has Wren’s flock penned in the clock tower. Clear the road before the birds scatter.",
    move: "Call a flock of ravens. Three passes hit the line and the first pins the enemy.",
  },
  {
    kind: 7,
    site: 1,
    title: "Dead Current",
    story:
      "Silas is bringing the rail line back to life. Hold the yard while he draws a storm down the tracks.",
    move: "Chain lightning from your target to nearby enemies. The first bolt hits hardest.",
  },
  {
    kind: 8,
    site: 2,
    title: "The Last Ferry",
    story:
      "Nell has one boat left for the people on the quay. Keep the dock clear until it casts off.",
    move: "Rain three volleys of arrows over the line. Your target takes extra damage.",
  },
  {
    kind: 9,
    site: 5,
    title: "Midnight Drop",
    story:
      "A double cross left Vince stranded under the coastal guns. Shoot a way out before his old crew arrives.",
    move: "Reload instantly and fire at double speed with extra damage for three seconds.",
  },
  {
    kind: 10,
    site: 3,
    title: "Ghost Signal",
    story:
      "Echo traced the signal controlling her implants to Northfell. Buy her time to turn it against the patrol.",
    move: "Interrupt an enemy and force three shots at their allies. A lone target hits itself.",
  },
  {
    kind: 11,
    site: 4,
    title: "Cold Start",
    story:
      "The foundry crew has woken Atlas. Get the mech past the guards before they shut the plant down.",
    move: "Slam the ground. The shockwave staggers every foe and hits your target hardest.",
  },
];
export const atSite = (site) => contracts.find((c) => c.site === site);
export const forKind = (kind) => contracts.find((c) => c.kind === kind);
export const canPlay = (c, profile, stars) =>
  !!c &&
  !!(
    profile.hired.includes(c.kind) ||
    stars[c.site] ||
    profile.hardStars[c.site]
  );
export const nextRecruit = (site, profile, stars) => {
  const ready = (c) =>
    canPlay(c, profile, stars) && !profile.hired.includes(c.kind);
  const here = atSite(site);
  return ready(here) ? here : (contracts.find(ready) ?? here ?? contracts[0]);
};
