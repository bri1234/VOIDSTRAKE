import { Game, neutral } from "../src/core/game";

// Replay inputs in simulation ticks. Negative vertical thrust moves up.
// Most sectors need a separate approach to line up with a usable opening.
const routes: Record<string, [vertical: number, wait: number, jump?: number]> =
  {
    frost: [-36, 250],
    field: [36, 125],
    citadel: [95, 125],
    s7: [-52, 125],
    s9: [-65, 125],
    s10: [52, 125],
    s11: [65, 125],
    s12: [80, 125],
    s13: [-36, 125],
    s14: [36, 125],
    s15: [0, 250],
    s16: [52, 125],
    s17: [52, 125],
    s18: [-65, 125],
    s19: [65, 125],
    s20: [110, 125],
    s22: [52, 125],
    s23: [-52, 250],
    s24: [80, 250],
    s25: [36, 125],
    s26: [-36, 125],
    s27: [-95, 125],
    s28: [65, 125],
    s29: [-65, 125],
    s30: [36, 125],
    s32: [65, 250],
    s36: [-36, 125],
    s39: [110, 125],
    s41: [36, 250],
    s44: [-52, 125],
    s46: [95, 125],
    s47: [65, 125],
    s50: [-24, 160],
    core: [42, 160],
    rift: [0, 160, 490],
    s31: [-42, 160, 490],
    s40: [0, 160, 600],
    s45: [0, 160, 600],
    s48: [24, 250, 600],
    s49: [60, 160, 600],
  };

// Move vertically to line up with a gap, brake, then use flares during approach.
// In classic mode the ship coasts while the trigger is down.
export function fly(g: Game, classic = false) {
  const [climb, wait, jump] = routes[g.level.id] ?? [0, 125];
  for (let n = 0; n < Math.abs(climb); n++)
    g.tick({ ...neutral, dy: Math.sign(climb) });
  g.tick({ ...neutral, stop: true });
  for (let n = 0; n < 1500 && g.ship.x < 1800; n++) {
    if (!g.ammo.flare) g.special = "tridex";
    const special = g.cooldown <= 0 && g.ammo[g.special] > 0;
    const fire = !g.ammo[g.special] && g.cooldown <= 0;
    const coast = classic && (fire || special);
    g.tick({
      ...neutral,
      dx: n < wait || coast ? 0 : 1,
      jump: n === jump,
      fire,
      special,
    });
    if (g.status !== "playing") return;
  }
  g.tick({ ...neutral, stop: true });
  for (let n = 0; n < 260 && Math.abs(g.level.exit - g.ship.y) > 85; n++)
    g.tick({ ...neutral, dy: Math.sign(g.level.exit - g.ship.y) });
  g.tick({ ...neutral, stop: true });
  for (let n = 0; n < 100; n++) g.tick({ ...neutral, dx: 1 });
}
