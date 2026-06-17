/* ============================================================
   Birthday Countdown · script.js
   100% OFFLINE · No network requests, no analytics, no external
   APIs, no Telegram, no webhooks. All state lives in localStorage.
   ============================================================ */

(() => {
  "use strict";

  // ----- Config -----
  const STORAGE_KEY = "birthday-countdown::settings::v1";
  const DEFAULTS = {
    name: "Alma",
    // Default placeholder target. Fully editable from Settings.
    targetISO: defaultTargetISO()
  };

  function defaultTargetISO() {
    // Dec 31, 2026 at 00:00 local time as a friendly placeholder.
    const d = new Date(2026, 11, 31, 0, 0, 0, 0);
    return d.toISOString();
  }

  // ----- DOM refs -----
  const $ = (sel) => document.querySelector(sel);
  const daysEl     = $("#days");
  const hoursEl    = $("#hours");
  const minutesEl  = $("#minutes");
  const secondsEl  = $("#seconds");
  const targetEl   = $("#targetDateDisplay");
  const countdownView   = $("#countdownView");
  const celebrationView = $("#celebrationView");
  const exitCelebrationBtn = $("#exitCelebration");
  const previewBtn  = $("#quickPreview");
  const openBtn     = $("#openSettings");
  const closeBtn    = $("#closeSettings");
  const backdrop    = $("#modalBackdrop");
  const nameInput   = $("#nameInput");
  const dateInput   = $("#dateInput");
  const timeInput   = $("#timeInput");
  const saveBtn     = $("#saveSettings");
  const resetBtn    = $("#resetSettings");
  const brandTitle  = document.querySelector(".brand-title");
  const musicBtn    = $("#musicToggle");
  const musicLabel  = $("#musicLabel");

  // ----- State -----
  let settings = loadSettings();
  let tickHandle = null;
  let inCelebration = false;
  let musicCtx = null;
  let musicNodes = null;

  // ----- Init -----
  applySettings();
  startTicking();
  spawnDecorations();

  // ----- Event wiring -----
  openBtn.addEventListener("click", openSettings);
  closeBtn.addEventListener("click", closeSettings);
  backdrop.addEventListener("click", (e) => { if (e.target === backdrop) closeSettings(); });
  saveBtn.addEventListener("click", saveFromForm);
  resetBtn.addEventListener("click", resetToDefaults);
  previewBtn.addEventListener("click", () => showCelebration(true));
  exitCelebrationBtn.addEventListener("click", hideCelebration);
  musicBtn.addEventListener("click", toggleMusic);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!backdrop.classList.contains("hidden")) closeSettings();
      else if (inCelebration) hideCelebration();
    }
  });

  // ============================================================
  // Settings
  // ============================================================
  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULTS };
      const parsed = JSON.parse(raw);
      return {
        name: typeof parsed.name === "string" && parsed.name.trim() ? parsed.name.trim() : DEFAULTS.name,
        targetISO: typeof parsed.targetISO === "string" ? parsed.targetISO : DEFAULTS.targetISO
      };
    } catch {
      return { ...DEFAULTS };
    }
  }

  function persistSettings() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch {}
  }

  function applySettings() {
    // Update brand title
    if (brandTitle) brandTitle.textContent = `${settings.name}'s Birthday`;
    document.title = `Birthday Countdown · For My Love ${settings.name} 🎀`;

    // Fill inputs
    const target = new Date(settings.targetISO);
    nameInput.value = settings.name;
    dateInput.value = toDateInputValue(target);
    timeInput.value = toTimeInputValue(target);

    targetEl.textContent = formatTargetDisplay(target);
  }

  function openSettings() {
    backdrop.classList.remove("hidden");
    setTimeout(() => nameInput.focus(), 30);
  }
  function closeSettings() {
    backdrop.classList.add("hidden");
  }

  function saveFromForm() {
    const name = (nameInput.value || "").trim() || DEFAULTS.name;
    const dateStr = dateInput.value;
    const timeStr = timeInput.value || "00:00";
    if (!dateStr) {
      flash(saveBtn, "Pick a date 💕");
      return;
    }
    const [y, m, d] = dateStr.split("-").map(Number);
    const [hh, mm] = timeStr.split(":").map(Number);
    const target = new Date(y, m - 1, d, hh || 0, mm || 0, 0, 0);
    settings = { name, targetISO: target.toISOString() };
    persistSettings();
    applySettings();
    closeSettings();
    // If we are in celebration but target moved into future, go back to countdown.
    if (inCelebration && remainingMs() > 0) hideCelebration();
  }

  function resetToDefaults() {
    settings = { ...DEFAULTS };
    persistSettings();
    applySettings();
  }

  function flash(btn, text) {
    const old = btn.textContent;
    btn.textContent = text;
    btn.disabled = true;
    setTimeout(() => { btn.textContent = old; btn.disabled = false; }, 1200);
  }

  function toDateInputValue(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }
  function toTimeInputValue(d) {
    const h = String(d.getHours()).padStart(2, "0");
    const m = String(d.getMinutes()).padStart(2, "0");
    return `${h}:${m}`;
  }
  function formatTargetDisplay(d) {
    try {
      return d.toLocaleString(undefined, {
        weekday: "long", year: "numeric", month: "long",
        day: "numeric", hour: "2-digit", minute: "2-digit"
      });
    } catch {
      return d.toString();
    }
  }

  // ============================================================
  // Countdown
  // ============================================================
  function remainingMs() {
    const target = new Date(settings.targetISO).getTime();
    return target - Date.now();
  }

  function startTicking() {
    tick(); // immediate
    if (tickHandle) clearInterval(tickHandle);
    tickHandle = setInterval(tick, 1000);
  }

  function tick() {
    const diff = remainingMs();
    if (diff <= 0) {
      daysEl.textContent = "000";
      hoursEl.textContent = "00";
      minutesEl.textContent = "00";
      secondsEl.textContent = "00";
      if (!inCelebration) showCelebration(false);
      return;
    }
    const totalSeconds = Math.floor(diff / 1000);
    const days    = Math.floor(totalSeconds / 86400);
    const hours   = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    daysEl.textContent    = String(days).padStart(3, "0");
    hoursEl.textContent   = String(hours).padStart(2, "0");
    minutesEl.textContent = String(minutes).padStart(2, "0");
    secondsEl.textContent = String(seconds).padStart(2, "0");
  }

  // ============================================================
  // Celebration view + confetti
  // ============================================================
  let confettiAnim = null;

  function showCelebration(isPreview) {
    inCelebration = true;
    countdownView.style.display = "none";
    celebrationView.classList.remove("hidden");
    celebrationView.setAttribute("aria-hidden", "false");
    startConfetti();
    // If preview, allow returning. The Exit button is always available.
    if (isPreview) {
      exitCelebrationBtn.textContent = "Back to countdown";
    } else {
      exitCelebrationBtn.textContent = "Celebrate more 💖";
    }
  }

  function hideCelebration() {
    inCelebration = false;
    celebrationView.classList.add("hidden");
    celebrationView.setAttribute("aria-hidden", "true");
    countdownView.style.display = "";
    stopConfetti();
  }

  function startConfetti() {
    const canvas = document.getElementById("confettiCanvas");
    const ctx = canvas.getContext("2d");
    const colors = ["#ff5fa2", "#ffb3d3", "#ffffff", "#f6c66b", "#ffd1e6", "#e34d8b"];
    const shapes = ["rect", "circle", "heart"];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      canvas.width  = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
    }
    resize();
    window.addEventListener("resize", resize);

    const particles = [];
    const PARTICLE_COUNT = 180;
    for (let i = 0; i < PARTICLE_COUNT; i++) particles.push(spawnParticle());

    function spawnParticle() {
      return {
        x: Math.random() * canvas.width,
        y: -Math.random() * canvas.height * 0.5,
        r: (4 + Math.random() * 8) * dpr,
        c: colors[(Math.random() * colors.length) | 0],
        s: shapes[(Math.random() * shapes.length) | 0],
        vx: (-1 + Math.random() * 2) * dpr,
        vy: (1.5 + Math.random() * 2.5) * dpr,
        rot: Math.random() * Math.PI * 2,
        vr: (-0.1 + Math.random() * 0.2)
      };
    }

    function drawHeart(x, y, size, color) {
      ctx.fillStyle = color;
      ctx.beginPath();
      const s = size;
      ctx.moveTo(x, y + s * 0.3);
      ctx.bezierCurveTo(x, y, x - s, y, x - s, y + s * 0.3);
      ctx.bezierCurveTo(x - s, y + s * 0.7, x, y + s, x, y + s * 1.1);
      ctx.bezierCurveTo(x, y + s, x + s, y + s * 0.7, x + s, y + s * 0.3);
      ctx.bezierCurveTo(x + s, y, x, y, x, y + s * 0.3);
      ctx.fill();
    }

    function frame() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        if (p.y > canvas.height + 20) {
          Object.assign(p, spawnParticle(), { y: -10 });
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        if (p.s === "rect") {
          ctx.fillStyle = p.c;
          ctx.fillRect(-p.r/2, -p.r/2, p.r, p.r * 0.5);
        } else if (p.s === "circle") {
          ctx.fillStyle = p.c;
          ctx.beginPath();
          ctx.arc(0, 0, p.r * 0.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          drawHeart(0, -p.r/2, p.r * 0.6, p.c);
        }
        ctx.restore();
      }
      confettiAnim = requestAnimationFrame(frame);
    }
    frame();
  }
  function stopConfetti() {
    if (confettiAnim) cancelAnimationFrame(confettiAnim);
    confettiAnim = null;
    const canvas = document.getElementById("confettiCanvas");
    if (canvas) {
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  // ============================================================
  // Background floating decorations
  // ============================================================
  function spawnDecorations() {
    const sparkles = $("#sparkles");
    const hearts   = $("#hearts");
    const stars    = $("#stars");
    const ribbons  = $("#ribbons");

    populate(sparkles, 36, () => {
      const el = document.createElement("div");
      el.className = "sparkle";
      style(el, randomFloatStyle(14));
      return el;
    });
    populate(hearts, 22, () => {
      const el = document.createElement("div");
      el.className = "heart";
      el.textContent = Math.random() < 0.5 ? "♥" : "♡";
      style(el, randomFloatStyle(18));
      el.style.fontSize = (18 + Math.random() * 22) + "px";
      return el;
    });
    populate(stars, 18, () => {
      const el = document.createElement("div");
      el.className = "star";
      el.textContent = "★";
      style(el, randomFloatStyle(22));
      el.style.fontSize = (12 + Math.random() * 16) + "px";
      return el;
    });
    populate(ribbons, 10, () => {
      const el = document.createElement("div");
      el.className = "ribbon";
      style(el, randomFloatStyle(26));
      return el;
    });

    // Floating Hello Kitty heads
    const kittyContainer = document.getElementById("kitties");
    populate(kittyContainer, 14, () => {
      const wrap = document.createElement("div");
      const sizeClass = Math.random() < 0.33 ? "tiny" : (Math.random() < 0.5 ? "" : "big");
      wrap.className = "kitty-float " + sizeClass;
      wrap.innerHTML = '<svg viewBox="0 0 120 110" width="100%" height="100%"><use href="#kitty"/></svg>';
      style(wrap, randomFloatStyle(32));
      return wrap;
    });
  }

  function populate(container, count, factory) {
    if (!container) return;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i++) frag.appendChild(factory());
    container.appendChild(frag);
  }

  function randomFloatStyle(baseDuration) {
    return {
      left: (Math.random() * 100) + "vw",
      top: (Math.random() * 100) + "vh",
      animationDelay: (-Math.random() * baseDuration) + "s, " + (-Math.random() * 4) + "s",
      animationDuration: (baseDuration + Math.random() * 8) + "s, " + (3 + Math.random() * 4) + "s"
    };
  }

  function style(el, obj) {
    for (const k in obj) el.style[k] = obj[k];
  }

  // ============================================================
  // Music (offline — generated with Web Audio API, no files)
  // ============================================================
  function toggleMusic() {
    const isOn = musicBtn.getAttribute("aria-pressed") === "true";
    if (isOn) stopMusic(); else startMusic();
  }

  function startMusic() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      musicCtx = new AC();
      const ctx = musicCtx;

      const master = ctx.createGain();
      master.gain.value = 0.07;
      master.connect(ctx.destination);

      // A soft, cute, gentle arpeggio loop in a major-7 vibe.
      // Notes (Hz): C5, E5, G5, B5, A5, G5, E5, D5
      const notes = [523.25, 659.25, 783.99, 987.77, 880.00, 783.99, 659.25, 587.33];
      const noteDur = 0.55;
      let step = 0;

      function playStep() {
        const f = notes[step % notes.length];
        const t0 = ctx.currentTime;

        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.value = f;

        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t0);
        g.gain.linearRampToValueAtTime(0.9, t0 + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + noteDur);

        osc.connect(g).connect(master);
        osc.start(t0);
        osc.stop(t0 + noteDur + 0.05);

        // Soft bell harmonic
        const harm = ctx.createOscillator();
        harm.type = "triangle";
        harm.frequency.value = f * 2;
        const hg = ctx.createGain();
        hg.gain.setValueAtTime(0, t0);
        hg.gain.linearRampToValueAtTime(0.18, t0 + 0.05);
        hg.gain.exponentialRampToValueAtTime(0.001, t0 + noteDur);
        harm.connect(hg).connect(master);
        harm.start(t0);
        harm.stop(t0 + noteDur + 0.05);

        step++;
      }

      // Schedule loop
      playStep();
      const loop = setInterval(playStep, noteDur * 1000);

      musicNodes = { master, loop };
      musicBtn.setAttribute("aria-pressed", "true");
      musicLabel.textContent = "Mute melody";
    } catch (err) {
      // Silent fail — fully offline & non-critical.
    }
  }

  function stopMusic() {
    try {
      if (musicNodes && musicNodes.loop) clearInterval(musicNodes.loop);
      if (musicCtx) {
        musicCtx.close();
      }
    } catch {}
    musicCtx = null;
    musicNodes = null;
    musicBtn.setAttribute("aria-pressed", "false");
    musicLabel.textContent = "Play soft melody";
  }
})();
