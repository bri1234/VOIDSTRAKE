import { Texture } from "pixi.js";
import { random } from "../terrain/grid";
import { paint } from "./art";
import { enemyExplosion } from "./enemyExplosion";

export type Put = (
  texture: Texture,
  x: number,
  y: number,
  width: number,
  height: number,
  tint: number,
  alpha: number,
  rotation: number,
  additive?: boolean,
) => void;

const clamp = (n: number) => Math.max(0, Math.min(1, n));

// Build the textures and flight paths once. All particles use the scene's sprite pool.
export function explosions(put: Put, glow: Texture) {
  const rand = random(824);
  const wave = paint(512, 512, (c) => {
    const gradient = c.createRadialGradient(0, 0, 185, 0, 0, 256);
    gradient.addColorStop(0, "#ffffff00");
    gradient.addColorStop(0.76, "#ffffff44");
    gradient.addColorStop(0.84, "#ffffffee");
    gradient.addColorStop(0.87, "#ffffffff");
    gradient.addColorStop(0.9, "#ffffff55");
    gradient.addColorStop(1, "#ffffff00");
    c.fillStyle = gradient;
    c.fillRect(-256, -256, 512, 512);
  });
  const cloud = paint(192, 192, (c) => {
    for (let i = 0; i < 65; i++) {
      const a = i * 2.4,
        r = Math.sqrt(rand()) * 50;
      const x = r * Math.cos(a),
        y = r * Math.sin(a);
      const puff = c.createRadialGradient(x, y, 0, x, y, 22 + rand() * 23);
      puff.addColorStop(0, "#ffffffbc");
      puff.addColorStop(0.58, "#ffffff48");
      puff.addColorStop(1, "#ffffff00");
      c.fillStyle = puff;
      c.fillRect(x - 46, y - 46, 92, 92);
    }
  });
  const hull = paint(54, 28, (c) => {
    c.fillStyle = "#182842";
    c.fill(new Path2D("M-25 -5L-9 -12L25 -7L12 12L-14 6Z"));
    c.fillStyle = "#83b4cb";
    c.fill(new Path2D("M-25 -5L-9 -12L25 -7L4 0Z"));
    c.fillStyle = "#ffb652";
    c.fill(new Path2D("M-25 -5L-9 -12L25 -7L-10 -8Z"));
  });
  const plumes = Array.from({ length: 16 }, (_, i) => ({
    a: 2.4 * i,
    r: 28 + rand() * 95,
    size: 78 + rand() * 94,
    delay: rand() * 0.13,
  }));
  const fragments = Array.from({ length: 84 }, (_, i) => {
    const a = rand() * Math.PI * 2;
    return {
      a,
      dx: Math.cos(a),
      dy: Math.sin(a),
      r: 90 + rand() * 245,
      spin: (rand() - 0.5) * 22,
      size: 8 + rand() * 18,
      life: i < 12 ? 0.68 + rand() * 0.32 : 0.32 + rand() * 0.61,
      color: i % 5 === 0 ? 0x78faff : i % 2 ? 0xff8024 : 0xffdb72,
    };
  });

  function ship(x: number, y: number, t: number) {
    const flash = clamp(1 - t / 0.18);
    const heat = clamp(1 - t / 0.64);
    const shock = clamp(1 - t / 0.48);
    const diameter = 80 + 560 * (1 - shock * shock);
    if (shock)
      put(wave, x, y, diameter, diameter, 0x68edff, shock * shock, 0, true);

    // Dark expanding smoke behind smaller, hotter pockets of flame.
    for (const p of plumes) {
      const u = clamp((t - p.delay) / 0.82);
      if (u <= 0 || u >= 1) continue;
      const r = p.r * (1 - (1 - u) ** 4);
      const px = x + r * Math.cos(p.a),
        py = y + r * Math.sin(p.a) - 54 * u * u;
      const size = p.size * (0.6 + u);
      const opacity = clamp(u * 9) * (1 - u);
      put(cloud, px, py, size, size, 0x1e2339, 0.82 * opacity, p.a + u);
      const burn = clamp(1 - u * 2.35);
      if (burn) {
        put(cloud, px, py, size, size, 0xff4810, opacity * burn, p.a + u, true);
        put(glow, px, py, size * burn, size * burn, 0xffb33e, burn, p.a, true);
      }
    }
    if (heat) {
      const size = 120 + 230 * Math.sin(Math.PI * heat);
      put(glow, x, y, size * 1.6, size * 1.6, 0xff531e, heat, 0, true);
      put(glow, x, y, size, size, 0xffc248, heat, 0, true);
      put(glow, x, y, size * heat, size * heat, 0xfffcd3, heat, 0, true);
    }
    for (const [i, f] of fragments.entries()) {
      if (t >= f.life) continue;
      const u = t / f.life,
        fade = 1 - u;
      const r = f.r * (1 - Math.exp(-4 * u));
      const px = x + f.dx * r,
        py = y + f.dy * r + 100 * t * t;
      if (i < 12) {
        put(
          hull,
          px,
          py,
          f.size,
          f.size * 0.52,
          0xffffff,
          clamp(fade * 3),
          f.spin * t,
        );
        put(
          glow,
          px,
          py,
          f.size * 2,
          f.size * 2,
          0xff6321,
          fade * fade,
          f.a,
          true,
        );
      } else {
        const length = 3 + f.size * 1.6 * fade ** 3;
        put(glow, px, py, length * 2.4, 13, f.color, fade, f.a, true);
        put(
          Texture.WHITE,
          px,
          py,
          length,
          2.7,
          f.color,
          clamp(fade * 2),
          f.a,
          true,
        );
      }
    }
    if (flash) {
      put(glow, x, y, 490, 300, 0xb7faff, flash, 0, true);
      put(glow, x, y, 900, 23, 0xe9ffff, flash, 0, true);
    }
  }
  return { ship, enemy: enemyExplosion(put, { glow, wave, cloud, hull }) };
}
