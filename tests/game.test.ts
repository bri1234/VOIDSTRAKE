import { fly } from "./routes";
import { describe, it, expect } from "vitest";
import {
  EXPLOSION_TICKS,
  Game,
  neutral,
  STEP,
  type Level,
} from "../src/core/game";
import { Grid, W } from "../src/terrain/grid";
import raw from "../public/levels/campaign.json";
const levels = raw as Level[];
const empty: Level = {
  ...levels[0],
  rocks: [],
  enemies: [],
  start: [250, 500],
  exit: 500,
};
describe("flight", () => {
  it("drifts while firing and stops instantly", () => {
    const g = new Game(empty);
    for (let n = 0; n < 40; n++) g.tick({ ...neutral, dx: 1 });
    const v = g.ship.vx;
    expect(v).toBeCloseTo(280);
    g.tick({ ...neutral, aim: Math.PI / 2, fire: true });
    expect(g.shots[0].vy).toBeGreaterThan(0);
    expect(g.ship.vx).toBe(v);
    g.tick({ ...neutral, stop: true });
    expect(g.ship.vx).toBe(0);
  });
  it("limits diagonal speed even at full thrust", () => {
    const g = new Game(empty);
    for (let n = 0; n < 1 / STEP; n++) g.tick({ ...neutral, dx: 1, dy: 1 });
    expect(Math.hypot(g.ship.vx, g.ship.vy)).toBeCloseTo(460);
  });
  it("requires an open gate to finish", () => {
    const g = new Game({
      ...empty,
      start: [1819, 500],
      enemies: [[400, 600, 0]],
    });
    g.rampage = true;
    for (let n = 0; n < 20; n++) g.tick({ ...neutral, dx: 1 });
    expect(g.status).toBe("playing");
    g.drones = [];
    g.tick(neutral);
    expect(g.status).toBe("cleared");
  });
});
describe("terrain", () => {
  it("stops shots at a one-cell wall and updates sight immediately", () => {
    const t = new Grid([], 0);
    t.cells[700 * W + 123] = 1;
    expect(t.trace(100, 700, 140, 700)).toEqual([123, 700]);
    t.excavate(123, 700, 30);
    expect(t.trace(100, 700, 140, 700)).toBeNull();
  });
  it("allows the ship to fly through an excavated wall without damage", () => {
    const g = new Game(empty);
    for (let i = 0; i < 1080; i++)
      g.grid.cells.fill(1, i * W + 600, i * W + 850);
    expect(g.grid.trace(250, 500, 1100, 500)).toBeTruthy();
    for (let n = 0; n < 360; n++) g.tick({ ...neutral, special: true });
    expect(g.grid.trace(250, 500, 1100, 500)).toBeNull();
    for (let n = 0; n < 260; n++) g.tick({ ...neutral, dx: 1 });
    expect(g.ship.x).toBeGreaterThan(900);
    expect(g.ship.energy).toBe(100);
  });
  it("requires widening a Fusion bore and prevents ramming through the edges", () => {
    const g = new Game(empty);
    for (let i = 0; i < 1080; i++)
      g.grid.cells.fill(1, i * W + 600, i * W + 710);
    for (let n = 0; n < 200; n++) g.tick({ ...neutral, fire: true });
    expect(g.grid.trace(250, 500, 1100, 500)).toBeNull();
    expect(g.grid.overlaps(650, 500, 39, 20)).toBe(true);
    for (let n = 0; n < 360; n++) g.tick({ ...neutral, dx: 1 });
    expect(g.ship.x).toBeLessThan(600);
    expect(g.ship.energy).toBe(90);
    expect(g.grid.overlaps(g.ship.x, g.ship.y, 39, 20)).toBe(false);
    expect(g.grid.solid(600, 518)).toBe(true);
  });
  it("can widen a passage with two deliberately offset Fusion bursts", () => {
    const g = new Game(empty);
    for (let i = 0; i < 1080; i++)
      g.grid.cells.fill(1, i * W + 600, i * W + 680);
    for (const aim of [-0.028, 0.028]) {
      for (let n = 0; n < 75; n++) g.tick({ ...neutral, aim, fire: true });
    }
    for (let n = 0; n < 220; n++) g.tick({ ...neutral, dx: 1 });
    expect(g.ship.x).toBeGreaterThan(800);
    expect(g.ship.energy).toBe(100);
  });
  it.each(levels)("has clear spawns in $name", (level) => {
    const g = new Game(level);
    expect(g.grid.overlaps(...level.start, 45, 24)).toBe(false);
    expect(g.grid.overlaps(1840, level.exit, 55, 120)).toBe(false);
    for (const d of g.drones)
      expect(g.grid.overlaps(d.x, d.y, 34, 25), String([d.x, d.y])).toBe(false);
  });
  it("requires excavation along the central route in sector 3", () => {
    const g = new Game(levels[2]);
    expect(g.grid.trace(180, 529, 1840, 529)).toBeTruthy();
  });
});

describe("campaign", () => {
  it.each(levels)("can complete $name with thrust and fire", (level) => {
    const game = new Game(level);
    fly(game);
    expect(game.status, JSON.stringify(game.ship)).toBe("cleared");
    expect(game.ship.energy).toBeGreaterThan(0);
  });
  it("blocks the old straight-line Fusion shortcut in most sectors", () => {
    const cleared = levels.filter((level) => {
      const g = new Game(level);
      for (let i = 0; i < 1320 && g.status !== "cleared"; i++) {
        const dy = g.ship.x > 1710 ? Math.sign(level.exit - g.ship.y) : 0;
        g.tick({ ...neutral, fire: true, dx: i < 360 ? 0 : 1, dy });
      }
      return g.status === "cleared";
    });
    expect(cleared.length).toBeLessThan(levels.length / 5);
  }, 30000);
  it("plays one explosion before reporting a fatal rock collision", () => {
    const g = new Game(empty);
    g.ship.energy = 10;
    for (let y = 450; y <= 550; y++) g.grid.cells[y * W + 450] = 1;
    for (let i = 0; i < 120 && g.ship.energy; i++)
      g.tick({ ...neutral, dx: 1 });
    expect(g.ship.energy).toBe(0);
    expect(g.status).toBe("exploding");
    const { x, y } = g.ship,
      clock = g.clock;
    expect(g.grid.solid(450, 500)).toBe(true);
    for (let i = 1; i < EXPLOSION_TICKS; i++)
      g.tick({ ...neutral, dx: 1, fire: true, special: true, jump: true });
    expect(g.status).toBe("exploding");
    expect(g.ship).toMatchObject({ x, y, energy: 0 });
    expect(g.clock).toBe(clock);
    expect(g.shots).toHaveLength(0);
    expect(g.events.filter((e) => e.kind === "destroy")).toEqual([
      { kind: "destroy", x, y, radius: 0 },
    ]);
    g.tick(neutral);
    expect(g.status).toBe("lost");
  });
  it("survives a nonlethal collision without starting the explosion", () => {
    const g = new Game(empty);
    g.grid.cells[500 * W + 450] = 1;
    for (let i = 0; i < 120; i++) g.tick({ ...neutral, dx: 1 });
    expect(g.ship.energy).toBe(90);
    expect(g.status).toBe("playing");
    expect(g.events.some((e) => e.kind === "destroy")).toBe(false);
  });
  it("stops simulation after losing all shield energy", () => {
    const game = new Game({ ...empty, enemies: [[570, 500, 0]] });
    game.ship.energy = 1;
    game.tick({ ...neutral, dx: 1 });
    for (let i = 0; i < 500 && game.ship.energy; i++) game.tick(neutral);
    expect(game.status).toBe("exploding");
    expect(game.events.filter((e) => e.kind === "destroy")).toHaveLength(1);
    for (let i = 0; i < EXPLOSION_TICKS; i++) game.tick(neutral);
    expect(game.status).toBe("lost");
    const clock = game.clock;
    game.tick({ ...neutral, fire: true });
    expect(game.clock).toBe(clock);
  });
});
