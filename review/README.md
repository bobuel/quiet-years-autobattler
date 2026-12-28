# Squad camera and campaign playtest · v0.3

[Play the game](https://bobuel.github.io/quiet-years-autobattler/) · [Review method](https://github.com/bobuel/game-visuals-skill/tree/221275e/.agents/skills/game-visuals)

When Rosie took over in the previous build, the tighter camera could crop Arthur and Nathan. Compare the same instant, 1.333 seconds into Millbrook, with both cameras. All images are gameplay captures.

| Squad · new default | Shoulder · optional via V |
|---|---|
| [![All three survivors behind cover](squad.jpg)](squad.jpg) | [![Closer view from behind Rosie](shoulder.jpg)](shoulder.jpg) |

In Squad view, select [Arthur](left.jpg), [Rosie](squad.jpg) and [Nathan](right.jpg). The arc moves to the selected survivor and the other two should stay in view. Try a roll to the [right flank](flank.jpg), then switch between portrait and landscape. Only the deliberate scope and close camera should crop the team.

The automated projection checks use the actual Three.js perspective camera. They project shoulder-width bounds and feet for all seven combatants across seven aspect ratios, Auto and all three takeovers, with normal and reduced motion. They cover the starting positions, both forward flanks and a retreat to the back of the movement area. Separate HUD checks covered 22 viewport sizes from 320 × 650 to 1340 × 730, including 568 × 320 landscape.

## New mission replays

Use the fragments below in the offline viewer. The [mission picker](ready.jpg) is also available as `#ready`.

| Moment | What to check |
|---|---|
| [#yard](yard.jpg) and [#docks](docks.jpg) | Compare the same handoff on the moonlit railway and the harbour at dawn. All three survivors and four firing positions should remain readable. |
| [#medic](medic.jpg) | A mint line leads from the medic to the ally he is treating. Concentrated fire on the medic interrupts the action. |
| [#supplies](supplies.jpg) | The gold outline and countdown identify the fallback choice. No input is required for the squad to advance. |
| [#boss](boss.jpg) and [#rage](rage.jpg) | The Warden wears armour and changes his firing pattern at half health. The replay takes Hot rounds at both supply stops. |

## What to look for

| Moment | Visual check |
|---|---|
| [Auto](battle.jpg) → [Rosie](squad.jpg) | The camera settles behind the team. The yellow crosshair tracks the selected enemy. The warning ring above Rosie stays visible while she fires. |
| [Reload](reload.jpg) | The weapon drops, the magazine moves and the ammo display shows progress. Reload time continues when you switch away or roll. |
| [Scoped shot](headshot.jpg) | The impact appears at the point of aim. The damage feedback distinguishes a headshot from a body hit. Concentrated hits can pin a shooter and interrupt their next attack. |
| [Roll](roll.jpg) → [Flank](flank.jpg) | The framing follows the new formation. The outer positions show a 25% damage bonus. |
| [Broken barrier](breach.jpg) | Debris and a message mark the breach. Watch teammates relocate to intact positions on Auto. |

The skill's Hearth lighting, Highlands depth and Sanctuary contact cues guided the scene. Compare the [first thumbnail](before.jpg) with the [current battle](battle.jpg). Check the incoming fire cues in [grayscale](grayscale.jpg) and the controls at [390 × 820](mobile.jpg).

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

Other fragments include `#left`, `#squad`, `#right`, `#shoulder`, `#mobile`, `#reload`, `#roll`, `#flank`, `#scope`, `#headshot` and `#breach`. Use 1280 × 720 for the combat shots and 390 × 820 for `#mobile`. The headshot replay projects Nathan’s selected target at head height and fires through the sight.

## Rendering checks

These samples used Three.js r180, Chromium software WebGL, a 640 × 360 viewport at device scale 1, world seed 8461, combat seed 127 and weapon seed 818. Each variant used the Auto camera at tick 77. Three renders per variant returned identical counts. Counts include shadow and colour passes for that frame.

| Variant | 3D buffer | Draw calls | Triangles |
|---|---:|---:|---:|
| [High](high.png) · #battle | 640 × 360 | 270 | 203,742 |
| Half dimensions · #half | 320 × 180 | 270 | 203,742 |
| Shadows off · #noShadows | 640 × 360 | 150 | 114,924 |
| [Low](low.png) · #low | 640 × 360 | 148 | 110,594 |

Low preserves target cues while reducing shadow, rain and roadside detail. The [#fallback](fallback.jpg) view shows a 448 × 252 3D buffer with the HUD still at 640 × 360.

The 50 automated tests cover combat, progression and camera framing. They include three-star victories on both new maps, plus an overlapping burst and single shot where the HUD must prioritise the round that can still hit Rosie. A separate Chromium touch test at 740 × 390 exercised mission selection, simultaneous movement and fire, zoom, targeting, a roll, switching, abilities, Auto, pause, the camera setting and restart with reduced motion. Software rendering missed the 60 Hz frame budget. Draw counts measure rendering work. Frame rate, heat and outdoor readability still need a physical phone test.
