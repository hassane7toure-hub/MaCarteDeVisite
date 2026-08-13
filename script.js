document.addEventListener('DOMContentLoaded', () => {
  'use strict';

  const RM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;

  /* ==========================================================
     1. CHAMP DE PARTICULES — Canvas 2D
     ========================================================== */
  const canvas = document.getElementById('particles');
  const ctx = canvas.getContext('2d');
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const LINK_DIST = 90;

  let W = 0;
  let H = 0;
  let parts = [];
  let pRaf = 0;
  let pRunning = false;

  function sizeCanvas() {
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  function newPart(init) {
    return {
      x: Math.random() * W,
      y: init ? Math.random() * H : H + 8,
      r: Math.random() * 1.5 + 0.7,
      vx: (Math.random() - 0.5) * 0.12,
      vy: -(Math.random() * 0.22 + 0.07),
      gold: Math.random() < 0.55,
      tw: Math.random() * Math.PI * 2,
      tws: Math.random() * 0.025 + 0.006
    };
  }

  function buildParts() {
    const count = Math.min(90, Math.max(40, Math.floor(W / 16)));
    parts = [];
    for (let i = 0; i < count; i++) parts.push(newPart(true));
  }

  function drawParts() {
    ctx.clearRect(0, 0, W, H);

    for (const p of parts) {
      const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(p.tw));
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.gold
        ? 'rgba(196, 163, 90, ' + a.toFixed(3) + ')'
        : 'rgba(236, 234, 228, ' + (a * 0.8).toFixed(3) + ')';
      ctx.fill();
    }

    ctx.lineWidth = 0.6;
    for (let i = 0; i < parts.length; i++) {
      for (let j = i + 1; j < parts.length; j++) {
        const dx = parts[i].x - parts[j].x;
        const dy = parts[i].y - parts[j].y;
        const d2 = dx * dx + dy * dy;
        if (d2 < LINK_DIST * LINK_DIST) {
          const d = Math.sqrt(d2);
          const a = (1 - d / LINK_DIST) * 0.14;
          ctx.strokeStyle = 'rgba(196, 163, 90, ' + a.toFixed(3) + ')';
          ctx.beginPath();
          ctx.moveTo(parts[i].x, parts[i].y);
          ctx.lineTo(parts[j].x, parts[j].y);
          ctx.stroke();
        }
      }
    }
  }

  function stepParts() {
    for (const p of parts) {
      p.x += p.vx;
      p.y += p.vy;
      p.tw += p.tws;
      if (p.y < -10) {
        p.y = H + 8;
        p.x = Math.random() * W;
      }
      if (p.x < -10) p.x = W + 8;
      else if (p.x > W + 10) p.x = -8;
    }
  }

  function pLoop() {
    stepParts();
    drawParts();
    pRaf = requestAnimationFrame(pLoop);
  }

  function startParticles() {
    if (pRunning || RM) return;
    pRunning = true;
    pRaf = requestAnimationFrame(pLoop);
  }

  function stopParticles() {
    pRunning = false;
    cancelAnimationFrame(pRaf);
  }

  sizeCanvas();
  buildParts();

  if (RM) {
    drawParts();
  } else {
    startParticles();
  }

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      sizeCanvas();
      buildParts();
      if (RM) drawParts();
    }, 150);
  });

  /* ==========================================================
     2. MOTEUR D'INCLINAISON + REFLET + SPOTLIGHT — boucle rAF unique
     ========================================================== */
  const hero = document.getElementById('hero');
  const tilt = document.getElementById('cardTilt');
  const card = document.getElementById('card');

  const LERP_ROT = 0.085;
  const LERP_GLARE = 0.12;
  const LERP_SPOT = 0.12;
  const MAX_TILT = 13;
  const IDLE_DELAY = 2600;

  let rx = 0, ry = 0, trx = 0, try_ = 0;
  let gx = 50, gy = 40, tgx = 50, tgy = 40;
  let glare = 0, tglare = 0;
  let mx = window.innerWidth / 2, my = window.innerHeight * 0.35;
  let smx = mx, smy = my;

  let mode = RM ? 'off' : 'opening';
  let openStart = performance.now();
  let lastMove = 0;
  let mRaf = 0;
  let mRunning = false;

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function onHeroMove(e) {
    const r = hero.getBoundingClientRect();
    const nx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
    const ny = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1);
    try_ = nx * MAX_TILT;
    trx = -ny * MAX_TILT;
    tgx = (nx + 1) * 50;
    tgy = (ny + 1) * 50;
    tglare = 0.85;
    mode = 'pointer';
    lastMove = performance.now();
  }

  function onHeroLeave() {
    trx = 0;
    try_ = 0;
    tglare = 0;
    lastMove = performance.now();
  }

  function onOrient(e) {
    if (e.beta === null || e.gamma === null) return;
    const beta = clamp(e.beta, 0, 90);
    const gamma = clamp(e.gamma, -45, 45);
    try_ = (gamma / 45) * MAX_TILT * 0.8;
    trx = -((beta - 45) / 45) * MAX_TILT * 0.8;
    tglare = 0.5;
    mode = 'pointer';
    lastMove = performance.now();
  }

  function mLoop(now) {
    if (mode === 'opening') {
      const p = Math.min((now - openStart) / 1500, 1);
      tgx = -15 + p * 130;
      tgy = 30;
      tglare = Math.sin(p * Math.PI) * 0.9;
      trx = 0;
      try_ = 0;
      if (p >= 1) {
        mode = 'idle';
        lastMove = now;
        tglare = 0;
      }
    } else if (mode === 'pointer' && now - lastMove > IDLE_DELAY) {
      mode = 'idle';
    }

    if (mode === 'idle') {
      const t = now / 1000;
      trx = Math.sin(t * 0.9) * 3;
      try_ = Math.cos(t * 0.7) * 3;
      tglare = 0.25;
      tgx = 50 + Math.sin(t * 0.5) * 18;
      tgy = 45 + Math.cos(t * 0.4) * 14;
    }

    rx += (trx - rx) * LERP_ROT;
    ry += (try_ - ry) * LERP_ROT;
    gx += (tgx - gx) * LERP_GLARE;
    gy += (tgy - gy) * LERP_GLARE;
    glare += (tglare - glare) * LERP_GLARE;
    smx += (mx - smx) * LERP_SPOT;
    smy += (my - smy) * LERP_SPOT;

    tilt.style.setProperty('--rx', rx.toFixed(3) + 'deg');
    tilt.style.setProperty('--ry', ry.toFixed(3) + 'deg');
    card.style.setProperty('--gx', gx.toFixed(2) + '%');
    card.style.setProperty('--gy', gy.toFixed(2) + '%');
    card.style.setProperty('--glare', clamp(glare, 0, 1).toFixed(3));
    root.style.setProperty('--mx', smx.toFixed(1) + 'px');
    root.style.setProperty('--my', smy.toFixed(1) + 'px');

    mRaf = requestAnimationFrame(mLoop);
  }

  function startEngine() {
    if (mRunning || RM) return;
    mRunning = true;
    mRaf = requestAnimationFrame(mLoop);
  }

  function stopEngine() {
    mRunning = false;
    cancelAnimationFrame(mRaf);
  }

  if (!RM) {
    hero.addEventListener('pointermove', onHeroMove);
    hero.addEventListener('pointerleave', onHeroLeave);
    window.addEventListener('pointermove', (e) => {
      mx = e.clientX;
      my = e.clientY;
    }, { passive: true });
    startEngine();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopParticles();
      stopEngine();
    } else {
      startParticles();
      startEngine();
    }
  });

  /* ==========================================================
     3. RETOURNEMENT DE LA CARTE
     ========================================================== */
  function flip() {
    const flipped = card.classList.toggle('is-flipped');
    card.setAttribute('aria-pressed', String(flipped));
    glare = 1;
  }

  card.addEventListener('click', flip);

  card.addEventListener('keydown', (e) => {
    if (e.target !== card) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      flip();
    }
  });

  card.querySelectorAll('.card-back a').forEach((a) => {
    a.addEventListener('click', (e) => e.stopPropagation());
  });

  /* ==========================================================
     4. INCLINAISON MOBILE — deviceorientation (+ permission iOS)
     ========================================================== */
  const DOE = window.DeviceOrientationEvent;
  if (!RM && DOE && 'ontouchstart' in window) {
    if (typeof DOE.requestPermission === 'function') {
      window.addEventListener('touchend', () => {
        DOE.requestPermission()
          .then((state) => {
            if (state === 'granted') window.addEventListener('deviceorientation', onOrient);
          })
          .catch(() => {});
      }, { once: true });
    } else {
      window.addEventListener('deviceorientation', onOrient);
    }
  }

  /* ==========================================================
     5. APPARITION AU DÉFILEMENT — IntersectionObserver
     ========================================================== */
  const reveals = document.querySelectorAll('.reveal');

  if (RM || !('IntersectionObserver' in window)) {
    reveals.forEach((el) => el.classList.add('revealed', 'settled'));
  } else {
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        el.classList.add('revealed');
        el.addEventListener('transitionend', () => el.classList.add('settled'), { once: true });
        io.unobserve(el);
      }
    }, { threshold: 0.15 });
    reveals.forEach((el) => io.observe(el));
  }

  /* ==========================================================
     6. HALO SUIVI PAR LE CURSEUR — cartes compétences / projets
     ========================================================== */
  document.querySelectorAll('.group, .project').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--px', (((e.clientX - r.left) / r.width) * 100).toFixed(2) + '%');
      el.style.setProperty('--py', (((e.clientY - r.top) / r.height) * 100).toFixed(2) + '%');
    });
  });

  /* ==========================================================
     7. COPIE DE L'ADRESSE E-MAIL
     ========================================================== */
  const EMAIL = 'hassane7toure@gmail.com';
  const copyBtn = document.getElementById('copyEmail');
  const copyStatus = document.getElementById('copyStatus');
  let copyTimer = 0;

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (_) {
      ok = false;
    }
    ta.remove();
    return ok;
  }

  copyBtn.addEventListener('click', async () => {
    let ok = false;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(EMAIL);
        ok = true;
      } catch (_) {
        ok = fallbackCopy(EMAIL);
      }
    } else {
      ok = fallbackCopy(EMAIL);
    }

    copyBtn.textContent = ok ? 'Copied' : 'Copy';
    copyBtn.classList.toggle('copied', ok);
    copyStatus.textContent = ok
      ? 'Adresse e-mail copiée dans le presse-papiers.'
      : 'La copie a échoué — sélectionnez l\u2019adresse manuellement.';

    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      copyBtn.textContent = 'Copy';
      copyBtn.classList.remove('copied');
      copyStatus.textContent = '';
    }, 2000);
  });

  /* Liens placeholder « À compléter » : pas de saut de page */
  document.querySelectorAll('a[href="#"]').forEach((a) => {
    a.addEventListener('click', (e) => e.preventDefault());
  });
});
