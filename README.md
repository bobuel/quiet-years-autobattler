# The Quiet Years · Millbrook Services

[**Play in your browser**](https://bobuel.github.io/quiet-years-autobattler/) · [Review the combat and artwork](review/README.md)

Three survivors, one double-decker and three waves of raiders. Watch the squad defend a British motorway service station or take over any survivor mid-fight. Your other two teammates keep making decisions.

[![The squad fighting in the rain at Millbrook](review/battle.jpg)](https://bobuel.github.io/quiet-years-autobattler/)

## Try the handoff

Start on **Auto**. Tap Rosie when the red ring appears. Hold **Duck** until the shot strikes the barrier. Release and hold **Fire**. Switch to Nathan to fire **Volley**, then hand control back to Auto. A switch keeps health, position, shots in flight and ability cooldowns intact.

| Action | Touch or mouse | Keyboard |
|---|---|---|
| Begin | Start battle | Space |
| Take control | Portrait | 1 Arthur, 2 Rosie, 3 Nathan |
| Return the squad to AI | Auto | 0 |
| Move | Drag the stick | WASD |
| Select an enemy | Tap a raider or Target | Q to cycle |
| Shoot | Hold Fire | Hold Space |
| Crouch behind a barrier | Hold Duck | Hold C or Shift |
| Use ability | Ability button | E |
| Pause or open field guide | Pause or ? | P or Escape |

The ring fills as a raider lines up a shot. Get behind concrete or move sideways before impact. The reticle follows your selected enemy, with aim assistance. If a survivor falls, control passes to a living teammate.

| Survivor | Weapon | Ability | Recharge |
|---|---|---|---|
| Arthur · Guard | Carbine | Shield cuts damage to the squad by 80% for 4 seconds | 13 s |
| Rosie · Medic | Rapid fire | Heal restores up to 40 health to each surviving teammate | 12 s |
| Nathan · Scout | Marksman rifle | Volley hits each living raider for 32 damage | 10 s |

The game starts muted. The field guide has graphics and motion controls. Landscape gives the closest over-the-shoulder view on a phone. Portrait widens the shot to keep all four target positions visible.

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
- `game.js` handles controls, camera, sound effects, animation and combat feedback.
- `actors.js`, `arena.js` and `cover.js` generate the articulated characters and the world.
- `ui.html` and `hud.css` define the touch HUD and field guide.

## Publish changes

GitHub Pages serves the root of the `gh-pages` branch. After rebuilding, commit the source and `docs/index.html` on `main`. Push `main`, then publish the contents of `docs` to the root of `gh-pages`. Keep `.nojekyll` there. A source-only push to `main` leaves the hosted version unchanged.
