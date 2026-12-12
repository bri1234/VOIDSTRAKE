const text = {
  start: ["Spiel starten", "Start game"],
  continue: ["Fortsetzen", "Continue"],
  settings: ["Einstellungen", "Settings"],
  worlds: ["Welten", "Worlds"],
  high: ["Bestleistung", "High score"],
  campaign: ["Kampagne", "Campaign"],
  locked: ["Gesperrt", "Locked"],
  sector: ["Sektor", "Sector"],
  sectors: ["Sektoren", "Sectors"],
  back: ["Zurück", "Back"],
  home: ["Hauptmenü", "Main menu"],
  enter: ["Enter", "Enter"],
  assist: ["Flugassistenz", "Flight assist"],
  assistHint: ["Bremst beim Loslassen", "Brakes on release"],
  drag: ["Bremskraft", "Braking strength"],
  language: ["Sprache", "Language"],
  modern: ["Modern", "Modern"],
  classic: ["Klassisch", "Classic"],
  controls: ["Steuerung", "Controls"],
  flight: ["Flug", "Flight"],
  audio: ["Audio", "Audio"],
  volume: ["Lautstärke", "Volume"],
  music: ["Musik", "Music"],
  fx: ["Effekte", "Effects"],
  mute: ["Ton ausschalten", "Mute"],
  unmute: ["Ton einschalten", "Unmute"],
  fullscreen: ["Vollbild", "Full screen"],
  thrust: ["Schub", "Thrust"],
  difficulty: ["Schwierigkeit", "Difficulty"],
  easy: ["Leicht", "Easy"],
  normal: ["Normal", "Normal"],
  hard: ["Schwer", "Hard"],
  rule: ["Ausgang", "Exit rule"],
  shoot: [
    "Mit der Maus zielen. Links feuert Fusion, rechts die Spezialwaffe.",
    "Aim with the mouse. Left fires Fusion, right fires your special.",
  ],
  charge: ["Fusion-Energie", "Fusion energy"],
  chargeHelp: [
    "Fusion lädt sich nach jedem Feuerstoß wieder auf.",
    "Fusion recharges after each burst.",
  ],
  classicHelp: [
    " + Richtung feuert ohne Schub. ",
    " + direction fires without thrust. ",
  ],
  swap: [" wechselt die Waffe.", " switches weapons."],
  cycleHelp: ["Mausrad oder", "Mouse wheel or"],
  weaponHelp: [
    "wählt Flare, Sucher oder Tridex.",
    "cycles Flare, Seeker and Tridex.",
  ],
  jumpHelp: ["für den Hypersprung.", "for hyperspace."],
  clearAll: [
    "Zerstöre alle Gegner und Bodenstationen, um das Tor zu öffnen.",
    "Destroy all enemies and ground stations to open the gate.",
  ],
  goal: [
    "Erreiche das Tor rechts. Nutze Lücken im Fels oder erweitere sie mit Flare.",
    "Reach the gate on the right. Use gaps in the rock or widen them with Flare.",
  ],
  hint: [
    "Bodenstationen schießen bei freier Sicht. Zerstöre den Sockel oder die Station selbst.",
    "Ground stations fire on sight. Destroy the base or the station itself.",
  ],
  bindings: ["Tastenbelegung", "Key bindings"],
  remap: [
    "Taste auswählen und Buchstabe, Shift oder Leertaste drücken. Belegte Tasten tauschen ihre Funktion.",
    "Select an action and press a letter, Shift or Space. Assigned keys swap actions.",
  ],
  key: ["Taste …", "Press key …"],
  reset: ["Standardbelegung", "Restore defaults"],
  Space: ["Leertaste", "Space"],
  up: ["Auf", "Up"],
  left: ["Links", "Left"],
  down: ["Ab", "Down"],
  right: ["Rechts", "Right"],
  stop: ["Stopp", "Stop"],
  jump: ["Sprung", "Jump"],
  cycle: ["Spezial", "Special"],
  trigger: ["Feuer", "Fire"],
  toggle: ["Wechsel", "Switch"],
  pause: ["Pause", "Pause"],
  resume: ["Weiterspielen", "Resume"],
  lost: ["Schiff verloren", "Ship lost"],
  cleared: ["Sektor geschafft", "Sector clear"],
  won: ["Mission erfüllt", "Mission complete"],
  final: [
    "Alle sechs Welten durchquert. Die Festung ist gefallen.",
    "All six worlds crossed. The fortress has fallen.",
  ],
  next: ["Nächster Sektor", "Next sector"],
  retry: ["Sektor wiederholen", "Retry sector"],
  restart: ["Neues Spiel", "New game"],
  confirm: ["Spielstand ersetzen?", "Replace checkpoint?"],
  confirmText: [
    "Dein bisheriger Sektorfortschritt wird zurückgesetzt. Freigeschaltete Welten und Bestleistung bleiben erhalten.",
    "Your current checkpoint will be reset. Unlocked worlds and your high score will be kept.",
  ],
  points: ["Punkte", "Points"],
  exit: ["Ziel", "Exit"],
  closed: ["Zu", "Locked"],
  seeker: ["Sucher", "Seeker"],
  loading: ["Systemstart …", "Loading …"],
  field: ["Spielfeld", "Playfield"],
  failed: [
    "Laden fehlgeschlagen. Prüfe WebGL und lade die Seite neu.",
    "Loading failed. Check WebGL and reload the page.",
  ],
  select: ["Sektor wählen", "Select sector"],
  newRun: ["Ab hier starten", "Start here"],
  finalGoal: ["Verbleibende Bodenstationen", "Ground stations remaining"],
  remaining: ["Verbleibende Gegner", "Enemies remaining"],
} as const;
export type Key = keyof typeof text;
export let english = false;
export function t(key: Key) {
  return text[key][english ? 1 : 0];
}
export function language(en: boolean) {
  english = en;
  document.documentElement.lang = en ? "en" : "de";
  document
    .querySelectorAll<HTMLElement>("[data-t]")
    .forEach((node) => (node.textContent = t(node.dataset.t as Key)));
  document.querySelectorAll<HTMLElement>("[data-tip]").forEach((node) => {
    node.title = t(node.dataset.tip as Key);
    node.setAttribute("aria-label", node.title);
  });
}
export const themes = [
  ["frost", "Frostgrat", "Frost Ridge"],
  ["dune", "Rotwüste", "Red Dunes"],
  ["grove", "Smaragdtal", "Jade Valley"],
  ["prism", "Kristallkluft", "Prism Rift"],
  ["forge", "Lavameer", "Lava Sea"],
  ["nexus", "Nexus", "Nexus"],
];
export const worldName = (id: number) => themes[id][english ? 2 : 1];
