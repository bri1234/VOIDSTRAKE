import { t } from "../ui/strings";
export const defaults = {
  up: "KeyW",
  left: "KeyA",
  down: "KeyS",
  right: "KeyD",
  stop: "KeyX",
  jump: "KeyH",
  cycle: "KeyQ",
  trigger: "ShiftLeft",
  toggle: "Space",
};
export type Action = keyof typeof defaults;
export const actions = Object.keys(defaults) as Action[];
export function keyLabel(code: string) {
  return code
    .replace(/^Key/, "")
    .replace("Space", t("Space"))
    .replace("ShiftLeft", "Shift")
    .replace("ShiftRight", "Shift R");
}
export function bindings(json: string | null) {
  try {
    const data = JSON.parse(json || "{}");
    const codes = actions.map((k) => data[k]);
    if (
      new Set(codes).size === actions.length &&
      codes.every((k) => typeof k === "string" && valid(k))
    )
      return data as typeof defaults;
  } catch {
    /* Ignore obsolete settings. */
  }
  return { ...defaults };
}
const valid = (code: string) =>
  /^(Key[A-Z]|Space|ShiftLeft|ShiftRight)$/.test(code);
export function editBindings(
  panel: HTMLElement,
  keys: typeof defaults,
  change: () => void,
) {
  panel.replaceChildren();
  const rows = actions.map((action) => {
    const button = document.createElement("button");
    button.title = t(action);
    button.onclick = () => {
      button.focus();
      button.textContent = t("key");
      button.onkeydown = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (valid(e.code)) {
          const other = actions.find((a) => keys[a] === e.code);
          if (other) keys[other] = keys[action];
          keys[action] = e.code;
          change();
        } else if (e.key !== "Escape") return;
        button.blur();
      };
    };
    button.onblur = () => {
      button.onkeydown = null;
      refresh();
    };
    panel.append(button);
    return button;
  });
  function refresh() {
    actions.forEach(
      (action, i) =>
        (rows[i].textContent = t(action) + " · " + keyLabel(keys[action])),
    );
  }
  refresh();
  const reset = document.createElement("button");
  reset.textContent = t("reset");
  reset.onclick = () => {
    Object.assign(keys, defaults);
    refresh();
    change();
  };
  panel.append(reset);
}
