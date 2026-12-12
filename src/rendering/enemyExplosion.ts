import { Texture } from "pixi.js";
import type { EnemyBlast } from "../core/game";
import { random } from "../terrain/grid";
import { paint } from "./art";
import type { Put } from "./explosion";

export const durations = {
  sentry: 0.62,
  hunter: 0.72,
  mine: 0.78,
  carrier: 1.24,
  turret: 0.9,
  station: 1.32,
} satisfies Record<EnemyBlast["enemy"], number>;

type Art = Record<"glow" | "wave" | "cloud" | "hull", Texture>;
const clamp = (n: number) => Math.min(1, Math.max(0, n));

export function enemyExplosion(put: Put, { glow, wave, cloud, hull }: Art) {
  const rock = paint(40, 36, (c) => {
    c.fillStyle = "#28304b";
    c.fill(new Path2D("M-18 2L-10 -12L7 -15L18 -2L10 15L-12 9Z"));
    c.fillStyle = "#818ea4";
    c.fill(new Path2D("M-18 2L-10 -12L7 -15L18 -2L3 -5L-5 5Z"));
    c.fillStyle = "#f1faff";
    c.fill(new Path2D("M-18 2L-10 -12L7 -15L3 -5Z"));
  });
  const plasma = paint(192, 36, (c) => {
    const tail = c.createLinearGradient(-96, 0, 96, 0);
    tail.addColorStop(0, "#ff003300");
    tail.addColorStop(0.65, "#ff1444cc");
    tail.addColorStop(0.95, "#ff92ab");
    tail.addColorStop(1, "white");
    c.fillStyle = tail;
    c.fill(new Path2D("M-96 15Q-27 -12 90 -6Q101 0 90 5Q-16 -2 -96 15Z"));
  });
  const rand = random(731);
  const debris = Array.from({ length: 28 }, (_, i) => ({
    angle: i * 2.4 + rand() * 0.32,
    distance: 0.72 + rand() * 1.08,
    life: 0.56 + rand() * 0.44,
    spin: rand() * 16 - 8,
    size: 10 + rand() * 21,
  }));

  function fireball(
    x: number,
    y: number,
    t: number,
    size: number,
    color = 0xff5214,
  ) {
    if (t < 0 || t >= 1) return;
    const fade = 1 - t,
      radius = size * (1 - fade ** 3);
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4,
        r = radius * (0.23 + i * 0.047);
      const px = x + r * Math.cos(a),
        py = y + r * Math.sin(a) - t * t * size * 0.25;
      const w = size * (0.55 + t * 0.6);
      put(cloud, px, py, w, w, 0x231e36, fade * 0.7, a + t);
      put(cloud, px, py, w, w, color, fade ** 1.5, a + t, true);
    }
    put(glow, x, y, size * 2.5, size * 2.5, color, fade, 0, true);
    put(glow, x, y, size * 1.6, size * 1.6, 0xffac29, fade, 0, true);
    put(
      glow,
      x,
      y,
      size * fade * 1.6,
      size * fade * 1.6,
      0xffffbf,
      fade,
      0,
      true,
    );
  }

  return function draw(
    { enemy, x, y, radius }: EnemyBlast,
    t: number,
    rockTint: number,
  ) {
    const fade = 1 - t,
      phase = x * 0.04 + y * 0.08;
    const station = enemy === "station",
      carrier = enemy === "carrier";
    if (carrier) {
      fireball(x - 39, y - 8, t / 0.55, 100, 0xff2866);
      fireball(x + 43, y + 8, (t - 0.15) / 0.56, 104);
      fireball(x, y - 4, (t - 0.32) / 0.68, 165, 0xff4530);
    } else if (station) {
      // Smoke rises from the foundation after the two sides erupt.
      for (let i = 0; i < 7; i++) {
        const u = clamp((t - i * 0.055) / 0.67);
        const size = 60 + u * 95;
        put(
          cloud,
          x + Math.sin(4 * i + u) * 42,
          y + 24 - 168 * u,
          size,
          size,
          0x202139,
          Math.sin(Math.PI * u) * 0.82,
          i + u,
        );
      }
      fireball(x - 36, y + 21, t / 0.53, 98);
      fireball(x + 36, y + 17, (t - 0.14) / 0.57, 108);
      fireball(x, y - 26, (t - 0.26) / 0.65, 137);
    } else if (enemy === "mine") {
      const diameter = radius * 2.35 * (1 - fade ** 3);
      put(wave, x, y, diameter, diameter, 0xff9b25, clamp(fade * 1.5), 0, true);
      put(
        wave,
        x,
        y,
        diameter * 0.83,
        diameter * 0.83,
        0xffec8d,
        fade * fade,
        0,
        true,
      );
      put(
        glow,
        x,
        y,
        diameter * 1.45,
        diameter * 1.45,
        0xff5214,
        fade * fade,
        0,
        true,
      );
      put(glow, x, y, 440 * fade, 21 * fade, 0xffe6a0, fade, 0, true);
      fireball(x, y, t / 0.65, 100);
    } else if (enemy === "hunter") {
      put(cloud, x, y, 140 * fade, 140 * fade, 0xb7023c, fade, 0);
      put(glow, x, y, 270, 240, 0xff0333, fade, 0, true);
      put(glow, x, y, 150 * fade, 150 * fade, 0xffb7e0, fade, 0, true);
    } else
      fireball(
        x,
        y,
        t / (enemy === "turret" ? 0.79 : 1),
        enemy === "turret" ? 133 : 113,
      );

    const metal = carrier || enemy === "turret";
    const count = enemy === "hunter" ? 14 : enemy === "sentry" ? 20 : 28;
    for (let i = 0; i < count; i++) {
      const f = debris[i],
        u = t / f.life;
      if (u >= 1) continue;
      const opacity = clamp((1 - u) * 2);
      const a = phase + f.angle;
      const r = f.distance * radius * (1 - (1 - u) ** 3);
      const px = x + Math.cos(a) * r,
        py = y + Math.sin(a) * r;
      if (enemy === "hunter") {
        const length = Math.min(2 * r, f.size * 5 * (1 - u));
        put(
          plasma,
          px - (Math.cos(a) * length) / 2,
          py - (Math.sin(a) * length) / 2,
          length,
          15 * opacity,
          0xffffff,
          opacity,
          a,
        );
        put(glow, px, py, 43, 20, 0xff074b, opacity, a, true);
      } else if (station && i < 12) {
        const height = f.distance * 112;
        put(
          rock,
          x + u * 195 * Math.cos(a),
          y + 20 - 4 * u * (1 - u) * height + 60 * u * u,
          f.size,
          f.size * 0.92,
          rockTint,
          opacity,
          a + u * f.spin,
        );
      } else if (metal && i < 10) {
        put(
          hull,
          px,
          py + 64 * t * t,
          f.size,
          f.size * 0.53,
          0xffffff,
          opacity,
          a + u * f.spin,
        );
        put(
          glow,
          px,
          py + 64 * t * t,
          f.size * 2,
          f.size * 2,
          0xff700a,
          (1 - u) ** 2,
          a,
          true,
        );
      } else {
        const length = 3 + f.size * (1 - u) ** 2;
        put(glow, px, py, 3 * length, 12, 0xff6608, opacity, a, true);
        put(
          Texture.WHITE,
          px,
          py,
          length,
          2.6,
          i % 3 ? 0xffbe4a : 0xfff7ce,
          opacity,
          a,
          true,
        );
      }
    }
  };
}
