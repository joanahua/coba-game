(function (global) {
  "use strict";

  const {
    state,
    createInitialRooms,
    formatCurrency,
    formatCompact,
    getRoomRent,
    getFloorCost,
    getExpansionCost,
    getUpgradeCost,
    saveDailyProgress,
    loadDailyProgress,
    addFloor,
    expandSpace,
    acceptTenant,
    cleanRoom,
    upgradeRoom,
    advanceDay
  } = global.KosState;

  const { createSceneController } = global.KosScene3D;

  const viewportEl = document.getElementById("viewport");
  const setupScreenEl = document.getElementById("setupScreen");
  const setupFormEl = document.getElementById("setupForm");
  const hudEl = document.getElementById("hud");
  const progressUIEl = document.getElementById("progressUI");
  const roomDetailEl = document.getElementById("roomDetail");

  let selectedStartCash = 6000000;
  let hideProgressUI = false;

  // Cheerful Sims-inspired Web Audio background melody
  let audioCtx = null;
  let musicEnabled = true;
  let musicTimer = null;
  let noteIndex = 0;
  const melody = [
    523.25, 659.25, 783.99, 659.25,
    587.33, 698.46, 880.0, 698.46,
    493.88, 587.33, 783.99, 659.25
  ];

  function playMelodyNote() {
    if (!musicEnabled || !audioCtx || audioCtx.state !== "running") return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "triangle";
    osc.frequency.value = melody[noteIndex % melody.length];
    noteIndex += 1;

    const now = audioCtx.currentTime;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.035, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.42);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  function ensureMusicLoop() {
    if (!musicEnabled) return;
    const AudioContextCtor = global.AudioContext || global.webkitAudioContext;
    if (!AudioContextCtor) return;
    if (!audioCtx) audioCtx = new AudioContextCtor();
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    if (!musicTimer) {
      musicTimer = global.setInterval(playMelodyNote, 480);
    }
  }

  function stopMusicLoop() {
    if (musicTimer) {
      global.clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  const scene3d = createSceneController(viewportEl, state, (roomId) => {
    if (hideProgressUI) return;
    state.selectedRoomId = roomId;
    state.detailOpen = true;
    saveDailyProgress();
    scene3d.rebuildBuilding();
    renderHud();
  });

  function renderHud() {
    const wib = scene3d.updateLightingAndWeather();
    const kosTitle = (state.profile.kosName || "KOS SIMULATOR").toUpperCase();
    const manager = state.profile.username || "Manager";
    const location = state.profile.location || "-";

    document.getElementById("hudKosName").textContent = kosTitle;
    document.getElementById("hudManagerMeta").textContent = `${manager} • ${location} (${state.profile.kosType})`;

    const weatherIcon = state.weather === "Rainy" ? "🌧️" : "☀️";
    document.getElementById("hudDayWeather").textContent = `Day ${state.day} • ${weatherIcon} ${state.weather}`;
    document.getElementById("hudWibClock").textContent = wib.formatted;

    document.getElementById("hudCash").textContent = formatCompact(state.cash);
    const occupiedCount = state.rooms.filter((r) => Boolean(r.tenant)).length;
    document.getElementById("hudOccupancy").textContent = `${occupiedCount} / ${state.rooms.length}`;
    document.getElementById("hudFloors").textContent = `Fl. ${state.floors}/3`;
    document.getElementById("hudExpansion").textContent = `${state.colsPerFloor} Rooms/Fl`;

    // Walls & Roof toggle labels
    const btnWalls = document.getElementById("btnToggleWalls");
    btnWalls.textContent = state.showWalls ? "🧱 Walls: On" : "🧱 Walls: Off";
    btnWalls.className = `ctrl-btn ${state.showWalls ? "btn-on" : "btn-off"}`;

    const btnRoof = document.getElementById("btnToggleRoof");
    btnRoof.textContent = state.showRoof ? "🏠 Roof: On" : "🏠 Roof: Off";
    btnRoof.className = `ctrl-btn ${state.showRoof ? "btn-on" : "btn-off"}`;

    // Progress UI visibility toggle (core info cards stay visible)
    progressUIEl.classList.toggle("is-hidden", hideProgressUI);
    document.getElementById("btnToggleProgressUI").textContent = hideProgressUI
      ? "👁️ Show Progress UI"
      : "👁️ Hide Progress UI";

    // Floor & Expansion progress buttons
    const btnFloor = document.getElementById("btnAddFloor");
    if (state.floors >= 3) {
      btnFloor.textContent = "Max Floors";
      btnFloor.disabled = true;
    } else {
      const fCost = getFloorCost();
      btnFloor.textContent = `+ Add Floor (${formatCompact(fCost)})`;
      btnFloor.disabled = state.cash < fCost;
    }

    const btnExpand = document.getElementById("btnExpandSpace");
    if (state.colsPerFloor >= 4) {
      btnExpand.textContent = "Max Expansion";
      btnExpand.disabled = true;
    } else {
      const eCost = getExpansionCost();
      btnExpand.textContent = `+ Expand (${formatCompact(eCost)})`;
      btnExpand.disabled = state.cash < eCost;
    }

    // Room Detail drawer
    roomDetailEl.classList.toggle("open", state.detailOpen && !hideProgressUI);

    const room = state.rooms.find((r) => r.id === state.selectedRoomId) || state.rooms[0];
    if (room) {
      document.getElementById("detailTitle").textContent = `${room.name} (Lv.${room.level})`;
      const tenantText = room.tenant
        ? `${room.tenant.name} (${room.tenant.daysLeft}d left)`
        : "Vacant";
      document.getElementById("detailBody").innerHTML =
        `Rent: <b>${formatCurrency(getRoomRent(room))}</b> • Condition: <b>${room.condition}%</b><br>` +
        `Tenant: <b>${tenantText}</b>`;

      const upCost = getUpgradeCost(room);
      document.getElementById("btnAcceptTenant").disabled = Boolean(room.tenant) || room.condition < 50;
      document.getElementById("btnCleanRoom").disabled = room.condition >= 100 || state.cash < 150000;

      const btnUp = document.getElementById("btnUpgradeRoom");
      btnUp.textContent = `Upgrade (${formatCompact(upCost)})`;
      btnUp.disabled = state.cash < upCost;
    }
  }

  // Initial setup form handling
  document.querySelectorAll(".cash-choice").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".cash-choice").forEach((item) => item.classList.remove("active"));
      btn.classList.add("active");
      selectedStartCash = Number(btn.dataset.cash) || 6000000;
    });
  });

  const hasSavedData = loadDailyProgress();
  if (hasSavedData) {
    document.getElementById("inputUsername").value = state.profile.username || "";
    document.getElementById("inputKosName").value = state.profile.kosName || "";
    document.getElementById("inputLocation").value = state.profile.location || "";
    document.getElementById("inputKosType").value = state.profile.kosType || "Co-Ed Comfort";

    const noticeEl = document.getElementById("savedNotice");
    noticeEl.style.display = "block";
    noticeEl.textContent = `Saved progress found: Day ${state.day} • Fl. ${state.floors} • Cash ${formatCurrency(state.cash)}`;
  }

  setupFormEl.addEventListener("submit", (e) => {
    e.preventDefault();
    state.profile.username = document.getElementById("inputUsername").value.trim();
    state.profile.kosName = document.getElementById("inputKosName").value.trim();
    state.profile.location = document.getElementById("inputLocation").value.trim();
    state.profile.kosType = document.getElementById("inputKosType").value;

    if (!hasSavedData) {
      state.cash = selectedStartCash;
      state.rooms = createInitialRooms(state.floors, state.colsPerFloor);
    }

    saveDailyProgress();
    scene3d.rebuildBuilding();
    scene3d.rebuildWalkers();
    renderHud();

    setupScreenEl.classList.add("fade-out");
    global.setTimeout(() => {
      setupScreenEl.style.display = "none";
    }, 600);

    hudEl.style.display = "flex";
    scene3d.startSkyDescent();
    ensureMusicLoop();
  });

  // Control buttons
  document.getElementById("btnToggleProgressUI").addEventListener("click", () => {
    hideProgressUI = !hideProgressUI;
    renderHud();
  });

  document.getElementById("btnToggleWalls").addEventListener("click", () => {
    state.showWalls = !state.showWalls;
    scene3d.setWallsVisible(state.showWalls);
    saveDailyProgress();
    renderHud();
  });

  document.getElementById("btnToggleRoof").addEventListener("click", () => {
    state.showRoof = !state.showRoof;
    scene3d.setRoofVisible(state.showRoof);
    saveDailyProgress();
    renderHud();
  });

  document.getElementById("btnToggleMusic").addEventListener("click", (e) => {
    musicEnabled = !musicEnabled;
    if (musicEnabled) {
      e.target.textContent = "🎵 Music: On";
      e.target.className = "ctrl-btn btn-on";
      ensureMusicLoop();
    } else {
      e.target.textContent = "🔇 Music: Off";
      e.target.className = "ctrl-btn btn-off";
      stopMusicLoop();
    }
  });

  document.getElementById("btnZoomIn").addEventListener("click", () => scene3d.zoomIn());
  document.getElementById("btnZoomOut").addEventListener("click", () => scene3d.zoomOut());
  document.getElementById("btnZoomReset").addEventListener("click", () => scene3d.resetZoom());

  document.getElementById("btnAddFloor").addEventListener("click", () => {
    if (addFloor()) {
      scene3d.rebuildBuilding();
      scene3d.rebuildWalkers();
      scene3d.resetZoom();
      renderHud();
    }
  });

  document.getElementById("btnExpandSpace").addEventListener("click", () => {
    if (expandSpace()) {
      scene3d.rebuildBuilding();
      scene3d.rebuildWalkers();
      scene3d.resetZoom();
      renderHud();
    }
  });

  document.getElementById("btnToggleRoomDetail").addEventListener("click", () => {
    state.detailOpen = !state.detailOpen;
    saveDailyProgress();
    renderHud();
  });

  function closeDetailDrawer() {
    state.detailOpen = false;
    saveDailyProgress();
    renderHud();
  }

  document.getElementById("btnCloseDetailX").addEventListener("click", closeDetailDrawer);
  document.getElementById("btnCloseDetailBtn").addEventListener("click", closeDetailDrawer);

  document.getElementById("btnNextDay").addEventListener("click", () => {
    advanceDay();
    scene3d.rebuildBuilding();
    renderHud();
  });

  document.getElementById("btnOpenSetup").addEventListener("click", () => {
    setupScreenEl.style.display = "flex";
    global.requestAnimationFrame(() => setupScreenEl.classList.remove("fade-out"));
  });

  document.getElementById("btnAcceptTenant").addEventListener("click", () => {
    if (acceptTenant(state.selectedRoomId)) {
      scene3d.rebuildWalkers();
      renderHud();
    }
  });

  document.getElementById("btnCleanRoom").addEventListener("click", () => {
    if (cleanRoom(state.selectedRoomId)) {
      scene3d.rebuildBuilding();
      renderHud();
    }
  });

  document.getElementById("btnUpgradeRoom").addEventListener("click", () => {
    if (upgradeRoom(state.selectedRoomId)) {
      scene3d.rebuildBuilding();
      renderHud();
    }
  });

  // Main animation loop
  let lastTimestamp = global.performance.now();
  let hudSyncAccum = 0;

  function tick(now) {
    const dt = Math.min(0.08, (now - lastTimestamp) / 1000);
    lastTimestamp = now;

    scene3d.updateFrame(dt, now);

    hudSyncAccum += dt;
    if (hudSyncAccum >= 1.0) {
      hudSyncAccum = 0;
      renderHud();
    }

    global.requestAnimationFrame(tick);
  }

  global.addEventListener("resize", () => scene3d.handleResize());

  scene3d.rebuildBuilding();
  scene3d.rebuildWalkers();
  renderHud();
  global.requestAnimationFrame(tick);
})(window);
