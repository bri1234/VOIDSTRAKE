import "./style.css";
import { bindings, editBindings, keyLabel } from "./input/bindings";
import { checkpoint, restore } from "./storage/checkpoint";
import { fusion, names, specials } from "./weapons/arsenal";
import { Game, STEP, type Level } from "./core/game";
import { scene } from "./rendering/world";
import { Input } from "./input/controls";
import { Sound } from "./audio/sound";
import { english, t, language, themes, worldName } from "./ui/strings";

const el = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const set = (selector: string, value: string | number) => {
  const node = el(selector);
  if (node.textContent !== String(value)) node.textContent = String(value);
};
const pad = (n: number) => String(n).padStart(2, "0");
const digits = (n: number) => String(n).padStart(6, "0");
function load(key: string) {
  try {
    // Keep progress and preferences from before the rename.
    return (
      localStorage.getItem("voidstrake." + key) ??
      localStorage.getItem("voidrun." + key)
    );
  } catch {
    return null;
  }
}
function save(key: string, v: string | number) {
  try {
    localStorage.setItem("voidstrake." + key, String(v));
  } catch {
    /* Ephemeral play remains possible. */
  }
}
const inputEl = (name: string) => el<HTMLInputElement>("#" + name);
const select = (name: string) => el<HTMLSelectElement>("#" + name);
const title = el("#title"),
  cover = el("#cover"),
  launch = el<HTMLButtonElement>("#launch");
const audio = new Sound();
const levelName = (level: Level) => (english ? level.en : level.name);
type Menu = "settings" | "pause" | "result" | "map" | "confirm";
language(load("language") === "en");
async function start() {
  const canvas = el<HTMLCanvasElement>("canvas");
  const [draw, levels] = await Promise.all([
    scene(canvas),
    fetch("./levels/campaign.json").then((r) => r.json() as Promise<Level[]>),
  ]);
  let { index, game } = restore(levels, load("checkpoint"));
  let saved = checkpoint(game),
    best = Number(load("best")),
    unlocked = Math.max(index, Number(load("unlocked")) || 0);
  let atHome = true,
    menu: Menu = "settings",
    selected = 0,
    world = 0,
    lag = 0,
    frame = performance.now();
  const active = () => !atHome && cover.hidden;
  const keys = bindings(load("bindings"));
  const input = new Input(
    canvas,
    pause,
    thrust,
    () => active() && game.status !== "exploding",
    keys,
    cycle,
  );
  const controls = ["mode", "difficulty", "rule"];
  const ranges = ["thrust", "drag", "music", "fx"];
  for (const name of controls) {
    const node = select(name);
    node.value = load(name) ?? (name === "difficulty" ? "normal" : node.value);
    if (node.selectedIndex < 0) node.selectedIndex = 0;
    node.onchange = options;
  }
  for (const [i, name] of ranges.entries()) {
    const node = inputEl(name);
    node.value = load(name) ?? String([10, 6, 36, 80][i]);
    node.oninput = options;
  }
  inputEl("assisted").checked = load("assisted") !== "0";
  inputEl("assisted").onchange = options;
  audio.enabled = load("sound") !== "0";
  function finished() {
    return game.status === "cleared" || game.status === "lost";
  }
  function cycle(delta: number) {
    const i = specials.indexOf(game.special);
    game.special = specials[(i + delta + specials.length) % specials.length];
    if (input.classic) input.alternate = true;
    updateSpecial();
  }
  function updateSpecial() {
    const name = game.special === "seeker" ? t("seeker") : names[game.special];
    set("#specialName", name);
    if (!input.classic)
      el("#right").innerHTML =
        '<svg style="transform:scaleX(-1)"><use href="#mouse"/></svg> ' + name;
  }
  function thrust(v: number) {
    inputEl("thrust").value = String(v);
    options();
  }
  const channels = ["music", "fx"] as const;
  const muted = {
    music: load("musicMute") === "1",
    fx: load("fxMute") === "1",
  };
  for (const name of channels) {
    el("#" + name + "Mute").onclick = () => {
      muted[name] = !muted[name];
      save(name + "Mute", +muted[name]);
      sound();
    };
  }
  function sound() {
    for (const name of channels) {
      const button = el("#" + name + "Mute");
      button.title = t(name) + " · " + t(muted[name] ? "unmute" : "mute");
      button.setAttribute("aria-label", button.title);
      button.setAttribute("aria-pressed", String(muted[name]));
      button.innerHTML =
        '<svg><use href="#' + (muted[name] ? "mute" : "volume") + '"/></svg>';
    }
    const label = t(audio.enabled ? "mute" : "unmute");
    for (const id of ["#titleSound", "#sound"]) {
      const b = el(id);
      b.title = label;
      b.setAttribute("aria-label", label);
      b.innerHTML =
        '<svg><use href="#' + (audio.enabled ? "volume" : "mute") + '"/></svg>';
    }
    set("#toggleSound", label);
    save("sound", +audio.enabled);
    audio.mix(
      muted.music ? 0 : +inputEl("music").value / 100,
      muted.fx ? 0 : +inputEl("fx").value / 100,
      game.level.world,
    );
  }
  function options() {
    for (const name of controls) save(name, select(name).value);
    for (const name of ranges) {
      const value = inputEl(name).value;
      save(name, value);
      inputEl(name).nextElementSibling!.textContent =
        value + (["music", "fx"].includes(name) ? "%" : "");
    }
    const assist = inputEl("assisted").checked;
    save("assisted", +assist);
    el("#assist").setAttribute("aria-checked", String(assist));
    inputEl("drag").disabled = !assist;
    game.drag = assist ? +inputEl("drag").value : 0;
    game.thrust = +inputEl("thrust").value;
    input.classic = select("mode").value === "classic";
    game.rampage = select("rule").value === "clear";
    const diff = select("difficulty").value;
    game.difficulty = diff === "easy" || diff === "hard" ? diff : "normal";
    sound();
    const cap = (code: string) => "<kbd>" + keyLabel(code) + "</kbd>";
    el("#movement").innerHTML =
      [keys.up, keys.left, keys.down, keys.right].map(cap).join("") +
      " " +
      t("thrust");
    el("#stopKey").innerHTML = cap(keys.stop) + " " + t("stop");
    el("#wheel").innerHTML = cap(keys.cycle) + " " + t("cycle");
    set("#scheme span", t(input.classic ? "classic" : "modern"));
    el("#left").innerHTML = input.classic
      ? cap(keys.trigger) + " " + t("trigger")
      : '<svg><use href="#mouse"/></svg> Fusion';
    if (input.classic)
      el("#right").innerHTML = cap(keys.toggle) + " " + t("toggle");
    updateSpecial();
    set(
      "#description",
      [
        input.classic
          ? keyLabel(keys.trigger) +
            t("classicHelp") +
            keyLabel(keys.toggle) +
            t("swap")
          : t("shoot"),
        t("chargeHelp"),
        t("cycleHelp"),
        keyLabel(keys.cycle),
        t("weaponHelp"),
        keyLabel(keys.jump),
        t("jumpHelp"),
        game.rampage
          ? t("clearAll")
          : game.level.finale
            ? t("finalGoal")
            : t("goal"),
      ].join(" "),
    );
  }
  function refreshTitle() {
    const progress = index > 0 || game.status === "playing";
    el("#fresh").hidden = !progress;
    set("#launch span", t(progress ? "continue" : "start"));
    set(
      "#progress",
      progress
        ? t("sector") + " " + pad(index + 1) + " · " + levelName(game.level)
        : t("campaign") + " · " + levels.length + " " + t("sectors"),
    );
    set("#record", digits(best));
    set("#routeIndex", pad(game.level.world + 1) + " / " + pad(themes.length));
    const container = el("#worlds");
    container.replaceChildren();
    themes.forEach(([image], i) => {
      const button = document.createElement("button");
      button.disabled = levels.findIndex((l) => l.world === i) > unlocked;
      if (i === game.level.world) button.className = "current";
      button.style.backgroundImage =
        'linear-gradient(180deg,#01081277,transparent 42%,#020617ed),url("./textures/' +
        image +
        '-preview.webp")';
      button.innerHTML =
        "<small>" +
        pad(i + 1) +
        "</small><strong>" +
        worldName(i) +
        "</strong>" +
        (button.disabled ? '<svg><use href="#lock"/></svg>' : "");
      button.title = button.disabled ? t("locked") : t("select");
      button.onclick = () => {
        world = i;
        open("map");
      };
      container.append(button);
    });
  }
  function sector() {
    set("#name", levelName(game.level));
    set(
      "#number",
      t("sector").toUpperCase() + " " + pad(index + 1) + " / " + levels.length,
    );
    document.title = atHome
      ? "Voidstrake"
      : "Voidstrake · " + levelName(game.level);
    el("#stage").style.backgroundImage =
      'url("./textures/' + themes[game.level.world][0] + '.png")';
    el("#exit").style.top = (game.level.exit - 179) / 10.8 + "%";
    el("#finalGoal").hidden = true;
    options();
    if (atHome) refreshTitle();
  }
  function translate(en: boolean) {
    language(en);
    select("lang").value = document.documentElement.lang;
    save("language", document.documentElement.lang);
    el("#de").setAttribute("aria-pressed", String(!en));
    el("#en").setAttribute("aria-pressed", String(en));
    el("#stage").setAttribute("aria-label", t("field"));
    canvas.setAttribute("aria-label", t("goal"));
    el("#charge").setAttribute("aria-label", t("charge"));
    editBindings(el("#bindings"), keys, () => {
      save("bindings", JSON.stringify(keys));
      options();
    });
    sector();
    if (!cover.hidden) dialogText();
  }
  function tab(name: string) {
    el("#tabs")
      .querySelectorAll<HTMLButtonElement>("button")
      .forEach((button) => {
        const current = button.dataset.tab === name;
        button.setAttribute("aria-selected", String(current));
        el("#" + button.dataset.tab).hidden = !current;
      });
  }
  function dialogText() {
    const result = menu === "result",
      won = game.status === "cleared",
      next = won && index < levels.length - 1;
    const map = menu === "map",
      confirm = menu === "confirm";
    const heading = result
      ? next
        ? t("cleared")
        : won
          ? t("won")
          : t("lost")
      : map
        ? worldName(world)
        : confirm
          ? t("confirm")
          : t(menu === "pause" ? "pause" : "settings");
    set("#heading", heading);
    set(
      "#overline",
      map
        ? t("select")
        : atHome
          ? "VOIDSTRAKE"
          : t("sector") + " " + pad(index + 1) + " / " + levels.length,
    );
    el("#preferences").hidden = result || map || confirm;
    el("#sectors").hidden = !map;
    set(
      "#info",
      result
        ? (won && !next ? t("final") + " " : "") +
            digits(game.score) +
            " " +
            t("points")
        : confirm
          ? t("confirmText")
          : "",
    );
    el("#info").hidden = !result && !confirm;
    el("#restart").hidden = !result || (won && !next);
    el("#home").hidden = atHome || confirm;
    set(
      "#resume",
      result
        ? t(next ? "next" : won ? "restart" : "retry")
        : confirm
          ? t(selected ? "newRun" : "restart")
          : t(atHome ? "back" : "resume"),
    );
    if (map) {
      const grid = el("#sectors");
      grid.replaceChildren();
      levels.forEach((level, i) => {
        if (level.world !== world) return;
        const button = document.createElement("button");
        button.disabled = i > unlocked;
        const label = document.createElement("small");
        label.textContent = pad(i + 1);
        button.append(label, levelName(level));
        button.onclick = () => choose(i);
        grid.append(button);
      });
    }
    if (confirm) {
      el("#restart").hidden = false;
      set("#restart", t("back"));
    } else set("#restart", t("restart"));
  }
  function open(next: Menu) {
    if (game.status === "exploding") return;
    input.reset();
    audio.thrust(false);
    menu = next;
    cover.hidden = false;
    title.inert = true;
    el("main").inert = true;
    tab("flight");
    dialogText();
    cover.scrollTop = 0;
    el(menu === "confirm" ? "#restart" : "#resume").focus({
      preventScroll: true,
    });
  }
  function dismiss() {
    title.inert = !atHome;
    el("main").inert = atHome;
    cover.hidden = true;
    input.reset();
    frame = performance.now();
    lag = 0;
    (document.activeElement as HTMLElement)?.blur();
  }
  function play() {
    atHome = false;
    document.body.classList.remove("atHome");
    sector();
    dismiss();
  }
  function home() {
    if (finished()) {
      const entry = restore(levels, saved);
      game = entry.game;
      index = entry.index;
      saved = checkpoint(game);
    }
    atHome = true;
    document.body.classList.add("atHome");
    dismiss();
    sector();
  }
  function pause() {
    if (!cover.hidden) {
      if (menu === "confirm" && finished()) open("result");
      else if (menu !== "result") dismiss();
    } else if (!atHome && !finished()) open("pause");
  }
  function begin(i: number) {
    index = i;
    game = new Game(levels[i]);
    saved = checkpoint(game);
    save("checkpoint", saved);
    input.alternate = false;
    play();
  }
  function choose(i: number) {
    selected = i;
    if (index > 0 || game.status === "playing" || game.status === "cleared")
      open("confirm");
    else begin(i);
  }
  el("#resume").onclick = () => {
    if (menu === "confirm") {
      begin(selected);
      return;
    }
    if (menu !== "result") {
      dismiss();
      return;
    }
    if (game.status === "lost") {
      game = restore(levels, saved).game;
      input.alternate = false;
      play();
    } else if (index === levels.length - 1) begin(0);
    else {
      const current = game;
      game = new Game(levels[++index]);
      game.score = current.score;
      game.ship.energy = Math.min(100, current.ship.energy + 25);
      game.special = current.special;
      saved = checkpoint(game);
      save("checkpoint", saved);
      input.alternate = false;
      play();
    }
  };
  el("#restart").onclick = () => {
    if (menu === "confirm") pause();
    else choose(0);
  };
  el("#home").onclick = home;
  el("#fresh").onclick = () => choose(0);
  launch.onclick = play;
  el("#pauseButton").onclick = pause;
  el("#configure").onclick =
    el("#options").onclick =
    el("#scheme").onclick =
      () => open("settings");
  el("#assist").onclick = () => {
    const a = inputEl("assisted");
    a.checked = !a.checked;
    options();
  };
  el("#de").onclick = () => translate(false);
  el("#en").onclick = () => translate(true);
  select("lang").onchange = () => translate(select("lang").value === "en");
  el("#tabs")
    .querySelectorAll<HTMLButtonElement>("button")
    .forEach((b) => (b.onclick = () => tab(b.dataset.tab!)));
  for (const id of ["#sound", "#titleSound", "#toggleSound"])
    el(id).onclick = () => {
      audio.enabled = !audio.enabled;
      audio.unlock();
      sound();
    };
  for (const id of ["#full", "#titleFull"]) {
    el(id).hidden = !document.fullscreenEnabled;
    el(id).onclick = async () => {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    };
  }
  window.addEventListener("blur", () => {
    input.reset();
    if (active() && game.status === "playing") open("pause");
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) void audio.context?.suspend();
    else audio.unlock();
  });
  window.addEventListener("pointerdown", () => audio.unlock());
  window.addEventListener("keydown", (e) => {
    audio.unlock();
    if (
      e.code === "Enter" &&
      atHome &&
      cover.hidden &&
      !e.repeat &&
      e.target === document.body
    )
      play();
  });
  const reticle = el("#reticle");
  function hud() {
    if (game.score > best) {
      best = game.score;
      save("best", best);
    }
    set("#points", digits(game.score));
    set("#best", digits(best));
    set("#energy", game.ship.energy);
    set("#ammo", game.ammo[game.special]);
    set(
      "#jumpTime",
      game.warp > 0 ? Math.ceil(game.warp) + " s" : keyLabel(keys.jump),
    );
    el(".warp").style.opacity = game.warp > 0 ? ".65" : "1";
    if (!game.ammo[game.special] && input.classic) input.alternate = false;
    el("#fill").style.width = game.ship.energy + "%";
    el("#fill").style.background = game.ship.energy <= 30 ? "#ff5747" : "";
    const charge = Math.floor((game.charge * 100) / fusion.capacity);
    const empty = game.charge < fusion.cost;
    el("#charge i").style.width = charge + "%";
    el("#charge").setAttribute("aria-valuenow", String(charge));
    el("#primary").classList.toggle("low", game.charge < 3 * fusion.cost);
    el("#primary").classList.toggle("empty", empty);
    reticle.classList.toggle("empty", empty);
    el("#primary").style.opacity =
      input.classic && input.alternate ? ".45" : "1";
    el("#secondary").style.opacity =
      input.classic && !input.alternate ? ".45" : "1";
    set("#exit", t(game.locked ? "closed" : "exit"));
    el("#finalGoal").hidden = !game.locked;
    if (game.locked) {
      const count = game.rampage
        ? game.drones.length
        : game.drones.filter((d) => d.kind === "station").length;
      set(
        "#finalGoal",
        t(game.rampage ? "remaining" : "finalGoal") + " · " + count,
      );
    }
    el("#exit").style.color = game.locked ? "#ff916d" : "";
    reticle.hidden = !game.ship.energy || !input.hasPointer || input.classic;
    if (!reticle.hidden) {
      reticle.style.left = input.x / 19.2 + "%";
      reticle.style.top = input.y / 10.8 + "%";
    }
  }
  function update(now: number) {
    const dt = Math.max(0, Math.min(0.1, (now - frame) / 1000));
    frame = now;
    const c = input.read(game);
    if (active()) {
      lag += dt;
      if (lag >= STEP) input.consume();
      while (lag >= STEP) {
        game.tick(c);
        lag -= STEP;
      }
      const effects = game.events.splice(0);
      audio.thrust(
        audio.enabled &&
          game.status === "playing" &&
          !c.stop &&
          !!(c.dx || c.dy),
      );
      for (const kind of new Set(effects.map((e) => e.kind))) audio.play(kind);
      hud();
      draw(game, dt, effects, !reticle.hidden, lag / STEP);
      if (finished()) {
        if (game.status === "cleared") {
          audio.play("clear");
          unlocked = Math.max(unlocked, Math.min(levels.length - 1, index + 1));
          save("unlocked", unlocked);
          saved =
            index === levels.length - 1
              ? ""
              : JSON.stringify({
                  id: levels[index + 1].id,
                  energy: Math.min(100, game.ship.energy + 25),
                  score: game.score,
                });
          save("checkpoint", saved);
        }
        open("result");
      }
    }
    requestAnimationFrame(update);
  }
  el("#loading").hidden = true;
  launch.disabled = false;
  dismiss();
  translate(english);
  requestAnimationFrame(update);
}
start().catch((e) => {
  console.error(e);
  set("#progress", t("failed"));
});
