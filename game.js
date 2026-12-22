(() => {
  "use strict";

  const ROUND_LIMIT_MS = 3000;
  const SCORE_SUCCESS = 98;
  const PERFECT_LEVEL = 0.995;
  const STORAGE_KEY = "emerald-dragon-gauge-v1";
  const SOUND_KEY = "emerald-dragon-gauge-sound";

  const SPEEDS = {
    "760": { label: "LV.1", cycle: 760 },
    "620": { label: "LV.2", cycle: 620 },
    "500": { label: "LV.3", cycle: 500 },
    "380": { label: "LV.4", cycle: 380 },
    "267": { label: "LV.5", cycle: 267 },
    random: { label: "LV.R", cycle: null },
  };

  const SKINS = [
    {
      id: "emerald",
      number: "01",
      name: "Emerald Dragon",
      subtitle: "ORIGINAL",
      image: "assets/emerald-dragon.png?v=20261222-stage-score",
      mouth: { x: 527, y: 365 },
      eye: { x: 620, y: 307 },
      meter: {
        start: { x: 337, y: 1051 },
        end: { x: 724, y: 443 },
        startHalf: 10,
        endHalf: 76,
      },
    },
  ];

  const ASSETS = {
    warmFire: "assets/fire-warm-01.png",
    blueFire: "assets/fire-blue-05.png",
  };

  const EFFECT_SOUND_VOLUME = {
    warm: 0.28,
    blue: 0.32,
  };

  const canvas = document.querySelector("#gameCanvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const stage = document.querySelector("#stage");
  const actionButton = document.querySelector("#actionButton");
  const playHint = document.querySelector("#playHint");
  const countdown = document.querySelector("#countdown");
  const levelChip = document.querySelector("#levelChip");
  const currentScore = document.querySelector("#currentScore");
  const stageScore = document.querySelector("#stageScore");
  const scoreMessage = document.querySelector("#scoreMessage");
  const scoreCard = document.querySelector(".score-card");
  const perfectCount = document.querySelector("#perfectCount");
  const successRate = document.querySelector("#successRate");
  const bestCombo = document.querySelector("#bestCombo");
  const speedSelect = document.querySelector("#speedSelect");
  const resetButton = document.querySelector("#resetButton");
  const soundButton = document.querySelector("#soundButton");
  const effectSounds = {
    warm: document.querySelector("#warmFireSound"),
    blue: document.querySelector("#blueFireSound"),
  };
  const skinButton = document.querySelector("#skinButton");
  const skinPanel = document.querySelector("#skinPanel");
  const closeSkin = document.querySelector("#closeSkin");
  const skinList = document.querySelector("#skinList");
  const howToButton = document.querySelector("#howToButton");
  const howToDialog = document.querySelector("#howToDialog");
  const closeHowTo = document.querySelector("#closeHowTo");
  const returnFromHowTo = document.querySelector("#returnFromHowTo");
  const statusEyebrow = document.querySelector("#statusEyebrow");
  const statusText = document.querySelector("#statusText");
  const liveStatus = document.querySelector("#liveStatus");

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const state = {
    phase: "loading",
    startedAt: 0,
    cycleMs: 760,
    level: 0,
    lastRenderedLevel: 0,
    stoppedLevel: 0,
    score: null,
    timedOut: false,
    frame: 0,
    effectFrame: 0,
    lastCountdown: 3,
    images: new Map(),
    selectedSkin: SKINS[0],
    effect: null,
    particles: [],
    stats: loadStats(),
    soundOn: loadSoundPreference(),
    audioContext: null,
    scheduledAudio: [],
    activeEffectSound: null,
    suppressNextPointerClick: false,
    effectSoundsUnlocked: false,
    unlockingSounds: false,
  };

  // As in Strike Battle V10, keep scenery and the empty gauge on a static
  // canvas so each animation frame only paints the moving gauge fill.
  const renderCache = {
    skinId: null,
    width: 0,
    height: 0,
    staticLayer: null,
    meterGeometry: null,
  };

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function loadStats() {
    const fallback = { plays: 0, successes: 0, perfects: 0, streak: 0, best: 0 };
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!parsed || typeof parsed !== "object") return fallback;
      return {
        plays: Number(parsed.plays) || 0,
        successes: Number(parsed.successes) || 0,
        perfects: Number(parsed.perfects) || 0,
        streak: Number(parsed.streak) || 0,
        best: Number(parsed.best) || 0,
      };
    } catch (_error) {
      return fallback;
    }
  }

  function saveStats() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.stats));
    } catch (_error) {
      // The game remains playable when storage is unavailable.
    }
  }

  function loadSoundPreference() {
    try {
      return localStorage.getItem(SOUND_KEY) !== "off";
    } catch (_error) {
      return true;
    }
  }

  function saveSoundPreference() {
    try {
      localStorage.setItem(SOUND_KEY, state.soundOn ? "on" : "off");
    } catch (_error) {
      // Ignore storage failures.
    }
  }

  function updateStatsUI() {
    perfectCount.textContent = String(state.stats.perfects);
    const rate = state.stats.plays
      ? Math.round((state.stats.successes / state.stats.plays) * 100)
      : 0;
    successRate.textContent = `${rate}%`;
    bestCombo.textContent = String(state.stats.best);
  }

  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = async () => {
        // Normally wait for the first frame to be drawable. A stalled decode()
        // must not leave the game in LOADING after rapid navigation.
        let timeoutId;
        try {
          if (image.decode) {
            await Promise.race([
              image.decode(),
              new Promise((done) => { timeoutId = setTimeout(done, 1500); }),
            ]);
          }
        } catch (_error) {
          // onload already succeeded; a decode rejection is not a load error.
        } finally {
          clearTimeout(timeoutId);
        }
        resolve(image);
      };
      image.onerror = () => reject(new Error(`画像を読み込めませんでした: ${url}`));
      image.src = url;
    });
  }

  async function preloadAssets() {
    const entries = [
      ...SKINS.map((skin) => [skin.image, skin.image]),
      ["warmFire", ASSETS.warmFire],
      ["blueFire", ASSETS.blueFire],
    ];

    const unique = [...new Map(entries.map(([key, url]) => [key, url])).entries()];
    const loaded = await Promise.all(unique.map(async ([key, url]) => [key, await loadImage(url)]));
    loaded.forEach(([key, image]) => state.images.set(key, image));
  }

  // A constant-speed triangular wave. The level reaches each end once and
  // immediately continues in the opposite direction without an idle frame.
  function gaugeAt(elapsedMs, cycleMs) {
    if (!Number.isFinite(elapsedMs) || !Number.isFinite(cycleMs) || cycleMs <= 0) return 0;
    const wrapped = ((elapsedMs % cycleMs) + cycleMs) % cycleMs;
    const phase = wrapped / cycleMs;
    return phase < 0.5 ? phase * 2 : (1 - phase) * 2;
  }

  function directionAt(elapsedMs, cycleMs) {
    const wrapped = ((elapsedMs % cycleMs) + cycleMs) % cycleMs;
    return wrapped < cycleMs * 0.5 ? 1 : -1;
  }

  function scoreForLevel(level) {
    if (level >= PERFECT_LEVEL) return 100;
    return clamp(Math.round(level * 100), 0, 99);
  }

  function resolveCycle() {
    const selected = SPEEDS[speedSelect.value] || SPEEDS["760"];
    if (selected.cycle) return selected.cycle;
    return 267 + Math.random() * 493;
  }

  function updateLevelChip() {
    levelChip.textContent = (SPEEDS[speedSelect.value] || SPEEDS["760"]).label;
  }

  function getEventTime(event) {
    let timestamp = Number(event && event.timeStamp);
    if (!Number.isFinite(timestamp) || timestamp <= 0) return performance.now();
    if (timestamp > performance.now() + 60_000 && Number.isFinite(performance.timeOrigin)) {
      timestamp -= performance.timeOrigin;
    }
    return clamp(timestamp, state.startedAt, performance.now() + 17);
  }

  function createMeterPath(meter) {
    const dx = meter.end.x - meter.start.x;
    const dy = meter.end.y - meter.start.y;
    const length = Math.hypot(dx, dy);
    const nx = -dy / length;
    const ny = dx / length;
    const path = new Path2D();
    path.moveTo(meter.start.x + nx * meter.startHalf, meter.start.y + ny * meter.startHalf);
    path.lineTo(meter.end.x + nx * meter.endHalf, meter.end.y + ny * meter.endHalf);
    path.lineTo(meter.end.x - nx * meter.endHalf, meter.end.y - ny * meter.endHalf);
    path.lineTo(meter.start.x - nx * meter.startHalf, meter.start.y - ny * meter.startHalf);
    path.closePath();
    return { path, dx, dy, nx, ny, length };
  }

  function meterPoint(meter, level) {
    return {
      x: meter.start.x + (meter.end.x - meter.start.x) * level,
      y: meter.start.y + (meter.end.y - meter.start.y) * level,
    };
  }

  function paintStaticGauge(target, meter, geometry, width, height) {
    const { path, nx, ny } = geometry;

    target.save();
    target.clip(path);

    const trackGradient = target.createLinearGradient(
      meter.start.x,
      meter.start.y,
      meter.end.x,
      meter.end.y,
    );
    trackGradient.addColorStop(0, "#071a32");
    trackGradient.addColorStop(0.45, "#0a2d52");
    trackGradient.addColorStop(1, "#0e416c");
    target.fillStyle = trackGradient;
    target.fillRect(0, 0, width, height);

    const sheen = target.createLinearGradient(
      meter.start.x + nx * 50,
      meter.start.y + ny * 50,
      meter.start.x - nx * 50,
      meter.start.y - ny * 50,
    );
    sheen.addColorStop(0, "rgba(109, 222, 255, .16)");
    sheen.addColorStop(0.42, "rgba(61, 146, 207, .03)");
    sheen.addColorStop(1, "rgba(0, 7, 19, .32)");
    target.fillStyle = sheen;
    target.fillRect(0, 0, width, height);
    target.restore();
  }

  function invalidateRenderCache() {
    renderCache.skinId = null;
    renderCache.staticLayer = null;
    renderCache.meterGeometry = null;
  }

  function rebuildRenderCache() {
    const skin = state.selectedSkin;
    const skinImage = state.images.get(skin.image);
    if (!skinImage) return null;

    const layer = document.createElement("canvas");
    layer.width = canvas.width;
    layer.height = canvas.height;
    const layerContext = layer.getContext("2d", { alpha: false });
    if (!layerContext) return null;

    const geometry = createMeterPath(skin.meter);
    layerContext.fillStyle = "#06162b";
    layerContext.fillRect(0, 0, layer.width, layer.height);
    layerContext.drawImage(skinImage, 0, 0, layer.width, layer.height);
    paintStaticGauge(layerContext, skin.meter, geometry, layer.width, layer.height);

    renderCache.skinId = skin.id;
    renderCache.width = canvas.width;
    renderCache.height = canvas.height;
    renderCache.staticLayer = layer;
    renderCache.meterGeometry = geometry;
    return renderCache;
  }

  function ensureRenderCache() {
    if (
      renderCache.staticLayer &&
      renderCache.skinId === state.selectedSkin.id &&
      renderCache.width === canvas.width &&
      renderCache.height === canvas.height
    ) {
      return renderCache;
    }
    return rebuildRenderCache();
  }

  function drawGauge(level, mode) {
    const meter = state.selectedSkin.meter;
    const cache = ensureRenderCache();
    const geometry = cache ? cache.meterGeometry : createMeterPath(meter);
    const { path } = geometry;

    if (level > 0) {
      ctx.save();
      ctx.clip(path);
      drawGaugeFill(meter, geometry, level, mode === "stopped" ? "orange" : "yellow");
      ctx.restore();
    }

    ctx.save();
    ctx.strokeStyle = mode === "stopped" ? "rgba(255, 166, 61, .92)" : "rgba(76, 219, 255, .58)";
    ctx.lineWidth = mode === "stopped" ? 4 : 3;
    ctx.shadowColor = mode === "stopped" ? "#ff6c23" : "#43d8ff";
    ctx.shadowBlur = mode === "stopped" ? 14 : 0;
    ctx.stroke(path);
    ctx.restore();
  }

  function drawGaugeFill(meter, geometry, level, color) {
    const { dx, dy, nx, ny, length } = geometry;
    const fillLength = length * level;
    const point = meterPoint(meter, level);
    const halfWidth = meter.startHalf + (meter.endHalf - meter.startHalf) * level;
    ctx.save();
    ctx.translate(meter.start.x, meter.start.y);
    ctx.rotate(Math.atan2(dy, dx));
    const gradient = ctx.createLinearGradient(0, -100, 0, 100);
    if (color === "orange") {
      gradient.addColorStop(0, "#ff7a20");
      gradient.addColorStop(0.5, "#ff9c29");
      gradient.addColorStop(1, "#f06a18");
      ctx.shadowColor = "#ff6a1f";
    } else {
      gradient.addColorStop(0, "#f4b51c");
      gradient.addColorStop(0.5, "#ffdd3f");
      gradient.addColorStop(1, "#eaa71b");
      ctx.shadowColor = "#ffd831";
    }
    ctx.fillStyle = gradient;
    // A large animated shadow was the main mobile frame-time spike. The
    // moving fill stays crisp; the stopped orange result keeps a small glow.
    ctx.shadowBlur = color === "orange" ? 18 : 0;
    ctx.fillRect(-20, -120, fillLength + 20, 240);
    ctx.restore();

    ctx.save();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = color === "orange" ? "rgba(255, 196, 83, .95)" : "rgba(255, 244, 145, .95)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(point.x + nx * halfWidth, point.y + ny * halfWidth);
    ctx.lineTo(point.x - nx * halfWidth, point.y - ny * halfWidth);
    ctx.stroke();
    ctx.restore();
  }

  function createParticles(kind, startedAt) {
    if (prefersReducedMotion.matches) return [];
    const mouth = state.selectedSkin.mouth;
    const count = kind === "blue" ? 125 : 100;
    const particles = [];
    for (let index = 0; index < count; index += 1) {
      const spread = (Math.random() - 0.5) * 1.05;
      const speed = (kind === "blue" ? 560 : 490) * (0.54 + Math.random() * 0.72);
      particles.push({
        born: startedAt + Math.random() * 180,
        life: 330 + Math.random() * 330,
        x: mouth.x - 10 + (Math.random() - 0.5) * 18,
        y: mouth.y + (Math.random() - 0.5) * 20,
        vx: -speed,
        vy: spread * speed * 0.24,
        size: 2.2 + Math.random() * (kind === "blue" ? 8 : 7),
        seed: Math.random(),
      });
    }
    return particles;
  }

  function triggerEffect(kind, now) {
    const duration = kind === "blue" ? 1000 : 920;
    state.effect = { kind, startedAt: now, duration };
    state.particles = createParticles(kind, now);
    playEffectSound(kind);
    if (!state.effectFrame) state.effectFrame = requestAnimationFrame(effectLoop);
  }

  function drawFire(now) {
    const effect = state.effect;
    if (!effect) return;
    const raw = (now - effect.startedAt) / effect.duration;
    if (raw < 0 || raw > 1) return;

    const mouth = state.selectedSkin.mouth;
    const kind = effect.kind;
    const image = state.images.get(kind === "blue" ? "blueFire" : "warmFire");
    const grow = 1 - Math.pow(1 - clamp(raw / 0.14, 0, 1), 3);
    const fade = raw < 0.58 ? 1 : 1 - (raw - 0.58) / 0.42;
    const width = kind === "blue" ? 730 : 680;
    const height = kind === "blue" ? 242 : 226;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = clamp(fade, 0, 1) * 0.95;
    ctx.translate(mouth.x + 4, mouth.y);
    ctx.scale(Math.max(0.025, grow), 0.94 + grow * 0.06);
    ctx.drawImage(image, -width, -height * 0.5, width, height);
    ctx.restore();

    drawParticles(now, kind);
  }

  function drawParticles(now, kind) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const particle of state.particles) {
      const age = now - particle.born;
      if (age < 0 || age > particle.life) continue;
      const seconds = age / 1000;
      const progress = age / particle.life;
      const x = particle.x + particle.vx * seconds;
      const y = particle.y + particle.vy * seconds;
      const alpha = (1 - progress) * 0.92;
      const radius = particle.size * (1 - progress * 0.68);
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius * 2.8);
      if (kind === "blue") {
        gradient.addColorStop(0, `rgba(238, 255, 255, ${alpha})`);
        gradient.addColorStop(0.26, `rgba(77, 229, 255, ${alpha * 0.9})`);
        gradient.addColorStop(1, "rgba(41, 94, 255, 0)");
      } else {
        gradient.addColorStop(0, `rgba(255, 255, 218, ${alpha})`);
        gradient.addColorStop(0.28, `rgba(255, 177, 48, ${alpha * 0.9})`);
        gradient.addColorStop(1, "rgba(255, 59, 11, 0)");
      }
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(x, y, radius * 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawEyeGlow(now) {
    if (!state.effect) return;
    const effect = state.effect;
    const raw = clamp((now - effect.startedAt) / effect.duration, 0, 1);
    const fade = raw < 0.62 ? 1 : 1 - (raw - 0.62) / 0.38;
    const eye = state.selectedSkin.eye;
    const blue = effect.kind === "blue";
    const radius = blue ? 54 : 40;
    const gradient = ctx.createRadialGradient(eye.x, eye.y, 1, eye.x, eye.y, radius);
    gradient.addColorStop(0, `rgba(255, 255, 255, ${fade})`);
    gradient.addColorStop(0.16, blue ? `rgba(95, 235, 255, ${fade})` : `rgba(255, 236, 106, ${fade})`);
    gradient.addColorStop(0.48, blue ? `rgba(28, 132, 255, ${fade * 0.6})` : `rgba(255, 116, 31, ${fade * 0.55})`);
    gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(eye.x, eye.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.ellipse(eye.x, eye.y, blue ? 12 : 10, blue ? 5 : 4, -0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawEffectFlash(now) {
    if (!state.effect) return;
    const elapsed = now - state.effect.startedAt;
    if (elapsed < 0 || elapsed > 360) return;
    const alpha = (1 - elapsed / 360) * (state.effect.kind === "blue" ? 0.32 : 0.22);
    const mouth = state.selectedSkin.mouth;
    const radius = 300 + elapsed * 1.8;
    const gradient = ctx.createRadialGradient(mouth.x, mouth.y, 0, mouth.x, mouth.y, radius);
    gradient.addColorStop(0, state.effect.kind === "blue" ? `rgba(88, 229, 255, ${alpha})` : `rgba(255, 187, 68, ${alpha})`);
    gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }

  function render(now = performance.now()) {
    const cache = ensureRenderCache();
    if (cache && cache.staticLayer) {
      ctx.drawImage(cache.staticLayer, 0, 0);
    } else {
      const skinImage = state.images.get(state.selectedSkin.image);
      ctx.fillStyle = "#06162b";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      if (skinImage) ctx.drawImage(skinImage, 0, 0, canvas.width, canvas.height);
    }

    drawEffectFlash(now);

    const gaugeMode = state.phase === "result" && !state.timedOut ? "stopped" : "moving";
    const level = state.phase === "result" ? state.stoppedLevel : state.level;
    state.lastRenderedLevel = level;
    if (localDebug) canvas.dataset.renderedLevel = level.toFixed(8);
    drawGauge(level, gaugeMode);

    drawFire(now);
    drawEyeGlow(now);
  }

  function effectLoop(now) {
    state.effectFrame = 0;
    render(now);
    if (state.effect && now - state.effect.startedAt <= state.effect.duration) {
      state.effectFrame = requestAnimationFrame(effectLoop);
    } else {
      state.effect = null;
      state.particles = [];
      render(now);
    }
  }

  function initAudio() {
    if (!state.soundOn) return null;
    if (!state.audioContext) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      state.audioContext = new AudioContextClass();
    }
    if (state.audioContext.state !== "running") state.audioContext.resume().catch(() => {});
    return state.audioContext;
  }

  function clearScheduledAudio() {
    for (const item of state.scheduledAudio) {
      try {
        item.gain.gain.cancelScheduledValues(state.audioContext.currentTime);
        item.gain.gain.setValueAtTime(0, state.audioContext.currentTime);
        item.oscillator.stop(state.audioContext.currentTime + 0.002);
      } catch (_error) {
        // Nodes may already be stopped.
      }
    }
    state.scheduledAudio = [];
  }

  function stopEffectSound() {
    for (const sound of Object.values(effectSounds)) {
      sound.pause();
      try {
        sound.currentTime = 0;
      } catch (_error) {
        // Metadata may not be ready yet; pausing is still sufficient.
      }
    }
    state.activeEffectSound = null;
  }

  function playEffectSound(kind) {
    if (!state.soundOn) return;
    const sound = effectSounds[kind];
    if (!sound) return;
    stopEffectSound();
    sound.volume = EFFECT_SOUND_VOLUME[kind] || 0.28;
    sound.muted = false;
    sound.currentTime = 0;
    state.activeEffectSound = sound;
    const playback = sound.play();
    if (playback && typeof playback.catch === "function") {
      playback.catch(() => {
        if (state.activeEffectSound === sound) state.activeEffectSound = null;
      });
    }
  }

  function schedulePeakTones() {
    const audio = initAudio();
    if (!audio || !state.soundOn) return;
    clearScheduledAudio();
    const performanceNow = performance.now();
    const elapsed = state.phase === "running"
      ? Math.max(0, performanceNow - state.startedAt)
      : 0;
    const audioNow = audio.currentTime;
    for (let peakMs = state.cycleMs * 0.5; peakMs < ROUND_LIMIT_MS; peakMs += state.cycleMs) {
      if (peakMs <= elapsed + 4) continue;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      const when = audioNow + (peakMs - elapsed) / 1000;
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(1550, when);
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.exponentialRampToValueAtTime(0.1, when + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.041);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(when);
      oscillator.stop(when + 0.045);
      state.scheduledAudio.push({ oscillator, gain });
    }
  }

  // iOS Safari starts audio only from click / touchend / keydown style gestures;
  // pointerdown does not count. START and STOP are handled on pointerdown, so Web Audio
  // and the <audio> elements could stay locked (silent), and a context in the
  // "interrupted" state was never resumed. Unlock on every gesture that does count,
  // and re-schedule the beeps if the context only started running after the round began.
  function unlockAudio() {
    if (!state.soundOn) return;
    const audio = initAudio();
    if (audio && audio.state !== "running") {
      try {
        const silent = audio.createBufferSource();
        silent.buffer = audio.createBuffer(1, 1, 22050);
        silent.connect(audio.destination);
        silent.start(0);
      } catch (_error) {
        // Ignore: resume() below is the part that matters.
      }
      audio.resume().then(() => {
        if (state.phase === "running") schedulePeakTones();
      }).catch(() => {});
    }

    if (!state.effectSoundsUnlocked && !state.unlockingSounds && !state.activeEffectSound) {
      state.unlockingSounds = true;
      const sounds = Object.values(effectSounds);
      Promise.all(sounds.map((sound) => {
        sound.muted = true;
        return Promise.resolve(sound.play()).then(() => {
          if (sound !== state.activeEffectSound) {
            sound.pause();
            try {
              sound.currentTime = 0;
            } catch (_error) {
              // Metadata may not be ready yet.
            }
          }
          sound.muted = false;
        });
      }))
        .then(() => { state.effectSoundsUnlocked = true; })
        .catch(() => { for (const sound of sounds) sound.muted = false; })
        .finally(() => { state.unlockingSounds = false; });
    }
  }

  function startRound() {
    if (state.phase === "loading" || state.phase === "error") return;
    stopEffectSound();
    cancelAnimationFrame(state.frame);
    cancelAnimationFrame(state.effectFrame);
    state.effectFrame = 0;
    state.effect = null;
    state.particles = [];
    state.cycleMs = resolveCycle();
    initAudio();
    state.startedAt = performance.now();
    state.level = 0;
    state.lastRenderedLevel = 0;
    if (localDebug) delete canvas.dataset.stopRequestedLevel;
    state.stoppedLevel = 0;
    state.score = null;
    state.timedOut = false;
    state.phase = "running";
    state.lastCountdown = 3;

    stage.dataset.phase = "running";
    howToButton.disabled = true;
    statusEyebrow.textContent = "TIMING CHALLENGE";
    statusText.textContent = "RUNNING";
    countdown.textContent = "3";
    currentScore.innerHTML = "--<small>%</small>";
    stageScore.textContent = "--%";
    scoreMessage.textContent = "STOP THE GAUGE";
    scoreCard.classList.remove("is-fire", "is-blue", "is-perfect");
    actionButton.textContent = "STOP";
    actionButton.classList.add("is-running");
    playHint.textContent = "上下端で止まらず、同じ速さで連続往復します。";
    speedSelect.disabled = true;
    liveStatus.textContent = "ゲーム開始。3秒以内にゲージを止めてください。";

    schedulePeakTones();
    state.frame = requestAnimationFrame(gameLoop);
  }

  function gameLoop(now) {
    if (state.phase !== "running") return;
    const elapsed = now - state.startedAt;
    if (elapsed >= ROUND_LIMIT_MS) {
      finishRound(state.startedAt + ROUND_LIMIT_MS, true);
      return;
    }

    state.level = gaugeAt(elapsed, state.cycleMs);
    const remaining = clamp(3 - Math.floor(elapsed / 1000), 1, 3);
    if (remaining !== state.lastCountdown) {
      state.lastCountdown = remaining;
      countdown.textContent = String(remaining);
    }
    render(now);
    state.frame = requestAnimationFrame(gameLoop);
  }

  function finishRound(timestamp, timedOut = false, frozenLevel = null) {
    if (state.phase !== "running") return;
    timedOut = timedOut || timestamp - state.startedAt >= ROUND_LIMIT_MS;
    cancelAnimationFrame(state.frame);
    state.frame = 0;
    clearScheduledAudio();

    const stopAt = clamp(timestamp, state.startedAt, state.startedAt + ROUND_LIMIT_MS);
    const elapsed = stopAt - state.startedAt;
    state.stoppedLevel = timedOut
      ? 0
      : Number.isFinite(frozenLevel)
        ? clamp(frozenLevel, 0, 1)
        : gaugeAt(elapsed, state.cycleMs);
    state.level = state.stoppedLevel;
    state.score = timedOut ? 0 : scoreForLevel(state.stoppedLevel);
    state.timedOut = timedOut;
    state.phase = "result";

    const success = !timedOut && state.score >= SCORE_SUCCESS;
    const exact = success && state.score === 100;
    state.stats.plays += 1;
    if (success) {
      state.stats.successes += 1;
      state.stats.streak += 1;
      state.stats.best = Math.max(state.stats.best, state.stats.streak);
      state.stats.perfects += 1;
    } else {
      state.stats.streak = 0;
    }
    saveStats();
    updateStatsUI();

    stage.dataset.phase = success ? "perfect" : "result";
    howToButton.disabled = false;
    countdown.textContent = timedOut ? "0" : String(clamp(3 - Math.floor(elapsed / 1000), 1, 3));
    currentScore.innerHTML = success ? "PERFECT" : `${state.score}<small>%</small>`;
    stageScore.textContent = success ? "PERFECT" : `${state.score}%`;
    actionButton.textContent = "RETRY";
    actionButton.classList.remove("is-running");
    speedSelect.disabled = false;

    if (timedOut) {
      statusEyebrow.textContent = "TIME UP";
      statusText.textContent = "MISS";
      scoreMessage.textContent = "TIME UP";
      playHint.textContent = "3秒以内にSTOPを押そう。";
      liveStatus.textContent = "タイムアップ。スコアは0パーセントです。";
    } else if (exact) {
      statusEyebrow.textContent = "RESULT";
      statusText.textContent = "PERFECT";
      scoreMessage.textContent = "";
      scoreCard.classList.add("is-blue", "is-perfect");
      playHint.textContent = "PERFECT！";
      liveStatus.textContent = "パーフェクトです。";
      triggerEffect("blue", performance.now());
    } else if (success) {
      statusEyebrow.textContent = "RESULT";
      statusText.textContent = "PERFECT";
      scoreMessage.textContent = "";
      scoreCard.classList.add("is-fire", "is-perfect");
      playHint.textContent = "PERFECT！";
      liveStatus.textContent = "パーフェクトです。";
      triggerEffect("warm", performance.now());
    } else {
      statusEyebrow.textContent = "RESULT";
      statusText.textContent = "TRY AGAIN";
      scoreMessage.textContent = "RESULT";
      playHint.textContent = `${state.score}%で停止。98%以上を狙おう。`;
      liveStatus.textContent = `${state.score}パーセントで停止しました。`;
    }

    render(performance.now());
  }

  function handlePrimaryAction(timestamp = performance.now()) {
    if (howToDialog.open) return;
    if (state.phase === "running") {
      const timedOut = timestamp - state.startedAt >= ROUND_LIMIT_MS;
      const visibleLevel = state.lastRenderedLevel;
      if (localDebug) canvas.dataset.stopRequestedLevel = visibleLevel.toFixed(8);
      finishRound(timestamp, timedOut, visibleLevel);
    } else {
      startRound();
    }
  }

  function updateSoundButton() {
    soundButton.setAttribute("aria-pressed", String(state.soundOn));
    soundButton.querySelector("strong").textContent = state.soundOn ? "ON" : "OFF";
    soundButton.setAttribute("aria-label", `サウンド${state.soundOn ? "オン" : "オフ"}`);
  }

  function toggleSound() {
    state.soundOn = !state.soundOn;
    saveSoundPreference();
    updateSoundButton();
    if (!state.soundOn) {
      clearScheduledAudio();
      stopEffectSound();
    }
    else {
      unlockAudio();
      if (state.phase === "running") schedulePeakTones();
    }
  }

  function buildSkinList() {
    skinList.replaceChildren();
    for (const skin of SKINS) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "skin-option";
      button.dataset.skinId = skin.id;
      button.setAttribute("aria-pressed", String(skin.id === state.selectedSkin.id));

      const image = document.createElement("img");
      image.src = skin.image;
      image.alt = "";
      const copy = document.createElement("span");
      const name = document.createElement("strong");
      name.textContent = skin.name;
      const subtitle = document.createElement("small");
      subtitle.textContent = skin.subtitle;
      copy.append(name, subtitle);
      const check = document.createElement("span");
      check.className = "check";
      check.setAttribute("aria-hidden", "true");
      check.textContent = skin.id === state.selectedSkin.id ? "✓" : "";
      button.append(image, copy, check);
      button.addEventListener("click", () => selectSkin(skin));
      skinList.append(button);
    }
  }

  function selectSkin(skin) {
    if (state.phase === "running") return;
    state.selectedSkin = skin;
    invalidateRenderCache();
    skinButton.querySelector("strong").textContent = skin.number;
    buildSkinList();
    closeSkinPanel();
    render();
    liveStatus.textContent = `${skin.name}スキンを選択しました。`;
  }

  function openSkinPanel() {
    skinPanel.classList.add("is-open");
    skinPanel.setAttribute("aria-hidden", "false");
    skinButton.setAttribute("aria-expanded", "true");
    const firstOption = skinPanel.querySelector("button");
    if (firstOption) firstOption.focus();
  }

  function closeSkinPanel(returnFocus = false) {
    skinPanel.classList.remove("is-open");
    skinPanel.setAttribute("aria-hidden", "true");
    skinButton.setAttribute("aria-expanded", "false");
    if (returnFocus) skinButton.focus();
  }

  function resetStats() {
    state.stats = { plays: 0, successes: 0, perfects: 0, streak: 0, best: 0 };
    saveStats();
    updateStatsUI();
    liveStatus.textContent = "プレイ記録をリセットしました。";
  }

  function openHowTo() {
    if (state.phase === "running" || state.phase === "loading" || state.phase === "error" || howToDialog.open) return;
    closeSkinPanel();
    // Native modal dialog makes the background inert and contains keyboard focus.
    // No animation loop, score or round timing is changed by opening this help.
    howToDialog.showModal();
  }

  howToButton.addEventListener("click", openHowTo);
  closeHowTo.addEventListener("click", () => howToDialog.close());
  returnFromHowTo.addEventListener("click", () => howToDialog.close());
  howToDialog.addEventListener("close", () => howToButton.focus({ preventScroll: true }));

  actionButton.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    state.suppressNextPointerClick = true;
    handlePrimaryAction(getEventTime(event));
  });

  actionButton.addEventListener("pointercancel", () => {
    state.suppressNextPointerClick = false;
  });

  actionButton.addEventListener("click", (event) => {
    if (event.detail > 0 && state.suppressNextPointerClick) {
      state.suppressNextPointerClick = false;
      return;
    }
    handlePrimaryAction(performance.now());
  });

  actionButton.addEventListener("keydown", (event) => {
    if (event.repeat && (event.code === "Space" || event.code === "Enter")) event.preventDefault();
  });

  document.addEventListener("keydown", (event) => {
    if (howToDialog.open) return;
    if (event.repeat || (event.code !== "Space" && event.code !== "Enter")) return;
    const target = event.target;
    if (target instanceof HTMLSelectElement || target instanceof HTMLButtonElement) return;
    event.preventDefault();
    handlePrimaryAction(getEventTime(event));
  });

  for (const type of ["pointerup", "touchend", "click", "keydown"]) {
    document.addEventListener(type, unlockAudio, { capture: true, passive: true });
  }

  soundButton.addEventListener("click", toggleSound);
  skinButton.addEventListener("click", () => {
    if (skinPanel.classList.contains("is-open")) closeSkinPanel();
    else openSkinPanel();
  });
  closeSkin.addEventListener("click", () => closeSkinPanel(true));
  document.addEventListener("pointerdown", (event) => {
    if (!skinPanel.classList.contains("is-open")) return;
    if (skinPanel.contains(event.target) || skinButton.contains(event.target)) return;
    closeSkinPanel();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && skinPanel.classList.contains("is-open")) closeSkinPanel(true);
  });

  resetButton.addEventListener("click", resetStats);
  speedSelect.addEventListener("change", updateLevelChip);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopEffectSound();
    if (document.hidden && state.phase === "running") {
      cancelAnimationFrame(state.frame);
      clearScheduledAudio();
      state.phase = "ready";
      state.level = 0;
      stage.dataset.phase = "ready";
      howToButton.disabled = false;
      actionButton.textContent = "START";
      actionButton.classList.remove("is-running");
      speedSelect.disabled = false;
      countdown.textContent = "3";
      statusEyebrow.textContent = "TIMING CHALLENGE";
      statusText.textContent = "READY";
      stageScore.textContent = "--%";
      playHint.textContent = "画面に戻りました。STARTで再開してください。";
      render();
    }
  });

  function showLoadError(error) {
    state.phase = "error";
    stage.dataset.phase = "error";
    actionButton.disabled = true;
    actionButton.textContent = "LOAD ERROR";
    statusEyebrow.textContent = "ASSET ERROR";
    statusText.textContent = "RELOAD";
    playHint.textContent = "画像を読み込めませんでした。ページを再読み込みしてください。";
    liveStatus.textContent = error.message;
  }

  async function init() {
    actionButton.disabled = true;
    actionButton.textContent = "LOADING";
    updateStatsUI();
    updateSoundButton();
    updateLevelChip();
    buildSkinList();
    for (const sound of Object.values(effectSounds)) {
      sound.addEventListener("ended", () => {
        if (state.activeEffectSound === sound) state.activeEffectSound = null;
      });
      sound.load();
    }

    try {
      await preloadAssets();
      rebuildRenderCache();
      state.phase = "ready";
      stage.dataset.phase = "ready";
      actionButton.disabled = false;
      howToButton.disabled = false;
      actionButton.textContent = "START";
      render();
      liveStatus.textContent = "ゲームの準備ができました。";

      const previewEffect = localDebug
        ? new URLSearchParams(location.search).get("effect")
        : null;
      if (previewEffect === "warm" || previewEffect === "blue") {
        const target = previewEffect === "blue" ? 1 : 0.985;
        state.phase = "running";
        state.cycleMs = 760;
        state.startedAt = performance.now() - (target * state.cycleMs) / 2;
        finishRound(performance.now(), false);
      }
    } catch (error) {
      showLoadError(error);
    }
  }

  const localDebug = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) &&
    new URLSearchParams(location.search).has("debug");
  if (localDebug) {
    window.__EMERALD_GAUGE_DEBUG__ = {
      gaugeAt,
      directionAt,
      scoreForLevel,
      snapshot: () => ({
        phase: state.phase,
        level: state.level,
        lastRenderedLevel: state.lastRenderedLevel,
        stoppedLevel: state.stoppedLevel,
        score: state.score,
        cycleMs: state.cycleMs,
      }),
      forceResult: (score) => {
        if (state.phase !== "running") startRound();
        const target = clamp(Number(score) / 100, 0, 1);
        state.startedAt = performance.now() - (target * state.cycleMs) / 2;
        finishRound(performance.now(), false);
      },
    };
  }

  init();
})();
