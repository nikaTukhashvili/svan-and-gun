# Svan and Gun — Visual Polish Plan (enemies, background, VFX)

Branch: `visual-polish` · Started 2026-12-10 · Status lives in [ROADMAP.md](ROADMAP.md); finished work moves to [CHANGELOG.md](CHANGELOG.md).

## Goal

Make the Free Roam demo look and feel like a game before the Gate 1 playtest, without waiting for Phase 2 art: enemies that read as creatures, a valley that reads as Svaneti, and hits that feel heavy. Everything is still drawn in code (`Graphics`, generated textures, particles), so the Phase 2 art can replace it piece by piece later.

## Where we are (audit, 2026-12-10)

| Area | Now | Problem |
|---|---|---|
| Enemies | One flat shape per type (circle, triangle, diamond, hexagon, square) with eyes; a white flash on hit; frost/burn/poison tints | No life: no idle motion, no shadow, no spawn or death moment. Types read by colour only. Telegraphs (Ochopintre charge, Rokapi cast) are just a white blink |
| Boss | A bigger shape | No presence: no phase change moment, no aura |
| Background | One dark-green tile with a faint grid, a black border line | Empty and flat: nothing says mountains, villages or Svaneti. The grid looks like a debug view |
| Obstacles | Flat coloured rectangles and circles (tower, house, church, rock, fence) | Can't tell a tower from a house without reading the colour |
| Combat VFX | Bullet image, crit tint, death-burst circles, explosion flashes, lightning lines, the new element effects, damage numbers, screen shake on hurt | No muzzle flash, impact sparks, bullet trails or death particles; kills don't pop |
| Pickups | Static shapes | Hard to spot in a fight; no pull toward the player |

## Rules for this work

- **Cosmetic only.** No gameplay change. Visual randomness never uses the gameplay `RNG` (it would shift run seeds); use a separate cosmetic RNG, the clock and enemy uids (as `EffectsLayer` already does).
- **Scenes only.** Drawing code stays in `src/scenes` (`game/*View.ts`, `EffectsLayer`, `placeholderTextures.ts`, `Arena.ts`). `systems/` never learns about visuals. If a system has to report a moment (a spawn, a telegraph start), it goes out as an event or a drained list, like `status.blasts`.
- **Numbers:** gameplay numbers stay in `public/data`. Purely visual constants (colours, particle counts) may live in a scene file, or in a new `public/data/visuals.json` if we want to tune them in the Training Ground (decided in V0: in code, see below).
- **Performance budget:** 60 FPS with 90 enemies plus the boss on a mid laptop and on the phone. Prefer generated textures and pooled images or particle emitters over redrawing `Graphics` every frame. Each stage ends with the FPS stress test.
- **Readability first.** Enemy bullets, telegraphs, pickups and the player must stay the most visible things on screen. Background detail stays dark and low-contrast.
- **"Reduce effects" setting** (V0) turns off ambient particles and trails and halves particle counts (screen shake keeps its own switch), for weak devices and players who want a clean screen.
- **Phaser 4:** check `node_modules/phaser/types/phaser.d.ts` for the particle emitter and filter APIs (they changed from Phaser 3).

## Stages

Each stage is one or a few commits on `visual-polish`, playable on its own.

### V0 · Foundations (small) — done 2026-12-10, see the changelog

- [x] Cosmetic RNG (`scenes/fx/cosmeticRng.ts`), separate from the gameplay seed
- [x] A shared particle helper (`scenes/fx/Particles.ts`): pooled emitters for sparks, puffs, debris and embers, with a global intensity scale. First use: a death puff and debris in the enemy's colour (V2 replaces it with proper deaths)
- [x] **Soft shadows** under the player, enemies, pickups, props and obstacles (one generated ellipse texture, pooled; obstacles cast an offset shadow down-right, the low evening sun)
- [x] "Reduce effects" in Settings (save field with a default, so old saves load), read by the particle helper. Screen shake keeps its own switch
- [x] Decided: visual constants stay in the scene files (they are not gameplay numbers); no `visuals.json`

### V1 · Background: the valley — done 2026-12-10, see the changelog

- [x] **Ground:** a seamless autumn grass tile (patches, blade strokes) replaces the grid
- [x] **Large patches and dirt paths** winding out from the tower to every side, and **decals** (fallen leaves, pebbles, dry tufts, late flowers) kept off obstacles. The flat layers are **baked once into one half-resolution texture** per map (one image to draw); tufts and flowers stay crisp sprites
- [x] **Map edge:** a darkening rim with boulders and pines standing half outside the map (the camera never shows past the bounds)
- [x] **Obstacles get silhouettes:** the Svan tower (pyramid slate roof, battlements), stone houses (gabled slate roofs, chimneys), the church (red roof, dome, cross), faceted mossy rocks, wooden fences; each casts a shadow by its height. Collision shapes unchanged
- [x] **Ambience:** falling leaves, low drifting mist (both off with "Reduce effects"), a soft vignette, and light that goes from gold to a rosy dusk as the boss nears
- Performance: 60 FPS (the cap) with 60 enemies on an RTX 3070 laptop GPU. Headless Chromium without a GPU drops to ~12–15 FPS (it was ~40): full-screen layers are expensive without a GPU. Still to check on a phone

### V2 · Enemies and the Svan: creatures, not shapes — done 2026-12-10 (done before V1, at the user's request), see the changelog

- [x] **Silhouettes per type** (`scenes/art/creatures.ts`), each built around its old shape and colour: Kaji Imp (horns, bat wings, tail, grin), Ali (hooded hag from above, trailing hair, claws), Ochopintre (goat-legged spirit from above: curved horns, hooves, the chest horn), Rokapi (robed, hooded caster with a glowing staff), Devi Brute (three-headed giant). Boss Devi Chieftain: five heads, a crown, a club
- [x] **The Svan** (the hero): Svan felt cap with its dark cross, beard, chokha with gazyri and a dagger; holds a rifle that turns with the aim; faces his aim and sways while walking
- [x] **Idle life:** bob and squash, waddle while walking, mirrored to face their way (top-down ones turn)
- [x] **Hit reaction:** the white flash plus a squash
- [x] **Spawn-in:** creatures grow out of a dust puff (no crack decal yet: V1 ground first)
- [x] **Death:** debris in its colour; frozen = ice shards, burning = embers and ash, poisoned = green splash; bigger for elites and the boss (`enemy:killed` now carries `status`)
- [x] **Telegraphs:** Ochopintre's charge and Ali's dash paint their lane during the wind-up; a Rokapi about to cast glows with a turning sigil
- [x] **Elites:** a turning, pulsing gold crown ring (trait icon left for later)

### V3 · Combat VFX: heavier hits

- [ ] **Muzzle flash** per gun (Long Gun long and thin, Double Barrel wide and bright, SMG small and quick), plus a little recoil kick on the player sprite
- [ ] **Bullet trails:** short fading streaks in the bullet's colour (element colours from the rework)
- [ ] **Impact sparks** on enemies and obstacles (dust on stone, splinters on fences)
- [ ] **Shell casings** for the shotgun and SMG (pooled, fade after a second)
- [ ] **Kill feedback:** a tiny hitstop (one or two frames) on elite kills and crits, a stronger death pop on big hits
- [ ] **Explosions** (Grenade Mag, powder barrels, bursts): a flash, a shockwave ring, debris and a scorch decal that fades
- [ ] **Dash:** a better afterimage trail and a dust kick
- [ ] **Pickups:** bob and glow, a sparkle on silver and Fission orbs, a trail as they fly to the player
- [ ] Damage numbers: a small pop scale-in; crit numbers shake

### V4 · Boss and big moments

- [ ] Boss silhouette with an aura and a ground shadow; a cracking-ground entrance
- [ ] Phase change: a screen flash, a shockwave and a colour shift
- [ ] Slam rings and boulder marks restyled (cracked ground, dust)
- [x] Level-up and chest moments: a burst around the player before the screen opens (done in V5)

### V5 · UI juice: tactile screens (2026-12-10, with the user)

- [x] **Press feel** on every button (`ui/juice.ts` `makePressable`): grows on hover with a soft tick, squashes while held, springs back on release with the click; a release only counts if the press started there
- [x] **Cards** (`ui/card.ts` `createCardFrame`): shadow, coloured band, a face that lifts on hover and sinks when pressed; the hit area never moves (test and touch positions stay put). Level-up cards and paths, chest cards, gun select
- [x] **Entrances:** level-up hands deal in (also after a reroll), chest cards flip open, gun cards deal in, menu and pause buttons pop in, overlay dims fade in
- [x] **Picks:** the card flies into its slot, the slot flashes in the module's colour with a ring and sparks; perks pop and burst; chest picks pop with a rarity burst, rare and legendary cards sparkle; market buys pop the level and the silver
- [x] **Mutation animation** (~1.2 s, a key or click skips): the parents charge in their colours, fly together as two orbs, the hybrid lands with a flash, rings, a burst, a light shake and a MUTATION banner
- [x] **In the world:** a gold burst around the player on level-up, and a pulse in the pick's colour (the hybrid's for a Mutation) when the run resumes (`card:picked` event)
- New sounds: `hover`, `deal`, `charge`, `impact`

### V5c · Equipment: the dressed Svan (2026-12-10, with the user)

- [x] **Paper doll** (`scenes/gear/PaperDoll.ts`, build sheet): the Svan from the front (beard, moustache, shirt, trousers) wearing what is equipped in its rarity colour: Svan hat with its cross, cloak behind the shoulders, chokha with gazyri and a belt, rings on his hands, boots; bare where a slot is empty
- [x] **Frames** around him: drawn gear icons (`scenes/gear/gearArt.ts`), rarity stroke and glow, item name, level and rarity, a line to the body part; hover lights the frame, the line and the body part
- [x] **Element gear** gives off its element on the body (`ui/gearStyle.ts`, unit tested; `scenes/fx/AuraEmitter.ts`, shared with the gun); legendaries pulse and shimmer gold
- [x] **Chest screen:** the equipment strip uses the same frames and icons (`GearStrip`); each choice card shows the piece's icon; a pick drops the piece into its strip slot with a clack

### V5b · The drawn gun (2026-12-10, with the user)

- [x] **Gun view** (`scenes/gun/GunView.ts`, level-up screen and build sheet): a walnut stock with the Core, a metal barrel with a recessed chamber per slot, a muzzle tube with a collar per piece and a crown; slot centres unchanged
- [x] **Cartridges:** modules sit in their chambers as glowing capsules with brass caps and level pips; level III pulses
- [x] **Element auras** (`ui/moduleStyle.ts`, unit tested): Ember flames, Venom drips, Frost mist and glints, Thunder sparks and arcs; hybrids both parents' (Plasma = embers + arcs); grey modules a metal gleam. Stronger per level, halved with "Reduce effects"
- [x] **Slotting in:** a new module drops into its chamber and locks with a clack (`lock`) and a puff; a replaced one pops out; an upgrade spins the cartridge and flares its aura; in a Mutation the parents lift out as the orbs and the hybrid slams in

### V5d · Menu, pause and confirm-to-pick (2026-12-10, with the user)

- [x] **Main menu:** a drawn Svaneti valley at dusk with parallax layers, towers with flickering windows, mist, falling leaves; a gold serif title; framed buttons with arrow-key focus
- [x] **Pause:** a framed panel with the run so far and the same buttons
- [x] **Select, then confirm** on level-up paths and cards and chest cards (Confirm button, Enter, or the same number again); drags still place at once

### V5e · Market stall and gun select (2026-12-11, with the user)

- [x] **Village market:** a stall with an awning, sign and counter over the valley; ware cards with drawn icons, level pips and a Buy button; Refund asks twice
- [x] **Gun select:** a drawn side view of each gun, three comparison bars and the trait; full stats behind Details (Tab)

### V5f · High scores and settings (2026-12-11, with the user)

- [x] **High scores:** framed table, medal ranks for the top three, the best run glows
- [x] **Settings:** framed rows, click-anywhere toggles with value pills, segment-bar volumes; same look over the pause menu

### V5g · Results, build sheet, level-up and chest (2026-12-11, with the user)

- [x] **Cards:** walnut plates with cut corners in their colour; serif text, gold titles, warm dims
- [x] **Results:** valley behind, gold or red title, counting score, framed panels for the run, the gun and damage bars
- [x] **Build sheet:** framed panels and a gold title; equipment frames warmed everywhere
- [x] The old flat button is removed; every screen shares the framed look

## Testing

- Unit tests for any pure helpers (decal scatter avoids obstacles and is deterministic for a seed; dusk grading curve).
- e2e: one smoke spec per stage that starts a run and checks the scene runs without console errors (and with "Reduce effects" on). Run one spec at a time.
- The FPS stress test after each stage, on PC and phone.
- Visual review by the user in the Training Ground and a real run at the end of each stage.

## Decisions (2026-12-10, with the user)

1. **Mood: autumn dusk.** Golden and ochre grass, dry leaves, warm stone; the light goes from late-afternoon gold to deep dusk as the boss nears. Ambience is falling leaves and low mist (not snow or pollen). Decals: dry leaves, pebbles, dry grass tufts, a few late flowers.
2. **Procedural.** Everything stays drawn in code, as the GDD plans for Phase 1; Phase 2 art replaces it piece by piece.
3. **Juicy by default, with an off switch.** Full effects out of the box; "Reduce effects" in Settings tones them down. Readability rules above still hold (enemy bullets, telegraphs and pickups stay the loudest things).

## Open questions

None right now.
