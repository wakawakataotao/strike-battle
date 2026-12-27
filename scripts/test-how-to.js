// Dependency-free regression tests. Browser checks additionally cover native
// dialog focus trapping, backdrop/inert behavior, and responsive layout.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

let now = 1000;
let focused = null;
let frameId = 0;
const frames = new Map();
const elements = new Map();
const paint = new Proxy({}, {
  get: (_, key) => key.startsWith('create') ? () => ({ addColorStop() {} }) : () => {},
  set: () => true,
});
class Element {
  constructor() {
    this.listeners = new Map();
    this.dataset = {};
    this.classes = new Set();
    this.classList = {
      add: (...names) => names.forEach((name) => this.classes.add(name)),
      remove: (...names) => names.forEach((name) => this.classes.delete(name)),
      contains: (name) => this.classes.has(name),
    };
    this.open = false;
    this.disabled = false;
    this.value = '1000';
    this.width = this.height = 1254;
  }
  addEventListener(type, handler) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(handler);
  }
  dispatch(type, event = {}) {
    for (const handler of this.listeners.get(type) || []) {
      handler({ target: this, preventDefault() {}, ...event });
    }
  }
  querySelector(selector) { return getElement(selector); }
  setAttribute(name, value) { this[name] = value; }
  focus() { focused = this; }
  showModal() { this.open = true; }
  close() { this.open = false; this.dispatch('close'); }
  getContext() { return paint; }
  pause() {}
  play() { return Promise.resolve(); }
  load() {}
  contains(target) { return this === target; }
}
function getElement(selector) {
  if (!elements.has(selector)) elements.set(selector, new Element());
  return elements.get(selector);
}
const document = new Element();
document.querySelector = getElement;
document.createElement = () => new Element();
const window = { matchMedia: () => ({ matches: false }) };
const context = {
  window, document, console, URLSearchParams,
  location: { hostname: 'localhost', search: '?debug' },
  localStorage: { getItem: () => null, setItem() {} },
  performance: { now: () => now, timeOrigin: 0 },
  requestAnimationFrame: (fn) => { frames.set(++frameId, fn); return frameId; },
  cancelAnimationFrame: (id) => frames.delete(id),
  HTMLButtonElement: Element,
  HTMLSelectElement: class {},
  Path2D: class { moveTo() {} lineTo() {} closePath() {} },
};
const source = fs.readFileSync(path.join(__dirname, '..', 'game.js'), 'utf8');
const entry = '  init();\n})();';
assert.ok(source.includes(entry), 'Test bootstrap must match game entry point');
vm.runInNewContext(source.replace(entry,
  '  window.testGame = { state, openHowTo, startRound, handlePrimaryAction, gameLoop, scoreForLevel, loadImage };\n})();'), context);
const { state, openHowTo, startRound, handlePrimaryAction, gameLoop, scoreForLevel, loadImage } = window.testGame;
const help = getElement('#howToButton');
const dialog = getElement('#howToDialog');
const action = getElement('#actionButton');
const canvas = getElement('#gameCanvas');
const stageScore = getElement('#stageScore');
state.soundOn = false;

for (const phase of ['loading', 'error', 'running']) {
  state.phase = phase;
  openHowTo();
  assert.equal(dialog.open, false, `Help cannot open during ${phase}`);
}
for (const phase of ['ready', 'result']) {
  state.phase = phase;
  help.dispatch('click');
  assert.equal(dialog.open, true);
  const plays = state.stats.plays;
  handlePrimaryAction();
  action.dispatch('pointerdown', { pointerType: 'touch', timeStamp: now });
  action.dispatch('click', { detail: 0 });
  for (const code of ['Space', 'Enter']) document.dispatch('keydown', { code });
  assert.equal(state.phase, phase, 'Modal must block every primary action');
  assert.equal(state.stats.plays, plays);
  getElement('#returnFromHowTo').dispatch('click');
  assert.equal(dialog.open, false);
  assert.equal(state.phase, phase, 'Closing help must not start a round');
  assert.equal(focused, help);
}
state.phase = 'ready';
help.dispatch('click');
getElement('#closeHowTo').dispatch('click');
assert.equal(dialog.open, false, 'X closes the help');
assert.equal(state.phase, 'ready');

let stopCases = 0;
for (const speed of ['1000', '533', '400', '267', 'random']) {
  getElement('#speedSelect').value = speed;
  for (const visibleLevel of [0, 0.27, 0.9749, 0.975, 0.984, 0.9949, 0.995, 1]) {
    now += 4000;
    startRound();
    if (speed !== 'random') assert.equal(state.cycleMs, Number(speed), 'Selected level keeps its cycle');
    assert.equal(stageScore.textContent, '--%', 'Stage score resets when a round starts');
    assert.equal(help.disabled, true);
    help.dispatch('click');
    assert.equal(dialog.open, false, 'Even a stale click during play is ignored');
    now += 250;
    state.lastRenderedLevel = visibleLevel;
    state.level = visibleLevel;
    handlePrimaryAction(now);
    assert.equal(state.stoppedLevel, visibleLevel, 'STOP must freeze the displayed frame');
    assert.equal(state.score, scoreForLevel(visibleLevel));
    assert.equal(stageScore.textContent, state.score >= 98 ? 'PERFECT' : `${state.score}%`);
    assert.equal(canvas.dataset.stopRequestedLevel, visibleLevel.toFixed(8));
    assert.equal(canvas.dataset.renderedLevel, visibleLevel.toFixed(8));
    assert.equal(help.disabled, false);
    assert.equal(state.frame, 0);
    if (visibleLevel >= 0.975) assert.equal(state.effect.kind, visibleLevel >= 0.995 ? 'blue' : 'warm');
    stopCases++;
  }
}
now += 4000;
startRound();
now += 3000;
gameLoop(now);
assert.equal(state.score, 0, 'Timeout remains MISS / 0%');
assert.equal(stageScore.textContent, '0%', 'Timeout shows 0% over the stage');
assert.equal(help.disabled, false, 'Help returns after timeout');
now += 4000;
startRound();
document.hidden = true;
document.dispatch('visibilitychange');
assert.equal(state.phase, 'ready');
assert.equal(stageScore.textContent, '--%', 'Interrupted round clears the stage score');
assert.equal(help.disabled, false, 'Help returns when interrupted round is reset');
// An image whose optional decode() never resolves must not hold the game in LOADING.
context.Image = class {
  set src(value) { this.url = value; queueMicrotask(() => this.onload()); }
  decode() { return new Promise(() => {}); }
};
context.setTimeout = (callback) => { queueMicrotask(callback); return 1; };
context.clearTimeout = () => {};
let loadedImage = null;
loadImage('/image-with-stalled-decode.png').then((image) => { loadedImage = image; });
setImmediate(() => {
  assert.equal(loadedImage.url, '/image-with-stalled-decode.png');
  console.log(`PASS: image load with stalled decode, modal guards, close/focus return, ${stopCases} STOP cases across all speeds, PERFECT effects, timeout and hidden-tab recovery.`);
});
