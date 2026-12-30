# The Quiet Years · v1.8 playtest

[Play the game](https://squad-autobattler.aydoon.com/) · [Review method](https://github.com/bobuel/game-visuals-skill/tree/221275e/.agents/skills/game-visuals)

## Combat replay

[Watch the team attacks](https://squad-autobattler.aydoon.com/replay.html?v=1.8) or run `npm run review` and open `review/replay.html`. Choose any attack in the upper left. The timeline uses 60 ticks per second. Drag to pause, play at ¼, ½ or full speed, and toggle **Combo FX** to check the poses. The squad and camera are the same on each replay. No progress is saved.

- **[Twin Fangs](twin-fangs.jpg)** · At tick 15 both bows are raised. Nell releases at 20 and Stag at 25. Arthur stays independent. Check contact at 36 and the return to ordinary fire by 62.
- **[Skyfall](skyfall.jpg)** · Look for the signal at 16, the arcing bomb at 20 and the edge of Rei’s sword at 26. Check the cut at quarter speed with effects on and off.
- **[Storm of Wings](storm-of-wings.jpg)** · Wren sends the flock from her free hand. Nell follows with an arrow and Silas finishes the sequence with lightning.
- **[Crownfire on a phone](crownfire-phone.jpg)** · Watch the three shields form. The shield timer sits above the Aim and reload controls.

The v1.8 check compared all 24 combos against ordinary combat in Chromium with matching squad, seed and input. Every partner’s pose differed on all 35 ticks between activation and impact. The independent teammate in every duo matched the control. A desktop browser and emulated phone were used. Frame pacing on physical phones remains unmeasured.

## Squad HQ

Run `npm run review` and open `review/replay.html#home` for the opening formation. [Fresh phone save](home-phone.jpg) · [Full squad](squad-home.jpg) · [Swap preview](swap-phone.jpg) · [Mission picker](mission-picker.jpg).

With Python Playwright and Chromium installed, run `python review/squad_check.py` after `npm run build`. The test uses isolated browser storage and exercises the built game with a new squad and a returning v1.6 squad. It checks swaps, cancel, undo, preserved progression, plans, manual and Auto combat, and pause.

The older planning screen fragments below remain available for visual comparison. The live game opens on Squad HQ.

## Team combos

[![Kraken, Stag and Oracle unleash Wild Hunt](wild-hunt.jpg)](wild-hunt.jpg)

Run `npm run review` and open `review/replay.html` with a fragment from the tables below. The viewer uses isolated storage. To inspect any attack, use its lowercase name with hyphens between words, such as `#ghost-blade`. Each replay runs the battle until the meter fills, then fires the combo.

| Replay | What to check |
|---|---|
| [#ready](ready.jpg) · [#combos](combos.jpg) · [#duos](duos.jpg) | The starter squad has Hold the Line. Select Lifeline to keep Nathan as the third fighter. The preview leaves the current plan unchanged. |
| [#phone-combo-locked](phone-combo-locked.jpg) · [#phone-duos](phone-duos.jpg) | Check the required recruits, the page arrows for the duos and the third teammate. |
| [#combo-ready](combo-ready.jpg) · [#combo-link](combo-link.jpg) · [#hold-the-line](hold-the-line.jpg) · [#combo-hit](combo-hit.jpg) · [#combo-recovery](combo-recovery.jpg) | At Millbrook compare the charged button, partner links, projectile paths, impact and return to ordinary fire. |
| [#skyfall](skyfall.jpg) · [#crownfire](crownfire.jpg) | Compare the coordinated blast at Cinder Works with the three squad shields at Crown Palace. |
| [#storm-of-wings](storm-of-wings.jpg) · [#overdrive](overdrive.jpg) · [#twin-fangs](twin-fangs.jpg) | Follow lightning along the line, a concentrated salvo on a single target and two archers attacking together. |
| [#wild-hunt](wild-hunt.jpg) · [#phone-wild-hunt](phone-wild-hunt.jpg) | Compare the all-boss squad at Hartwood Keep in landscape and portrait. |

### Combo checks

- The v1.6 suite passed 164 tests. All 816 distinct starter-gear lineups cleared Millbrook on Auto. Of those, 271 had a matching attack and each landed at least one. Manual casts followed by immediate handoffs also landed for all 24 attacks on Normal and Hard.
- Checked the preview rules for every combo across all 4,896 orderings of three fighters. Layout checks covered 34 viewport sizes, including 320 × 650 and 568 × 320.
- Chromium touch emulation covered a fresh save in portrait and a returning save in landscape. Both runs switched characters, aimed a combo, handed control to Auto and completed all three waves. The chosen combos, squad and progression survived a reload. Physical phones were not tested.

## Recruit all six bosses

[![Regent leads a volley with Stag and Kraken against the Veil](boss-squad.jpg)](boss-squad.jpg)

The [model sheet](playable-bosses.png) shows the new portraits and the front and back of each playable fighter.

| Replay | What to check |
|---|---|
| [#crest](crest.jpg) · [#boss-map](boss-map.jpg) | The first win at Ashford opens Last Train and Dead Current. At Whitecliff, the map links to Kraken and Vince separately. |
| [#boss-trials](boss-trials.jpg) · [#phone-boss-trials](phone-boss-trials.jpg) | Rook has joined. Kraken has a Hard crest and is ready to play. The remaining four need a crest. |
| [#barrage](barrage.jpg) · [#harpoon](harpoon.jpg) · [#meltdown](meltdown.jpg) | Follow Rook’s bullets and Kraken’s twin lines. Check both pins during Furnace’s first pulse. |
| [#hunt](hunt.jpg) · [#siphon](siphon.jpg) · [#edict](edict.jpg) | Follow the marked target, the healing trail and the squad’s coordinated volley. Look for a barrier at each enemy position. |
| [#boss-welcome](boss-welcome.jpg) · [#commanders](commanders.jpg) · [#boss-kit](boss-kit.jpg) | Kraken joins after the second wave. Inspect an all-boss squad and Regent’s pack. |
| [#boss-squad](boss-squad.jpg) · [#phone-boss-squad](phone-boss-squad.jpg) | Check the three silhouettes, portraits and manual controls at Drowned Abbey. |

### Release checks

- The v1.5 suite passed all 149 tests. Separate simulations cleared Millbrook on Auto with all 816 distinct trios. Each boss trial passed on Normal and Hard with Auto, manual switching and a signature move followed by Auto.
- A fresh save earned the Ashford crest, offered both trials, recruited Rook and equipped the Drum rifle. The layout checks covered 34 viewport sizes.
- Chromium touch emulation covered Oracle in portrait at 390 × 830 and Regent in landscape at 740 × 390. Both runs used existing crests, completed a trial, replaced a teammate and equipped the alternate weapon. The new lineup and weapon survived a reload. Physical phones were not tested.
- Checked the firing line on all 12 maps. At each of four positions, the centre and both lateral limits were checked at three heights. All 432 samples matched the cover line. The wider Weald barriers shelter Hunters and Stag throughout their sidestep.

## Regional factions and bosses

[![Stag aims at the squad in Hartwood Keep](stag.jpg)](stag.jpg)

The six boss replays run the first two waves on Auto with level-six starters, using the suggested supplies at both stops. The phase changes and crest come from live combat.

| Replay | What to check |
|---|---|
| [#map](map.jpg) · [#boss-intel](boss-intel.jpg) · [#phone-boss-intel](phone-boss-intel.jpg) | Six flags fit the map. The selected boss has a crest, a full model and counters in the last wave of Intel. |
| [#briefing](briefing.jpg) · [#crest](crest.jpg) | Kraken’s counter appears before the fight. A win against Rook grants a crest and opens both Rook’s and Silas’s trials. |
| [#rook](rook.jpg) · [#kraken](kraken.jpg) · [#furnace](furnace.jpg) | Check the barrage, the harpoon warning through cover and the open core against the foundry lights. |
| [#weald](weald.jpg) · [#stag](stag.jpg) | Find the Hunters on the lantern road, then track Stag by the antlers at the keep. |
| [#fens](fens.jpg) · [#oracle](oracle.jpg) | Compare the village with the flooded abbey. Siphon shows the target above the squad. |
| [#clocktower](clocktower.jpg) · [#regent](regent.jpg) · [#phone-regent](phone-regent.jpg) · [#phase](phase.jpg) | Check the red and gold escort, guard label and phase change below half health. |

[Specialists and commanders](factions.png) appear in campaign order. Compare the second row with the [second phase models](second-phase.png).

The v1.4 suite has 140 tests. A separate Chromium playthrough cleared all 12 missions in order with equipped level-six starters and saved all six Normal crests. The layout checks covered 34 viewport sizes. Chromium touch emulation covered portrait at 390 × 830 and landscape at 740 × 390, including taking control of all three fighters and returning to Auto. These checks do not measure performance on physical phones.

## Recruitment trials

[![Wren calls the flock in The Rookery](flock.jpg)](flock.jpg)

Run `npm run review` and open `review/replay.html` with a fragment from the table. The viewer uses isolated storage and a fixed combat clock. The screenshots below use 1280 × 720 except for the 390 × 820 phone view.

| Replay | What to check |
|---|---|
| [#recruits](recruits.jpg) · [#phone-recruits](phone-recruits.jpg) | Wren has joined. Silas is available for a trial and the other four still need campaign wins. |
| [#flock](flock.jpg) | At 0.35 s the birds bank over the firing line. Enemy labels remain visible above them. |
| [#tempest](tempest.jpg) | The bolt starts at the wizard’s staff. Follow the chain between the armoured enemies. |
| [#rain](rain.jpg) | The first arrows descend toward the dock just before the 0.75 s impact. |
| [#rampage](rampage.jpg) | The drum empties at double speed while the orange ring is visible. |
| [#hack](hack.jpg) | The target’s label changes to Hacked. Pink fire travels along the enemy line. |
| [#quake](quake.jpg) | The ground fractures reach the far barriers and the stagger interrupts hostile fire. |
| [#welcome](welcome.jpg) · [#new-team](new-team.jpg) | Compare the trial reward with Wren, Silas and Atlas deployed together after recruitment. |

The v1.3 suite has 123 passing tests. A separate simulation cleared Millbrook on Auto with all 220 distinct level-one trios. The trials were tested with Arthur, a guest and Nathan on Normal and Hard. Touch emulation at 740 × 390 confirmed that a returning player’s campaign wins opened the right trials. After Wren joined, replacing Rosie and equipping Wren’s second weapon persisted through reload. The 34-viewport layout check and software WebGL captures do not measure physical phone performance.

## Mercenaries

[![The specialist team in formation](specialists.jpg)](specialists.jpg)

Use the offline viewer at 1280 × 720 for desktop, or 390 × 820 for the phone captures. These frames come from the playable Three.js renderer.

| Replay | What to check |
|---|---|
| [#roster](roster.jpg) and [#phone-roster](phone-roster.jpg) | The first row holds the three active people. Select a reserve to see the three replacement choices. |
| [#specialists](specialists.jpg) | The three new silhouettes, weapons and formation pads. Use `#malik`, `#priya` or `#rei` for the individual model. |
| [#grenade](grenade.jpg) | The arc travels toward the second position at Blackwater. Use `#blast` to see where the grenade lands. |
| [#airstrike](airstrike.jpg) → [#bombardment](bombardment.jpg) | At 0.85 seconds the jet and drone are both visible. At 1.63 seconds all four blast effects are visible. Use `#drone` for drone fire alone. |
| [#leap](leap.jpg) → [#slash](slash.jpg) | The sword draws during the outward arc. The strike lands halfway through a 1.2 second round trip. The gun returns on landing. |

[![Rei in the air over Millbrook](leap.jpg)](leap.jpg)

The v1.2 tests cover the six-person roster, all 120 ordered deployments, opening Auto clears for all 20 distinct trios, ability timing, individual equipment, campaign records and migration of older saves. The roster and planning controls were checked across 34 viewport sizes in Chromium. Touch tests used emulation. Physical phone performance remains unmeasured.

## Regional campaign

[![Whitecliff Battery on the Channel Coast](whitecliff.jpg)](whitecliff.jpg)

Open the replay viewer with the following fragments. The viewer uses isolated storage. Its prepared squad shows later unlocks and leaves campaign saves alone.

| Replay | What to check |
|---|---|
| [#regions](regions.jpg) | The v1.1 capture shows the first three flags. See [#map](map.jpg) for the current six. The two Channel Coast missions have separate ratings. |
| [#orders](orders.jpg) | Arthur is in the centre. Check the selected gold platform, drum LMG, plating, positions and Auto orders. |
| [#spotter](spotter.jpg) and [#bulwark](bulwark.jpg) | Compare the goggles, aerials, shield and visor with the same characters on the firing line. |
| [#whitecliff](whitecliff.jpg) | At 1.33 seconds the Spotter is still coordinating enemy fire. The Bulwark has the shield up. |
| [#exposed](exposed.jpg) → [#guarded](guarded.jpg) | Follow the third enemy from the left on Auto. The shield swings clear while aiming, then returns after firing. |
| [#incombat](incombat.jpg) | The same Bulwark as the briefing has a shorter aim time while the Spotter is active. Enemy intel during combat keeps squad changes unavailable. |

At 390 × 820, check [#phone-map](phone-map.jpg), [#phone-squad](phone-squad.jpg) and [#phone-intel](phone-intel.jpg). These are captures of the game running in Chromium. The [enemy lineup](enemies.jpg) shows all eight character models together in a separate inspection scene.

The campaign was checked at 34 desktop, tablet and phone sizes. The 740 × 390 touch test used reduced motion and a previous profile. It covered the map, Whitecliff, inspecting a Bulwark, saving Bravo with Arthur in the centre, reloading to verify the formation and its independent orders, controlling all three survivors, pausing to read enemy health and resuming with the same survivor selected.

The v1.1 tests include comparing the briefings with every wave on Normal and Hard, resuming saved plans, swapping lanes, targeting orders, shield timing and the Spotter’s effect on new attacks. Scripted play clears Whitecliff on Normal with starter equipment and on Hard with an upgraded level 6 squad. In a 1280 × 720 software WebGL replay the Whitecliff handoff submitted 277 draws and 236,938 triangles. The squad viewer used 71 draws and the Bulwark viewer used 29. These numbers describe rendering work. Performance on physical phones still needs testing.

## Squad progression and the armoury

These are frames rendered in Chromium by the game. Use the offline replay viewer below to reproduce a frame with the matching URL fragment. Its save is isolated from the game’s browser profile. The level 10 replays use a prepared character to show the later unlocks.

| [Northfell](northfell.jpg) | [Cinder Works](cinder.jpg) |
|---|---|
| [![Snowy radar station with four enemy firing positions](northfell.jpg)](northfell.jpg) | [![The foundry during the first wave](cinder.jpg)](cinder.jpg) |

| Fragment | What to check |
|---|---|
| [#armoury](armoury.jpg) | Compare Arthur’s two guns. The LMG doubles capacity and takes longer to reload. The hand positions and muzzle should match the new weapon. |
| [#loadout](loadout.jpg) and [#pack](pack.jpg) | Inspect Nathan’s lever rifle and heavy plating. Turn around to see the rangefinder. |
| [#skills](skills.jpg) | Preview rank III Support. Volley’s cooldown changes from 10 to 7 seconds. |
| [#debrief](debrief.jpg) | Watch an Auto win give all three survivors a level and an early finish to Arthur. The replay fixes the reward so each run matches. |
| [#northfell](northfell.jpg) and [#cinder](cinder.jpg) | At the same instant in both fights, all three survivors, four enemy positions and the selected survivor’s gold arc should be visible. |

On a [portrait phone](phone-armoury.jpg), switch from the weapon choices to a set of three mods, then open Pack. The survivor should fit between the portrait row and the item list. On a fresh live game, finish Millbrook, tap Rosie, equip the quick magazine and return. Take control of her in Ashford and check for 20 rounds in her SMG. Reload the page and confirm the equipped item and XP persist. Toggle Hard and check its star count separately.

## Squad camera

Compare the same instant, 1.333 seconds into Millbrook, with both cameras. The older combat reference frames below were captured in v0.3. The squad, armoury, Northfell and Cinder Works frames are from v1.0. The ready screen, debrief and regional campaign frames are from v1.1.

| Squad · default | Shoulder · optional via V |
|---|---|
| [![All three survivors behind cover](squad.jpg)](squad.jpg) | [![Closer view from behind Rosie](shoulder.jpg)](shoulder.jpg) |

In Squad view, select [Arthur](left.jpg), [Rosie](squad.jpg) and [Nathan](right.jpg). The arc moves to the selected survivor and the other two should stay in view. Try a roll to the [right flank](flank.jpg), then switch between portrait and landscape. Only the deliberate scope and close camera should crop the team.

The automated projection checks use the actual Three.js perspective camera. They project shoulder-width bounds and feet for all seven combatants across seven aspect ratios, Auto and all three takeovers, with normal and reduced motion. They cover the starting positions, both forward flanks and a retreat to the back of the movement area. Separate HUD checks covered 22 viewport sizes from 320 × 650 to 1340 × 730, including 568 × 320 landscape.

## Earlier mission replays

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

At 1280 × 720 the v1.0 replay recorded 25 draw calls and 19,716 triangles in Arthur’s LMG preview. The equipped Nathan used 27 calls and 23,236 triangles. The opening handoff used 276 calls and 186,144 triangles in Northfell, and 271 calls and 216,770 triangles at Cinder Works.

### Millbrook baseline from v0.3

These samples used Three.js r180, Chromium software WebGL, a 640 × 360 viewport at device scale 1, world seed 8461, combat seed 127 and weapon seed 818. Each variant used the Auto camera at tick 77. Three renders per variant returned identical counts. Counts include shadow and colour passes for that frame.

| Variant | 3D buffer | Draw calls | Triangles |
|---|---:|---:|---:|
| [High](high.png) · #battle | 640 × 360 | 270 | 203,742 |
| Half dimensions · #half | 320 × 180 | 270 | 203,742 |
| Shadows off · #noShadows | 640 × 360 | 150 | 114,924 |
| [Low](low.png) · #low | 640 × 360 | 148 | 110,594 |

Low preserves target cues while reducing shadow, rain and roadside detail. The [#fallback](fallback.jpg) view shows a 448 × 252 3D buffer with the HUD still at 640 × 360.

## Earlier v1.0 release checks

The v1.0 automated tests cover equipment effects, XP, storage recovery, stars, difficulty, combat and camera framing. Scripted play clears Northfell and Cinder Works on Normal with starter kits and Hard with upgraded kits.

A separate Chromium touch test at 740 × 390 restored a v0.3 save with two mission wins. All three survivors started at level 3. Normal showed five stars, Hard showed zero and Rosie's equipped mod survived a page reload. The same run tested mission selection, simultaneous movement and fire, zoom, targeting, a roll, handoffs, abilities, Auto, pause, the camera setting and restart with reduced motion.

Software rendering missed the 60 Hz frame budget. Draw counts measure rendering work. Frame rate, heat and outdoor readability still need a physical phone test.
