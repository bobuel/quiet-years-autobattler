# The Quiet Years · Millbrook Services · v0.2

[**Play in your browser**](https://bobuel.github.io/quiet-years-autobattler/) · [Review the combat and artwork](review/README.md)

A three-person squad shooter in Three.js. Watch the squad defend the forecourt, take over a survivor or hop between all three during a gunfight. The other two keep fighting.

[![The squad fighting in the rain at Millbrook](review/shoulder.jpg)](https://bobuel.github.io/quiet-years-autobattler/)

## Try the handoff

Start on **Auto**. Tap Rosie and hold **Fire** to pin a raider with her SMG. When Rosie ducks to reload, switch to Nathan. Select a sniper, tap **Aim** and hold on the head for a precision shot. Roll to the right flank for a damage bonus. Hand control back with **Auto**.

A switch keeps health, position, ammo, reload progress, shots in flight and ability cooldowns intact. If a survivor falls, control passes to a living teammate.

| Action | Touch or mouse | Keyboard |
|---|---|---|
| Begin | Start battle | Space |
| Take control | Portrait | 1 Arthur, 2 Rosie, 3 Nathan |
| Return the squad to AI | Auto | 0 |
| Move | Drag the stick | WASD |
| Select an enemy | Tap a raider or Target | Q to cycle |
| Assisted fire | Hold Fire | Hold Space |
| Precision fire | Hold directly on the scene or drag from Fire | Click or hold the mouse on a target |
| Magnify target | Aim or right click | F |
| Reload early | Ammo counter | R |
| Roll to cover | Double chevrons or flick stick sideways | Left or right arrow |
| Crouch behind a barrier | Hold Duck | Hold C or Shift |
| Use ability | Ability button | E |
| Pause or open field guide | Pause or ? | P or Escape |

## Read the fight

- A dashed line and a filling ring mark an incoming shot. Crouch behind concrete or dodge sideways before impact. Each block chips the barrier. Once it collapses the squad can no longer use it for protection.
- Five positions span the firing line. The two forward flanks add 25% damage. A roll commits to a position and has a short cooldown. If a teammate is there, the survivor takes the open side or the next available barrier.
- Short bursts let recoil settle. Movement opens the spread and magnification tightens it. A headshot doubles the weapon's damage before rounding. Concentrated hits interrupt a wind-up and briefly pin a raider below cover.
- Auto prioritises threats and vulnerable targets, reloads in cover and relocates when a barrier breaks. Teammates continue to use their own abilities. A queued Volley waits for the rifle to finish reloading.

| Survivor | Weapon | Magazine | Reload | Ability | Recharge |
|---|---|---:|---:|---|---:|
| Arthur · Guard | Carbine | 18 | 1.68 s | Shield cuts squad damage by 80% for 4 seconds | 13 s |
| Rosie · Medic | SMG | 24 | 1.40 s | Heal restores up to 40 health to each surviving teammate | 12 s |
| Nathan · Scout | Marksman rifle | 5 | 2.04 s | Volley hits each living raider for 32 damage | 10 s |

Tap the speaker to hear the gun reports, reloads, near misses and cover impacts. The game starts muted. The field guide has graphics and motion controls. Landscape gives the closest over-the-shoulder view on a phone. Portrait widens the shot to keep all four target positions visible.

## Run locally

Download [the single HTML file](https://github.com/bobuel/quiet-years-autobattler/raw/refs/heads/main/docs/index.html) and open it in a browser with WebGL 2. The page includes Three.js r180, Barlow Condensed, their licence notices and the procedural art. Gameplay requires no network or account.

For development, use a current Node.js release and npm.

```sh
npm ci
npm test
npm run build
npm run review
```

The build writes `docs/index.html`. The separate [replay viewer](review/README.md) freezes individual moments for inspection.

- `battle.mjs` runs the 60 Hz simulation and the AI.
- `game.js` handles controls, camera, animation and combat feedback.
- `gunfx.js` renders muzzle flashes, casings and impacts and synthesizes positional sound effects with Web Audio.
- `actors.js`, `arena.js` and `cover.js` generate the articulated characters and the world.
- `ui.html` and `hud.css` define the touch HUD and field guide.

## Publish changes

GitHub Pages serves the root of the `gh-pages` branch. After rebuilding, commit the source and `docs/index.html` on `main`. Push `main`, then publish the contents of `docs` to the root of `gh-pages`. Keep `.nojekyll` there. A source-only push to `main` leaves the hosted version unchanged.
