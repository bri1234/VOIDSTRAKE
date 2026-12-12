import { fly } from "./routes";
import { describe, it, expect } from "vitest";
import { Game, neutral, type Level } from "../src/core/game";
import raw from "../public/levels/campaign.json";
import { themes } from "../src/ui/strings";
const levels = raw as Level[];
const testLevel: Level = {
  ...levels[0],
  rocks: [],
  enemies: [],
  start: [250, 510],
};
function station() {
  const game = new Game({ ...testLevel, enemies: [[825, 650, 5]] });
  game.status = "playing";
  game.drones[0].cool = 0;
  return game;
}
describe("ground stations", () => {
  it("attaches to terrain and fires toward a visible ship", () => {
    const g = station();
    g.tick(neutral);
    expect(g.grid.solid(825, 684)).toBe(true);
    expect(g.shots[0]).toMatchObject({ kind: "enemy" });
    expect(g.shots[0].vx).toBeLessThan(0);
    expect(g.shots[0].vy).toBeLessThan(0);
    expect(g.drones[0]).toMatchObject({ x: 825, y: 650 });
  });
  it("respects cover and can be disabled by removing the footing", () => {
    const g = station();
    g.grid.foundation(540, 505);
    g.tick(neutral);
    expect(g.shots).toHaveLength(0);
    g.grid.excavate(540, 565, 90);
    g.tick(neutral);
    expect(g.shots).toHaveLength(1);
    g.grid.excavate(825, 684, 40);
    g.tick(neutral);
    expect(g.drones).toHaveLength(0);
    expect(g.score).toBe(500);
  });
  it("guards the last gate even in Hit + Run", () => {
    const g = new Game(levels.at(-1)!);
    expect(g.locked).toBe(true);
    for (const d of g.drones)
      if (d.kind === "station") g.grid.excavate(d.x, d.y + 34, 48);
    g.tick({ ...neutral, fire: true });
    expect(g.locked).toBe(false);
    expect(g.drones.length).toBeGreaterThan(0);
  });
});
describe("flight assist", () => {
  it("brakes each released axis and preserves unassisted drift", () => {
    const speed = [0, 1, 6, 10].map((drag) => {
      const g = new Game(testLevel);
      g.drag = drag;
      for (let i = 0; i < 60; i++) g.tick({ ...neutral, dx: 1 });
      expect(g.ship.vx).toBeCloseTo(420);
      for (let i = 0; i < 60; i++) g.tick({ ...neutral, dy: 1 });
      expect(g.ship.vy).toBeGreaterThan(300);
      return g.ship.vx;
    });
    expect(speed[0]).toBeGreaterThan(300);
    expect(speed[1]).toBeGreaterThan(speed[2]);
    expect(speed[2]).toBeGreaterThan(speed[3]);
    expect(speed[3]).toBeLessThan(2);
  });
});
describe("campaign release", () => {
  it("has unique bilingual sectors, valid enemies, six worlds and one finale", () => {
    expect(levels.length).toBe(50);
    expect(new Set(levels.map((l) => l.id)).size).toBe(50);
    expect(new Set(levels.map((l) => l.world)).size).toBe(themes.length);
    expect(levels.filter((l) => l.finale)).toEqual([levels.at(-1)]);
    for (const l of levels) {
      expect(l.en && l.name).toBeTruthy();
      expect(l.enemies.some((e) => e[2] === 5)).toBe(true);
      const g = new Game(l);
      for (const d of g.drones) {
        expect(d.kind).toBeDefined();
        if (d.kind === "station")
          expect(g.grid.solid(d.x, d.y + 34)).toBe(true);
      }
    }
  });
  it.each(levels)("flies through $name with default assist", (level) => {
    const g = new Game(level);
    g.drag = 6;
    fly(g);
    expect(g.status, JSON.stringify(g.ship)).toBe("cleared");
  });
});
