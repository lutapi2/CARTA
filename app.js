(() => {
  const TOTAL_FRAMES = 60;
  const FRAME_DIR = "frames";
  const FULL_TEXT = `Hola Dios te bendiga, Keren, espero estés bien, esta es una pequeña carta de cosas que no te dije pero siento que debería ser sincero y abrirme contigo. Primeramente quería desearte un feliz cumpleaños, le pido a Dios que te siga bendiciendo y que te permita cumplir muchos años mas, que puedas cumplir tus sueños y tus metas, que Él Señor sea cuidándote y guardándote de todo mal, que Él sea tu guía y tu apoyo cada día, y que Él sea dándote mucha felicidad y alegria todos los días, y aun mas importante que te tenga siempre en sus manos y que sea cumpliendo el propósito que tiene para tu vida, es lo que más anhela mi corazón en este día para ti.

Le doy muchas gracias a Dios por permitirme haberte conocido, que la verdad las palabras no me alcanzarían para agradecerle por lo lindo que haces mi vida, se que no soy mucho de expresarme tanto pero quiero decirte todo lo que siento por ti en esta carta.

Aun recuerdo cuándo nos conocimos, fueron días alegres que no olvidaré, en los que conversamos, reímos, jugamos, vimos películas, la verdad no esperaba encariñarme contigo en tan poco tiempo, no soy mucho de eso pero aun no comprendo como pasó, seguramente fue tu hermosa manera de ser, que fue lo que me marcó completamente y fui muy feliz todos esos días, hasta que al final te tocó irte, pero comprendo que así tenía que ser y tenía que aceptarlo, aun así le agradezco a Dios por todos esos días que estuviste ahí, no podría haber deseado más que eso.

Después paso el tiempo y nos encontramos de nuevo en el campamento, pero por motivos y cosas de la vida no pudimos coincidir, y ya más adelante viaje para verte de nuevo en el encuentro, esta vez si pues estuve más feliz porque aja, hablamos, compartimos, no fue tanto como hubiera querido, pero contento con el tiempo que pase contigo que es lo que mas valoro siempre, y aun mas ese abrazo que lo recuerdo con mucho cariño.

Y bueno, esta vez que estuve allá en Sahagun, me alegró demasiado verlos a ustedes, a tus padres, a tus hermanos y especialmente a ti, que ya te extrañaba, ame cada momento que pude pasar junto a ti, en la iglesia, en casa, en las salidas, en todo. Y pues también siento no haber estado al 100% para ti, por no haber estado a la altura de lo que esperabas de mi, ya que pues debí haber platicado más contigo, haberte sacado una sonrisa y hacerte mucho mas feliz, pero lo lamento de verdad, y tratare la forma de que no vuelva a pasar, porque`;
  const LETTER_SIGNATURE = "Pero antes de decirlo, vamos a dar un paseo";

  const canvas = document.getElementById("envelope-canvas");
  const ctx = canvas.getContext("2d", { alpha: true });

  const romanticBackdrop = document.getElementById("romantic-backdrop");
  const bgCanvas = document.getElementById("romantic-bg-canvas");
  const bgCtx = bgCanvas.getContext("2d");

  const preloader = document.getElementById("preloader");
  const preloaderBar = document.getElementById("preloader-bar");
  const scrollStage = document.getElementById("scroll-stage");
  const scrollHint = document.getElementById("scroll-hint");

  const letterOverlay = document.getElementById("letter-overlay");
  const wordSheetDotted = document.querySelector(".word-sheet-dotted");
  const romanticTextEl = document.getElementById("romantic-text");
  const signatureEl = document.getElementById("letter-signature");
  if (signatureEl && LETTER_SIGNATURE) {
    signatureEl.textContent = LETTER_SIGNATURE;
  }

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

  // Pre-rendered radial glow sprites to avoid creating gradients every frame
  const SPRITE_SIZE = 128;
  function createParticleSprite(hue) {
    const off = document.createElement("canvas");
    off.width = SPRITE_SIZE;
    off.height = SPRITE_SIZE;
    const octx = off.getContext("2d");
    const half = SPRITE_SIZE * 0.5;
    const grad = octx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, `rgba(${hue}, 1)`);
    grad.addColorStop(0.55, `rgba(${hue}, 0.4)`);
    grad.addColorStop(1, `rgba(${hue}, 0)`);
    octx.fillStyle = grad;
    octx.beginPath();
    octx.arc(half, half, half, 0, Math.PI * 2);
    octx.fill();
    return off;
  }

  const particleSprites = {
    pink: createParticleSprite("255, 198, 212"),
    gold: createParticleSprite("255, 222, 185"),
  };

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
      sprite: idx % 2 === 0 ? particleSprites.pink : particleSprites.gold,
      isBokeh,
    };
  });

  function frameSrc(index) {
    return `${FRAME_DIR}/frame_${String(index).padStart(3, "0")}.webp?v=2`;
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

    ctx.clearRect(0, 0, cw, ch);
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

  let bgCleared = true;

  function renderParticles(now) {
    if (backdropOpacity <= 0.01) {
      if (!bgCleared) {
        bgCtx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);
        bgCleared = true;
      }
      return;
    }
    bgCleared = false;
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

      bgCtx.globalAlpha = p.alpha * pulse;
      bgCtx.drawImage(p.sprite, cx - radius, cy - radius, radius * 2, radius * 2);
    }
    bgCtx.globalAlpha = 1;
  }

  function updateLetterAndText(progress) {
    if (scrollHint) {
      scrollHint.classList.toggle("is-hidden", progress > 0.02);
    }

    // Envelope opens 100% across 0.00 -> 0.58
    const envProgress = clamp01(progress / 0.58);
    const frameIndex = Math.min(
      TOTAL_FRAMES - 1,
      Math.max(0, Math.round(envProgress * (TOTAL_FRAMES - 1)))
    );
    drawFrame(frameIndex);

    // Romantic backdrop & letter sit behind the envelope so they appear as the flaps open
    backdropOpacity = progress > 0.01 ? 1 : 0;
    romanticBackdrop.style.opacity = String(backdropOpacity);

    const sheetT = easeOutCubic(progress / 0.52);
    letterOverlay.style.opacity = String(progress > 0.01 ? Math.max(0.45, sheetT) : 0);
    const sc = 0.88 + sheetT * 0.12;
    letterOverlay.style.transform = `scale(${sc.toFixed(4)})`;
    letterOverlay.classList.toggle("is-interactive", progress >= 0.56);
    letterOverlay.setAttribute("aria-hidden", progress < 0.05 ? "true" : "false");

    // Romantic text reveals progressively once the envelope is mostly/fully open (0.56 -> 0.95)
    const textT = clamp01((progress - 0.56) / 0.39);
    const charCount = Math.round(textT * FULL_TEXT.length);
    if (charCount !== lastCharCount) {
      romanticTextEl.textContent = FULL_TEXT.slice(0, charCount);
      lastCharCount = charCount;
      if (wordSheetDotted && charCount > 0 && charCount < FULL_TEXT.length) {
        wordSheetDotted.scrollTop = wordSheetDotted.scrollHeight;
      }
    }

    if (signatureEl && LETTER_SIGNATURE) {
      signatureEl.classList.toggle("is-visible", progress >= 0.95);
      if (progress >= 0.95 && wordSheetDotted && lastCharCount === FULL_TEXT.length) {
        wordSheetDotted.scrollTop = wordSheetDotted.scrollHeight;
      }
    }
  }

  let rafId = null;

  function renderLoop(now) {
    if (document.hidden) {
      rafId = null;
      return;
    }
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

    rafId = requestAnimationFrame(renderLoop);
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && rafId === null) {
      rafId = requestAnimationFrame(renderLoop);
    }
  });

  if (scrollHint) {
    scrollHint.addEventListener("click", () => {
      const maxScroll = Math.max(1, scrollStage.offsetHeight - window.innerHeight);
      window.scrollTo({
        top: scrollStage.offsetTop + maxScroll,
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });
    });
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
  rafId = requestAnimationFrame(renderLoop);
})();
