(() => {
  const scrollStage = document.getElementById("scroll-stage");
  const spaceStage = document.getElementById("space-stage");
  const spaceViewport = document.getElementById("space-viewport");
  const spaceCanvas = document.getElementById("space-canvas");
  const ctx = spaceCanvas ? spaceCanvas.getContext("2d", { alpha: false }) : null;

  if (!scrollStage || !spaceStage || !spaceViewport || !spaceCanvas || !ctx) {
    return;
  }

  const launchBtn = document.getElementById("space-launch-btn");
  const flowersStage = document.getElementById("flowers-stage");
  const cardSaturn = document.getElementById("space-card-saturn");
  const cardPillars = document.getElementById("space-card-pillars");
  const cardBlackhole = document.getElementById("space-card-blackhole");

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp01((x - edge0) / (edge1 - edge0));
    return t * t * (3 - 2 * t);
  }

  // Load the 3 astrophotography scenes asynchronously
  const sceneImages = {
    saturn: new Image(),
    pillars: new Image(),
    blackhole: new Image(),
  };
  sceneImages.saturn.src = "assets/space/saturn_rings.jpg";
  sceneImages.pillars.src = "assets/space/pillars_creation.jpg";
  sceneImages.blackhole.src = "assets/space/black_hole.jpg";

  // Deterministic 3D starfield for razor-sharp constant-velocity forward glide
  const STAR_COUNT = 280;
  const stars = Array.from({ length: STAR_COUNT }, (_, i) => {
    const seed = (i + 1) * 9301 + 49297;
    const r1 = ((seed % 233280) / 233280) * 2 - 1;
    const r2 = (((seed * 7) % 233280) / 233280) * 2 - 1;
    const r3 = ((seed * 13) % 233280) / 233280;
    const isWarm = i % 7 === 0;
    const isBlue = i % 5 === 0;
    return {
      x: r1 * 1.6,
      y: r2 * 1.6,
      z: 0.05 + r3 * 0.95,
      size: 0.7 + (i % 4) * 0.35,
      color: isWarm ? "255, 224, 185" : isBlue ? "196, 220, 255" : "255, 255, 255",
    };
  });

  let targetProgress = 0;
  let currentProgress = 0;
  let lastRenderedProgress = -1;
  let autoplayRaf = null;

  function resizeSpaceCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(window.innerWidth * dpr);
    const h = Math.floor(window.innerHeight * dpr);
    if (spaceCanvas.width !== w || spaceCanvas.height !== h) {
      spaceCanvas.width = w;
      spaceCanvas.height = h;
      lastRenderedProgress = -1;
    }
  }

  function computeSpaceProgress() {
    const startY = spaceStage.offsetTop - window.innerHeight * 0.65;
    const totalDist = Math.max(1, spaceStage.offsetHeight - window.innerHeight * 0.35);
    return clamp01((window.scrollY - startY) / totalDist);
  }

  function updateLaunchButton(spaceProgress) {
    if (!launchBtn) return;
    const letterReadyY =
      scrollStage.offsetTop +
      (scrollStage.offsetHeight - window.innerHeight) * 0.88;
    const show = window.scrollY >= letterReadyY && spaceProgress < 0.03;
    launchBtn.classList.toggle("is-visible", show);
  }

  function setCardState(el, opacity, centerMode) {
    if (!el) return;
    el.style.opacity = opacity.toFixed(3);
    const offset = (1 - opacity) * 18;
    if (centerMode === "bottom") {
      el.style.transform = `translate(-50%, ${offset.toFixed(1)}px)`;
    } else if (window.innerWidth <= 720) {
      el.style.transform = `translate(-50%, ${offset.toFixed(1)}px)`;
    } else {
      el.style.transform = `translateY(calc(-50% + ${offset.toFixed(1)}px))`;
    }
  }

  function drawSceneLayer(img, alpha, scale, panXRatio, panYRatio) {
    if (alpha <= 0.005 || !img.complete || img.naturalWidth === 0) return;
    const cw = spaceCanvas.width;
    const ch = spaceCanvas.height;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;

    const baseScale = Math.max(cw / iw, ch / ih);
    const dw = iw * baseScale * scale;
    const dh = ih * baseScale * scale;
    const dx = (cw - dw) * 0.5 + panXRatio * cw;
    const dy = (ch - dh) * 0.5 + panYRatio * ch;

    ctx.save();
    ctx.globalAlpha = clamp01(alpha);
    ctx.globalCompositeOperation = "screen";
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();
  }

  function drawStarfield(p, camPanX, camPanY) {
    const cw = spaceCanvas.width;
    const ch = spaceCanvas.height;
    const cx = cw * 0.5;
    const cy = ch * 0.5;
    const fov = Math.min(cw, ch) * 0.85;
    const travel = p * 4.6;

    for (const s of stars) {
      let z = (s.z - travel) % 1;
      if (z <= 0.03) z += 1;

      const sx = ((s.x + camPanX + 1.6) % 3.2) - 1.6;
      const sy = ((s.y + camPanY + 1.6) % 3.2) - 1.6;

      const px = cx + (sx / z) * fov * 0.45;
      const py = cy + (sy / z) * fov * 0.45;
      if (px < -10 || px > cw + 10 || py < -10 || py > ch + 10) continue;

      const depthAlpha = clamp01((1 - z) * 1.4) * clamp01((z - 0.03) * 8);
      const radius = Math.max(0.6, s.size * (1 - z * 0.65) * (cw / 1280));

      ctx.fillStyle = `rgba(${s.color}, ${(depthAlpha * 0.92).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function renderSpace(p) {
    const viewportOpacity = smoothstep(0.0, 0.08, p);
    spaceViewport.style.opacity = viewportOpacity.toFixed(4);
    spaceViewport.setAttribute("aria-hidden", viewportOpacity < 0.25 ? "true" : "false");

    if (viewportOpacity <= 0.005) return;

    const cw = spaceCanvas.width;
    const ch = spaceCanvas.height;
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, cw, ch);

    // Continuous camera pan ratios:
    // 1) Pan sideways right (0.31 -> 0.44): scenes slide left
    const panSideT = smoothstep(0.31, 0.44, p);
    // 2) Pan downward (0.65 -> 0.78): scenes slide upward
    const panDownT = smoothstep(0.65, 0.78, p);

    drawStarfield(p, -panSideT * 1.4, -panDownT * 1.4);

    // Scene 1: Saturn's icy rings (glides forward, then pans off to the left)
    const saturnIn = smoothstep(0.07, 0.13, p);
    const saturnOut = 1 - smoothstep(0.39, 0.45, p);
    const saturnScale = 0.90 + clamp01((p - 0.07) / 0.34) * 0.26;
    drawSceneLayer(
      sceneImages.saturn,
      saturnIn * saturnOut,
      saturnScale,
      -panSideT * 1.15,
      0
    );

    // Scene 2: Pillars of Creation (slides in from the right, pushes forward, then pans upward)
    const pillarsIn = smoothstep(0.31, 0.39, p);
    const pillarsOut = 1 - smoothstep(0.73, 0.79, p);
    const pillarsScale = 0.92 + clamp01((p - 0.36) / 0.34) * 0.26;
    drawSceneLayer(
      sceneImages.pillars,
      pillarsIn * pillarsOut,
      pillarsScale,
      (1 - panSideT) * 1.15,
      -panDownT * 1.15
    );

    // Scene 3: Supermassive black hole (rises from below, advances centered, then descends out into flowers)
    const bhIn = smoothstep(0.66, 0.75, p);
    const exitProgress = flowersStage
      ? clamp01(
          (window.scrollY - (flowersStage.offsetTop - window.innerHeight * 0.85)) /
            Math.max(1, window.innerHeight * 0.75)
        )
      : 0;
    const bhScale =
      0.88 + clamp01((p - 0.70) / 0.30) * 0.24 + exitProgress * 0.55;
    const bhExitPanY = -exitProgress * 0.65;
    drawSceneLayer(
      sceneImages.blackhole,
      bhIn * (1 - exitProgress * 0.85),
      bhScale,
      0,
      (1 - panDownT) * 1.15 + bhExitPanY
    );

    // Clean sans-serif interesting details in the dark negative space
    setCardState(
      cardSaturn,
      smoothstep(0.11, 0.16, p) * (1 - smoothstep(0.29, 0.34, p)),
      "side"
    );
    setCardState(
      cardPillars,
      smoothstep(0.43, 0.48, p) * (1 - smoothstep(0.62, 0.67, p)),
      "side"
    );
    setCardState(
      cardBlackhole,
      smoothstep(0.78, 0.84, p) * (1 - smoothstep(0.05, 0.35, exitProgress)),
      "bottom"
    );
  }

  function stopAutoplay() {
    if (autoplayRaf !== null) {
      cancelAnimationFrame(autoplayRaf);
      autoplayRaf = null;
    }
  }

  function startAutoplay() {
    stopAutoplay();
    const startY = Math.max(
      window.scrollY,
      spaceStage.offsetTop - window.innerHeight * 0.65
    );
    const endY =
      spaceStage.offsetTop + spaceStage.offsetHeight - window.innerHeight;
    if (endY <= startY) return;

    const durationMs = prefersReducedMotion ? 100 : 10000;
    const t0 = performance.now();

    function step(now) {
      const t = clamp01((now - t0) / durationMs);
      window.scrollTo(0, startY + (endY - startY) * t);
      if (t < 1 && autoplayRaf !== null) {
        autoplayRaf = requestAnimationFrame(step);
      } else {
        stopAutoplay();
      }
    }

    autoplayRaf = requestAnimationFrame(step);
  }

  function tick() {
    if (!document.hidden) {
      const diff = targetProgress - currentProgress;
      if (Math.abs(diff) < 0.0004) {
        currentProgress = targetProgress;
      } else {
        currentProgress += diff * 0.14;
      }

      if (Math.abs(currentProgress - lastRenderedProgress) > 0.0002) {
        renderSpace(currentProgress);
        lastRenderedProgress = currentProgress;
      }
    }
    requestAnimationFrame(tick);
  }

  function onScroll() {
    targetProgress = computeSpaceProgress();
    updateLaunchButton(targetProgress);
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", () => {
    resizeSpaceCanvas();
    onScroll();
  }, { passive: true });

  window.addEventListener("wheel", stopAutoplay, { passive: true });
  window.addEventListener("touchstart", stopAutoplay, { passive: true });

  if (launchBtn) {
    launchBtn.addEventListener("click", () => {
      const entryY = spaceStage.offsetTop - window.innerHeight * 0.62;
      window.scrollTo({ top: entryY, behavior: "auto" });
      onScroll();
      startAutoplay();
    });
  }

  resizeSpaceCanvas();
  onScroll();
  renderSpace(currentProgress);
  requestAnimationFrame(tick);
})();
