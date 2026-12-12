export const STEP = 1 / 120;
export type Body = { x: number; y: number };
export const distance = (a: Body, b: Body) => Math.hypot(a.x - b.x, a.y - b.y);
