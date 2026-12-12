import { defaults } from "./bindings";
import { W, H } from "../terrain/grid";
import type { Control, Game } from "../core/game";
export class Input {
  keys = new Set<string>();
  x = 0;
  y = 0;
  hasPointer = false;
  pendingLeft = false;
  pendingRight = false;
  pendingStop = false;
  left = false;
  right = false;
  alternate = false;
  classic = false;
  padPause = false;
  padJump = false;
  pendingJump = false;
  padCycle = 0;
  padSwitch = false;
  constructor(
    canvas: HTMLCanvasElement,
    private pause: () => void,
    private thrust: (v: number) => void,
    private active: () => boolean,
    public bindings: typeof defaults,
    private cycle: (step: number) => void,
  ) {
    const aim = (e: MouseEvent) => {
      const bounds = canvas.getBoundingClientRect();
      this.x = ((e.clientX - bounds.left) * W) / bounds.width;
      this.y = ((e.clientY - bounds.top) * H) / bounds.height;
      this.hasPointer = true;
    };
    canvas.onpointermove = aim;
    canvas.onpointerleave = () => (this.hasPointer = false);
    canvas.addEventListener(
      "wheel",
      (e) => {
        if (!this.active() || e.ctrlKey || !e.deltaY) return;
        e.preventDefault();
        this.cycle(Math.sign(e.deltaY));
      },
      { passive: false },
    );
    canvas.oncontextmenu = (e) => e.preventDefault();
    canvas.onmousedown = (e) => {
      aim(e);
      if (e.button === 0) this.pendingLeft = this.left = true;
      if (e.button === 2) this.pendingRight = this.right = true;
    };
    window.addEventListener("mouseup", (e) => {
      if (e.button === 0) this.left = false;
      if (e.button === 2) this.right = false;
    });
    window.addEventListener("keydown", (e) => {
      if (e.code === "Escape" && !e.repeat) {
        this.pause();
        return;
      }
      if (!this.active() || e.metaKey || e.altKey) return;
      if (
        !Object.values(this.bindings).includes(e.code) &&
        !/^(Arrow(Up|Down|Left|Right)|Control(Left|Right)|Digit[0-9])$/.test(
          e.code,
        )
      )
        return;
      if (e.ctrlKey && !this.classic) return;
      e.preventDefault();
      this.keys.add(e.code);
      if (e.repeat) return;
      if (e.code === this.bindings.jump) this.pendingJump = true;
      if (e.code === this.bindings.cycle) this.cycle(1);
      if (e.code === this.bindings.stop) this.pendingStop = true;
      if (e.code.startsWith("Digit"))
        this.thrust(Number(e.code.slice(-1)) || 10);
      if (this.classic && e.code === this.bindings.toggle)
        this.alternate = !this.alternate;
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
  }
  reset() {
    this.consume();
    this.keys.clear();
    this.left = this.right = this.hasPointer = false;
  }
  consume() {
    this.pendingJump =
      this.pendingLeft =
      this.pendingRight =
      this.pendingStop =
        false;
  }
  read(g: Game): Control {
    const pad = navigator.getGamepads?.().find((p) => p?.connected);
    const button = (i: number) => !!pad?.buttons[i]?.pressed;
    const axis = (i: number) =>
      Math.abs(pad?.axes[i] ?? 0) > 0.2 ? pad!.axes[i] : 0;
    if (button(9) && !this.padPause) this.pause();
    this.padPause = button(9);
    const cycle = +button(5) - +button(4);
    if (this.active() && cycle && !this.padCycle) this.cycle(cycle);
    this.padCycle = cycle;
    if (this.active() && button(3) && !this.padJump) this.pendingJump = true;
    this.padJump = button(3);
    if (this.active() && this.classic && button(2) && !this.padSwitch)
      this.alternate = !this.alternate;
    this.padSwitch = button(2);
    const down = (...keys: string[]) => keys.some((k) => this.keys.has(k));
    let dx =
      +down(this.bindings.right, "ArrowRight") -
        +down(this.bindings.left, "ArrowLeft") || axis(0);
    let dy =
      +down(this.bindings.down, "ArrowDown") -
        +down(this.bindings.up, "ArrowUp") || axis(1);
    let aim = g.ship.aim;
    let fire = this.pendingLeft || this.left || button(7),
      special = this.pendingRight || this.right || button(6);
    if (this.classic) {
      const trigger =
        button(7) || down("ControlLeft", "ControlRight", this.bindings.trigger);
      dx = Math.sign(dx);
      dy = Math.sign(dy);
      const shooting = trigger && !!(dx || dy);
      if (shooting) aim = Math.atan2(dy, dx);
      if (trigger) dx = dy = 0;
      fire = shooting && !this.alternate;
      special = shooting && this.alternate;
    } else if (axis(2) || axis(3)) {
      this.hasPointer = false;
      aim = Math.atan2(axis(3), axis(2));
    } else if (this.hasPointer) {
      aim = Math.atan2(this.y - g.ship.y, this.x - g.ship.x);
    }
    return {
      dx,
      dy,
      aim,
      fire,
      special,
      jump: this.pendingJump,
      stop: this.pendingStop || down(this.bindings.stop) || button(0),
    };
  }
}
