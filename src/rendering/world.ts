import { Application, Sprite, Texture, Container, Graphics } from "pixi.js";
import { COLS, TILE, W, H, Grid } from "../terrain/grid";
import { EXPLOSION_TICKS, type Game, type Effect } from "../core/game";
import { explosions } from "./explosion";
import { durations } from "./enemyExplosion";
import {
  mineArt,
  stationArt,
  stationHead,
  carrierArt,
  turretArt,
  shipArt,
  droneArt,
  paint,
  ring,
} from "./art";

export async function picture(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}
export async function scene(canvas: HTMLCanvasElement) {
  const app = new Application();
  // Keep the physics grid fixed while sizing the framebuffer to the display.
  let quality = 1,
    samples = 0,
    elapsed = 0;
  function scale() {
    const width = canvas.clientWidth * window.devicePixelRatio;
    return Math.min(
      1,
      (Math.max(1, Math.ceil((width * quality) / 16)) * 16) / W,
    );
  }
  await app.init({
    canvas,
    width: W,
    height: H,
    autoStart: false,
    antialias: false,
    resolution: scale(),
    preference: "webgl",
    backgroundAlpha: 0,
  });
  function resize() {
    if (
      canvas.clientWidth &&
      Math.abs(app.renderer.resolution - scale()) > 0.001
    ) {
      app.renderer.resize(W, H, scale());
      // Resizing clears the framebuffer even when the game is paused.
      app.render();
    }
  }
  new ResizeObserver(resize).observe(canvas);
  const stone = await picture("./textures/basalt.png");
  const source = document.createElement("canvas");
  source.width = W;
  source.height = H;
  const ctx = source.getContext("2d")!;
  ctx.drawImage(stone, 0, 0, W, H);
  const rock = ctx.getImageData(0, 0, W, H).data;
  const tiles = new Container();
  app.stage.addChild(tiles);
  const surfaces = new Map<number, CanvasRenderingContext2D>();
  const pixels = new ImageData(TILE, TILE);
  function adaptResolution(dt: number) {
    if (!canvas.clientWidth || dt <= 0) return;
    samples++;
    elapsed += dt;
    if (samples < 26) return;
    // Lower only the visual buffer after sustained slow frames. Leave HUD and physics intact.
    const ms = (elapsed * 1000) / samples;
    samples = elapsed = 0;
    const next =
      ms > 38
        ? Math.max(0.7, quality - 0.15)
        : ms < 20
          ? Math.min(1, quality + 0.1)
          : quality;
    if (next !== quality) {
      quality = next;
      resize();
    }
  }
  const palettes = [
    [113, 195, 225, 0.76, 0.92, 1],
    [238, 151, 66, 2.1, 1.04, 0.47],
    [101, 240, 149, 0.53, 1.45, 0.64],
    [223, 121, 255, 1.65, 0.7, 1.25],
    [255, 76, 15, 1.65, 0.6, 0.36],
    [238, 192, 109, 1.07, 1.09, 0.86],
  ];
  const rockTints = palettes.map(([r, g, b]) => (r << 16) | (g << 8) | b);
  function terrain(grid: Grid, world: number) {
    const [red, green, blue, mr, mg, mb] = palettes[world];
    for (const id of grid.dirty) {
      const x0 = (id % COLS) * TILE,
        y0 = Math.floor(id / COLS) * TILE;
      let c = surfaces.get(id);
      if (!c) {
        const t = document.createElement("canvas");
        t.width = TILE;
        t.height = TILE;
        c = t.getContext("2d")!;
        surfaces.set(id, c);
        const sprite = Sprite.from(t);
        sprite.position.set(x0, y0);
        tiles.addChild(sprite);
      }
      const sprite = tiles.getChildAt(id) as Sprite;
      const out = pixels.data;
      out.fill(0);
      let visible = false;
      const cells = grid.cells;
      for (let y = y0; y < Math.min(y0 + TILE, H); y++)
        for (let x = x0; x < x0 + TILE; x++) {
          const i = y * W + x;
          if (!cells[i]) continue;
          visible = true;
          const dest = ((y - y0) * TILE + x - x0) * 4;
          // Frost accumulates on upward faces, including newly exposed edges.
          const noise = (((x * 89) ^ (y * 517) ^ (i * 71)) & 255) / 255;

          const edge =
            (x > 2 && !cells[i - 3]) ||
            (x < W - 3 && !cells[i + 3]) ||
            (y < H - 3 && !cells[i + 3 * W]);
          const light =
            y >= 3 && !cells[i - W * 3]
              ? 1
              : y >= 8 && !cells[i - W * 8]
                ? 0.65
                : y >= 15 && !cells[i - W * 15]
                  ? 0.32
                  : edge
                    ? 0.32
                    : y >= 29 && !cells[i - W * 29]
                      ? 0.1
                      : 0;
          const rim = light * (0.74 + 0.35 * noise);
          out[dest] = rock[i * 4] * mr + rim * red;
          out[dest + 1] = rock[i * 4 + 1] * mg + rim * green;
          out[dest + 2] = rock[i * 4 + 2] * mb + rim * blue;
          out[dest + 3] = 255;
        }
      sprite.visible = visible;
      if (visible) {
        c.putImageData(pixels, 0, 0);
        sprite.texture.source.update();
      }
    }
    grid.dirty.clear();
  }
  const glow = paint(160, 160, (c) => {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 80);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.26, "#ffffff70");
    g.addColorStop(1, "#ffffff00");
    c.fillStyle = g;
    c.fillRect(-80, -80, 160, 160);
  });
  const player = shipArt(),
    platform = stationArt(),
    drones = {
      station: stationHead(),
      sentry: droneArt(false),
      hunter: droneArt(true),
      mine: mineArt(),
      carrier: carrierArt(),
      turret: turretArt(),
    },
    portal = ring();
  const graphics = new Graphics();
  const pool: Sprite[] = [];
  let count = 0;
  function put(
    tex: Texture,
    x: number,
    y: number,
    w: number,
    h: number,
    tint = 0xffffff,
    alpha = 1,
    angle = 0,
    add = false,
  ) {
    let s = pool[count++];
    if (!s) {
      s = new Sprite();
      s.anchor.set(0.5);
      pool.push(s);
      app.stage.addChild(s);
    }
    s.visible = true;
    s.texture = tex;
    s.position.set(x, y);
    s.width = w;
    s.height = h;
    s.tint = tint;
    s.alpha = alpha;
    s.rotation = angle;
    s.blendMode = add ? "add" : "normal";
  }
  function shine(x: number, y: number, size: number, tint: number, alpha = 1) {
    put(glow, x, y, size, size, tint, alpha, 0, true);
  }
  const explode = explosions(put, glow);
  let bursts: (Effect & { age: number; duration: number })[] = [];
  let last: Game;
  let time = 0;
  return function draw(
    g: Game,
    dt: number,
    events: Effect[],
    showAim: boolean,
    fraction: number,
  ) {
    if (g !== last) {
      bursts = [];
      last = g;
    }
    adaptResolution(dt);
    terrain(g.grid, g.level.world);
    count = 0;
    time += dt;
    const p = graphics.clear(),
      s = {
        ...g.ship,
        x: g.previous.x + (g.ship.x - g.previous.x) * fraction,
        y: g.previous.y + (g.ship.y - g.previous.y) * fraction,
      };
    const gate = g.locked ? 0xff7357 : 0x35ffd7,
      exit = g.level.exit;
    put(portal, 1842, exit, 185, 304, gate, 0.9 + Math.sin(time * 3) * 0.1);
    shine(1842, exit, 180, gate, 0.6);
    for (let i = 0; i < 3; i++) {
      const x = 1815 + i * 19;
      p.moveTo(x, exit - 18)
        .lineTo(x + 14, exit)
        .lineTo(x, exit + 18)
        .stroke({
          color: gate,
          width: 6,
          alpha: 0.7 + 0.3 * Math.sin(time * 4 - i),
        });
    }
    // Keep pilots, live enemies and projectiles in front of the fire and smoke.
    for (const b of bursts) b.age += dt;
    bursts = bursts.filter((b) => b.age < b.duration);
    // Compress long chains so each step is distinct and the last blast starts
    // within 320 ms, even if a single hit cleared an entire minefield.
    let chainStep = 0.07;
    for (const e of events)
      if (e.kind === "kill" && e.depth > 0)
        chainStep = Math.min(chainStep, 0.32 / e.depth);
    for (const e of events) {
      if (!e.radius) continue;
      if (e.kind === "kill") {
        bursts.push({
          ...e,
          age: -e.depth * chainStep,
          duration: durations[e.enemy],
        });
      } else bursts.push({ ...e, age: 0, duration: 0.42 });
    }
    for (const b of bursts) {
      if (b.kind !== "kill") continue;
      if (b.age < 0) shine(b.x, b.y, 90 + b.age * 180, 0xff7629);
      else explode.enemy(b, b.age / b.duration, rockTints[g.level.world]);
    }
    for (const d of g.drones) {
      if (d.kind === "station") {
        const a = Math.atan2(Math.min(0, s.y - d.y), s.x - d.x);
        put(platform, d.x, d.y, 130, 90);
        put(drones.station, d.x, d.y, 110, 80, 0xffffff, 1, a);
        if (
          d.cool < 0.4 &&
          d.cool > 0 &&
          s.y <= d.y + 20 &&
          !g.grid.trace(d.x, d.y, s.x, s.y)
        )
          shine(
            d.x + 43 * Math.cos(a),
            d.y + 43 * Math.sin(a),
            80,
            0xff6622,
            1,
          );
        continue;
      }
      const carrier = d.kind === "carrier",
        mine = d.kind === "mine",
        turret = d.kind === "turret";
      const size = carrier ? 155 : mine ? 87 : 110;
      const y = d.y + (turret ? 0 : Math.sin(time * 3 + d.phase) * 4);
      shine(
        d.x,
        y,
        size * 1.3,
        carrier ? 0xf82bb7 : d.kind === "hunter" ? 0xff1844 : 0xff360f,
        0.7,
      );
      const angle = turret
        ? Math.atan2(s.y - d.y, s.x - d.x)
        : mine
          ? time * (d.armed ? 3 : 0.35)
          : Math.sin(time * 2 + d.phase) * 0.12;
      put(drones[d.kind], d.x, y, size, size * 0.8, 0xffffff, 1, angle);
      if (mine && d.armed)
        p.circle(d.x, y, 34 + 5 * Math.sin(time * 18)).stroke({
          width: 3,
          color: 0xff732a,
          alpha: 0.82,
        });
    }
    const cyan = 0x38faff;
    if (s.energy) {
      const bank = Math.max(-0.24, Math.min(0.24, s.vx / 2050));
      shine(s.x, s.y, 174, cyan, 0.52);
      const exhaust =
        24 + Math.sin(time * 39) * 4 + Math.hypot(s.vx, s.vy) * 0.055;
      put(
        glow,
        s.x - Math.sin(bank) * 22,
        s.y + 20,
        51,
        exhaust * 2,
        cyan,
        1,
        bank,
        true,
      );
      put(player, s.x, s.y, 110, 69, 0xffffff, 1, bank);
      if (g.immunity > 0)
        p.ellipse(s.x, s.y, 54, 38).stroke({
          color: 0x88ffff,
          width: 3,
          alpha: g.immunity * 1.7,
        });
      if (showAim) {
        const ax = s.x + Math.cos(s.aim) * 69,
          ay = s.y + Math.sin(s.aim) * 69;
        p.circle(ax, ay, 4).fill(0xcfffff);
      }
    }
    for (const q of g.shots) {
      const col =
        q.kind === "enemy"
          ? 0xff3420
          : q.kind === "seeker"
            ? 0xc594ff
            : q.kind === "tridex"
              ? 0x69ffa8
              : q.kind === "flare"
                ? 0xffb526
                : cyan;
      const size = q.kind === "flare" ? 26 : q.kind === "bolt" ? 9 : 14;
      shine(q.x, q.y, size * 5, col);
      const a = Math.atan2(q.vy, q.vx);
      if (q.kind === "seeker")
        put(
          glow,
          q.x - 22 * Math.cos(a),
          q.y - 22 * Math.sin(a),
          80,
          18,
          col,
          0.95,
          a,
          true,
        );
      if (q.kind === "tridex") put(Texture.WHITE, q.x, q.y, 5, 39, col, 1, a);
      put(Texture.WHITE, q.x, q.y, size * 1.65, size * 0.48, col, 1, a);
      put(Texture.WHITE, q.x, q.y, size * 1.25, size * 0.25, 0xffffff, 1, a);
    }
    for (const e of bursts) {
      if (e.kind === "kill") continue;
      const alpha = 1 - e.age / e.duration,
        r = e.radius;
      const col =
        e.kind === "jump"
          ? 0xc89bff
          : e.kind === "alert" || e.kind === "damage"
            ? 0xff6335
            : 0x54faff;
      shine(e.x, e.y, r * 3.6, col, alpha);
      p.circle(e.x, e.y, r * (1 - alpha * 0.7)).stroke({
        width: 4 * alpha,
        color: col,
        alpha,
      });
      for (let i = 0; i < 16; i++) {
        const a = 2.4 * i,
          rho = r * (1 - alpha * alpha) * (1.1 + Math.sin(i * 7) * 0.7);
        put(
          Texture.WHITE,
          e.x + Math.cos(a) * rho,
          e.y + Math.sin(a) * rho + 25 * e.age,
          9 * alpha,
          3,
          col,
          alpha,
          a,
        );
      }
    }
    if (g.status === "exploding")
      explode.ship(s.x, s.y, (g.explosionTicks + fraction) / EXPLOSION_TICKS);
    for (let i = count; i < pool.length; i++) pool[i].visible = false;
    app.stage.addChild(graphics);
    app.render();
  };
}
