(() => {
  const TOTAL_FRAMES = 60;
  const FRAME_DIR = "frames";
  const FULL_TEXT = "Texto de ejemplo";

  const canvas = document.getElementById("envelope-canvas");
  const ctx = canvas.getContext("2d", { alpha: false });

  const romanticBackdrop = document.getElementById("romantic-backdrop");
  const bgCanvas = document.getElementById("romantic-bg-canvas");
  const bgCtx = bgCanvas.getContext("2d");

  const preloader = document.getElementById("preloader");
  const preloaderBar = document.getElementById("preloader-bar");
  const scrollStage = document.getElementById("scroll-stage");

  const letterOverlay = document.getElementById("letter-overlay");
  const romanticTextEl = document.getElementById("romantic-text");

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  const images = new Array(TOTAL_FRAMES);
  let loadedCount = 0;
  let isReady = false;

  let targetProgress = 0;
  let currentProgress = 0;
  let lastDrawnFrame = -1;
  let lastCharCount = -1;
  let backdropOpacity = 0;

  let pointerX = 0.5;
  let pointerY = 0.5;

  // Soft glowing bokeh & rose-gold ember particles behind the letter sheet
  const PARTICLE_COUNT = 34;
  const particles = Array.from({ length: PARTICLE_COUNT }, (_, idx) => {
    const isBokeh = idx % 3 === 0;
    return {
      x: Math.random(),
      y: Math.random(),
      r: isBokeh ? 18 + Math.random() * 34 : 2.5 + Math.random() * 4.5,
      vy: -(0.00018 + Math.random() * 0.00045),
      vx: (Math.random() - 0.5) * 0.00018,
      phase: Math.random() * Math.PI * 2,
      alpha: isBokeh ? 0.08 + Math.random() * 0.14 : 0.35 + Math.random() * 0.45,
      hue: idx % 2 === 0 ? "255, 198, 212" : "255, 222, 185",
      isBokeh,
    };
  });

  function frameSrc(index) {
    return `${FRAME_DIR}/frame_${String(index).padStart(3, "0")}.webp`;
  }

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - clamp01(t), 3);
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(window.innerWidth * dpr);
    const h = Math.floor(window.innerHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      lastDrawnFrame = -1;
    }
    if (bgCanvas.width !== w || bgCanvas.height !== h) {
      bgCanvas.width = w;
      bgCanvas.height = h;
    }
  }

  function drawCover(img) {
    const cw = canvas.width;
    const ch = canvas.height;
    const iw = img.naturalWidth || 1080;
    const ih = img.naturalHeight || 608;

    const scale = Math.max(cw / iw, ch / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (cw - dw) * 0.5;
    const dy = (ch - dh) * 0.5;

    ctx.drawImage(img, dx, dy, dw, dh);
  }

  function drawFrame(index, force = false) {
    const img = images[index];
    if (!img || !img.complete || img.naturalWidth === 0) return;
    if (!force && index === lastDrawnFrame) return;

    drawCover(img);
    lastDrawnFrame = index;
  }

  function computeScrollProgress() {
    const stageTop = scrollStage.offsetTop;
    const maxScroll = Math.max(1, scrollStage.offsetHeight - window.innerHeight);
    const raw = (window.scrollY - stageTop) / maxScroll;
    return clamp01(raw);
  }

  function renderParticles(now) {
    if (backdropOpacity <= 0.01) return;
    const w = bgCanvas.width;
    const h = bgCanvas.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    bgCtx.clearRect(0, 0, w, h);

    const pxOffset = (pointerX - 0.5) * 26 * dpr;
    const pyOffset = (pointerY - 0.5) * 26 * dpr;

    for (const p of particles) {
      if (!prefersReducedMotion) {
        p.y += p.vy;
        p.x += p.vx + Math.sin(now * 0.0007 + p.phase) * 0.00012;
        if (p.y < -0.08) p.y = 1.08;
        if (p.x < -0.08) p.x = 1.08;
        if (p.x > 1.08) p.x = -0.08;
      }

      const depth = p.isBokeh ? 0.5 : 1.0;
      const cx = p.x * w + pxOffset * depth;
      const cy = p.y * h + pyOffset * depth;
      const radius = p.r * dpr;
      const pulse = 0.8 + 0.2 * Math.sin(now * 0.0018 + p.phase);
      const a = p.alpha * pulse;

      const grad = bgCtx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      grad.addColorStop(0, `rgba(${p.hue}, ${a})`);
      grad.addColorStop(0.55, `rgba(${p.hue}, ${a * 0.4})`);
      grad.addColorStop(1, `rgba(${p.hue}, 0)`);

      bgCtx.fillStyle = grad;
      bgCtx.beginPath();
      bgCtx.arc(cx, cy, radius, 0, Math.PI * 2);
      bgCtx.fill();
    }
  }

  function updateLetterAndText(progress) {
    // Envelope opens across 0.00 -> 0.56
    const envProgress = clamp01(progress / 0.56);
    const frameIndex = Math.min(
      TOTAL_FRAMES - 1,
      Math.max(0, Math.round(envProgress * (TOTAL_FRAMES - 1)))
    );
    drawFrame(frameIndex);

    // Romantic aurora + particles backdrop fades in behind the letter (0.44 -> 0.66)
    backdropOpacity = easeOutCubic((progress - 0.44) / 0.22);
    romanticBackdrop.style.opacity = backdropOpacity.toFixed(4);

    // Word-style dotted letter sheet appears across 0.48 -> 0.68
    const sheetT = easeOutCubic((progress - 0.48) / 0.20);
    letterOverlay.style.opacity = String(sheetT);
    const ty = (1 - sheetT) * 36;
    const sc = 0.92 + sheetT * 0.08;
    letterOverlay.style.transform = `translateY(${ty.toFixed(2)}px) scale(${sc.toFixed(4)})`;
    letterOverlay.setAttribute("aria-hidden", sheetT < 0.05 ? "true" : "false");

    // Romantic text ("Texto de ejemplo") reveals progressively across 0.68 -> 0.96
    const textT = clamp01((progress - 0.68) / 0.28);
    const charCount = Math.round(textT * FULL_TEXT.length);
    if (charCount !== lastCharCount) {
      romanticTextEl.textContent = FULL_TEXT.slice(0, charCount);
      lastCharCount = charCount;
    }
  }

  function renderLoop(now) {
    if (isReady) {
      const diff = targetProgress - currentProgress;
      if (Math.abs(diff) < 0.0006) {
        currentProgress = targetProgress;
      } else {
        currentProgress += diff * 0.18;
      }
      updateLetterAndText(currentProgress);
      renderParticles(now || 0);
    }

    requestAnimationFrame(renderLoop);
  }

  function onScroll() {
    targetProgress = computeScrollProgress();
  }

  function onResize() {
    resizeCanvas();
    if (lastDrawnFrame >= 0) {
      drawFrame(lastDrawnFrame, true);
    } else if (images[0] && images[0].complete) {
      drawFrame(0, true);
    }
    onScroll();
  }

  window.addEventListener(
    "pointermove",
    (e) => {
      pointerX = e.clientX / Math.max(1, window.innerWidth);
      pointerY = e.clientY / Math.max(1, window.innerHeight);
    },
    { passive: true }
  );

  function preloadFrames() {
    for (let i = 0; i < TOTAL_FRAMES; i++) {
      const img = new Image();
      img.decoding = "async";
      img.src = frameSrc(i);

      img.addEventListener("load", () => {
        loadedCount++;
        if (i === 0) {
          drawFrame(0, true);
        }
        const pct = Math.round((loadedCount / TOTAL_FRAMES) * 100);
        preloaderBar.style.width = `${pct}%`;

        if (loadedCount === TOTAL_FRAMES) {
          isReady = true;
          targetProgress = computeScrollProgress();
          currentProgress = targetProgress;
          preloader.classList.add("is-hidden");
        }
      });

      img.addEventListener("error", () => {
        loadedCount++;
        if (loadedCount === TOTAL_FRAMES) {
          isReady = true;
          preloader.classList.add("is-hidden");
        }
      });

      images[i] = img;
    }
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onResize, { passive: true });

  resizeCanvas();
  preloadFrames();
  requestAnimationFrame(renderLoop);
})();
