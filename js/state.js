(function (global) {
  "use strict";

  const STORAGE_KEY = "kos_simulator_state_v1";
  const TENANT_NAMES = ["Raka", "Dewi", "Bagas", "Intan", "Fajar", "Sinta", "Yoga", "Citra", "Bima", "Laras"];
  const TENANT_COLORS = [0x38bdf8, 0xf472b6, 0xfacc15, 0x4ade80, 0xc084fc, 0xfb923c];
  const TENANT_ROLES = ["Kerja", "Kuliah", "Main"];

  function createInitialRooms(floors, colsPerFloor) {
    const rooms = [];
    let nextId = 1;

    for (let floor = 0; floor < floors; floor += 1) {
      for (let col = 0; col < colsPerFloor; col += 1) {
        const isSeedOccupied = floor === 0 && col < 2;
        const isSeedDirty = floor === 0 && col === 2;

        rooms.push({
          id: nextId,
          name: `Fl.${floor + 1}-${col + 1}`,
          floor,
          col,
          baseRent: 650000 + floor * 150000 + col * 50000,
          level: 1,
          condition: isSeedDirty ? 45 : 100,
          tenant: isSeedOccupied
            ? {
                name: col === 0 ? "Dewi" : "Raka",
                color: col === 0 ? 0xf472b6 : 0x38bdf8,
                role: col === 0 ? "Kuliah" : "Kerja",
                daysLeft: 30
              }
            : null
        });
        nextId += 1;
      }
    }

    return rooms;
  }

  const gameState = {
    profile: {
      username: "",
      kosName: "",
      location: "",
      kosType: "Co-Ed Comfort"
    },
    day: 1,
    weather: "Sunny",
    cash: 6000000,
    floors: 1,
    colsPerFloor: 3,
    showWalls: true,
    showRoof: true,
    selectedRoomId: 1,
    detailOpen: false,
    rooms: []
  };

  gameState.rooms = createInitialRooms(gameState.floors, gameState.colsPerFloor);

  function formatCurrency(amount) {
    return "Rp " + Math.round(amount).toLocaleString("en-US");
  }

  function formatCompact(amount) {
    const absVal = Math.abs(amount);
    if (absVal >= 1000000) {
      return "Rp " + (amount / 1000000).toFixed(1) + "M";
    }
    if (absVal >= 1000) {
      return "Rp " + Math.round(amount / 1000) + "K";
    }
    return "Rp " + Math.round(amount).toLocaleString("en-US");
  }

  function getRoomRent(room) {
    return Math.round(room.baseRent * (1 + (room.level - 1) * 0.25));
  }

  function getFloorCost() {
    return gameState.floors * 2200000;
  }

  function getExpansionCost() {
    return (gameState.colsPerFloor - 2) * 1800000;
  }

  function getUpgradeCost(room) {
    return room.level * 400000;
  }

  function saveDailyProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState));
      return true;
    } catch (_) {
      return false;
    }
  }

  function loadDailyProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.rooms) || parsed.rooms.length === 0) {
        return false;
      }

      gameState.profile = Object.assign({}, gameState.profile, parsed.profile || {});
      gameState.day = Number(parsed.day) || 1;
      gameState.weather = parsed.weather === "Rainy" ? "Rainy" : "Sunny";
      gameState.cash = Number(parsed.cash);
      if (Number.isNaN(gameState.cash)) gameState.cash = 6000000;
      gameState.floors = Math.min(3, Math.max(1, Number(parsed.floors) || 1));
      gameState.colsPerFloor = Math.min(4, Math.max(3, Number(parsed.colsPerFloor) || 3));
      gameState.showWalls = parsed.showWalls !== undefined ? Boolean(parsed.showWalls) : true;
      gameState.showRoof = parsed.showRoof !== undefined ? Boolean(parsed.showRoof) : true;
      gameState.selectedRoomId = Number(parsed.selectedRoomId) || parsed.rooms[0].id;
      gameState.detailOpen = Boolean(parsed.detailOpen);
      gameState.rooms = parsed.rooms.map((r, idx) => {
        const tenant = r.tenant
          ? Object.assign(
              {
                name: TENANT_NAMES[idx % TENANT_NAMES.length],
                color: TENANT_COLORS[idx % TENANT_COLORS.length],
                role: TENANT_ROLES[idx % TENANT_ROLES.length],
                daysLeft: 30
              },
              r.tenant
            )
          : null;
        return Object.assign({}, r, { tenant });
      });
      return true;
    } catch (_) {
      return false;
    }
  }

  function addFloor() {
    if (gameState.floors >= 3) return false;
    const cost = getFloorCost();
    if (gameState.cash < cost) return false;

    gameState.cash -= cost;
    const floorIndex = gameState.floors;
    gameState.floors += 1;

    let nextId = gameState.rooms.reduce((maxId, r) => Math.max(maxId, r.id), 0) + 1;
    for (let col = 0; col < gameState.colsPerFloor; col += 1) {
      gameState.rooms.push({
        id: nextId,
        name: `Fl.${floorIndex + 1}-${col + 1}`,
        floor: floorIndex,
        col,
        baseRent: 650000 + floorIndex * 150000 + col * 50000,
        level: 1,
        condition: 100,
        tenant: null
      });
      nextId += 1;
    }

    saveDailyProgress();
    return true;
  }

  function expandSpace() {
    if (gameState.colsPerFloor >= 4) return false;
    const cost = getExpansionCost();
    if (gameState.cash < cost) return false;

    gameState.cash -= cost;
    const colIndex = gameState.colsPerFloor;
    gameState.colsPerFloor += 1;

    let nextId = gameState.rooms.reduce((maxId, r) => Math.max(maxId, r.id), 0) + 1;
    for (let floor = 0; floor < gameState.floors; floor += 1) {
      gameState.rooms.push({
        id: nextId,
        name: `Fl.${floor + 1}-${colIndex + 1}`,
        floor,
        col: colIndex,
        baseRent: 650000 + floor * 150000 + colIndex * 50000,
        level: 1,
        condition: 100,
        tenant: null
      });
      nextId += 1;
    }

    saveDailyProgress();
    return true;
  }

  function acceptTenant(roomId) {
    const room = gameState.rooms.find((r) => r.id === roomId);
    if (!room || room.tenant || room.condition < 50) return false;

    const name = TENANT_NAMES[Math.floor(Math.random() * TENANT_NAMES.length)];
    const color = TENANT_COLORS[Math.floor(Math.random() * TENANT_COLORS.length)];
    const role = TENANT_ROLES[Math.floor(Math.random() * TENANT_ROLES.length)];

    room.tenant = { name, color, role, daysLeft: 30 };
    // Uang masuk awal saat kontrak bulanan dimulai (35% dari sewa bulanan)
    gameState.cash += Math.round(getRoomRent(room) * 0.35);

    saveDailyProgress();
    return true;
  }

  function cleanRoom(roomId) {
    const room = gameState.rooms.find((r) => r.id === roomId);
    if (!room || room.condition >= 100 || gameState.cash < 150000) return false;

    gameState.cash -= 150000;
    room.condition = 100;

    saveDailyProgress();
    return true;
  }

  function upgradeRoom(roomId) {
    const room = gameState.rooms.find((r) => r.id === roomId);
    if (!room) return false;
    const cost = getUpgradeCost(room);
    if (gameState.cash < cost) return false;

    gameState.cash -= cost;
    room.level += 1;
    room.condition = 100;

    saveDailyProgress();
    return true;
  }

  function advanceDay() {
    gameState.day += 1;
    gameState.weather = gameState.day % 3 === 0 ? "Rainy" : "Sunny";

    let dailyIncome = 0;
    const dailyOverhead = 65000;

    gameState.rooms.forEach((room) => {
      if (room.tenant) {
        room.condition = Math.max(0, room.condition - 2);
        // Setoran harian per penghuni dari siklus bulanan (30 hari) + bonus aktifitas
        const monthlyRent = getRoomRent(room);
        dailyIncome += Math.round(monthlyRent / 30);

        room.tenant.daysLeft -= 1;
        if (room.tenant.daysLeft <= 0) {
          // Perpanjangan siklus bulanan 30 hari berikutnya
          dailyIncome += Math.round(monthlyRent * 0.4);
          room.tenant.daysLeft = 30;
        }
      }
    });

    gameState.cash += dailyIncome - dailyOverhead;
    saveDailyProgress();
  }

  global.KosState = {
    state: gameState,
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
  };
})(window);
