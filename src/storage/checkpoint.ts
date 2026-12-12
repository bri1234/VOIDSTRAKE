import { Game, type Level } from "../core/game";
export function checkpoint(game: Game) {
  return JSON.stringify({
    id: game.level.id,
    score: game.score,
    energy: game.ship.energy,
  });
}
export function restore(levels: Level[], data: string | null) {
  let index = 0,
    score = 0,
    energy = 100;
  try {
    const saved = JSON.parse(data || "{}");
    const found = levels.findIndex((level) => level.id === saved.id);
    if (
      found >= 0 &&
      Number.isSafeInteger(saved.score) &&
      saved.score >= 0 &&
      Number.isInteger(saved.energy) &&
      saved.energy > 0 &&
      saved.energy <= 100
    ) {
      index = found;
      score = saved.score;
      energy = saved.energy;
    }
  } catch {
    /* An invalid save starts a fresh campaign. */
  }
  const game = new Game(levels[index]);
  game.score = score;
  game.ship.energy = energy;
  return { index, game };
}
