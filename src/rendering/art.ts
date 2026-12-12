import { Texture } from "pixi.js";
type Pen = CanvasRenderingContext2D;
export function paint(w: number, h: number, draw: (ctx: Pen) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d")!;
  c.translate(w / 2, h / 2);
  draw(c);
  return Texture.from(canvas);
}
function shape(
  c: Pen,
  path: string,
  fill: string | CanvasGradient,
  stroke = "#071126",
  width = 2,
) {
  const p = new Path2D(path);
  c.fillStyle = fill;
  c.fill(p);
  if (width) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke(p);
  }
}
function grad(c: Pen, start: number, end: number, ...colors: string[]) {
  const g = c.createLinearGradient(0, start, 0, end);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}
export function shipArt() {
  return paint(240, 150, (c) => {
    c.scale(2, 2);
    c.shadowColor = "#16eeff";
    c.shadowBlur = 15;
    shape(c, "M-27 4L-20 18Q0 24 20 18L27 4Z", "#4eeeff");
    c.shadowBlur = 0;
    shape(
      c,
      "M-43 4L-26 14L-11 17H11L26 14L43 4Z",
      grad(c, 3, 17, "#90bedf", "#0a1a39", "#324674"),
    );
    shape(
      c,
      "M-24 -6Q-20 -26 0 -26Q20 -26 24 -6Z",
      grad(c, -26, -6, "#ebffff", "#19ebff", "#1575bd", "#06316e"),
    );
    shape(c, "M-16 -13Q-12 -23 3 -22L-7 -18Z", "#efffff", "", 0);
    shape(
      c,
      "M-49 4L-35 -6L-19 -11Q0 -7 19 -11L35 -6L49 4Q0 19 -49 4Z",
      grad(c, -10, 11, "#ffffff", "#b0d7f0", "#5367a1", "#05152f"),
    );
    shape(c, "M-48 4Q0 2 48 4L40 10L0 14L-40 10Z", "#112944");
    for (const sign of [-1, 1]) {
      c.save();
      c.scale(sign, 1);
      shape(c, "M12 2L22 -8L34 -5L18 2Z", "#45618e", "", 0);
      shape(c, "M18 0L31 -6L38 -2L29 0Z", "#f8fbff", "", 0);
      c.restore();
    }
    c.shadowBlur = 10;
    for (let i = -3; i <= 3; i++) {
      c.fillStyle = "#82ffff";
      c.fillRect(12 * i - 3, 7 - Math.abs(i), 6, 3);
    }
    c.fillStyle = "white";
    c.fillRect(-6, 17, 12, 3);
  });
}
export function droneArt(hunter: boolean) {
  return paint(200, 160, (c) => {
    c.scale(2, 2);
    const color = hunter ? "#ff376b" : "#ff623e";
    const shell = grad(c, -30, 30, "#ffd9b6", color, "#801632", "#2c1334");
    for (const sign of [-1, 1]) {
      c.save();
      c.scale(sign, 1);
      shape(
        c,
        hunter
          ? "M6 -11L37 -30L28 -4L35 25L9 12Z"
          : "M8 -9L29 -19L34 -12L36 8L24 22L15 10Z",
        shell,
      );
      shape(c, "M19 -2L30 -10L28 5L21 11Z", "#1b1636");
      c.shadowColor = color;
      c.shadowBlur = 12;
      shape(c, "M22 -2L31 -8L24 4Z", "#ffe192", "", 0);
      c.restore();
    }
    shape(c, "M-23 0L-13 -17L0 -22L13 -17L23 0L12 16L0 21L-12 16Z", shell);
    shape(c, "M-18 0L-9 -10L9 -10L18 0L8 12H-8Z", "#180f27");
    c.shadowColor = color;
    c.shadowBlur = 20;
    shape(c, "M-13 0L0 -7L13 0L0 8Z", color, "", 0);
    shape(c, "M-8 0L0 -4L8 0L0 5Z", "#fff8c0", "", 0);
  });
}
export function ring() {
  return paint(202, 336, (c) => {
    c.shadowColor = "#41ffca";
    c.shadowBlur = 14;
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.ellipse(0, 0, 45 + i * 6, 110 + i * 8, 0, 0, Math.PI * 2);
      c.strokeStyle = ["#aafff0", "#35ffd7", "#1ffccb99", "#59ffe870"][i];
      c.lineWidth = i === 0 ? 4 : 2;
      if (i === 3) c.setLineDash([15, 10]);
      c.stroke();
    }
  });
}

export function mineArt() {
  return paint(200, 160, (c) => {
    c.scale(2, 2);
    const metal = grad(c, -24, 24, "#ffeaba", "#ef7732", "#501642");
    for (let i = 0; i < 8; i++) {
      c.rotate(Math.PI / 4);
      shape(c, "M-7 -16 L0 -35 L7 -16Z", metal);
    }
    shape(c, "M-21 -10L-10 -21H10L21 -10V10L10 21H-10L-21 10Z", metal);
    shape(c, "M-16 0L0 -16L16 0L0 16Z", "#31112a");
    c.shadowColor = "#ff6334";
    c.shadowBlur = 15;
    shape(c, "M-10 0L0 -10L10 0L0 10Z", "#ffba58", "", 0);
    shape(c, "M-5 0L0 -5L5 0L0 5Z", "#fff", "", 0);
  });
}
export function carrierArt() {
  return paint(200, 160, (c) => {
    c.scale(2, 2);
    const metal = grad(c, -30, 30, "#ffe6ef", "#ed74f2", "#632062", "#151939");
    for (const sign of [-1, 1]) {
      c.save();
      c.scale(sign, 1);
      shape(c, "M4 -16 L20 -23 L40 -11 L36 11 L17 19 L6 11Z", metal);
      shape(c, "M19 -12 L37 -8 L31 8 L16 12Z", "#281039");
      c.fillStyle = "#ff84dc";
      for (let i = 0; i < 3; i++) c.fillRect(19 + i * 5, -5, 3, 10);
      c.restore();
    }
    shape(c, "M-18 4L-11 -24L0 -32L11 -24L18 4L0 28Z", metal);
    shape(c, "M-12 -1L0 -18L12 -1L0 18Z", "#160622");
    c.shadowBlur = 15;
    c.shadowColor = "#f37aff";
    shape(c, "M-7 0L0 -12L7 0L0 12Z", "#ffe3ff", "", 0);
  });
}
export function turretArt() {
  return paint(200, 160, (c) => {
    c.scale(2, 2);
    const metal = grad(c, -30, 30, "#ffd7af", "#f74731", "#5a0e2d");
    shape(c, "M-27 -12L-14 -26H12L25 -13V13L12 26H-14L-27 12Z", metal);
    for (const a of [-0.32, 0, 0.32]) {
      c.save();
      c.rotate(a);
      shape(c, "M6 -5H36V5H6Z", "#77314b");
      c.fillStyle = "#ffe190";
      c.fillRect(31, -3, 6, 6);
      c.restore();
    }
    shape(c, "M-18 -9L-8 -17H9L18 -8V8L9 17H-8L-18 8Z", "#270f25");
    c.shadowColor = "#ff5438";
    c.shadowBlur = 12;
    shape(c, "M-9 0L0 -9L10 0L0 9Z", "#fff3ba", "", 0);
  });
}

export function stationArt() {
  return paint(260, 180, (c) => {
    c.scale(2, 2);
    const wall = grad(c, -10, 38, "#ef7852", "#72293c", "#211634");
    shape(
      c,
      "M-56 34L-47 10L-27 5L-20 -9H20L27 5L47 10L56 34Z",
      wall,
      "#0c1027",
      4,
    );
    shape(c, "M-50 30H50L56 36H-56Z", "#8898ad");
    for (const x of [-35, 35]) {
      c.fillStyle = "#ffcb74";
      c.fillRect(x - 8, 14, 16, 4);
      c.fillStyle = "#181629";
      c.fillRect(x - 9, 21, 18, 6);
    }
    shape(c, "M-19 31V11L-11 0H11L19 11V31Z", "#271c32");
    c.shadowBlur = 15;
    c.shadowColor = "#ff4411";
    c.fillStyle = "#ff8a43";
    for (let i = -1; i <= 1; i++) c.fillRect(i * 8 - 2, 14, 4, 12);
  });
}
export function stationHead() {
  return paint(220, 160, (c) => {
    c.scale(2, 2);
    const shell = grad(c, -20, 18, "#fff0aa", "#fb6431", "#5d1f37");
    shape(c, "M6 -7H39V7H6Z", shell);
    shape(c, "M31 -9H45V9H31Z", "#862635");
    shape(c, "M-19 -9L-8 -20H8L20 -8V9L8 18H-8L-19 9Z", shell);
    shape(c, "M-12 0L0 -12L12 0L0 12Z", "#180f29");
    c.shadowColor = "#ff6612";
    c.shadowBlur = 18;
    c.fillStyle = "#ffeb94";
    c.fillRect(-6, -4, 12, 8);
    c.fillRect(40, -6, 5, 12);
  });
}
