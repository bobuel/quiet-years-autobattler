# Millbrook gunfight playtest · v0.2

[Play the game](https://bobuel.github.io/quiet-years-autobattler/) · [Review method](https://github.com/bobuel/game-visuals-skill/tree/221275e/.agents/skills/game-visuals)

The playtest asks what a player can change in a few seconds of direct control. Start on Auto, switch to Rosie and fire a burst to interrupt an attack. Switch to Nathan during her reload. Aim at the sniper's head and fire. Switch back to check Rosie's magazine. The squad keeps fighting throughout the handoff.

[![Nathan lands a scoped headshot](headshot.jpg)](headshot.jpg)

## What to look for

| Moment | Visual check |
|---|---|
| [Auto](battle.jpg) → [Rosie's shoulder](shoulder.jpg) | The camera moves behind Rosie. The yellow crosshair tracks the selected enemy. The warning ring above Rosie stays visible while she fires. |
| [Reload](reload.jpg) | The weapon drops, the magazine moves and the ammo display shows progress. Reload time continues when you switch away or roll. |
| [Scoped shot](headshot.jpg) | The impact appears at the point of aim. The damage feedback distinguishes a headshot from a body hit. Concentrated hits can pin a shooter and interrupt their next attack. |
| [Roll](roll.jpg) → [Flank](flank.jpg) | The camera pulls back for the roll so the body clears the controls. The outer positions show a 25% damage bonus. |
| [Broken barrier](breach.jpg) | Debris and a message mark the breach. Watch teammates relocate to intact positions on Auto. |

The images come from the running game. The skill's Hearth lighting, Highlands depth and Sanctuary contact cues guided the scene. Compare the [first thumbnail](before.jpg) with the [current battle](battle.jpg). Check the incoming fire cues in [grayscale](grayscale.jpg) and the controls at [390 × 820](mobile.jpg).

## Replay the first incoming shot

Run `npm ci`, `npm test` and `npm run review`. Open `review/replay.html` in a WebGL 2 browser. Append a fragment from the table and refresh after viewport changes. The viewer freezes the 60 Hz simulation and logs health, headshots and renderer counts in the console. It is excluded from the live game.

Rosie fires at the far left raider so a different enemy can finish aiming at her. The warning begins at 0.567 s. The enemy fires at 1.567 s. Change only Rosie's response at 1.200 s and compare the outcomes.

| Fragment | Time in seconds | Expected result |
|---|---:|---|
| [#warning](warning.jpg) | 1.200 | A ring, dashed line and alert mark the threat. |
| [#cover](cover.jpg) | 1.600 | Rosie has crouched. The shot is in flight. |
| [#block](block.jpg) | 1.717 | The barrier takes the hit. Rosie has 112 health. |
| [#dodge](dodge.jpg) | 1.717 | Rosie moves right. The shot misses and she has 112 health. |
| [#hit](hit.jpg) | 1.717 | Rosie stands her ground and loses 18 health, leaving 94. |
| [#recover](recover.jpg) | 2.067 | Rosie stands and resumes firing after the block. |

Other fragments include `#ready`, `#shoulder`, `#mobile`, `#reload`, `#roll`, `#flank`, `#scope`, `#headshot` and `#breach`. Use 1280 × 720 for the combat shots and 390 × 820 for `#mobile`. The headshot image came from a separate mouse click test on the projected target. The replay aims at the same point.

## Rendering checks

These samples used Three.js r180, Chromium software WebGL, a 640 × 360 viewport at device scale 1, world seed 8461, combat seed 127 and weapon seed 818. Each variant used the Auto camera at tick 77. Three renders of the frozen frame returned the same counts per variant, including both shadow and colour passes.

| Variant | 3D buffer | Draw calls | Triangles |
|---|---:|---:|---:|
| [High](high.png) · #battle | 640 × 360 | 270 | 203,742 |
| Half dimensions · #half | 320 × 180 | 270 | 203,742 |
| Shadows off · #noShadows | 640 × 360 | 150 | 114,924 |
| [Low](low.png) · #low | 640 × 360 | 148 | 110,594 |

Low preserves target cues while reducing shadow, rain and roadside detail. The [#fallback](fallback.jpg) view shows a 448 × 252 3D buffer with the HUD still at 640 × 360.

The automated combat suite covers 27 cases. A separate Chromium touch test at 740 × 390 exercised simultaneous movement and fire, zoom, targeting, a roll, switching, abilities, Auto, pause and restart. Software rendering missed the 60 Hz frame budget. Draw counts measure rendering work. Frame rate, heat and outdoor readability still need a physical phone test.
