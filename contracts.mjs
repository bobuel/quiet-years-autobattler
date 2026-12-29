import { regions } from "./campaign.mjs";
// IDs match roster and save order. Locations have stable IDs independent of route order.
export const mercenaryTrials = [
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

// Boss trials coexist with the original six. Route order differs from save IDs.
export const bossTrials = [
  {
    title: "Last Train",
    story:
      "The Red Jacks are robbing their own evacuation train. Help Rook hold the platform until the last carriage clears Ashford.",
    move: "Fire six rounds at one foe. If they fall, the remaining rounds seek another target.",
  },
  {
    title: "Cut the Line",
    story:
      "Undertow is dragging a rescue boat onto the rocks. Give Kraken a clear shot at the crew hauling it in.",
    move: "Skewer two foes through armour and delay their next attacks by one second.",
  },
  {
    title: "Cold Iron",
    story:
      "The Ironclads sealed the furnace doors with a shift still inside. Cover the escape while Furnace turns his cannon on the guards.",
    move: "Burn your target and its nearest ally in three pulses. The first pulse pins them.",
  },
  {
    title: "Turn the Hunt",
    story:
      "The Court has put a price on Stag’s antlers. Break the hunters’ ambush and get him through the keep.",
    move: "Refresh your roll and fire a piercing arrow. The next hit on the marked foe deals 25% more damage.",
  },
  {
    title: "Borrowed Time",
    story:
      "The Veil wants its oracle back. Keep the squad alive while she draws the last of the curse out of the abbey.",
    move: "Drain up to three enemies. Half the damage restores health to your weakest ally.",
  },
  {
    title: "No King",
    story:
      "Regent has ordered a ceasefire. His own Guard refuses to stand down. Rally the palace defenders for one last stand.",
    move: "Shield the squad for two seconds and order every living teammate, including Regent, to fire at your target.",
  },
].map((trial, region) => ({
  ...trial,
  region,
  kind: 12 + region,
  site: regions[region].sites[1],
}));
export const contracts = [...mercenaryTrials, ...bossTrials];
export const atSite = (site) => mercenaryTrials.find((c) => c.site === site);
export const trialsAt = (site) =>
  [...bossTrials, ...mercenaryTrials].filter((c) => c.site === site);
export const forKind = (kind) => contracts.find((c) => c.kind === kind);
export const isBossTrial = (c) => c?.region != null;
export const canPlay = (c, profile, stars) =>
  !!c &&
  !!(
    profile.hired.includes(c.kind) ||
    (isBossTrial(c)
      ? profile.crests[c.region]
      : stars[c.site] || profile.hardStars[c.site])
  );
export const nextRecruit = (site, profile, stars) => {
  const ready = (c) =>
    canPlay(c, profile, stars) && !profile.hired.includes(c.kind);
  const here = trialsAt(site);
  return (
    here.find(ready) ??
    bossTrials.find(ready) ??
    mercenaryTrials.find(ready) ??
    here[0] ??
    bossTrials.find((c) => regions[c.region].sites.includes(site)) ??
    contracts[0]
  );
};
