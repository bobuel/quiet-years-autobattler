# The Quiet Years • Millbrook

A single-player Three.js squad autobattler set at an abandoned British service station. Hold out for three waves. The opposing team gets tougher and more mobile each wave.

Open **docs/index.html** directly in a WebGL 2 browser. Landscape works best on phones. No external requests, accounts or server required by the game.

| Action | Touch or mouse | Keyboard |
|---|---|---|
| Begin | Start battle | Space |
| Take control | Portrait | 1 Arthur, 2 Rosie, 3 Nathan |
| Return everyone to AI | Auto | 0 |
| Move | Stick | WASD |
| Pick enemy | Tap enemy or Target | Q to cycle |
| Shoot | Hold Fire | Hold Space |
| Use ability | Ability button | E |
| Pause / instructions | Pause or ? | P or Escape |

The squad starts in Auto. In manual play you pick targets and fire with aim assistance. Move sideways to dodge incoming rounds. Arthur reduces squad damage, Rosie heals surviving teammates and Nathan hits all opponents. Ability cooldowns persist across switches. Fallen survivors stay down until a restart.

## Rebuild

With Node.js and npm installed, run `npm ci` and `node build.cjs`. Edit game.js for Three.js geometry, controls and combat, ui.html for the HUD. The distributable embeds Three.js and Barlow Condensed with their licence notices.

## GitHub Pages

In Settings → Pages, choose **Deploy from a branch**, select **main** and **/docs**, then save. The self-contained game is already built. After editing the game, rebuild and commit the updated docs/index.html alongside the source.
