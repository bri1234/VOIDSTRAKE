# Voidstrake implementation plan

## Design goals

Build an original single-player science-fiction game for desktop browsers inspired by Donald R. Lebeau's Atari game *Gauntlet* (1984) and its expanded edition *Gauntletak* (1987). Preserve the feel of drifting through dangerous terrain, carving a path through rock and using the landscape as cover. Create new levels, graphics and sound.

- Use **modern controls by default**. Offer classic eight-direction controls as an option.
- Show one complete playfield at a time. Enter from the left and exit on the right, with no continuous scrolling.
- Let players use momentum to fly in one direction while firing in another.
- Make terrain destruction affect movement, projectiles, cover and enemy sight immediately.
- Run locally in the browser and support static hosting. The initial game needs no account, server application or installation.

## Technology

| Area | Choice | Responsibility |
| --- | --- | --- |
| Language | TypeScript with strict checking | Game rules, tools and shared data types |
| Graphics | PixiJS 8 with WebGL 2 | Sprites, terrain textures, scene layers and lighting |
| Effects | GLSL shaders and particles | Shields, impacts, trails and atmospheric effects |
| Development | Vite and Git | Local server, production builds and version history |
| Simulation | Custom TypeScript physics | Thrust, momentum, collision detection and chain reactions |
| Terrain | Typed arrays and tiled textures | Editable material map and visual updates |
| Input | Keyboard, mouse and Gamepad API | Remappable controls for both modes |
| Audio | Web Audio API | Sound effects and music |
| Content | JSON | Screen geometry, encounters and campaign order |
| Persistence | localStorage | Controls, preferences, progress and local high scores |
| Tests | Vitest and browser playtests | Simulation rules, level validation and real-device behavior |

Use the [PixiJS WebGL renderer](https://pixijs.com/8.x/guides/components/renderers) and [texture system](https://pixijs.com/8.x/guides/components/textures). Profile the prototype before considering WebGPU or moving CPU-intensive work to Rust and WebAssembly.

## Original directory plan

The tree below records the original plan for the development workspace. In this repository, the contents of the original `game/` directory are at the repository root. The Atari reference archive is kept separately.

```text
Atari/
├── IMPLEMENTATION_PLAN.md
├── original/                Reference archive, if organized later
└── game/
    ├── public/
    │   ├── textures/
    │   ├── sprites/
    │   ├── sounds/
    │   ├── music/
    │   └── levels/          Authored JSON data
    ├── src/
    │   ├── core/            Game loop, time and state transitions
    │   ├── physics/         Movement and collision queries
    │   ├── terrain/         Material grid, contours and destruction
    │   ├── rendering/       PixiJS scene and texture updates
    │   ├── shaders/         Lighting and visual effects
    │   ├── player/          Ship state and abilities
    │   ├── enemies/         Behaviors, perception and spawning
    │   ├── weapons/         Projectiles and damage rules
    │   ├── particles/       Debris, sparks and smoke
    │   ├── input/           Action mapping and control modes
    │   ├── audio/           Mixing, effects and music
    │   ├── levels/          Loading, validation and progression
    │   ├── ui/              Menus, HUD and settings
    │   └── storage/         Saved preferences and progress
    └── tests/
```

## Controls

| Action | Modern keyboard and mouse | Classic keyboard | Modern gamepad |
| --- | --- | --- | --- |
| Apply thrust | WASD | Arrow keys or WASD | Left stick |
| Aim | Mouse, full 360° | Hold Ctrl and choose one of eight directions | Right stick |
| Fire | Left button for primary, right for special | Ctrl and direction fire the selected weapon | RT for primary, LT for special |
| Change weapon | Wheel cycles special weapons | Space toggles primary and selected special | LB and RB cycle special weapons |
| Stop immediately | X | X | A |
| Set acceleration | 1–9, then 0 for maximum | Same | Settings or custom binding |
| Hyperspace | H when enabled | Optional binding when enabled | Y when enabled |
| Pause | Esc | Esc | Start |

Modern controls allow thrust and fire simultaneously. In classic mode, holding fire redirects directional input from thrust to aim. The ship keeps drifting. Support the same classic behavior on a gamepad using one stick and a fire button. Holding fire repeats shots at the weapon's firing rate.

Save mode and bindings locally. Check both modes in the same encounters, especially narrow passages where independent aiming can change difficulty.

## Simulation and terrain

Start with a fixed **120 Hz simulation** and interpolate rendering between updates. Keep the simulation independent of PixiJS so tests can run without a graphics context. Use the same world coordinates for input, collisions and rendering.

1. Convert device input to actions. Apply acceleration, cap speed and preserve velocity when thrust stops. Counter-thrust slows the ship. The stop action clears both velocity components. Acceleration settings leave maximum speed unchanged.
2. Check the full path of fast projectiles between ticks to prevent them from crossing thin walls. Test the ship's footprint against the terrain and apply impact damage.
3. Resolve projectile interceptions, impacts and damaging explosions in a consistent order. Allow explosions to trigger further reactions. Keep cosmetic particles separate from damaging objects.
4. Remove material inside each impact area. Use the updated grid immediately for collision and visibility checks. Update affected graphics tiles once per rendered frame.

Start with a **1920 × 1080** logical playfield at **16:9**. Scale it to fit the window while keeping the whole screen visible. A one-byte material ID per cell takes about 2 MB. Start with **128 × 128** texture tiles and measure upload cost during sustained destruction. Adjust these targets after profiling.

Begin with air and destructible rock. Later experiments can add soil, sand, crystal, metal, ice and hazardous lava. Store durability separately if needed. Keep visual lighting and texture noise independent of collision data.

## Art direction

Use detailed 2D artwork with layered depth. Draw stars and nebulae first, followed by planets, distant mountains, atmospheric haze, destructible foreground terrain, ships, projectiles, particles, lighting and finally the HUD.

Use engine glow, plasma trails, translucent shields, lit crater edges, dust, smoke, rock fragments, sparks, shockwaves and subtle screen shake. Keep hostile shots and solid edges readable during large explosions. Offer reduced effects and adjustable shake.

Explore volcanic basalt, ice fields, desert arches, crystal caverns, overgrown ruins, industrial structures, lunar craters and underground tunnels. Give each environment a distinct silhouette and palette.

## Delivery phases

| Phase | Deliverable | Completion check |
| --- | --- | --- |
| 1. Flight prototype | One test screen, both control modes, thrust, drift, stop and firing | Switching modes changes input rules. The same timed inputs produce consistent movement at different display refresh rates. |
| 2. Destructible terrain | Editable material grid, craters, tunnels and collision checks | A ship can pass through a sufficiently wide opening. A fast shot still hits a one-cell wall. |
| 3. Visual prototype | One polished environment, ship, lighting and impacts | Review flight feel, visual quality, readability and frame time together before expanding content. |
| 4. Enemies | Pursuers, proximity triggers, line-of-sight enemies, turrets and carriers | An enemy behind a ridge can acquire the player after a hole opens. |
| 5. Weapons | Fusion bolts, homing missiles, flares, directional blasts and chain reactions | Each weapon has a distinct tactical use. Test interception and sustained fire near terrain. |
| 6. Game rules | Energy, damage, scoring, difficulty, hyperspace and exit modes | Hit + Run permits an early exit. Rampage requires clearing the enemies first. |
| 7. Level development | Authored campaign screens, encounter definitions and controlled variation | Validate each entry, route and exit under both control modes. Reproduce a run from its screen ID and seed. |
| 8. Audio | Thrust, enemy cues, impacts and explosions | Important cues remain audible during overlapping effects. |
| 9. Interface | HUD, pause, remapping, settings, saves and high scores | A returning player retains preferences and progress. |
| 10. Optimization and balance | Browser compatibility, stress testing and tuning | Test sustained destruction and crowded encounters in Chrome, Firefox and Safari. Record frame times and memory use on named test devices. |

### Phase 7 — How the Atari game builds screens

The 1984 executable `Gauntlet.xex` from the external reference archive contains **50 predefined terrain layouts**. The game draws them from coordinate lists and adds randomized detail at runtime. The following observations come from static analysis of this executable. Addresses refer to Atari memory after loading.

| Evidence | Interpretation |
| --- | --- |
| `$4F8A–$4FAA` | Selects the terrain data starting at `$5D42` for screen 1 or `$5FDF` for screen 26. |
| `$5D42–$6564` | Contains 977 coordinate pairs in 129 paths across 50 screens. The first screen uses ten points. |
| `$5B15–$5C17` | Reads coordinate pairs and draws connecting lines. `$FF` starts another path and `$FE` ends a screen. |
| `$5C55–$5C98` | Fills the terrain using the Atari [POKEY random register](https://www.atarimania.com/documents/Mapping_the_Atari.pdf#page=157) at `$D20A`. |
| `$5C99–$5CFA` and `$5914–$5974` | Samples positions along terrain and randomly selects from them for certain encounter entries. |

The main contours stay recognizable across plays. Individual pixels and some placements can vary. The [1987 Gauntletak manual](https://www.atarimania.com/8bit/files/Gauntletak.pdf#page=7) provides context on campaign structure and exit rules. The binary findings above apply to the supplied 1984 version.

### Phase 7 — Browser level format

- Give each new screen a stable ID, theme, entry and exit regions, terrain contours, material assignments, encounter groups and permitted spawn zones. Store campaign order separately.
- Draw the contours into a fresh material grid when entering a screen. Use a seed to vary surface detail and eligible enemy positions within authored limits. Keep cosmetic randomness separate from gameplay randomness.
- Protect entry clearance and intended routes. Include open terrain, tight caves, optional shortcuts and passages that require excavation. Validate that required excavation is possible with available equipment.
- Start with three test screens covering those cases. Expand the campaign after playtesting. The original's 50 screens provide a reference for scale. The campaign target was subsequently set to 50 sectors.

## Campaign build and verification

- The six initial screens keep their original IDs. The 44 additions use saved contours, encounter formations and seeds. The campaign spans 50 sectors in six visual environments. See the [play guide](README.md) for controls and sector ranges.
- The six enemy behaviors include ground stations on destructible rock. Stations require line of sight. They can be destroyed directly or by removing their footing. The last three stations lock the exit in sector 50 even in Hit + Run mode. Rampage requires clearing all enemies.
- The initial sectors introduce one station at a time. Later levels combine more stations, carriers, mines and narrower passages. After each sector, the ship recovers up to 25 shield points. A checkpoint stores the next entry score and shield. Unlocks survive a new campaign.
- The renderer skips empty tiles, reuses a pixel buffer and scales the visual buffer in response to sustained slow frames. Physics and the material grid keep their original resolution.

### Flight and audio tuning

- Fusion has a separate ten-shot energy store. It recharges after 0.4 seconds of inactivity, including when a held trigger has depleted the store. A segmented meter shows the current charge.
- Fusion cuts a narrow channel. The pilot can widen it with offset shots, use a limited supply of six Flares per sector, or fly around obstacles. Ramming leaves rock intact.
- A 16-bar synth-pop arrangement runs at 128–138 BPM, increasing by 2 BPM per world.
- Each enemy has its own explosion. Sentries scatter sparks, hunters leave red plasma trails, mines emit twin shockwaves, carriers detonate in stages, turrets scatter metal and ground stations eject rock through rising smoke. Chain reactions animate in sequence while damage and scoring resolve immediately.
- A fatal hit or rock collision freezes gameplay for a 1.65-second ship explosion. The result menu appears once the debris and smoke have faded.

### Verification

The production build and 239 simulation tests passed. The previous straight-line Fusion strategy cleared one of 50 sectors in the balance check. Each sector has a tested route with simultaneous thrust and fire, a separate classic route, and a route with flight assist. A continuous assisted run on Easy reached the end using only the normal shield bonuses. An earlier simulation stress run covered 180,000 ticks with 18,006 effects of nonzero radius. Node heap usage after forced garbage collection stabilized near 4.6 MB. This test excludes rendering and audio.

Playwright checks in Chrome, Firefox and WebKit covered the title screen, language, assist and audio settings, binding changes and sector selection. Web Audio measurements confirmed music output, muting and unmuting. A browser run from the final checkpoint destroyed the three ground stations, cleared the campaign and verified that the unlocked sectors remained available.

In a short headless sample on Linux Mint, Core i5-6600 and a 1366 × 830 viewport, mean frame intervals over 40 frames of sustained fire in the last sector were 54.6 ms in Chrome, 28.3 ms in Firefox and 83.6 ms in WebKit. Software rendering remains a limitation. Native Safari, physical controllers and prolonged hardware-accelerated play still need real-device testing.

## Requested follow-up delivered

- [x] Six distinct level graphics sets, with world-specific skies, rock colors and illuminated edges.
- [x] Start menu with campaign continuation, world selection, settings and a high score.
- [x] Optional flight assist with adjustable braking strength, independently saved for use with either control scheme. Default strength is 6 out of 10.
- [x] German and English menus, controls, sector names, HUD and messages.
- [x] An original synthesized soundtrack with separate volume and mute controls for music and effects.

## Later ideas

| Idea | How it could build on the initial game |
| --- | --- |
| Level editor | Draw terrain and spawn zones, validate routes and export the same JSON format. |
| Procedurally generated worlds | Generate complete layouts from seeds and validate them with the campaign tools. |
| Endless mode | Combine generated screens with a rising difficulty curve. |
| Local two-player co-op | Share one playfield with independent controls and ship states. |
| Boss encounters | Design multi-stage opponents that react to changing terrain. |
| Alternative ships | Offer different acceleration, size and energy trade-offs. |
| Ship upgrades | Extend shields, propulsion and weapon options. |
| Retro graphics mode | Render the same simulation with a limited palette and pixel artwork. |
| Online leaderboards | Add a separate score service and decide how to validate submissions. |
| Installable offline PWA | Cache versioned assets and campaign data for offline play. |
