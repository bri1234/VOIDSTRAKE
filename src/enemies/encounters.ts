import { distance, STEP, type Body } from "../core/math";
import type { Game } from "../core/game";
import { W, H } from "../terrain/grid";

export const types = [
  "sentry",
  "hunter",
  "mine",
  "carrier",
  "turret",
  "station",
] as const;
export type EnemyKind = (typeof types)[number];
export const rewards = {
  sentry: 200,
  hunter: 350,
  mine: 125,
  carrier: 650,
  turret: 400,
  station: 500,
};
export function spawn(x: number, y: number, kind: EnemyKind, index: number) {
  return {
    x,
    y,
    kind,
    phase: index * 2,
    hp: { sentry: 2, hunter: 3, mine: 1, carrier: 6, turret: 4, station: 4 }[
      kind
    ],
    cool: 1.55 + (index % 4) * 0.28,
    armed: false,
    reserves: 2,
  };
}
export type Drone = ReturnType<typeof spawn>;

function deploy(game: Game, carrier: Drone, angle: number) {
  for (let i = 0; i < 8; i++) {
    const a = angle + (i * Math.PI) / 4;
    const x = carrier.x + Math.cos(a) * 92,
      y = carrier.y + Math.sin(a) * 92;
    if (
      x < 40 ||
      y < 30 ||
      x > W - 40 ||
      y > H - 30 ||
      game.grid.overlaps(x, y, 36, 26)
    )
      continue;
    if (
      distance({ x, y }, game.ship) < 150 ||
      game.drones.some((d) => distance({ x, y }, d) < 70)
    )
      continue;
    game.drones.push(spawn(x, y, "hunter", game.drones.length));
    carrier.reserves--;
    game.effect({ x, y }, "alert", 45);
    return;
  }
}

export function updateEnemies(game: Game) {
  const s = game.ship,
    tuning = game.tuning;
  const count = game.drones.length;
  for (let i = 0; i < count; i++) {
    const d = game.drones[i];
    if (d.kind === "station") {
      if (![-28, 0, 28].some((dx) => game.grid.solid(d.x + dx, d.y + 34))) {
        d.hp = 0;
        continue;
      }
      if (s.y > d.y + 20) continue;
    }
    d.cool -= STEP * tuning.rate;
    const dist = distance(s, d);
    const mine = d.kind === "mine";
    if (
      dist > (mine && !d.armed ? 350 : 1100) ||
      game.grid.trace(d.x, d.y, s.x, s.y)
    )
      continue;
    if (dist < 54) {
      game.hurt(18);
      d.hp = 0;
      continue;
    }
    const angle = Math.atan2(s.y - d.y, s.x - d.x);
    if (mine && !d.armed) {
      d.armed = true;
      d.cool = 0.5;
      game.effect(d, "alert", 65);
    }
    if ((mine && d.cool <= 0) || (d.kind === "hunter" && dist > 100)) {
      const a = mine
        ? angle
        : angle + 0.32 * Math.sin(game.clock * 4 + d.phase);
      const travel = STEP * (mine ? 240 : 103) * tuning.rate;
      const x = d.x + Math.cos(a) * travel,
        y = d.y + Math.sin(a) * travel;
      if (!game.grid.overlaps(x, y, 28, 23)) {
        d.x = x;
        d.y = y;
      }
    }
    if (mine || d.cool > 0) continue;
    if (d.kind === "carrier" && d.reserves > 0) {
      deploy(game, d, angle);
      d.cool = 3.6;
      continue;
    }
    for (const offset of d.kind === "turret" ? [-0.19, 0, 0.19] : [0]) {
      const speed = (d.kind === "station" ? 355 : 280) * tuning.rate;
      game.shots.push({
        x: d.x,
        y: d.y,
        vx: Math.cos(angle + offset) * speed,
        vy: Math.sin(angle + offset) * speed,
        kind: "enemy",
        dead: false,
      });
    }
    game.effect(d, "hostile", 0);
    d.cool = d.kind === "station" ? 1.65 : d.kind === "hunter" ? 2.45 : 2.1;
  }
}
