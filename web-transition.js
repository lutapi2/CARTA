(() => {
  const stage = document.getElementById("web-stage");
  const backdrop = document.getElementById("web-backdrop");
  const garden = document.getElementById("flowers-viewport");
  const canvas = document.getElementById("web-canvas");
  const ctx = canvas ? canvas.getContext("2d") : null;

  const nextStage = document.getElementById("next-stage");
  const comicViewport = document.getElementById("comic-viewport");
  const comicSfx = document.getElementById("comic-sfx");
  const comicScrollCue = document.getElementById("comic-scroll-cue");
  const pergamino = document.getElementById("pergamino");
  const pergaminoBody = document.getElementById("pergamino-body");
  const emitter = document.getElementById("gwen-web-emitter");

  if (!stage || !backdrop || !garden || !canvas || !ctx) {
    return;
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const clamp = (value) => Math.min(1, Math.max(0, value));
  const mix = (a, b, t) => a + (b - a) * t;
  const pointBetween = (a, b, t) => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) });

  function smoothstep(start, end, progress) {
    const t = clamp((progress - start) / (end - start));
    return t * t * (3 - 2 * t);
  }

  function strokeComicSilk(width, tint = "#ffffff") {
    ctx.lineWidth = width + 3.6;
    ctx.strokeStyle = "#120d1d";
    ctx.stroke();
    ctx.lineWidth = width;
    ctx.strokeStyle = tint;
    ctx.stroke();
  }

  function getWebOrigin(width, height) {
    if (emitter && comicViewport && comicViewport.classList.contains("is-visible")) {
      const rect = emitter.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        return {
          x: rect.left + rect.width * 0.5,
          y: rect.top + rect.height * 0.5,
        };
      }
    }
    return { x: width * 0.46, y: height * 0.32 };
  }

  function drawWeb(width, height, progress, drop) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(width * dpr);
    const pixelHeight = Math.round(height * dpr);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const flight = smoothstep(0.02, 0.22, progress);
    const spread = smoothstep(0.16, 0.34, progress);
    const tension = smoothstep(0.22, 0.38, progress);
    const fade = 1 - smoothstep(0.76, 0.90, progress);

    const origin = getWebOrigin(width, height);
    // Target latches onto the garden and pulls downward as you scroll
    const grip = {
      x: width * 0.50,
      y: Math.max(origin.y + 40, drop + height * 0.34),
    };
    const radius = Math.min(width * 0.42, 310);
    const knot = { x: grip.x, y: grip.y + 18 };
    const target = pointBetween(grip, knot, spread);
    const bend = pointBetween(origin, target, 0.5);
    bend.x += radius * 0.16 * (1 - tension);
    bend.y -= radius * 0.12 * (1 - tension);

    // Main comic silk cable shooting DOWNWARD from Gwen's hands to pull the garden down
    const control = pointBetween(origin, bend, flight);
    const tip = pointBetween(control, pointBetween(bend, target, flight), flight);

    ctx.globalAlpha = fade;
    ctx.beginPath();
    ctx.moveTo(origin.x, origin.y);
    ctx.quadraticCurveTo(control.x, control.y, tip.x, tip.y);
    strokeComicSilk(4.4, "#ffffff");

    // Secondary twisted comic strand along the main line
    ctx.globalAlpha = fade * 0.85;
    ctx.beginPath();
    ctx.moveTo(origin.x + 5, origin.y);
    ctx.quadraticCurveTo(control.x - 10, control.y + 6, tip.x, tip.y);
    strokeComicSilk(1.8, "#e6faff");

    // Large Spider-Man comic-style radial web splat gripping the garden
    const spokeAngles = [
      -Math.PI * 0.85,
      -Math.PI * 0.65,
      -Math.PI * 0.35,
      -Math.PI * 0.15,
      Math.PI * 0.05,
      Math.PI * 0.25,
      Math.PI * 0.45,
      Math.PI * 0.65,
      Math.PI * 0.85,
      Math.PI * 0.98,
    ];

    const anchors = spokeAngles.map((angle, idx) => {
      const len = radius * (idx % 2 === 0 ? 1.0 : 0.84);
      return {
        x: knot.x + Math.cos(angle) * len,
        y: Math.max(drop + 4, knot.y + Math.sin(angle) * len * 0.78),
      };
    });

    const ends = anchors.map((anchor) => pointBetween(knot, anchor, spread));

    ctx.globalAlpha = spread * fade;
    ctx.beginPath();
    for (const end of ends) {
      ctx.moveTo(knot.x, knot.y);
      ctx.lineTo(end.x, end.y);
    }
    strokeComicSilk(2.3, "#ffffff");

    // 4 concentric scalloped comic-book web rings
    ctx.globalAlpha = spread * fade * 0.94;
    ctx.beginPath();
    for (const ring of [0.24, 0.46, 0.68, 0.88]) {
      const first = pointBetween(knot, ends[0], ring);
      ctx.moveTo(first.x, first.y);
      for (let i = 1; i < ends.length; i++) {
        const previous = pointBetween(knot, ends[i - 1], ring);
        const next = pointBetween(knot, ends[i], ring);
        const mid = pointBetween(previous, next, 0.5);
        const curve = pointBetween(mid, knot, 0.24);
        ctx.quadraticCurveTo(curve.x, curve.y, next.x, next.y);
      }
    }
    strokeComicSilk(1.65, "#f8fbff");

    // Comic impact knot
    if (spread > 0.1) {
      ctx.globalAlpha = spread * fade;
      ctx.beginPath();
      ctx.arc(knot.x, knot.y, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#120d1d";
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
  }

  let frame = null;

  function render() {
    frame = null;
    const height = backdrop.clientHeight || window.innerHeight;
    const distance = Math.max(1, stage.clientHeight - height);
    const stageTop = stage.getBoundingClientRect().top;
    const progress = clamp(-stageTop / distance);
    const pull = reducedMotion.matches ? 0 : smoothstep(0.30, 0.88, progress);
    const finished = progress >= (reducedMotion.matches ? 0.5 : 0.88);
    const drop = Math.pow(pull, 1.45) * height * 1.08;

    garden.hidden = finished;
    garden.inert = finished || pull > 0;
    garden.classList.toggle("is-web-pulled", pull > 0 && !finished);
    garden.style.transform = pull > 0 && !finished ? `translateY(${drop.toFixed(2)}px)` : "";

    // Show the comic-book viewport as soon as the web-stage starts pulling the garden
    const comicActive = stageTop <= height * 0.25;
    if (comicViewport) {
      comicViewport.classList.toggle("is-visible", comicActive);
      comicViewport.setAttribute("aria-hidden", comicActive ? "false" : "true");
    }

    if (comicSfx) {
      const showSfx = comicActive && progress > 0.06 && progress < 0.88;
      comicSfx.classList.toggle("is-active", showSfx);
    }

    // Second phase inside #next-stage: Gwen holds & unrolls the pergamino scroll
    let nextProgress = 0;
    if (nextStage) {
      const nextHeight = Math.max(1, nextStage.clientHeight - height);
      nextProgress = clamp(-nextStage.getBoundingClientRect().top / nextHeight);
    }

    const holdingScroll = finished || nextProgress > 0.02;
    const unroll = reducedMotion.matches
      ? (holdingScroll ? 1 : 0)
      : smoothstep(0.02, 0.34, nextProgress);
    const readT = reducedMotion.matches
      ? (nextProgress > 0.5 ? 1 : 0)
      : smoothstep(0.36, 0.94, nextProgress);

    if (comicViewport) {
      comicViewport.classList.toggle("is-holding-scroll", holdingScroll);
      const shiftPx = -Math.round(unroll * 16);
      comicViewport.style.setProperty("--gwen-shift", `${shiftPx}px`);
    }

    if (pergamino) {
      pergamino.style.setProperty("--unroll", unroll.toFixed(4));
      pergamino.setAttribute("aria-hidden", holdingScroll ? "false" : "true");
    }

    if (pergaminoBody) {
      const maxScroll = Math.max(0, pergaminoBody.scrollHeight - pergaminoBody.clientHeight);
      pergaminoBody.scrollTop = maxScroll * readT;
    }

    if (comicScrollCue) {
      const showUnrollCue = holdingScroll && unroll < 0.25;
      const showReadCue = holdingScroll && unroll >= 0.85 && readT < 0.92;
      if (showUnrollCue) {
        comicScrollCue.textContent = "Sigue bajando para desplegar la carta ↓";
      } else if (showReadCue) {
        comicScrollCue.textContent = "Sigue bajando para leer ↓";
      }
      comicScrollCue.classList.toggle("is-visible", showUnrollCue || showReadCue);
    }

    canvas.hidden = reducedMotion.matches || progress <= 0.02 || progress >= 0.89;
    if (!canvas.hidden) {
      drawWeb(backdrop.clientWidth || window.innerWidth, height, progress, drop);
    }
  }

  function requestRender() {
    if (frame === null) frame = requestAnimationFrame(render);
  }

  window.addEventListener("scroll", requestRender, { passive: true });
  window.addEventListener("resize", requestRender, { passive: true });
  window.visualViewport?.addEventListener("resize", requestRender, { passive: true });
  reducedMotion.addEventListener("change", requestRender);
  render();
})();
