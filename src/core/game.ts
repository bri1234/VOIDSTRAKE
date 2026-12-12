import { Grid, W, H, type Point } from "../terrain/grid";
import { spawn, types, updateEnemies, type Drone } from "../enemies/encounters";
import {
  fusion,
  shoot,
  updateShots,
  type Shot,
  type Special,
} from "../weapons/arsenal";
import { STEP, distance, type Body } from "./math";
export { STEP } from "./math";
export const difficulty = {
  easy: { rate: 0.72, damage: 0.6 },
  normal: { rate: 1, damage: 1 },
  hard: { rate: 1.28, damage: 1.4 },
};
export type Level = {
  id: string;
  name: string;
  en: string;
  world: number;
  finale?: boolean;
  seed: number;
  start: Point;
  exit: number;
  rocks: Point[][];
  enemies: [number, number, number][];
};
export type Control = {
  dx: number;
  dy: number;
  aim: number;
  fire: boolean;
  special: boolean;
  stop: boolean;
  jump?: boolean;
};
export const neutral: Control = {
  dx: 0,
  dy: 0,
  aim: 0,
  fire: false,
  special: false,
  stop: false,
};
export type EnemyBlast = Body & {
  kind: "kill";
  enemy: Drone["kind"];
  depth: number;
  radius: number;
};
export type Effect =
  | EnemyBlast
  | (Body & {
      radius: number;
      kind:
        | "fire"
        | "flare"
        | "impact"
        | "damage"
        | "destroy"
        | "intercept"
        | "alert"
        | "hostile"
        | "seeker"
        | "tridex"
        | "jump";
    });
export type Status = "ready" | "playing" | "exploding" | "cleared" | "lost";
export const EXPLOSION_TICKS = Math.round(1.65 / STEP);
const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));

export class Game {
  grid: Grid;
  status: Status = "ready";
  clock = 0;
  explosionTicks = 0;
  previous: Body;
  ship: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    energy: number;
    aim: number;
  };
  drones: Drone[];
  shots: Shot[] = [];
  events: Effect[] = [];
  cooldown = 0;
  charge = fusion.capacity;
  rechargeDelay = 0;
  immunity = 0;
  thrust = 10;
  drag = 0;
  score = 0;
  ammo = { flare: 6, seeker: 6, tridex: 5 };
  special: Special = "flare";
  warp = 0;
  difficulty: keyof typeof difficulty = "normal";
  get tuning() {
    return difficulty[this.difficulty];
  }
  rampage = false;
  constructor(public level: Level) {
    this.grid = new Grid(level.rocks, level.seed);
    this.ship = {
      x: level.start[0],
      y: level.start[1],
      vx: 0,
      vy: 0,
      energy: 100,
      aim: 0,
    };
    this.previous = { x: this.ship.x, y: this.ship.y };
    for (const [x, y, type] of level.enemies) {
      if (types[type] === "station") this.grid.foundation(x, y);
    }
    this.drones = level.enemies.map(([x, y, type], i) =>
      spawn(x, y, types[type], i),
    );
  }
  private jump() {
    if (this.warp > 0) return;
    const s = this.ship;
    // Prefer the aim direction. Search nearby open space if it is blocked.
    for (const range of [360, 260, 160]) {
      for (let i = 0; i < 16; i++) {
        const a = s.aim + (Math.ceil(i / 2) * (i % 2 ? -1 : 1) * Math.PI) / 8;
        const x = s.x + Math.cos(a) * range,
          y = s.y + Math.sin(a) * range;
        if (
          x < 55 ||
          x > W - 130 ||
          y < 45 ||
          y > H - 45 ||
          this.grid.overlaps(x, y, 50, 32)
        )
          continue;
        if (this.drones.some((d) => distance(d, { x, y }) < 145)) continue;
        this.effect(s, "jump", 80);
        s.x = x;
        s.y = y;
        s.vx = s.vy = 0;
        this.previous = { x, y };
        this.warp = 6;
        this.immunity = 0.7;
        this.effect(s, "jump", 90);
        return;
      }
    }
  }
  get locked() {
    return (
      (this.rampage && this.drones.length > 0) ||
      !!(this.level.finale && this.drones.some((d) => d.kind === "station"))
    );
  }
  effect(at: Body, kind: Exclude<Effect["kind"], "kill">, radius: number) {
    this.events.push({ x: at.x, y: at.y, kind, radius });
  }
  hurt(damage: number) {
    if (this.immunity > 0) return;
    this.ship.energy = Math.max(
      0,
      this.ship.energy - Math.round(damage * this.tuning.damage),
    );
    this.immunity = 0.55;
    if (this.ship.energy) this.effect(this.ship, "damage", 60);
  }
  tick(c: Control) {
    const s = this.ship;
    if (this.status === "exploding") {
      // Only the destruction animation advances until the result screen.
      if (++this.explosionTicks >= EXPLOSION_TICKS) this.status = "lost";
      return;
    }
    if (this.status === "ready") {
      s.aim = c.aim;
      if (!(c.dx || c.dy || c.fire || c.special || c.jump)) return;
      this.status = "playing";
    }
    if (this.status !== "playing") return;
    this.previous.x = s.x;
    this.previous.y = s.y;
    this.clock += STEP;
    this.immunity -= STEP;
    this.cooldown -= STEP;
    if (this.rechargeDelay > 0) this.rechargeDelay -= STEP;
    else
      this.charge = Math.min(
        fusion.capacity,
        this.charge + fusion.perSecond * STEP,
      );
    s.aim = c.aim;
    this.warp = Math.max(0, this.warp - STEP);
    if (c.jump) this.jump();
    const thrust =
      (STEP * this.thrust * 84) / Math.max(1, Math.hypot(c.dx, c.dy));
    s.vx += c.dx * thrust;
    s.vy += c.dy * thrust;
    if (this.drag > 0) {
      const damping = Math.exp(-(2 + this.drag) * STEP);
      if (!c.dx) s.vx = Math.abs(s.vx) < 1 ? 0 : s.vx * damping;
      if (!c.dy) s.vy = Math.abs(s.vy) < 1 ? 0 : s.vy * damping;
    }
    const scale = Math.max(1, Math.hypot(s.vx, s.vy) / 460);
    s.vx = c.stop ? 0 : s.vx / scale;
    s.vy = c.stop ? 0 : s.vy / scale;
    const x = s.x + s.vx * STEP,
      y = s.y + s.vy * STEP;
    if (x < 40 || x > W - 40) s.vx = 0;
    if (y < 23 || y > H - 23) s.vy = 0;
    s.x = clamp(x, 40, W - 40);
    s.y = clamp(y, 23, H - 23);
    if (this.grid.overlaps(s.x, s.y, 39, 20)) {
      // Resolve each axis separately so the hull can slide along a wall.
      const speedX = s.vx,
        speedY = s.vy;
      if (this.grid.overlaps(s.x, this.previous.y, 39, 20)) {
        s.x = this.previous.x;
        s.vx = 0;
      }
      if (this.grid.overlaps(s.x, s.y, 39, 20)) {
        s.y = this.previous.y;
        s.vy = 0;
      }
      // Resting against the rock or nudging it at low speed is safe.
      if (Math.hypot(speedX - s.vx, speedY - s.vy) > 85 && this.immunity <= 0) {
        this.hurt(10);
        if (s.energy) this.effect(s, "impact", 32);
      }
    }
    if (s.energy && this.cooldown <= 0) {
      if (c.special && this.ammo[this.special]) shoot(this, this.special);
      else if (c.fire) shoot(this, "bolt");
    }
    updateEnemies(this);
    updateShots(this);
    if (!s.energy) {
      this.status = "exploding";
      this.previous = { x: s.x, y: s.y };
      this.effect(s, "destroy", 0);
    } else if (
      !this.locked &&
      s.x >= W - 100 &&
      Math.abs(s.y - this.level.exit) < 108
    ) {
      this.status = "cleared";
      this.score += 500 + s.energy * 5;
    }
  }
}
