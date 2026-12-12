export const W = 1920,
  H = 1080,
  TILE = 128,
  COLS = Math.ceil(W / TILE);
export type Point = [number, number];
export function random(seed: number) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Subdivide each edge with progressively smaller offsets before scan conversion.
function roughen(points: Point[], rand: () => number) {
  const path: Point[] = [];
  function line([x, y]: Point, [a, b]: Point) {
    if (
      (x === a && (x < 0 || x >= W)) ||
      (y === b && (y < 0 || y >= H)) ||
      Math.hypot(a - x, b - y) < 7
    ) {
      path.push([x, y]);
      return;
    }
    const jitter = (rand() - 0.5) * 0.32;
    const middle: Point = [
      (x + a) / 2 + (y - b) * jitter,
      (y + b) / 2 + (a - x) * jitter,
    ];
    line([x, y], middle);
    line(middle, [a, b]);
  }
  points.forEach((p, i) => line(p, points[(i + 1) % points.length]));
  return path;
}

export class Grid {
  cells = new Uint8Array(W * H);
  dirty = new Set<number>();
  constructor(rocks: Point[][], seed: number) {
    const rand = random(seed);
    for (const rock of rocks) {
      const lines: number[][] = Array.from({ length: H }, () => []);
      const path = roughen(rock, rand);
      path.forEach(([x, y], i) => {
        const [a, b] = path[(i + 1) % path.length];
        for (
          let row = Math.max(0, Math.ceil(Math.min(y, b)));
          row < Math.min(H, Math.max(y, b));
          row++
        )
          lines[row].push(Math.round(x + ((row - y) * (a - x)) / (b - y)));
      });
      lines.forEach((xs, y) => {
        xs.sort((a, b) => a - b);
        for (let i = 0; i < xs.length; i += 2) {
          const left = Math.max(0, xs[i]),
            right = Math.min(W, xs[i + 1]);
          if (right > left) this.cells.fill(1, y * W + left, y * W + right);
        }
      });
    }
    this.invalidate(0, 0, W - 1, H - 1);
  }
  // Cut a flat pad into the slope and tie the footing to the existing rock.
  foundation(x: number, y: number) {
    for (let dx = -55; dx <= 55; dx++) {
      const column = x + dx;
      for (let row = y - 56; row < y + 32; row++)
        this.cells[row * W + column] = 0;
      for (let row = y + 32; row < Math.min(H, y + 96); row++) {
        const i = row * W + column;
        if (row > y + 40 && this.cells[i]) break;
        this.cells[i] = 1;
      }
    }
  }
  private invalidate(left: number, top: number, right: number, bottom: number) {
    const tile = (n: number) => Math.floor(n / TILE);
    for (
      let y = tile(Math.max(0, top));
      y <= tile(Math.min(H - 1, bottom));
      y++
    )
      for (
        let x = tile(Math.max(0, left));
        x <= tile(Math.min(W - 1, right));
        x++
      )
        this.dirty.add(y * COLS + x);
  }
  solid(x: number, y: number) {
    return (
      x >= 0 &&
      x < W &&
      y >= 0 &&
      y < H &&
      this.cells[Math.floor(y) * W + Math.floor(x)] !== 0
    );
  }
  trace(x: number, y: number, a: number, b: number): Point | null {
    const steps = Math.max(1, Math.ceil(Math.hypot(a - x, b - y) * 2));
    for (let i = 0; i <= steps; i++) {
      const px = x + ((a - x) * i) / steps,
        py = y + ((b - y) * i) / steps;
      if (this.solid(px, py)) return [px, py];
    }
    return null;
  }
  overlaps(x: number, y: number, rx: number, ry: number) {
    for (let row = Math.ceil(y - ry); row <= y + ry; row++) {
      if (row < 0 || row >= H) continue;
      const half = rx * Math.sqrt(1 - ((row - y) / ry) ** 2);
      const start = row * W + Math.max(0, Math.ceil(x - half));
      const end = row * W + Math.min(W, Math.floor(x + half) + 1);
      if (this.cells.subarray(start, end).includes(1)) return true;
    }
    return false;
  }
  excavate(x: number, y: number, r: number) {
    const left = Math.max(0, Math.floor(x - r)),
      right = Math.min(W - 1, Math.ceil(x + r));
    const top = Math.max(0, Math.floor(y - r)),
      bottom = Math.min(H - 1, Math.ceil(y + r));
    let changed = false;
    for (let row = top; row <= bottom; row++) {
      const span = Math.sqrt(r * r - (row - y) ** 2);
      if (!(span > 0)) continue;
      const start = row * W + Math.max(0, Math.floor(x - span) + 1);
      const end = row * W + Math.min(W, Math.ceil(x + span));
      if (end > start && this.cells.subarray(start, end).includes(1)) {
        changed = true;
        this.cells.fill(0, start, end);
      }
    }
    if (!changed) return;
    // Neighboring tiles share the illuminated rim.
    this.invalidate(left - 32, top - 32, right + 32, bottom + 32);
  }
}
