# Voidstrake

A desktop browser game with 50 sectors across six worlds. The original Atari files remain independent. Everything needed for this game lives in this directory.

## Start locally

Use Node.js 22.21.1 (see `.nvmrc`). From the project root, run the following in a terminal with nvm available.

```sh
nvm use
npm ci
npm run dev
```

Open the local address printed by Vite. WebGL and a keyboard are recommended. The first movement or shot starts the action. Choose German or English from the top right of the title screen. Settings are available before launch and during pause. Click a world preview to replay unlocked sectors.

| World | Sectors |
| --- | --- |
| Frost Ridge | 01–08 |
| Red Dunes | 09–16 |
| Jade Valley | 17–24 |
| Prism Rift | 25–32 |
| Lava Sea | 33–41 |
| Nexus | 42–50 |

The music starts after a user gesture. The 16-bar synth-pop track starts at 128 BPM and gains 2 BPM per world, reaching 138 BPM in the final world. The Audio tab provides separate volume sliders and mute buttons for music and effects. The speaker icon above the playfield silences both.

## Flight

- Fly to the glowing gate on the right. Hit + Run allows immediate passage until the finale, where three ground stations lock the gate. Rampage requires eliminating all enemies including ground stations.
- Hold WASD for thrust and press X to stop instantly. Flight assist is enabled by default. It slows each released axis with adjustable braking strength. Turn it off on the title screen to keep drifting. Keys 1 through 9 and 0 set acceleration. Zero selects maximum thrust.
- In modern mode aim with the mouse. Hold the left button for Fusion or use the right button for the selected special weapon. Fusion has unlimited ammunition. Each shot uses one of the ten energy segments beside its name. Recharging begins 0.4 seconds after the last shot and restores 1.5 segments per second. Holding fire automatically spends the next available segment. Release the button for about seven seconds to refill an empty store. The shield and special weapons are independent of this charge.
- Look for gaps before spending ammunition. A single line of Fusion shots cuts a channel narrower than the ship. Aim along both edges to widen it or use a Flare. The hull can slide along the rock. Hard collisions cost shield energy and leave the rock intact.
- Use the mouse wheel or Q to cycle through Flare (large crater), Sucher (homes toward a visible target), and Tridex (cuts a wide trench across the firing direction). Each sector gives you 6 flares, 6 seekers and 5 Tridex shots.
- H jumps toward your aim and stops the ship. If the destination is blocked, the game searches nearby for a clear landing. A successful jump has a six-second cooldown.
- Press Esc or click the controls button to change modes. In classic mode hold Shift with WASD or Ctrl with the arrow keys to fire in eight directions. Use Space to swap weapons. Avoid Ctrl+W, which closes tabs in many browsers.
- Standard gamepad mapping uses left stick for thrust, right stick for aim, RT and LT for weapons, A for stop, Y for hyperspace, LB and RB for cycling special weapons and Start for pause. In classic mode use RT with the left stick and X to switch weapons. Use the keyboard or mouse for menus.
- In the pause menu choose Leicht for slower enemies and lower damage, Normal for the original prototype tuning, or Schwer for faster enemies and higher damage. Flight physics are identical. Try thrust 4 or 5 for narrow spaces.
- Under Tastenbelegung, click an action and press a letter key, Shift or Space. Choosing an occupied key swaps the bindings. Arrow keys, Ctrl, number keys and Esc retain their original roles.
- The browser stores your preferences, high score and the most recent sector entrance. After a loss, retry the sector with the entrance score and shield. Clearing a sector grants up to 25 shield points. Completing the campaign or restarting resets the active checkpoint while retaining unlocked sectors and high scores.

## Encounters

Ground stations sit on flat pads in the rock. They aim at the ship when it is visible above the pad. Shoot the station or excavate its footing to destroy it. The first sectors introduce sentries and pursuing hunters. Mines arm in proximity and warn before charging. Shooting a mine can set off adjacent mines. Carriers deploy up to two hunters into open space. Turrets fire a three-shot spread. Terrain blocks enemy sight, so tunneling can expose the ship.

The campaign file uses stable screen IDs, ordered contours, a seed for terrain detail and enemy entries in the form `[x,y,type]`. Types 0 through 5 correspond to sentry, hunter, mine, carrier, turret and ground station. Use the same ID and seed to reproduce a layout. Changing the campaign order preserves checkpoints by ID.

## Verification and release

Run `npm test` for simulation tests, `npm run build` for type checking and static production output, and `npm run preview` to serve the build locally. Serve the contents of `dist/` over HTTP. Opening the HTML directly via the file protocol will prevent loading the campaign.

The [plan](IMPLEMENTATION_PLAN.md) records the release scope, verification results and later ideas. See [ART.md](ART.md) for asset provenance.
