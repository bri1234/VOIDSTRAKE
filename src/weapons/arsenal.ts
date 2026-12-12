import { distance, STEP, type Body } from "../core/math";
import type { Game } from "../core/game";
import { W, H } from "../terrain/grid";
import { rewards } from "../enemies/encounters";

export const specials = ["flare", "seeker", "tridex"] as const;
export const names = { flare: "Flare", seeker: "Sucher", tridex: "Tridex" };
export type Special = (typeof specials)[number];
export type Shot = Body & {
  vx: number;
  vy: number;
  kind: Special | "bolt" | "enemy";
  dead: boolean;
  life?: number;
};
export const fusion = { capacity: 100, cost: 10, delay: 0.4, perSecond: 15 };
// Keep combat blast radii independent of the amount of rock removed.
const specs = {
  bolt: { speed: 1340, delay: 0.12, radius: 47, crater: 16, damage: 1 },
  flare: { speed: 840, delay: 0.39, radius: 106, crater: 46, damage: 3 },
  seeker: { speed: 690, delay: 0.44, radius: 76, crater: 21, damage: 4 },
  tridex: { speed: 930, delay: 0.52, radius: 64, crater: 40, damage: 4 },
  enemy: { speed: 280, delay: 0, radius: 22, crater: 12, damage: 0 },
};
export function shoot(game: Game, kind: Special | "bolt") {
  const { x, y, aim } = game.ship;
  if (kind === "bolt") {
    if (game.charge < fusion.cost) return;
    game.charge -= fusion.cost;
    game.rechargeDelay = fusion.delay;
  } else {
    if (!game.ammo[kind]) return;
    game.ammo[kind]--;
  }
  const { speed, delay } = specs[kind];
  game.shots.push({
    x,
    y,
    vx: Math.cos(aim) * speed,
    vy: Math.sin(aim) * speed,
    kind,
    dead: false,
    life: 3,
  });
  game.cooldown = delay;
  game.effect(game.ship, kind === "bolt" ? "fire" : kind, 0);
}

function home(game: Game, p: Shot) {
  let best = Infinity,
    angle = Math.atan2(p.vy, p.vx);
  const bearing = angle;
  for (const d of game.drones) {
    const dist = distance(d, p);
    const delta = Math.atan2(d.y - p.y, d.x - p.x) - bearing;
    const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
    const cost = dist + Math.abs(turn) * 220;
    if (
      d.hp <= 0 ||
      Math.abs(turn) > 2.35 ||
      cost >= best ||
      game.grid.trace(p.x, p.y, d.x, d.y)
    )
      continue;
    best = cost;
    angle = bearing + Math.max(-6 * STEP, Math.min(6 * STEP, turn));
  }
  p.vx = Math.cos(angle) * specs.seeker.speed;
  p.vy = Math.sin(angle) * specs.seeker.speed;
}

// A Tridex impact cuts across the flight path. Each target takes damage once.
function impact(game: Game, p: Shot) {
  const spec = specs[p.kind];
  const angle = Math.atan2(p.vy, p.vx);
  const centers = (p.kind === "tridex" ? [-144, -72, 0, 72, 144] : [0]).map(
    (offset) => ({
      x: p.x - Math.sin(angle) * offset,
      y: p.y + Math.cos(angle) * offset,
    }),
  );
  for (const at of centers) {
    game.grid.excavate(at.x, at.y, spec.crater);
    game.effect(at, "impact", spec.crater);
  }
  if (p.kind !== "enemy") {
    for (const d of game.drones) {
      if (centers.some((at) => distance(at, d) < spec.radius))
        d.hp -= spec.damage;
    }
  }
  p.dead = true;
}

// Each destroyed drone enters the queue once, bounding even a dense chain.
function detonate(game: Game) {
  const queue = game.drones
    .filter((d) => d.hp <= 0)
    .map((d) => ({ d, depth: 0 }));
  for (const { d, depth } of queue) {
    const r = d.kind === "mine" ? 148 : d.kind === "carrier" ? 170 : 90;
    game.score += rewards[d.kind];
    // Depth staggers the visual wave only. All damage still resolves on this tick.
    game.events.push({
      kind: "kill",
      x: d.x,
      y: d.y,
      radius: r,
      enemy: d.kind,
      depth,
    });
    game.grid.excavate(d.x, d.y, r);
    if (distance(game.ship, d) < r) game.hurt(12);
    for (const other of game.drones) {
      if (other.hp > 0 && distance(other, d) < r) {
        other.hp -= 3;
        if (other.hp <= 0) queue.push({ d: other, depth: depth + 1 });
      }
    }
    for (const shot of game.shots) {
      if (!shot.dead && distance(d, shot) < r) {
        shot.dead = true;
        game.effect(shot, "intercept", 23);
      }
    }
  }
  if (queue.length) game.drones = game.drones.filter((d) => d.hp > 0);
}
export function updateShots(game: Game) {
  for (const p of game.shots) {
    if (p.dead) continue;
    if (p.kind === "seeker") {
      p.life = (p.life ?? 3) - STEP;
      if (p.life <= 0) {
        p.dead = true;
        continue;
      }
      home(game, p);
    }
    const x = p.x + p.vx * STEP,
      y = p.y + p.vy * STEP;
    const wall = game.grid.trace(p.x, p.y, x, y);
    p.x = wall?.[0] ?? x;
    p.y = wall?.[1] ?? y;
    if (wall) {
      impact(game, p);
      continue;
    }
    if (x < 0 || x >= W || y < 0 || y >= H) {
      p.dead = true;
      continue;
    }
    if (p.kind === "enemy") {
      if (distance(game.ship, p) < 35) {
        game.hurt(12);
        impact(game, p);
      }
      continue;
    }
    const other = game.shots.find(
      (q) => q.kind === "enemy" && !q.dead && distance(q, p) < 15,
    );
    if (other) {
      other.dead = true;
      game.score += 10;
      game.effect(p, "intercept", 23);
    }
    if (other || game.drones.some((d) => d.hp > 0 && distance(d, p) < 35))
      impact(game, p);
  }
  detonate(game);
  game.shots = game.shots.filter((p) => !p.dead);
}
