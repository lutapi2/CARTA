(() => {
  const flowersStage = document.getElementById("flowers-stage");
  const flowersViewport = document.getElementById("flowers-viewport");
  const closeup = document.getElementById("flower-closeup");
  const closeupMedia = document.getElementById("flower-closeup-media");
  const closeupImg = document.getElementById("flower-closeup-img");
  const closeupEyebrow = document.getElementById("flower-closeup-eyebrow");
  const closeupTitle = document.getElementById("flower-closeup-title");
  const closeupDesc = document.getElementById("flower-closeup-desc");
  const closeupPersonal = document.getElementById("flower-closeup-personal");
  const backBtn = document.getElementById("flower-back-btn");
  const restartBtn = document.getElementById("flower-restart-btn");
  const bgCanvas = document.getElementById("flowers-bg-canvas");
  const bgCtx = bgCanvas ? bgCanvas.getContext("2d") : null;
  const options = document.querySelectorAll(".flower-option");

  if (!flowersStage || !flowersViewport || !closeup || !closeupMedia) {
    return;
  }

  const FLOWER_DATA = {
    rose: {
      eyebrow: "Rosa · Para ti",
      title: "Rosa Roja",
      desc: "Eres el único lugar al que siempre quiero regresar",
      personal: "",
      src: "assets/flowers/rose.jpg",
      alt: "Acercamiento a una rosa roja aterciopelada",
    },
    tulip: {
      eyebrow: "Tulipán · Para ti",
      title: "Tulipán Coral",
      desc: "Te amo con todo lo bueno que no ves, y lo malo que dices tener",
      personal: "",
      src: "assets/flowers/tulip.jpg",
      alt: "Acercamiento a un tulipán coral",
    },
    lily: {
      eyebrow: "Lirio · Para ti",
      title: "Lirio Blanco",
      desc: "Como el lirio entre los espinos, así eres tú mi amada, entre todas las doncellas",
      personal: "",
      src: "assets/flowers/lily.jpg",
      alt: "Acercamiento a un lirio blanco y dorado",
    },
  };

  const headerEl = flowersViewport.querySelector(".flowers-header");
  const gridEl = flowersViewport.querySelector(".flowers-grid");
  let activeBtn = null;

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp01((x - edge0) / (edge1 - edge0));
    return t * t * (3 - 2 * t);
  }

  function updateVisibility() {
    const startY = flowersStage.offsetTop - window.innerHeight * 0.85;
    const fadeDist = Math.max(1, window.innerHeight * 0.75);
    const raw = clamp01((window.scrollY - startY) / fadeDist);
    const t = smoothstep(0, 1, raw);

    flowersViewport.style.opacity = t.toFixed(4);
    const active = t > 0.35;
    flowersViewport.classList.toggle("is-active", active);
    flowersViewport.setAttribute("aria-hidden", active ? "false" : "true");

    // Match the downward camera glide from space: garden rises & scales smoothly into focus
    if (!flowersViewport.classList.contains("has-selection")) {
      const riseY = (1 - t) * 72;
      const zoom = 0.88 + t * 0.12;
      if (headerEl) {
        headerEl.style.transform = `translateY(${(riseY * 0.65).toFixed(1)}px)`;
      }
      if (gridEl) {
        gridEl.style.transform = `translateY(${riseY.toFixed(1)}px) scale(${zoom.toFixed(4)})`;
      }
    }
  }

  function openFlower(btn) {
    const key = btn.dataset.flower;
    const data = FLOWER_DATA[key];
    if (!data) return;
    activeBtn = btn;

    const sourceMedia = btn.querySelector(".flower-option-media");
    const firstRect = sourceMedia ? sourceMedia.getBoundingClientRect() : null;

    closeupImg.src = data.src;
    closeupImg.alt = data.alt;
    closeupEyebrow.textContent = data.eyebrow;
    closeupTitle.textContent = data.title;
    closeupDesc.textContent = data.desc;
    if (closeupPersonal) {
      closeupPersonal.textContent = data.personal || "";
      closeupPersonal.style.display = data.personal ? "" : "none";
    }

    if (window.AppAudio && typeof window.AppAudio.playFlowerChime === "function") {
      window.AppAudio.playFlowerChime();
    }

    closeup.scrollTop = 0;
    closeup.classList.toggle("has-lily-extra", key === "lily");
    flowersViewport.classList.add("has-selection");
    closeup.classList.add("is-open");
    closeup.setAttribute("aria-hidden", "false");

    if (firstRect && firstRect.width > 0) {
      const lastRect = closeupMedia.getBoundingClientRect();
      const dx = firstRect.left + firstRect.width * 0.5 - (lastRect.left + lastRect.width * 0.5);
      const dy = firstRect.top + firstRect.height * 0.5 - (lastRect.top + lastRect.height * 0.5);
      const scale = firstRect.width / Math.max(1, lastRect.width);

      closeupMedia.style.transition = "none";
      closeupMedia.style.transform = `translate(${dx}px, ${dy}px) scale(${scale})`;
      closeupMedia.getBoundingClientRect();

      closeupMedia.style.transition =
        "transform 0.85s cubic-bezier(0.22, 1, 0.36, 1)";
      closeupMedia.style.transform = "translate(0, 0) scale(1)";
    }
  }

  function closeFlower() {
    if (!closeup.classList.contains("is-open")) return;

    if (activeBtn) {
      const sourceMedia = activeBtn.querySelector(".flower-option-media");
      const targetRect = sourceMedia ? sourceMedia.getBoundingClientRect() : null;
      const currentRect = closeupMedia.getBoundingClientRect();

      if (targetRect && targetRect.width > 0) {
        const dx = targetRect.left + targetRect.width * 0.5 - (currentRect.left + currentRect.width * 0.5);
        const dy = targetRect.top + targetRect.height * 0.5 - (currentRect.top + currentRect.height * 0.5);
        const scale = targetRect.width / Math.max(1, currentRect.width);

        closeupMedia.style.transition =
          "transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)";
        closeupMedia.style.transform = `translate(${dx}px, ${dy}px) scale(${scale})`;
      }
    }

    closeup.classList.remove("is-open", "has-lily-extra");
    closeup.setAttribute("aria-hidden", "true");
    flowersViewport.classList.remove("has-selection");
  }

  options.forEach((btn) => {
    btn.addEventListener("click", () => openFlower(btn));
  });

  if (backBtn) {
    backBtn.addEventListener("click", closeFlower);
  }

  if (restartBtn) {
    restartBtn.addEventListener("click", () => {
      closeFlower();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  // Subtle 3D pointer parallax on the zoomed flower + floating botanical motes
  let gardenOpacity = 0;
  let pointerX = 0.5;
  let pointerY = 0.5;

  window.addEventListener(
    "pointermove",
    (e) => {
      pointerX = e.clientX / Math.max(1, window.innerWidth);
      pointerY = e.clientY / Math.max(1, window.innerHeight);
      if (closeup.classList.contains("is-open")) {
        const px = (pointerX - 0.5) * 14;
        const py = (pointerY - 0.5) * 14;
        closeupMedia.style.transition = "transform 0.25s ease-out";
        closeupMedia.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
      }
    },
    { passive: true }
  );

  const motes = Array.from({ length: 26 }, (_, i) => ({
    x: Math.random(),
    y: Math.random(),
    r: 1.5 + Math.random() * 3.5,
    vy: -(0.0002 + Math.random() * 0.0004),
    phase: Math.random() * Math.PI * 2,
    alpha: 0.2 + Math.random() * 0.45,
    color: i % 2 === 0 ? "232, 162, 180" : "246, 196, 120",
  }));

  function resizeBgCanvas() {
    if (!bgCanvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(window.innerWidth * dpr);
    const h = Math.floor(window.innerHeight * dpr);
    if (bgCanvas.width !== w || bgCanvas.height !== h) {
      bgCanvas.width = w;
      bgCanvas.height = h;
    }
  }

  function renderMotes(now) {
    gardenOpacity = parseFloat(flowersViewport.style.opacity || "0");
    if (bgCtx && bgCanvas && gardenOpacity > 0.02 && !flowersViewport.hidden && !document.hidden) {
      const w = bgCanvas.width;
      const h = bgCanvas.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      bgCtx.clearRect(0, 0, w, h);

      for (const m of motes) {
        m.y += m.vy;
        if (m.y < -0.05) m.y = 1.05;
        const cx = (m.x + Math.sin(now * 0.0006 + m.phase) * 0.015) * w;
        const cy = m.y * h;
        const pulse = 0.75 + 0.25 * Math.sin(now * 0.002 + m.phase);
        bgCtx.fillStyle = `rgba(${m.color}, ${(m.alpha * pulse).toFixed(3)})`;
        bgCtx.beginPath();
        bgCtx.arc(cx, cy, m.r * dpr, 0, Math.PI * 2);
        bgCtx.fill();
      }
    }
    requestAnimationFrame(renderMotes);
  }

  window.addEventListener("scroll", updateVisibility, { passive: true });
  window.addEventListener(
    "resize",
    () => {
      updateVisibility();
      resizeBgCanvas();
    },
    { passive: true }
  );
  resizeBgCanvas();
  updateVisibility();
  requestAnimationFrame(renderMotes);
})();
