# Millbrook playtest

[Play the game](https://bobuel.github.io/quiet-years-autobattler/) · [Review method](https://github.com/bobuel/game-visuals-skill/tree/221275e/.agents/skills/game-visuals)

The central test was whether you could notice a threat on Auto, take over Rosie, duck in time, return fire and switch away while her teammates kept fighting. The visual references were the skill’s Hearth lighting, Highlands depth and Sanctuary contact cues. All images here are captures from the game.

## What changed

| First observation | Change | How to check it |
|---|---|---|
| The first view had repeating cone trees, a dark bus interior and little separation behind the raiders. | A lit double-decker, wet asphalt, staggered foliage, mist and a church clock frame the combat lane. | Compare the [first thumbnail](before.jpg) with the [current battle](battle.jpg). |
| Fire arrived in about 167 ms with no advance warning. | Each enemy marks a fixed position for 0.85 to 1.36 seconds before a 150 ms projectile flight. The mark and damage check share a lateral tolerance and cover test. | Compare the three outcomes below with sound off. |
| Cycling targets changed camera shoulders. A first crouch test also lost Rosie under the portraits. | Keep the same shoulder, follow the survivor and adjust the framing for a crouch. Reduced motion removes the crouch camera move and switch interpolation. | Switch 1 → 3 → Auto, take over Rosie, cycle with Q and crouch. |
| The movement stick hid the dodge message. Multiple hits could overlap. | Move the dodge notice out of the thumb area and combine near-simultaneous damage on one target. | Check [dodge](dodge.jpg), [narrow layout](mobile.jpg) and [grayscale warning](grayscale.jpg). |

## Replay the first shot

Run `npm ci`, `npm test` and `npm run review`. Open `review/replay.html` in a WebGL 2 browser. Append one of the fragments below to the address. Refresh after a viewport change. The helper freezes the same 60 Hz simulation used in the game. It logs Rosie's health and renderer counts in the console. It is excluded from the published build.

| Fragment | Time in seconds | Expected result |
|---|---:|---|
| [#warning](warning.jpg) | 1.200 | The first raider has locked Rosie's position. A ring, dashed line and alert identify the threat. |
| [#cover](cover.jpg) | 1.600 | Rosie has crouched. The shot is in flight. |
| [#block](block.jpg) | 1.717 | The shot stops at the barrier. Rosie has 112 health. |
| [#dodge](dodge.jpg) | 1.717 | Rosie moves right. The shot misses and she has 112 health. |
| [#hit](hit.jpg) | 1.717 | Standing in place leaves Rosie with 96 health. |
| [#recover](recover.jpg) | 2.067 | Rosie has stood and resumed firing. |

The first warning appeared at 0.567 s. The shot left the rifle at 1.567 s and resolved at 1.717 s. The separate simulation tests also cover a 250 ms reaction delay, crouching outside cover, cooldown persistence, a pending volley during handoff, defeat, victory and reset.

## Rendering checks

The audit used Three.js r180, Chromium with software WebGL, a 640 × 360 viewport at device scale 1, world seed 8461 and combat seed 127. Every sample used the same Auto camera at tick 77. The skill's WebGL audit helper counted both shadow and colour passes. Each variant ran three times with two warm-up frames and three measured frames per run. The submission counts repeated across runs.

| Variant | 3D buffer | Draw calls | Triangles |
|---|---:|---:|---:|
| [High](high.png) · #battle | 640 × 360 | 238 | 182,442 |
| Half dimensions · #half | 320 × 180 | 238 | 182,442 |
| Shadows off · #noShadows | 640 × 360 | 132 | 104,012 |
| [Low](low.png) · #low | 640 × 360 | 132 | 99,756 |

Low preserves target cues and reduces shadow, rain and roadside detail. Under sustained slow frames, Auto can further lower the 3D buffer to [448 × 252](fallback.jpg) while keeping the 640 × 360 overlay. Simulated fast frames restored the full buffer. A manually selected High setting stayed fixed.

Software rendering missed the 60 Hz frame budget. These short samples measure submitted geometry reliably but cannot establish device frame rates. Browser checks included 320 × 650 and 390 × 820 portrait views, compact landscape, simultaneous stick and fire touch input, ability switching, pause and restart. Physical phone performance, thermal stability and outdoor readability still need a device test.
