(() => {
  const scrollStage = document.getElementById("scroll-stage");
  const spaceStage = document.getElementById("space-stage");
  const flowersStage = document.getElementById("flowers-stage");

  const chapterDots = document.querySelectorAll(".chapter-dot");
  const audioToggle = document.getElementById("audio-toggle");
  const audioLabel = document.getElementById("audio-toggle-label");

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  // --- 1. 3-Chapter Side Navigation ---
  function updateActiveChapter() {
    if (!scrollStage || !spaceStage || !flowersStage) return;
    const y = window.scrollY;
    const spaceStart = spaceStage.offsetTop - window.innerHeight * 0.65;
    const flowersStart = flowersStage.offsetTop - window.innerHeight * 0.75;

    let active = "letter";
    if (y >= flowersStart) {
      active = "flowers";
    } else if (y >= spaceStart) {
      active = "space";
    }

    chapterDots.forEach((dot) => {
      dot.classList.toggle("is-active", dot.dataset.chapter === active);
    });
  }

  chapterDots.forEach((dot) => {
    dot.addEventListener("click", () => {
      const target = dot.dataset.chapter;
      let y = 0;
      if (target === "letter" && scrollStage) {
        y = scrollStage.offsetTop + scrollStage.offsetHeight - window.innerHeight;
      } else if (target === "space" && spaceStage) {
        y = spaceStage.offsetTop - window.innerHeight * 0.25;
      } else if (target === "flowers" && flowersStage) {
        y = flowersStage.offsetTop;
      }
      window.scrollTo({
        top: Math.max(0, y),
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });
    });
  });

  window.addEventListener("scroll", updateActiveChapter, { passive: true });
  window.addEventListener("resize", updateActiveChapter, { passive: true });
  updateActiveChapter();

  // --- 2. Generative Ambient Web Audio ---
  let audioCtx = null;
  let masterGain = null;
  let isPlaying = false;
  let chordTimer = null;
  let chordIndex = 0;

  // Warm dreamy progression: Fmaj7 -> Cmaj7 -> Dm9 -> Am7
  const CHORDS = [
    [174.61, 220.0, 261.63, 329.63],
    [130.81, 196.0, 246.94, 329.63],
    [146.83, 220.0, 261.63, 329.63],
    [110.0, 196.0, 261.63, 329.63],
  ];

  function ensureAudioContext() {
    if (audioCtx) return audioCtx;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.0001;
    masterGain.connect(audioCtx.destination);
    return audioCtx;
  }

  function playPadChord() {
    if (!audioCtx || !masterGain || !isPlaying) return;
    const now = audioCtx.currentTime;
    const notes = CHORDS[chordIndex % CHORDS.length];
    chordIndex++;

    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(620, now);
    filter.connect(masterGain);

    notes.forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const noteGain = audioCtx.createGain();
      osc.type = idx % 2 === 0 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(freq, now);

      noteGain.gain.setValueAtTime(0.0001, now);
      noteGain.gain.linearRampToValueAtTime(0.035, now + 1.4);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, now + 5.2);

      osc.connect(noteGain);
      noteGain.connect(filter);
      osc.start(now);
      osc.stop(now + 5.3);
    });
  }

  function startAmbient() {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      ctx.resume();
    }
    isPlaying = true;
    masterGain.gain.cancelScheduledValues(ctx.currentTime);
    masterGain.gain.linearRampToValueAtTime(0.65, ctx.currentTime + 0.8);

    playPadChord();
    if (!chordTimer) {
      chordTimer = setInterval(playPadChord, 4400);
    }
    if (audioToggle) {
      audioToggle.classList.add("is-playing");
      audioToggle.setAttribute("aria-pressed", "true");
    }
    if (audioLabel) audioLabel.textContent = "Sonando";
  }

  function stopAmbient() {
    isPlaying = false;
    if (chordTimer) {
      clearInterval(chordTimer);
      chordTimer = null;
    }
    if (audioCtx && masterGain) {
      masterGain.gain.cancelScheduledValues(audioCtx.currentTime);
      masterGain.gain.linearRampToValueAtTime(0.0001, audioCtx.currentTime + 0.5);
    }
    if (audioToggle) {
      audioToggle.classList.remove("is-playing");
      audioToggle.setAttribute("aria-pressed", "false");
    }
    if (audioLabel) audioLabel.textContent = "Música";
  }

  if (audioToggle) {
    audioToggle.addEventListener("click", () => {
      if (isPlaying) {
        stopAmbient();
      } else {
        startAmbient();
      }
    });
  }

  window.AppAudio = {
    playFlowerChime() {
      if (!isPlaying || !audioCtx || !masterGain) return;
      const now = audioCtx.currentTime;
      const chimeNotes = [523.25, 659.25, 783.99];
      chimeNotes.forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + i * 0.08);
        g.gain.setValueAtTime(0.0001, now + i * 0.08);
        g.gain.linearRampToValueAtTime(0.03, now + i * 0.08 + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 1.4);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now + i * 0.08);
        osc.stop(now + i * 0.08 + 1.5);
      });
    },
  };
})();
