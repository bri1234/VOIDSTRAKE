import { fly } from "./routes";
import { describe, it, expect } from "vitest";
import { Game, neutral, type Level } from "../src/core/game";
import { checkpoint, restore } from "../src/storage/checkpoint";
import { bindings, defaults } from "../src/input/bindings";
import raw from "../public/levels/campaign.json";
import { W } from "../src/terrain/grid";
import { types } from "../src/enemies/encounters";
const levels = raw as Level[];
const arena = (...enemies: Level["enemies"]) =>
  new Game({ ...levels[0], rocks: [], start: [250, 500], enemies });
function run(g: Game, n: number) {
  for (let i = 0; i < n; i++) g.tick(neutral);
}
function barrier(g: Game, x: number) {
  for (let row = 0; row < 1080; row++) g.grid.cells[row * W + x] = 1;
}
describe("enemy behavior", () => {
  it("holds fire behind cover, then fires through a breach", () => {
    const g = arena([800, 500, 0]);
    barrier(g, 500);
    g.status = "playing";
    run(g, 230);
    expect(g.shots).toHaveLength(0);
    g.grid.excavate(500, 500, 20);
    g.tick(neutral);
    expect(g.shots[0].kind).toBe("enemy");
  });
  it("warns once before a mine pursues", () => {
    const g = arena([570, 500, 2]);
    g.status = "playing";
    run(g, 50);
    expect(g.drones[0].x).toBe(570);
    run(g, 35);
    expect(g.drones[0].x).toBeLessThan(570);
    expect(g.events.filter((e) => e.kind === "alert")).toHaveLength(1);
  });
  it("deploys hunters on a limited reserve", () => {
    const g = arena([1000, 500, 3]);
    g.status = "playing";
    for (let i = 0; i < 3; i++) {
      g.drones[0].cool = 0;
      g.tick(neutral);
    }
    expect(g.drones.map((d) => d.kind)).toEqual([
      "carrier",
      "hunter",
      "hunter",
    ]);
    expect(g.shots).toHaveLength(1);
  });
  it("fires a three-way spread from a turret", () => {
    const g = arena([900, 500, 4]);
    g.status = "playing";
    g.drones[0].cool = 0;
    g.tick(neutral);
    expect(new Set(g.shots.map((p) => p.vy)).size).toBe(3);
  });
});
describe("weapons", () => {
  it("uses one charge per successful shot and refills independently of shields", () => {
    const g = arena();
    g.tick({ ...neutral, fire: true });
    expect(g.charge).toBe(90);
    g.tick({ ...neutral, fire: true });
    expect(g.charge).toBe(90);
    run(g, 30);
    expect(g.charge).toBe(90);
    run(g, 80);
    expect(g.charge).toBeGreaterThan(90);
    expect(g.charge).toBeLessThan(100);
    run(g, 800);
    expect(g.charge).toBe(100);
    expect(g.ship.energy).toBe(100);
  });
  it("resumes automatically after draining the Fusion store under sustained fire", () => {
    const g = arena();
    const hold = (ticks: number) => {
      for (let i = 0; i < ticks; i++) g.tick({ ...neutral, fire: true });
      return g.events.filter((e) => e.kind === "fire").length;
    };
    expect(hold(150)).toBe(10);
    expect(g.charge).toBe(0);
    expect(hold(80)).toBe(10);
    expect(hold(60)).toBe(11);
    expect(g.charge).toBeGreaterThanOrEqual(0);
  });
  it("can fire a special while Fusion is empty without interrupting recharge", () => {
    const g = arena();
    g.charge = 0;
    g.tick({ ...neutral, special: true });
    expect(g.shots[0].kind).toBe("flare");
    expect(g.charge).toBeGreaterThan(0);
    expect(g.rechargeDelay).toBe(0);
  });
  it.each(types)("keeps flying during the %s explosion", (enemy) => {
    const g = arena([800, 500, types.indexOf(enemy)]);
    const target = g.drones[0];
    target.hp = 0;
    for (let i = 0; i < 30; i++) g.tick({ ...neutral, dx: 1, fire: true });
    const kills = g.events.filter((e) => e.kind === "kill");
    expect(kills).toHaveLength(1);
    expect(kills[0]).toMatchObject({
      enemy,
      depth: 0,
      x: target.x,
      y: target.y,
    });
    expect(g.status).toBe("playing");
    expect(g.ship.x).toBeGreaterThan(250);
    expect(g.shots.length).toBeGreaterThan(0);
  });
  it("destroys a connected field once and opens the rampage gate", () => {
    const g = arena([700, 500, 2], [820, 500, 2], [940, 500, 2]);
    g.rampage = true;
    g.tick({ ...neutral, fire: true });
    run(g, 80);
    expect(g.score).toBe(375);
    expect(g.locked).toBe(false);
    const kills = g.events.filter((e) => e.kind === "kill");
    expect(kills.map((e) => [e.enemy, e.depth, e.x])).toEqual([
      ["mine", 0, 700],
      ["mine", 1, 820],
      ["mine", 2, 940],
    ]);
  });
  it("tracks a visible off-axis target", () => {
    const g = arena([880, 720, 1]);
    g.special = "seeker";
    g.tick({ ...neutral, special: true });
    expect(g.shots[0].vy).toBeGreaterThan(0);
    run(g, 135);
    expect(g.ammo.seeker).toBe(5);
    expect(g.drones).toHaveLength(0);
  });
  it("cuts a transverse opening with Tridex", () => {
    const g = arena();
    barrier(g, 620);
    g.special = "tridex";
    g.tick({ ...neutral, special: true });
    run(g, 75);
    expect(g.grid.solid(620, 680)).toBe(false);
    expect(g.grid.solid(620, 726)).toBe(true);
  });
  it("intercepts a shot before it reaches the ship", () => {
    const g = arena();
    g.shots.push({
      x: 600,
      y: 500,
      vx: -280,
      vy: 0,
      kind: "enemy",
      dead: false,
    });
    g.tick({ ...neutral, fire: true });
    run(g, 40);
    expect(g.score).toBe(10);
    expect(g.shots).toHaveLength(0);
  });
});
describe("navigation", () => {
  it("finds an unobstructed jump destination and enforces cooldown", () => {
    const g = arena();
    barrier(g, 610);
    g.tick({ ...neutral, jump: true });
    const { x, y } = g.ship;
    expect(x).not.toBe(250);
    expect(g.grid.overlaps(x, y, 45, 22)).toBe(false);
    g.tick({ ...neutral, jump: true });
    expect([g.ship.x, g.ship.y]).toEqual([x, y]);
  });
  it("preserves momentum across difficulty levels", () => {
    const g = arena(),
      hard = arena();
    g.difficulty = "easy";
    hard.difficulty = "hard";
    for (const game of [g, hard]) {
      game.hurt(20);
      game.tick({ ...neutral, dx: 1 });
      run(game, 180);
    }
    expect(g.ship.x).toBe(hard.ship.x);
    expect(g.ship.energy).toBeGreaterThan(hard.ship.energy);
  });
  it.each(levels)(
    "clears $name with separate classic thrust and firing inputs",
    (level) => {
      const g = new Game(level);
      fly(g, true);
      expect(g.status, JSON.stringify(g.ship)).toBe("cleared");
    },
  );
});
describe("local progress", () => {
  it("restores a sector by ID even if the campaign order changes", () => {
    const g = new Game(levels[3]);
    g.score = 1230;
    g.ship.energy = 65;
    const loaded = restore([...levels].reverse(), checkpoint(g)).game;
    expect(loaded.level.id).toBe(g.level.id);
    expect(loaded.ship.energy).toBe(65);
    expect(loaded.score).toBe(1230);
  });
  it("rejects broken saves and duplicate mappings", () => {
    expect(restore(levels, "broken").index).toBe(0);
    expect(
      bindings(JSON.stringify({ ...defaults, jump: defaults.stop })),
    ).toEqual(defaults);
  });
});
