import { fly } from "./routes";
import { it, expect } from "vitest";
import { Game, type Level } from "../src/core/game";
import raw from "../public/levels/campaign.json";
it("completes a continuous assisted run without replenishing shields outside the sector bonus", () => {
  let energy = 100;
  for (const level of raw as Level[]) {
    const g = new Game(level);
    g.ship.energy = energy;
    g.difficulty = "easy";
    g.drag = 6;
    fly(g);
    expect(g.status, level.name + " " + g.ship.energy).toBe("cleared");
    energy = Math.min(100, g.ship.energy + 25);
  }
}, 30000);
