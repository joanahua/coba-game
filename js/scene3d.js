(function (global) {
  "use strict";

  const ROOM_WIDTH = 2.45;
  const ROOM_DEPTH = 2.35;
  const CORRIDOR_DEPTH = 1.05;
  const BALCONY_DEPTH = 0.72;
  const FLOOR_HEIGHT = 2.25;
  // 2x lebih cepat dari sebelumnya (24 -> 48 menit simulasi per detik nyata)
  const SIM_MINUTES_PER_REAL_SECOND = 48;

  const SAMPLE_PROFILES = [
    { name: "Sinta", role: "Mahasiswa", age: 23, origin: "Jakarta" },
    { name: "Bima", role: "Pekerja Swasta", age: 25, origin: "Semarang" },
    { name: "Nadia", role: "Mahasiswa", age: 21, origin: "Bandung" },
    { name: "Raka", role: "Pekerja Swasta", age: 27, origin: "Yogyakarta" },
    { name: "Ayu", role: "Mahasiswa", age: 22, origin: "Surabaya" },
    { name: "Dimas", role: "Pekerja Swasta", age: 26, origin: "Solo" },
    { name: "Tari", role: "Mahasiswa", age: 20, origin: "Malang" },
    { name: "Fajar", role: "Pekerja Swasta", age: 28, origin: "Bekasi" },
    { name: "Bagas", role: "Pengangguran", age: 24, origin: "Kendal" },
    { name: "Citra", role: "Mahasiswa", age: 22, origin: "Magelang" }
  ];

  function createSceneController(container, gameState, onSelectRoom, onClockTick) {
    if (!global.THREE) {
      throw new Error("Three.js is required to initialize KOS SIMULATOR 3D.");
    }

    const THREE = global.THREE;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x7dd3fc);
    scene.fog = new THREE.FogExp2(0xbae6fd, 0.017);

    const camera = new THREE.PerspectiveCamera(
      40,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      260
    );

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance"
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    container.appendChild(renderer.domElement);

    // --- Kotak Dialog Profil NPC (Mengikuti Jalan NPC + Background Menarik + Tombol X) ---
    const parentHost = container.parentElement || document.body;
    if (getComputedStyle(parentHost).position === "static") {
      parentHost.style.position = "relative";
    }

    const existingModal = parentHost.querySelector("#kos-tenant-dialog");
    if (existingModal) {
      existingModal.remove();
    }

    const dialogEl = document.createElement("div");
    dialogEl.id = "kos-tenant-dialog";
    dialogEl.style.cssText = [
      "position:absolute",
      "left:0px",
      "top:0px",
      "width:210px",
      "background:linear-gradient(135deg, rgba(15,23,42,0.95) 0%, rgba(30,27,75,0.94) 55%, rgba(8,47,73,0.95) 100%)",
      "color:#f8fafc",
      "border:1px solid rgba(56,189,248,0.55)",
      "border-radius:14px",
      "padding:12px 14px",
      "box-shadow:0 14px 32px rgba(2,6,23,0.55), 0 0 18px rgba(56,189,248,0.22)",
      "backdrop-filter:blur(10px)",
      "font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif",
      "z-index:35",
      "display:none",
      "pointer-events:auto",
      "transform:translate(-50%, -115%)"
    ].join(";");

    dialogEl.innerHTML = `
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin-bottom:6px;padding-bottom:6px;border-bottom:1px solid rgba(148,163,184,0.22);">
        <div id="kos-tenant-name" style="font-size:15.5px;font-weight:700;line-height:1.25;color:#7dd3fc;letter-spacing:0.2px;"></div>
        <button id="kos-tenant-close" type="button" aria-label="Tutup dialog" style="
          background:rgba(244,63,94,0.22);
          color:#fecdd3;
          border:1px solid rgba(251,113,133,0.45);
          width:24px;
          height:24px;
          border-radius:7px;
          font-size:13px;
          font-weight:700;
          line-height:1;
          cursor:pointer;
          display:inline-flex;
          align-items:center;
          justify-content:center;
          flex-shrink:0;
        ">X</button>
      </div>
      <div id="kos-tenant-details" style="font-size:12.5px;line-height:1.55;color:#f1f5f9;"></div>
    `;
    parentHost.appendChild(dialogEl);

    const dialogNameEl = dialogEl.querySelector("#kos-tenant-name");
    const dialogDetailsEl = dialogEl.querySelector("#kos-tenant-details");
    const dialogCloseBtn = dialogEl.querySelector("#kos-tenant-close");

    let activeTrackedWalker = null;

    function closeTenantDialog() {
      activeTrackedWalker = null;
      dialogEl.style.display = "none";
    }

    function openTenantDialogForWalker(walker) {
      if (!walker || !walker.profile) return;
      activeTrackedWalker = walker;
      const p = walker.profile;
      dialogNameEl.textContent = p.name;
      dialogDetailsEl.innerHTML = `
        <div style="color:#fde68a;font-weight:600;">${p.role}</div>
        <div>${p.age}th</div>
        <div style="color:#bae6fd;">Asal ${p.origin}</div>
      `;
      dialogEl.style.display = "block";
    }

    dialogCloseBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      closeTenantDialog();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeTenantDialog();
      }
    });

    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x4d7c0f, 1.05);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.65);
    sunLight.position.set(11, 19, 13);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 55;
    const d = 15;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.45);
    rimLight.position.set(-10, 8, -10);
    scene.add(rimLight);

    const yardGroup = new THREE.Group();
    scene.add(yardGroup);

    function buildYardAndSurroundings() {
      while (yardGroup.children.length > 0) {
        yardGroup.remove(yardGroup.children[0]);
      }

      const lawnMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.85 });
      const lushLawnMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.88 });
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75 });
      const roadMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
      const roadLineMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 });
      const fenceMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
      const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.72 });
      const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.72 });
      const flowerColors = [0xf43f5e, 0xfbbf24, 0xc084fc, 0x38bdf8];

      const ground = new THREE.Mesh(new THREE.BoxGeometry(38, 0.6, 30), lawnMat);
      ground.position.set(0, -0.3, 1.6);
      ground.receiveShadow = true;
      yardGroup.add(ground);

      const gardenBedLeft = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 1.6), lushLawnMat);
      gardenBedLeft.position.set(-4.9, 0.04, 4.1);
      gardenBedLeft.receiveShadow = true;
      yardGroup.add(gardenBedLeft);

      const gardenBedRight = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 1.6), lushLawnMat);
      gardenBedRight.position.set(4.9, 0.04, 4.1);
      gardenBedRight.receiveShadow = true;
      yardGroup.add(gardenBedRight);

      for (let i = 0; i < 4; i += 1) {
        const stone = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.05, 0.45), stoneMat);
        stone.position.set(0, 0.025, 3.0 + i * 0.72);
        stone.receiveShadow = true;
        yardGroup.add(stone);
      }

      for (let i = 0; i < 16; i += 1) {
        const isLeft = i < 8;
        const bx = isLeft ? -6.3 + (i % 4) * 0.9 : 3.6 + (i % 4) * 0.9;
        const bz = 3.6 + Math.floor((i % 8) / 4) * 0.9;

        const bush = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.24 + (i % 3) * 0.05, 1),
          i % 2 === 0 ? leafMat1 : leafMat2
        );
        bush.position.set(bx, 0.2, bz);
        bush.castShadow = true;
        bush.receiveShadow = true;
        yardGroup.add(bush);

        const flower = new THREE.Mesh(
          new THREE.SphereGeometry(0.065, 10, 10),
          new THREE.MeshStandardMaterial({ color: flowerColors[i % flowerColors.length], roughness: 0.5 })
        );
        flower.position.set(bx + 0.12, 0.36, bz + 0.1);
        yardGroup.add(flower);
      }

      const treeCoords = [
        [-7.3, 0.6, 1.15],
        [7.3, 0.5, 1.25],
        [-7.5, -2.2, 1.05],
        [7.5, -2.0, 1.1]
      ];
      treeCoords.forEach(([tx, tz, scale]) => {
        const tree = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * scale, 0.2 * scale, 1.1 * scale, 8), trunkMat);
        trunk.position.y = 0.55 * scale;
        trunk.castShadow = true;
        tree.add(trunk);

        const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72 * scale, 1), leafMat1);
        crown1.position.set(0, 1.35 * scale, 0);
        crown1.castShadow = true;
        tree.add(crown1);

        const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.52 * scale, 1), leafMat2);
        crown2.position.set(0.25 * scale, 1.65 * scale, 0.15 * scale);
        crown2.castShadow = true;
        tree.add(crown2);

        tree.position.set(tx, 0, tz);
        yardGroup.add(tree);
      });

      for (let x = -7.8; x <= 7.8; x += 0.9) {
        if (Math.abs(x) < 0.85) continue;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.65, 0.1), fenceMat);
        post.position.set(x, 0.325, 5.2);
        post.castShadow = true;
        yardGroup.add(post);
      }
      const railLeft = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.08, 0.06), fenceMat);
      railLeft.position.set(-4.3, 0.45, 5.2);
      railLeft.castShadow = true;
      yardGroup.add(railLeft);

      const railRight = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.08, 0.06), fenceMat);
      railRight.position.set(4.3, 0.45, 5.2);
      railRight.castShadow = true;
      yardGroup.add(railRight);

      const road = new THREE.Mesh(new THREE.BoxGeometry(38, 0.08, 2.5), roadMat);
      road.position.set(0, 0.04, 7.1);
      road.receiveShadow = true;
      yardGroup.add(road);

      for (let lx = -14; lx <= 14; lx += 2.4) {
        const dash = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.09, 0.1), roadLineMat);
        dash.position.set(lx, 0.045, 7.1);
        yardGroup.add(dash);
      }
    }

    buildYardAndSurroundings();

    // --- Bis Umum: 08.00 Menunggu & Menjemput Pekerja, 17.00 Menunggu Hingga Pekerja Turun Semua ---
    function createPublicBus() {
      const bus = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 });
      const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
      const windowMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.2, metalness: 0.3 });
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.95, 1.05), bodyMat);
      chassis.position.y = 0.65;
      chassis.castShadow = true;
      bus.add(chassis);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.14, 1.07), stripeMat);
      stripe.position.y = 0.72;
      bus.add(stripe);

      const winLeft = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.34, 1.08), windowMat);
      winLeft.position.set(0.05, 0.92, 0);
      bus.add(winLeft);

      const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.16, 14);
      wheelGeo.rotateX(Math.PI / 2);
      const wheelOffsets = [
        [-0.72, 0.24, 0.54],
        [0.72, 0.24, 0.54],
        [-0.72, 0.24, -0.54],
        [0.72, 0.24, -0.54]
      ];
      wheelOffsets.forEach(([wx, wy, wz]) => {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.position.set(wx, wy, wz);
        wheel.castShadow = true;
        bus.add(wheel);
      });

      bus.position.set(-15, 0.08, 7.1);
      bus.visible = false;
      return bus;
    }

    // --- Motor Matic untuk Mahasiswa & Pengangguran ---
    function createScooterMesh(colorHex = 0xe11d48) {
      const scooter = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.42 });
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });

      const deck = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.18), darkMat);
      deck.position.set(0, 0.11, 0);
      deck.castShadow = true;
      scooter.add(deck);

      const rearBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.18), bodyMat);
      rearBody.position.set(-0.12, 0.19, 0);
      rearBody.castShadow = true;
      scooter.add(rearBody);

      const frontShield = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.17), bodyMat);
      frontShield.position.set(0.17, 0.22, 0);
      frontShield.rotation.z = -0.22;
      frontShield.castShadow = true;
      scooter.add(frontShield);

      const handlebar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.26), darkMat);
      handlebar.position.set(0.19, 0.35, 0);
      scooter.add(handlebar);

      const wheelGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.06, 12);
      wheelGeo.rotateX(Math.PI / 2);

      const rearWheel = new THREE.Mesh(wheelGeo, wheelMat);
      rearWheel.position.set(-0.2, 0.095, 0);
      scooter.add(rearWheel);

      const frontWheel = new THREE.Mesh(wheelGeo, wheelMat);
      frontWheel.position.set(0.22, 0.095, 0);
      scooter.add(frontWheel);

      scooter.visible = false;
      return scooter;
    }

    const publicBus = createPublicBus();
    scene.add(publicBus);
    // busState: "idle" | "arriving" | "waiting" | "departing"
    let busState = "idle";
    let busMode = "pickup"; // "pickup" (08:00) | "dropoff" (17:00)
    let busWaitTimer = 0;
    let lastBusDayTriggered = -1;

    const buildingGroup = new THREE.Group();
    const wallsGroup = new THREE.Group();
    const roofGroup = new THREE.Group();
    scene.add(buildingGroup);
    scene.add(wallsGroup);
    scene.add(roofGroup);

    const plumbob = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: 0x16a34a,
        emissiveIntensity: 0.5,
        roughness: 0.25,
        metalness: 0.1
      })
    );
    plumbob.scale.set(0.85, 1.45, 0.85);
    scene.add(plumbob);

    const simPlumbob = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x059669,
        emissiveIntensity: 0.55,
        roughness: 0.2
      })
    );
    simPlumbob.scale.set(0.85, 1.4, 0.85);
    scene.add(simPlumbob);

    const clouds = [];
    for (let i = 0; i < 7; i += 1) {
      const cloudGroup = new THREE.Group();
      const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 });
      const puff1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75 + (i % 3) * 0.15, 1), cloudMat);
      const puff2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 1), cloudMat);
      puff2.position.set(0.55, -0.08, 0.1);
      const puff3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 1), cloudMat);
      puff3.position.set(-0.5, -0.1, -0.05);
      cloudGroup.add(puff1, puff2, puff3);
      cloudGroup.position.set(-6 + i * 2.2, 14.0 + (i % 2) * 2.2, -3 + (i % 3) * 1.4);
      scene.add(cloudGroup);
      clouds.push(cloudGroup);
    }

    const rainCount = 140;
    const rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i += 1) {
      rainPositions[i * 3] = (Math.random() - 0.5) * 22;
      rainPositions[i * 3 + 1] = Math.random() * 15;
      rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 16 + 1;
    }
    const rainGeometry = new THREE.BufferGeometry();
    rainGeometry.setAttribute("position", new THREE.BufferAttribute(rainPositions, 3));
    const rainPoints = new THREE.Points(
      rainGeometry,
      new THREE.PointsMaterial({ color: 0xe0f2fe, size: 0.15, transparent: true, opacity: 0.78 })
    );
    rainPoints.visible = false;
    scene.add(rainPoints);

    let roomHitMeshes = [];
    let walkerHitMeshes = [];
    const roomWorldMap = new Map();
    const roomDoorMap = new Map();
    const walkers = [];

    let simMinutes = 7 * 60 + 30;
    let lastReportedMinute = -1;

    function isMandatorySleepTime(minutesOfDay) {
      return minutesOfDay >= 23 * 60 + 30 || minutesOfDay < 5 * 60 + 30;
    }

    function isWorkerDaySchedule(minutesOfDay) {
      // Pekerja berangkat jam 08:00 dan kembali jam 17:00
      return minutesOfDay >= 8 * 60 && minutesOfDay < 17 * 60;
    }

    function isStudentDaySchedule(minutesOfDay) {
      // Mahasiswa berangkat ke kampus jam 09:00 dan kembali jam 16:00
      return minutesOfDay >= 9 * 60 && minutesOfDay < 16 * 60;
    }

    function isUnemployedHangoutSchedule(minutesOfDay) {
      // Pengangguran keluar nongkrong ngopi jam 20:00 sampai 22:00
      return minutesOfDay >= 20 * 60 && minutesOfDay < 22 * 60;
    }

    function assignRolesWithTenPercentUnemployed(roomsList) {
      const occupiedRooms = roomsList.filter((r) => Boolean(r.tenant));
      const totalOccupied = occupiedRooms.length;
      const targetUnemployedCount = totalOccupied > 0
        ? Math.max(1, Math.round(totalOccupied * 0.1))
        : 0;

      // Pilih indeks penghuni secara deterministik/tersebar agar sekitar 10% menjadi Pengangguran
      const unemployedSet = new Set();
      for (let k = 0; k < targetUnemployedCount && k < totalOccupied; k += 1) {
        const pickIdx = Math.min(totalOccupied - 1, Math.floor(((k + 0.5) * totalOccupied) / targetUnemployedCount));
        unemployedSet.add(pickIdx);
      }

      let idx = 0;
      roomsList.forEach((room) => {
        if (!room.tenant) return;
        const sample = SAMPLE_PROFILES[idx % SAMPLE_PROFILES.length];
        let role;
        if (unemployedSet.has(idx)) {
          role = "Pengangguran";
        } else {
          const rawRole = String((room.tenant.role || room.tenant.occupation || room.tenant.status) || "").toLowerCase();
          if (rawRole.includes("mhs") || rawRole.includes("mahasiswa") || rawRole.includes("kuliah") || rawRole.includes("student")) {
            role = "Mahasiswa";
          } else if (rawRole.includes("swasta") || rawRole.includes("kerja") || rawRole.includes("karyawan") || rawRole.includes("pegawai") || rawRole.includes("worker")) {
            role = "Pekerja Swasta";
          } else {
            role = sample.role === "Pengangguran" ? "Mahasiswa" : sample.role;
          }
        }

        const name = (room.tenant.name || room.tenant.nama) || sample.name;
        const age = (room.tenant.age || room.tenant.umur) || sample.age;
        const rawOrigin = (room.tenant.origin || room.tenant.asal || room.tenant.city || room.tenant.kota) || sample.origin;
        const origin = String(rawOrigin).replace(/^asal\s+/i, "");

        room.tenant.role = role;
        room.tenant.name = name;
        room.tenant.age = age;
        room.tenant.origin = origin;
        idx += 1;
      });
    }

    function isOutsideSchedule(role, minutesOfDay) {
      if (isMandatorySleepTime(minutesOfDay)) {
        return false;
      }
      if (role === "Pekerja Swasta") {
        return isWorkerDaySchedule(minutesOfDay);
      }
      if (role === "Mahasiswa") {
        return isStudentDaySchedule(minutesOfDay);
      }
      if (role === "Pengangguran") {
        return isUnemployedHangoutSchedule(minutesOfDay);
      }
      return false;
    }

    function getRoomWorldPosition(room) {
      const totalWidth = gameState.colsPerFloor * ROOM_WIDTH;
      return {
        x: -totalWidth / 2 + (room.col + 0.5) * ROOM_WIDTH,
        y: room.floor * FLOOR_HEIGHT + 0.22,
        z: 0.0
      };
    }

    function getCorridorZ() {
      return ROOM_DEPTH / 2 + CORRIDOR_DEPTH * 0.45;
    }

    function getBalconyZ() {
      return ROOM_DEPTH / 2 + CORRIDOR_DEPTH + BALCONY_DEPTH * 0.45;
    }

    function getActivitySpot(basePos, spotType) {
      const doorZ = basePos.z + ROOM_DEPTH / 2 - 0.08;
      if (spotType === "desk") {
        return {
          x: basePos.x + 0.56,
          y: basePos.y,
          z: basePos.z - 0.12,
          lookX: basePos.x + 0.56,
          lookZ: basePos.z - 0.52
        };
      }
      if (spotType === "bed") {
        return {
          x: basePos.x - 0.48,
          y: basePos.y + 0.34,
          z: basePos.z - 0.14,
          lookX: basePos.x - 0.48,
          lookZ: basePos.z - 0.75
        };
      }
      if (spotType === "door_inside") {
        return {
          x: basePos.x,
          y: basePos.y,
          z: doorZ - 0.35,
          lookX: basePos.x,
          lookZ: doorZ + 0.35
        };
      }
      if (spotType === "door_outside") {
        return {
          x: basePos.x,
          y: basePos.y,
          z: doorZ + 0.36,
          lookX: basePos.x,
          lookZ: doorZ + 1.0
        };
      }
      return {
        x: basePos.x + (Math.random() * 0.35 - 0.175),
        y: basePos.y,
        z: basePos.z + 0.15,
        lookX: basePos.x,
        lookZ: doorZ
      };
    }

    function getBusStopSpot(index) {
      const offset = ((index % 5) - 2) * 0.35;
      return { x: offset, y: 0.08, z: 6.15, lookX: 0, lookZ: 7.1 };
    }

    function getScooterRoadSpot(index) {
      const spread = ((index % 5) - 2) * 1.1;
      return { x: spread, y: 0.08, z: 6.65, lookX: spread > 0 ? 12 : -12, lookZ: 6.65 };
    }

    function getOutsideSpot(role, index) {
      if (role === "Pekerja Swasta") {
        return getBusStopSpot(index);
      }
      return getScooterRoadSpot(index);
    }

    function clearGroup(group) {
      while (group.children.length > 0) {
        group.remove(group.children[0]);
      }
    }

    function rebuildBuilding() {
      clearGroup(buildingGroup);
      clearGroup(wallsGroup);
      clearGroup(roofGroup);
      roomHitMeshes = [];
      roomWorldMap.clear();
      roomDoorMap.clear();

      const colsWidth = gameState.colsPerFloor * ROOM_WIDTH;
      const stairX = colsWidth / 2 + 0.85;
      const totalWidth = colsWidth + 2.2;
      const frontEdgeZ = ROOM_DEPTH / 2 + CORRIDOR_DEPTH + BALCONY_DEPTH;
      const backEdgeZ = -ROOM_DEPTH / 2;
      const totalDepth = frontEdgeZ - backEdgeZ + 0.35;
      const centerZ = (frontEdgeZ + backEdgeZ) / 2;

      const wallMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.45,
        transparent: true,
        opacity: 0.36,
        depthWrite: false
      });
      const lowWallMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.62,
        transparent: true,
        opacity: 0.82,
        depthWrite: false
      });
      const partitionMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.5,
        transparent: true,
        opacity: 0.34,
        depthWrite: false
      });
      const doorMat = new THREE.MeshStandardMaterial({
        color: 0x92400e,
        roughness: 0.5,
        transparent: true,
        opacity: 0.52,
        depthWrite: false
      });
      const frameMat = new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.45,
        transparent: true,
        opacity: 0.34,
        depthWrite: false
      });
      const railingMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.4,
        transparent: true,
        opacity: 0.45,
        depthWrite: false
      });

      const slabMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 });
      const corridorMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.78 });
      const balconyMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.72 });
      const stepMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 });
      const roofMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.62 });
      const roofTrimMat = new THREE.MeshStandardMaterial({ color: 0xfef2f2, roughness: 0.6 });
      const bedFrameMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 });
      const deskMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72 });
      const pillowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
      const laptopMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 });
      const screenGlowMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.45,
        roughness: 0.2
      });

      const leftBoundX = -colsWidth / 2;
      const stairStartZ = ROOM_DEPTH / 2 + CORRIDOR_DEPTH * 0.55;
      const stairEndZ = -0.25;
      const stairHoleWidth = 1.65;
      const stairHoleMinX = stairX - stairHoleWidth / 2;
      const stairHoleMaxX = stairX + stairHoleWidth / 2;
      const stairHoleMinZ = stairEndZ - 0.35;
      const stairHoleMaxZ = stairStartZ + 0.35;
      const slabCenterX = 0.72;
      const slabMinX = slabCenterX - totalWidth / 2;
      const slabMaxX = slabCenterX + totalWidth / 2;
      const slabMinZ = centerZ - totalDepth / 2;
      const slabMaxZ = centerZ + totalDepth / 2;

      for (let floor = 0; floor < gameState.floors; floor += 1) {
        const floorY = floor * FLOOR_HEIGHT;
        const wallHeight = FLOOR_HEIGHT - 0.22;

        const hasStairOpeningAbove = floor < gameState.floors - 1;
        if (hasStairOpeningAbove) {
          const leftW = Math.max(0.1, stairHoleMinX - slabMinX);
          const leftSlab = new THREE.Mesh(new THREE.BoxGeometry(leftW, 0.22, totalDepth), slabMat);
          leftSlab.position.set(slabMinX + leftW / 2, floorY + 0.11, centerZ);
          leftSlab.castShadow = true;
          leftSlab.receiveShadow = true;
          buildingGroup.add(leftSlab);

          const rightW = Math.max(0.1, slabMaxX - stairHoleMaxX);
          const rightSlab = new THREE.Mesh(new THREE.BoxGeometry(rightW, 0.22, totalDepth), slabMat);
          rightSlab.position.set(stairHoleMaxX + rightW / 2, floorY + 0.11, centerZ);
          rightSlab.castShadow = true;
          rightSlab.receiveShadow = true;
          buildingGroup.add(rightSlab);

          const backD = Math.max(0.1, stairHoleMinZ - slabMinZ);
          const backSlab = new THREE.Mesh(new THREE.BoxGeometry(stairHoleWidth, 0.22, backD), slabMat);
          backSlab.position.set(stairX, floorY + 0.11, slabMinZ + backD / 2);
          backSlab.castShadow = true;
          backSlab.receiveShadow = true;
          buildingGroup.add(backSlab);

          const frontD = Math.max(0.1, slabMaxZ - stairHoleMaxZ);
          const frontSlab = new THREE.Mesh(new THREE.BoxGeometry(stairHoleWidth, 0.22, frontD), slabMat);
          frontSlab.position.set(stairX, floorY + 0.11, stairHoleMaxZ + frontD / 2);
          frontSlab.castShadow = true;
          frontSlab.receiveShadow = true;
          buildingGroup.add(frontSlab);
        } else {
          const slab = new THREE.Mesh(new THREE.BoxGeometry(totalWidth, 0.22, totalDepth), slabMat);
          slab.position.set(slabCenterX, floorY + 0.11, centerZ);
          slab.castShadow = true;
          slab.receiveShadow = true;
          buildingGroup.add(slab);
        }

        const corridorStrip = new THREE.Mesh(
          new THREE.BoxGeometry(colsWidth + 0.35, 0.04, CORRIDOR_DEPTH),
          corridorMat
        );
        corridorStrip.position.set(0, floorY + 0.21, ROOM_DEPTH / 2 + CORRIDOR_DEPTH / 2);
        corridorStrip.receiveShadow = true;
        buildingGroup.add(corridorStrip);

        const balconyStrip = new THREE.Mesh(
          new THREE.BoxGeometry(colsWidth + 0.35, 0.05, BALCONY_DEPTH),
          balconyMat
        );
        balconyStrip.position.set(0, floorY + 0.215, ROOM_DEPTH / 2 + CORRIDOR_DEPTH + BALCONY_DEPTH / 2);
        balconyStrip.receiveShadow = true;
        buildingGroup.add(balconyStrip);

        if (floor >= 1) {
          const lowWallHeight = 0.62;
          const lowWallZ = ROOM_DEPTH / 2 + CORRIDOR_DEPTH - 0.04;
          const lowWallWidth = colsWidth + 0.25;
          const lowWall = new THREE.Mesh(
            new THREE.BoxGeometry(lowWallWidth, lowWallHeight, 0.12),
            lowWallMat
          );
          lowWall.position.set(0, floorY + 0.22 + lowWallHeight / 2, lowWallZ);
          lowWall.castShadow = true;
          lowWall.receiveShadow = true;
          wallsGroup.add(lowWall);
        }

        const railZ = ROOM_DEPTH / 2 + CORRIDOR_DEPTH + BALCONY_DEPTH - 0.05;
        const railHeight = 0.55;
        const railMesh = new THREE.Mesh(
          new THREE.BoxGeometry(colsWidth + 0.2, railHeight, 0.06),
          railingMat
        );
        railMesh.position.set(0, floorY + 0.22 + railHeight / 2, railZ);
        wallsGroup.add(railMesh);

        if (floor < gameState.floors - 1) {
          const numSteps = 12;
          for (let s = 0; s < numSteps; s += 1) {
            const t = (s + 0.5) / numSteps;
            const stepY = floorY + 0.22 + t * FLOOR_HEIGHT;
            const stepZ = stairStartZ + (stairEndZ - stairStartZ) * t;
            const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.15, 0.32), stepMat);
            stepMesh.position.set(stairX, stepY, stepZ);
            stepMesh.castShadow = true;
            stepMesh.receiveShadow = true;
            buildingGroup.add(stepMesh);
          }
        }

        const backWall = new THREE.Mesh(new THREE.BoxGeometry(colsWidth + 0.2, wallHeight, 0.16), wallMat);
        backWall.position.set(0, floorY + 0.22 + wallHeight / 2, -ROOM_DEPTH / 2);
        wallsGroup.add(backWall);

        const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, wallHeight, ROOM_DEPTH), wallMat);
        leftWall.position.set(leftBoundX, floorY + 0.22 + wallHeight / 2, 0);
        wallsGroup.add(leftWall);

        for (let col = 0; col <= gameState.colsPerFloor; col += 1) {
          const px = leftBoundX + col * ROOM_WIDTH;
          const divWall = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, wallHeight - 0.02, ROOM_DEPTH - 0.1),
            partitionMat
          );
          divWall.position.set(px, floorY + 0.22 + (wallHeight - 0.02) / 2, 0);
          wallsGroup.add(divWall);
        }

        for (let col = 0; col < gameState.colsPerFloor; col += 1) {
          const room = gameState.rooms.find((r) => r.floor === floor && r.col === col);
          if (!room) continue;

          const pos = getRoomWorldPosition(room);
          roomWorldMap.set(room.id, pos);

          const isSelected = room.id === gameState.selectedRoomId;
          const floorColor = isSelected ? 0x86efac : (room.condition < 50 ? 0xfecaca : 0xfef3c7);

          const floorMesh = new THREE.Mesh(
            new THREE.BoxGeometry(ROOM_WIDTH - 0.22, 0.06, ROOM_DEPTH - 0.22),
            new THREE.MeshStandardMaterial({ color: floorColor, roughness: 0.65 })
          );
          floorMesh.position.set(pos.x, pos.y + 0.03, pos.z);
          floorMesh.receiveShadow = true;
          floorMesh.userData.roomId = room.id;
          buildingGroup.add(floorMesh);
          roomHitMeshes.push(floorMesh);

          const rug = new THREE.Mesh(
            new THREE.BoxGeometry(1.1, 0.02, 0.8),
            new THREE.MeshStandardMaterial({ color: room.level >= 2 ? 0x38bdf8 : 0xfbbf24, roughness: 0.9 })
          );
          rug.position.set(pos.x + 0.05, pos.y + 0.07, pos.z + 0.25);
          rug.receiveShadow = true;
          buildingGroup.add(rug);

          const frontZ = pos.z + ROOM_DEPTH / 2 - 0.08;
          const doorWidth = 0.66;
          const sideWidth = Math.max(0.2, (ROOM_WIDTH - 0.16 - doorWidth) / 2);

          const frontLeft = new THREE.Mesh(
            new THREE.BoxGeometry(sideWidth, wallHeight - 0.02, 0.14),
            partitionMat
          );
          frontLeft.position.set(pos.x - doorWidth / 2 - sideWidth / 2, pos.y + (wallHeight - 0.02) / 2, frontZ);
          wallsGroup.add(frontLeft);

          const frontRight = new THREE.Mesh(
            new THREE.BoxGeometry(sideWidth, wallHeight - 0.02, 0.14),
            partitionMat
          );
          frontRight.position.set(pos.x + doorWidth / 2 + sideWidth / 2, pos.y + (wallHeight - 0.02) / 2, frontZ);
          wallsGroup.add(frontRight);

          const lintel = new THREE.Mesh(
            new THREE.BoxGeometry(doorWidth, 0.42, 0.14),
            partitionMat
          );
          lintel.position.set(pos.x, pos.y + (wallHeight - 0.02) - 0.21, frontZ);
          wallsGroup.add(lintel);

          const doorFrame = new THREE.Mesh(
            new THREE.BoxGeometry(doorWidth + 0.06, wallHeight - 0.44, 0.12),
            frameMat
          );
          doorFrame.position.set(pos.x, pos.y + (wallHeight - 0.44) / 2, frontZ);
          wallsGroup.add(doorFrame);

          const doorPivot = new THREE.Group();
          doorPivot.position.set(pos.x - (doorWidth - 0.06) / 2, pos.y, frontZ);

          const doorMesh = new THREE.Mesh(
            new THREE.BoxGeometry(doorWidth - 0.06, wallHeight - 0.46, 0.07),
            doorMat
          );
          doorMesh.position.set((doorWidth - 0.06) / 2, (wallHeight - 0.46) / 2, 0);
          doorPivot.add(doorMesh);

          wallsGroup.add(doorPivot);
          roomDoorMap.set(room.id, { pivot: doorPivot, openAmount: 0 });

          const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.14, 1.06), bedFrameMat);
          bedFrame.position.set(pos.x - 0.48, pos.y + 0.1, pos.z - 0.32);
          bedFrame.castShadow = true;
          buildingGroup.add(bedFrame);

          const mattress = new THREE.Mesh(
            new THREE.BoxGeometry(0.88, 0.14, 0.98),
            new THREE.MeshStandardMaterial({ color: room.level >= 2 ? 0x0284c7 : 0x64748b, roughness: 0.78 })
          );
          mattress.position.set(pos.x - 0.48, pos.y + 0.22, pos.z - 0.32);
          mattress.castShadow = true;
          buildingGroup.add(mattress);

          const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.08, 0.22), pillowMat);
          pillow.position.set(pos.x - 0.48, pos.y + 0.32, pos.z - 0.68);
          pillow.castShadow = true;
          buildingGroup.add(pillow);

          const desk = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.34, 0.46), deskMat);
          desk.position.set(pos.x + 0.56, pos.y + 0.2, pos.z - 0.54);
          desk.castShadow = true;
          buildingGroup.add(desk);

          const laptopBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.18), laptopMat);
          laptopBase.position.set(pos.x + 0.56, pos.y + 0.382, pos.z - 0.5);
          laptopBase.castShadow = true;
          buildingGroup.add(laptopBase);

          const laptopScreen = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.02), screenGlowMat);
          laptopScreen.position.set(pos.x + 0.56, pos.y + 0.45, pos.z - 0.58);
          laptopScreen.rotation.x = -0.22;
          buildingGroup.add(laptopScreen);
        }
      }

      const topY = gameState.floors * FLOOR_HEIGHT + 0.22;
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(totalWidth + 0.28, 0.26, totalDepth + 0.24),
        roofMat
      );
      roof.position.set(slabCenterX, topY + 0.13, centerZ);
      roof.castShadow = true;
      roofGroup.add(roof);

      const roofTrim = new THREE.Mesh(
        new THREE.BoxGeometry(totalWidth + 0.36, 0.07, totalDepth + 0.32),
        roofTrimMat
      );
      roofTrim.position.set(slabCenterX, topY + 0.03, centerZ);
      roofGroup.add(roofTrim);

      wallsGroup.visible = gameState.showWalls;
      roofGroup.visible = gameState.showRoof;
    }

    function createSimsCharacter(shirtHex, index, profile) {
      const group = new THREE.Group();
      const bodyPivot = new THREE.Group();
      group.add(bodyPivot);
      const hitParts = [];

      const skinTones = [0xfde68a, 0xfcd34d, 0xd97706, 0xfef3c7];
      const hairColors = [0x1e293b, 0x451a03, 0x7c2d12, 0x334155];
      const scooterColors = [0xe11d48, 0x0ea5e9, 0xf59e0b, 0x8b5cf6, 0x10b981];

      const skinMat = new THREE.MeshStandardMaterial({
        color: skinTones[index % skinTones.length],
        roughness: 0.65
      });
      const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.62 });
      const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.78 });
      const shoeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });
      const hairMat = new THREE.MeshStandardMaterial({
        color: hairColors[index % hairColors.length],
        roughness: 0.75
      });
      const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25 });

      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.17), shirtMat);
      torso.position.y = 0.36;
      torso.castShadow = true;
      bodyPivot.add(torso);
      hitParts.push(torso);

      const headGroup = new THREE.Group();
      headGroup.position.set(0, 0.62, 0);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), skinMat);
      head.castShadow = true;
      headGroup.add(head);
      hitParts.push(head);

      const hair = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.24), hairMat);
      hair.position.y = 0.12;
      hair.castShadow = true;
      headGroup.add(hair);
      hitParts.push(hair);

      const leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.034, 0.02), eyeMat);
      leftEye.position.set(-0.052, 0.01, 0.115);
      headGroup.add(leftEye);

      const rightEye = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.034, 0.02), eyeMat);
      rightEye.position.set(0.052, 0.01, 0.115);
      headGroup.add(rightEye);

      bodyPivot.add(headGroup);

      const armGeo = new THREE.BoxGeometry(0.075, 0.26, 0.075);
      const leftArm = new THREE.Mesh(armGeo, shirtMat);
      leftArm.position.set(-0.19, 0.38, 0);
      leftArm.castShadow = true;
      bodyPivot.add(leftArm);
      hitParts.push(leftArm);

      const rightArm = new THREE.Mesh(armGeo, shirtMat);
      rightArm.position.set(0.19, 0.38, 0);
      rightArm.castShadow = true;
      bodyPivot.add(rightArm);
      hitParts.push(rightArm);

      const legGeo = new THREE.BoxGeometry(0.095, 0.19, 0.095);
      const leftLeg = new THREE.Mesh(legGeo, pantsMat);
      leftLeg.position.set(-0.075, 0.105, 0);
      leftLeg.castShadow = true;
      bodyPivot.add(leftLeg);
      hitParts.push(leftLeg);

      const rightLeg = new THREE.Mesh(legGeo, pantsMat);
      rightLeg.position.set(0.075, 0.105, 0);
      rightLeg.castShadow = true;
      bodyPivot.add(rightLeg);
      hitParts.push(rightLeg);

      const shoeGeo = new THREE.BoxGeometry(0.1, 0.048, 0.13);
      const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
      leftShoe.position.set(-0.075, 0.024, 0.02);
      bodyPivot.add(leftShoe);

      const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
      rightShoe.position.set(0.075, 0.024, 0.02);
      bodyPivot.add(rightShoe);

      const scooterMesh = createScooterMesh(scooterColors[index % scooterColors.length]);
      scene.add(scooterMesh);

      return { group, bodyPivot, headGroup, leftArm, rightArm, leftLeg, rightLeg, hitParts, profile, scooterMesh };
    }

    function buildPathToSpot(w, targetSpot) {
      const colsWidth = gameState.colsPerFloor * ROOM_WIDTH;
      const stairX = colsWidth / 2 + 0.85;
      const corridorZ = getCorridorZ();
      const balconyZ = getBalconyZ();
      const basePos = getRoomWorldPosition(w.room);

      const currX = w.group.position.x;
      const currY = w.group.position.y;
      const currZ = w.group.position.z;

      const path = [];
      const isCurrentlyInsideRoom =
        Math.abs(currX - basePos.x) < ROOM_WIDTH * 0.52 &&
        currZ < ROOM_DEPTH / 2 - 0.02 &&
        Math.abs(currY - basePos.y) < 0.45;

      const isTargetInsideRoom =
        Math.abs(targetSpot.x - basePos.x) < ROOM_WIDTH * 0.52 &&
        targetSpot.z < ROOM_DEPTH / 2 - 0.02 &&
        Math.abs(targetSpot.y - basePos.y) < 0.45;

      const currFloorIdx = Math.max(0, Math.min(gameState.floors - 1, Math.round((currY - 0.22) / FLOOR_HEIGHT)));
      const targetFloorIdx = Math.max(0, Math.min(gameState.floors - 1, Math.round((targetSpot.y - 0.22) / FLOOR_HEIGHT)));

      if (isCurrentlyInsideRoom && (!isTargetInsideRoom || Math.hypot(targetSpot.x - currX, targetSpot.z - currZ) > 0.55)) {
        const insideDoor = getActivitySpot(basePos, "door_inside");
        const outsideDoor = getActivitySpot(basePos, "door_outside");
        path.push({ x: insideDoor.x, y: basePos.y, z: insideDoor.z, openDoorRoomId: w.room.id });
        path.push({ x: outsideDoor.x, y: basePos.y, z: outsideDoor.z, openDoorRoomId: w.room.id });
        path.push({ x: basePos.x, y: basePos.y, z: corridorZ });
      }

      if (currFloorIdx !== targetFloorIdx) {
        const startFloorY = currFloorIdx * FLOOR_HEIGHT + 0.22;
        const endFloorY = targetFloorIdx * FLOOR_HEIGHT + 0.22;
        const stairBottomZ = ROOM_DEPTH / 2 + CORRIDOR_DEPTH * 0.55;
        const stairTopZ = -0.25;

        path.push({ x: stairX, y: startFloorY, z: corridorZ });
        path.push({ x: stairX, y: startFloorY, z: stairBottomZ });

        const steps = 12;
        if (targetFloorIdx > currFloorIdx) {
          for (let s = 1; s <= steps; s += 1) {
            const t = s / steps;
            path.push({
              x: stairX,
              y: startFloorY + t * (endFloorY - startFloorY),
              z: stairBottomZ + (stairTopZ - stairBottomZ) * t
            });
          }
        } else {
          for (let s = 1; s <= steps; s += 1) {
            const t = s / steps;
            path.push({
              x: stairX,
              y: startFloorY + t * (endFloorY - startFloorY),
              z: stairTopZ + (stairBottomZ - stairTopZ) * t
            });
          }
        }
        path.push({ x: stairX, y: endFloorY, z: corridorZ });
      }

      const isTargetOutside = targetSpot.y < 0.25 && targetSpot.z > balconyZ;
      if (isTargetOutside) {
        const currentYAtCorridor = targetFloorIdx * FLOOR_HEIGHT + 0.22;
        path.push({ x: stairX, y: currentYAtCorridor, z: corridorZ });
        if (targetFloorIdx > 0) {
          for (let f = targetFloorIdx; f > 0; f -= 1) {
            const fyTop = f * FLOOR_HEIGHT + 0.22;
            const fyBot = (f - 1) * FLOOR_HEIGHT + 0.22;
            path.push({ x: stairX, y: fyTop, z: ROOM_DEPTH / 2 + CORRIDOR_DEPTH * 0.55 });
            path.push({ x: stairX, y: fyBot, z: -0.25 });
            path.push({ x: stairX, y: fyBot, z: corridorZ });
          }
        }
        path.push({ x: 0, y: 0.22, z: corridorZ });
        path.push({ x: 0, y: 0.22, z: balconyZ });
        path.push({ x: 0, y: 0.08, z: balconyZ + 0.55 });
      } else if (isTargetInsideRoom) {
        const outsideDoor = getActivitySpot(basePos, "door_outside");
        const insideDoor = getActivitySpot(basePos, "door_inside");
        path.push({ x: basePos.x, y: basePos.y, z: corridorZ });
        path.push({ x: outsideDoor.x, y: basePos.y, z: outsideDoor.z, openDoorRoomId: w.room.id });
        path.push({ x: insideDoor.x, y: basePos.y, z: insideDoor.z, openDoorRoomId: w.room.id });
      }

      path.push({
        x: targetSpot.x,
        y: targetSpot.y,
        z: targetSpot.z,
        lookX: targetSpot.lookX,
        lookZ: targetSpot.lookZ
      });

      return path;
    }

    function rebuildWalkers() {
      walkers.forEach((w) => {
        scene.remove(w.group);
        if (w.scooterMesh) scene.remove(w.scooterMesh);
      });
      walkers.length = 0;
      walkerHitMeshes = [];
      closeTenantDialog();

      assignRolesWithTenPercentUnemployed(gameState.rooms);

      let simIndex = 0;
      gameState.rooms.forEach((room) => {
        if (!room.tenant) return;
        const pos = getRoomWorldPosition(room);
        const role = room.tenant.role;
        const profile = {
          name: room.tenant.name,
          role,
          age: room.tenant.age,
          origin: room.tenant.origin
        };

        const charParts = createSimsCharacter(room.tenant.color, simIndex, profile);
        const currentMins = ((Math.floor(simMinutes) % 1440) + 1440) % 1440;
        const mustSleep = isMandatorySleepTime(currentMins);
        const shouldBeOutside = !mustSleep && isOutsideSchedule(role, currentMins);

        let initialActivity = "idle_looking";
        let initialNextActivity = "working_at_desk";
        if (mustSleep) {
          initialActivity = "sleeping_in_bed";
          initialNextActivity = "sleeping_in_bed";
        } else if (shouldBeOutside) {
          if (role === "Pekerja Swasta") {
            initialActivity = "outside_work";
            initialNextActivity = "outside_work";
          } else if (role === "Mahasiswa") {
            initialActivity = "outside_study";
            initialNextActivity = "outside_study";
          } else {
            initialActivity = "outside_hangout";
            initialNextActivity = "outside_hangout";
          }
        }

        const walkerObj = {
          room,
          index: simIndex,
          role,
          profile,
          ...charParts,
          activity: initialActivity,
          nextActivity: initialNextActivity,
          pathQueue: [],
          usingScooter: false,
          lookX: pos.x,
          lookZ: pos.z + 0.5,
          phase: Math.random() * 6,
          timer: 1.2 + Math.random() * 1.4
        };

        charParts.hitParts.forEach((mesh) => {
          mesh.userData.walkerRef = walkerObj;
        });

        const startSpot = mustSleep
          ? getActivitySpot(pos, "bed")
          : (shouldBeOutside ? getOutsideSpot(role, simIndex) : getActivitySpot(pos, "idle"));

        charParts.group.position.set(startSpot.x, startSpot.y, startSpot.z);
        charParts.group.visible = !shouldBeOutside;
        if (mustSleep) {
          charParts.bodyPivot.rotation.x = Math.PI / 2;
          charParts.bodyPivot.position.y = 0.14;
        }

        scene.add(charParts.group);
        walkerHitMeshes.push(...charParts.hitParts);
        walkers.push(walkerObj);

        simIndex += 1;
      });

      simPlumbob.visible = walkers.length > 0;
    }

    let zoomFactor = 1.0;
    let isDescending = false;
    let descentProgress = 0;
    const skyStartPos = new THREE.Vector3(0, 27, 16);

    function getTargetCameraPosition() {
      const yCenter = (gameState.floors - 1) * FLOOR_HEIGHT * 0.5 + 0.85;
      const distance = (12.6 + (gameState.floors - 1) * 2.3 + (gameState.colsPerFloor - 3) * 1.8) / zoomFactor;
      return new THREE.Vector3(0.4, yCenter + distance * 0.56, distance * 0.92);
    }

    function getCameraLookTarget() {
      return new THREE.Vector3(0.35, (gameState.floors - 1) * FLOOR_HEIGHT * 0.45 + 0.75, 0.8);
    }

    camera.position.copy(skyStartPos);
    camera.lookAt(getCameraLookTarget());

    function syncCamera() {
      if (!isDescending) {
        camera.position.copy(getTargetCameraPosition());
        camera.lookAt(getCameraLookTarget());
      }
    }

    function startSkyDescent() {
      isDescending = true;
      descentProgress = 0;
      camera.position.copy(skyStartPos);
      camera.lookAt(getCameraLookTarget());
    }

    function zoomIn() {
      zoomFactor = Math.min(1.65, zoomFactor + 0.18);
      syncCamera();
    }

    function zoomOut() {
      zoomFactor = Math.max(0.65, zoomFactor - 0.18);
      syncCamera();
    }

    function resetZoom() {
      zoomFactor = 1.0;
      syncCamera();
    }

    container.addEventListener("wheel", (e) => {
      zoomFactor = Math.min(1.65, Math.max(0.65, zoomFactor - e.deltaY * 0.0008));
      syncCamera();
    }, { passive: true });

    let pinchStartDistance = 0;
    container.addEventListener("touchstart", (e) => {
      if (e.touches.length === 2) {
        pinchStartDistance = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
      }
    }, { passive: true });

    container.addEventListener("touchmove", (e) => {
      if (e.touches.length === 2 && pinchStartDistance > 0) {
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        zoomFactor = Math.min(1.65, Math.max(0.65, zoomFactor + (dist - pinchStartDistance) * 0.004));
        pinchStartDistance = dist;
        syncCamera();
      }
    }, { passive: true });

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    container.addEventListener("click", (e) => {
      const rect = container.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const personHits = raycaster.intersectObjects(walkerHitMeshes);
      if (personHits.length > 0 && personHits[0].object.userData.walkerRef) {
        openTenantDialogForWalker(personHits[0].object.userData.walkerRef);
        return;
      }

      const roomHits = raycaster.intersectObjects(roomHitMeshes);
      if (roomHits.length > 0 && roomHits[0].object.userData.roomId) {
        if (typeof onSelectRoom === "function") {
          onSelectRoom(roomHits[0].object.userData.roomId);
        }
      }
    });

    function getSimClock() {
      const totalMins = ((Math.floor(simMinutes) % 1440) + 1440) % 1440;
      const hour = Math.floor(totalMins / 60);
      const minute = totalMins % 60;
      return {
        hour,
        minute,
        minutesOfDay: totalMins,
        formatted: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`
      };
    }

    function updateLightingAndWeather() {
      const clock = getSimClock();
      const isRainy = gameState.weather === "Rainy";
      const isNight = clock.hour >= 19 || clock.hour < 5;
      const isEvening = clock.hour >= 16 && clock.hour < 19;

      rainPoints.visible = isRainy;

      if (isRainy) {
        scene.background = new THREE.Color(0x64748b);
        scene.fog.color.setHex(0x64748b);
        sunLight.intensity = 0.75;
        sunLight.color.setHex(0xcbd5e1);
      } else if (isNight) {
        scene.background = new THREE.Color(0x1e293b);
        scene.fog.color.setHex(0x1e293b);
        sunLight.intensity = 0.58;
        sunLight.color.setHex(0x93c5fd);
      } else if (isEvening) {
        scene.background = new THREE.Color(0xfdba74);
        scene.fog.color.setHex(0xfdba74);
        sunLight.intensity = 1.18;
        sunLight.color.setHex(0xffedd5);
      } else {
        scene.background = new THREE.Color(0x7dd3fc);
        scene.fog.color.setHex(0xbae6fd);
        sunLight.intensity = 1.65;
        sunLight.color.setHex(0xfffbeb);
      }

      return clock;
    }

    function setWallsVisible(visible) {
      wallsGroup.visible = Boolean(visible);
    }

    function setRoofVisible(visible) {
      roofGroup.visible = Boolean(visible);
    }

    function handleResize() {
      const w = container.clientWidth || global.innerWidth;
      const h = Math.max(1, container.clientHeight || global.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }

    function startBusEvent(mode) {
      busMode = mode;
      busState = "arriving";
      busWaitTimer = 0;
      publicBus.position.set(-14.5, 0.08, 7.1);
      publicBus.visible = true;
    }

    function checkBusSchedule(clock) {
      const dayIdx = Math.floor(simMinutes / 1440);
      const key = `${dayIdx}-${clock.hour}:${clock.minute}`;
      if (lastBusDayTriggered === key) return;

      if (clock.hour === 8 && clock.minute === 0) {
        lastBusDayTriggered = key;
        startBusEvent("pickup");
      } else if (clock.hour === 17 && clock.minute === 0) {
        lastBusDayTriggered = key;
        startBusEvent("dropoff");
      }
    }

    function chooseNextActivity(w, basePos) {
      const clock = getSimClock();
      const mins = clock.minutesOfDay;
      const role = w.role;

      if (isMandatorySleepTime(mins)) {
        const bedSpot = getActivitySpot(basePos, "bed");
        w.usingScooter = false;
        w.nextActivity = "sleeping_in_bed";
        w.pathQueue = buildPathToSpot(w, bedSpot);
        w.activity = "walking_path";
        return;
      }

      const shouldBeOutside = isOutsideSchedule(role, mins);
      const isOutsideNow = w.activity.startsWith("outside_");

      let targetSpot;

      if (shouldBeOutside) {
        targetSpot = getOutsideSpot(role, w.index);
        if (role === "Pekerja Swasta") {
          w.usingScooter = false;
          w.nextActivity = "outside_work";
        } else if (role === "Mahasiswa") {
          w.usingScooter = true;
          w.nextActivity = "outside_study";
        } else {
          w.usingScooter = true;
          w.nextActivity = "outside_hangout";
        }
      } else if (isOutsideNow) {
        const rollHome = Math.random();
        targetSpot = getActivitySpot(basePos, rollHome < 0.55 ? "desk" : "bed");
        w.usingScooter = role === "Mahasiswa" || role === "Pengangguran";
        w.nextActivity = rollHome < 0.55 ? "working_at_desk" : "resting_on_bed";
      } else {
        const roll = Math.random();
        w.usingScooter = false;
        if (roll < 0.45) {
          targetSpot = getActivitySpot(basePos, "desk");
          w.nextActivity = "working_at_desk";
        } else if (roll < 0.8) {
          targetSpot = getActivitySpot(basePos, "bed");
          w.nextActivity = "resting_on_bed";
        } else {
          targetSpot = getActivitySpot(basePos, "idle");
          w.nextActivity = "idle_looking";
        }
      }

      w.pathQueue = buildPathToSpot(w, targetSpot);
      w.activity = "walking_path";
    }

    function enforceScheduleTransitions(mins) {
      const mustSleep = isMandatorySleepTime(mins);

      walkers.forEach((w) => {
        const role = w.role;
        const base = getRoomWorldPosition(w.room);

        if (mustSleep) {
          if (w.activity !== "sleeping_in_bed" && !(w.activity === "walking_path" && w.nextActivity === "sleeping_in_bed")) {
            const bedSpot = getActivitySpot(base, "bed");
            w.usingScooter = false;
            w.nextActivity = "sleeping_in_bed";
            w.pathQueue = buildPathToSpot(w, bedSpot);
            w.activity = "walking_path";
          }
          return;
        }

        const shouldBeOutside = isOutsideSchedule(role, mins);
        const isCurrentlyOutside =
          w.activity.startsWith("outside_") ||
          (w.activity === "walking_path" &&
            (w.nextActivity === "outside_work" || w.nextActivity === "outside_study" || w.nextActivity === "outside_hangout"));

        if (shouldBeOutside && !isCurrentlyOutside) {
          const targetSpot = getOutsideSpot(role, w.index);
          w.usingScooter = role === "Mahasiswa" || role === "Pengangguran";
          w.nextActivity = role === "Pekerja Swasta"
            ? "outside_work"
            : (role === "Mahasiswa" ? "outside_study" : "outside_hangout");
          w.pathQueue = buildPathToSpot(w, targetSpot);
          w.activity = "walking_path";
        } else if (!shouldBeOutside && isCurrentlyOutside) {
          const targetSpot = getActivitySpot(base, "bed");
          w.usingScooter = role === "Mahasiswa" || role === "Pengangguran";
          w.nextActivity = "resting_on_bed";
          w.pathQueue = buildPathToSpot(w, targetSpot);
          w.activity = "walking_path";
        }
      });
    }

    function updateDoors(dt, walkersList) {
      const activeOpenRoomIds = new Set();
      walkersList.forEach((w) => {
        if (!w.group.visible) return;
        if (w.activity === "walking_path" && w.pathQueue.length > 0) {
          const nextPt = w.pathQueue[0];
          if (nextPt.openDoorRoomId) {
            const distToDoor = Math.hypot(
              nextPt.x - w.group.position.x,
              nextPt.z - w.group.position.z
            );
            if (distToDoor < 0.75) {
              activeOpenRoomIds.add(nextPt.openDoorRoomId);
            }
          }
        }
      });

      roomDoorMap.forEach((doorEntry, roomId) => {
        const targetOpen = activeOpenRoomIds.has(roomId) ? 1.05 : 0;
        doorEntry.openAmount += (targetOpen - doorEntry.openAmount) * Math.min(1, dt * 7.5);
        doorEntry.pivot.rotation.y = -doorEntry.openAmount;
      });
    }

    function updateBus(dt) {
      if (busState === "idle") {
        publicBus.visible = false;
        return;
      }

      publicBus.visible = true;
      const stopX = 0.0;
      const moveSpeed = 6.2;

      if (busState === "arriving") {
        // Bus melaju ke depan kos dan menunggu
        publicBus.position.x = Math.min(stopX, publicBus.position.x + moveSpeed * dt);
        if (Math.abs(publicBus.position.x - stopX) < 0.04) {
          publicBus.position.x = stopX;
          busState = "waiting";
          busWaitTimer = 0;
        }
      } else if (busState === "waiting") {
        busWaitTimer += dt;
        if (busMode === "pickup") {
          // Menunggu pekerja naik ke bus, lalu berangkat setelah ~2.2 detik
          if (busWaitTimer >= 2.2) {
            busState = "departing";
          }
        } else {
          // Jam 17:00: menunggu hingga pekerja sudah turun semua (atau maks 4.2 detik)
          const anyWorkerStillExiting = walkers.some(
            (w) => w.role === "Pekerja Swasta" && w.activity === "walking_path" && w.pathQueue.length > 0
          );
          if ((!anyWorkerStillExiting && busWaitTimer >= 1.4) || busWaitTimer >= 4.2) {
            busState = "departing";
          }
        }
      } else if (busState === "departing") {
        publicBus.position.x += moveSpeed * dt;
        if (publicBus.position.x > 15.0) {
          busState = "idle";
          publicBus.visible = false;
        }
      }
    }

    function updateDialogFollowCamera() {
      if (!activeTrackedWalker || dialogEl.style.display === "none") return;
      if (!activeTrackedWalker.group.visible) {
        dialogEl.style.display = "none";
        return;
      }

      const worldPos = new THREE.Vector3();
      activeTrackedWalker.group.getWorldPosition(worldPos);
      worldPos.y += activeTrackedWalker.activity === "sleeping_in_bed" ? 0.35 : 0.92;

      const projected = worldPos.project(camera);
      if (projected.z > 1) {
        dialogEl.style.display = "none";
        return;
      }

      const width = container.clientWidth || global.innerWidth;
      const height = container.clientHeight || global.innerHeight;
      const sx = (projected.x * 0.5 + 0.5) * width;
      const sy = (-projected.y * 0.5 + 0.5) * height;

      const clampedX = Math.max(115, Math.min(width - 115, sx));
      const clampedY = Math.max(95, Math.min(height - 20, sy));

      dialogEl.style.left = `${clampedX}px`;
      dialogEl.style.top = `${clampedY}px`;
    }

    function updateFrame(dt, elapsedMs) {
      const prevSimMinutes = simMinutes;
      simMinutes += dt * SIM_MINUTES_PER_REAL_SECOND;

      if (simMinutes >= 1440) {
        const wrappedDays = Math.floor(simMinutes / 1440);
        simMinutes %= 1440;
        const clockNow = getSimClock();
        checkBusSchedule(clockNow);
        enforceScheduleTransitions(Math.floor(simMinutes));
        if (typeof onClockTick === "function") {
          onClockTick({
            clock: clockNow,
            dayAdvanced: wrappedDays
          });
        }
      } else if (Math.floor(simMinutes) !== lastReportedMinute) {
        lastReportedMinute = Math.floor(simMinutes);
        const clockNow = getSimClock();
        checkBusSchedule(clockNow);
        enforceScheduleTransitions(lastReportedMinute);
        if (Math.floor(prevSimMinutes) !== lastReportedMinute && typeof onClockTick === "function") {
          onClockTick({
            clock: clockNow,
            dayAdvanced: 0
          });
        }
      }

      updateBus(dt);

      if (isDescending) {
        descentProgress = Math.min(1, descentProgress + dt * 0.55);
        const eased = 1 - Math.pow(1 - descentProgress, 3);
        camera.position.lerpVectors(skyStartPos, getTargetCameraPosition(), eased);
        camera.lookAt(getCameraLookTarget());
        if (descentProgress >= 1) {
          isDescending = false;
        }
      }

      clouds.forEach((cloud, idx) => {
        cloud.position.x += dt * (0.35 + idx * 0.05);
        if (cloud.position.x > 10.5) {
          cloud.position.x = -10.5;
        }
      });

      if (rainPoints.visible) {
        const attr = rainGeometry.getAttribute("position");
        for (let i = 0; i < rainCount; i += 1) {
          let y = attr.getY(i) - dt * 11;
          if (y < 0.1) y = 15;
          attr.setY(i, y);
        }
        attr.needsUpdate = true;
      }

      const selectedPos = roomWorldMap.get(gameState.selectedRoomId);
      if (selectedPos) {
        plumbob.position.set(
          selectedPos.x,
          selectedPos.y + FLOOR_HEIGHT - 0.35 + Math.sin(elapsedMs * 0.004) * 0.08,
          selectedPos.z
        );
      }
      plumbob.rotation.y += dt * 2.4;

      updateDoors(dt, walkers);

      walkers.forEach((w, idx) => {
        const base = getRoomWorldPosition(w.room);

        if (w.activity === "walking_path") {
          w.group.visible = true;
          w.bodyPivot.rotation.x += (0 - w.bodyPivot.rotation.x) * Math.min(1, dt * 12);
          w.bodyPivot.position.y += (0 - w.bodyPivot.position.y) * Math.min(1, dt * 12);

          if (!w.pathQueue || w.pathQueue.length === 0) {
            w.activity = w.nextActivity;
            w.timer = 1.6 + Math.random() * 1.8;
            return;
          }

          const pt = w.pathQueue[0];
          const dx = pt.x - w.group.position.x;
          const dy = pt.y - w.group.position.y;
          const dz = pt.z - w.group.position.z;
          const totalDist = Math.hypot(dx, dy, dz);

          // Jika menggunakan motor matic di area luar/jalan (y < 0.25 dan z > 5.3)
          const ridingScooterNow = Boolean(w.usingScooter) && w.group.position.y < 0.25 && w.group.position.z > 5.3;
          if (w.scooterMesh) {
            w.scooterMesh.visible = ridingScooterNow;
            if (ridingScooterNow) {
              w.scooterMesh.position.set(w.group.position.x, w.group.position.y, w.group.position.z);
              w.scooterMesh.rotation.y = w.group.rotation.y;
            }
          }

          if (totalDist > 0.035) {
            const speed = ridingScooterNow ? 3.4 : 2.2;
            const step = Math.min(totalDist, speed * dt);
            w.group.position.x += (dx / totalDist) * step;
            w.group.position.y += (dy / totalDist) * step;
            w.group.position.z += (dz / totalDist) * step;

            const distXZ = Math.hypot(dx, dz);
            if (distXZ > 0.01) {
              w.group.rotation.y = Math.atan2(dx, dz);
            }

            if (ridingScooterNow) {
              w.leftLeg.rotation.x = -0.45;
              w.rightLeg.rotation.x = -0.45;
              w.leftArm.rotation.x = -0.55;
              w.rightArm.rotation.x = -0.55;
              w.headGroup.rotation.x = 0.08;
            } else {
              w.phase += dt * 14;
              const swing = Math.sin(w.phase) * 0.62;
              w.leftLeg.rotation.x = swing;
              w.rightLeg.rotation.x = -swing;
              w.leftArm.rotation.x = -swing * 0.8;
              w.rightArm.rotation.x = swing * 0.8;
              w.headGroup.rotation.x = 0;
              w.headGroup.rotation.y = 0;
            }
          } else {
            w.group.position.set(pt.x, pt.y, pt.z);
            w.pathQueue.shift();

            if (w.pathQueue.length === 0) {
              if (typeof pt.lookX === "number" && typeof pt.lookZ === "number") {
                w.group.rotation.y = Math.atan2(pt.lookX - w.group.position.x, pt.lookZ - w.group.position.z);
              }
              w.activity = w.nextActivity;
              w.usingScooter = false;
              if (w.scooterMesh) w.scooterMesh.visible = false;
              w.timer = 1.6 + Math.random() * 1.8;
            }
          }
        } else if (w.activity === "outside_work" || w.activity === "outside_study" || w.activity === "outside_hangout") {
          // Sedang berkegiatan di luar: tubuh NPC & motor keluar/menghilang dari map 3D
          w.group.visible = false;
          w.usingScooter = false;
          if (w.scooterMesh) w.scooterMesh.visible = false;
          w.timer -= dt;
          if (w.timer <= 0) {
            chooseNextActivity(w, base);
          }
        } else if (w.activity === "sleeping_in_bed") {
          w.group.visible = true;
          w.usingScooter = false;
          if (w.scooterMesh) w.scooterMesh.visible = false;
          w.bodyPivot.rotation.x += (Math.PI / 2 - w.bodyPivot.rotation.x) * Math.min(1, dt * 8);
          w.bodyPivot.position.y += (0.14 - w.bodyPivot.position.y) * Math.min(1, dt * 8);
          w.leftLeg.rotation.x = 0;
          w.rightLeg.rotation.x = 0;
          w.leftArm.rotation.x = -0.25;
          w.rightArm.rotation.x = -0.25;
          w.headGroup.rotation.x = 0;
          w.headGroup.rotation.y = Math.sin(elapsedMs * 0.002 + idx) * 0.12;
        } else if (w.activity === "working_at_desk") {
          w.group.visible = true;
          w.usingScooter = false;
          if (w.scooterMesh) w.scooterMesh.visible = false;
          w.bodyPivot.rotation.x += (0 - w.bodyPivot.rotation.x) * Math.min(1, dt * 12);
          w.bodyPivot.position.y += (0 - w.bodyPivot.position.y) * Math.min(1, dt * 12);
          w.phase += dt * 14;
          w.leftLeg.rotation.x = 0;
          w.rightLeg.rotation.x = 0;
          w.headGroup.rotation.x = 0.25 + Math.sin(w.phase * 0.25) * 0.05;
          w.headGroup.rotation.y = Math.sin(w.phase * 0.2) * 0.15;
          w.leftArm.rotation.x = -0.9 + Math.sin(w.phase) * 0.24;
          w.rightArm.rotation.x = -0.9 + Math.cos(w.phase) * 0.24;

          w.timer -= dt;
          if (w.timer <= 0) {
            chooseNextActivity(w, base);
          }
        } else if (w.activity === "resting_on_bed") {
          w.group.visible = true;
          w.usingScooter = false;
          if (w.scooterMesh) w.scooterMesh.visible = false;
          w.bodyPivot.rotation.x += (Math.PI / 2 - w.bodyPivot.rotation.x) * Math.min(1, dt * 8);
          w.bodyPivot.position.y += (0.14 - w.bodyPivot.position.y) * Math.min(1, dt * 8);
          w.phase += dt * 3;
          w.leftLeg.rotation.x = -0.15;
          w.rightLeg.rotation.x = 0.1;
          w.leftArm.rotation.x = 0.15;
          w.rightArm.rotation.x = -0.15;
          w.headGroup.rotation.x = 0.15;
          w.headGroup.rotation.y = Math.sin(w.phase * 0.5) * 0.25;

          w.timer -= dt;
          if (w.timer <= 0) {
            chooseNextActivity(w, base);
          }
        } else {
          w.group.visible = true;
          w.usingScooter = false;
          if (w.scooterMesh) w.scooterMesh.visible = false;
          w.bodyPivot.rotation.x += (0 - w.bodyPivot.rotation.x) * Math.min(1, dt * 12);
          w.bodyPivot.position.y += (0 - w.bodyPivot.position.y) * Math.min(1, dt * 12);
          w.phase += dt * 4.5;
          w.leftLeg.rotation.x = 0;
          w.rightLeg.rotation.x = 0;
          w.leftArm.rotation.x = Math.sin(w.phase * 0.5) * 0.1;
          w.rightArm.rotation.x = -Math.sin(w.phase * 0.5) * 0.1;
          w.headGroup.rotation.x = 0;
          w.headGroup.rotation.y = Math.sin(w.phase * 0.7) * 0.45;

          w.timer -= dt;
          if (w.timer <= 0) {
            chooseNextActivity(w, base);
          }
        }

        if (idx === 0) {
          simPlumbob.visible = w.group.visible;
          simPlumbob.position.set(
            w.group.position.x,
            w.group.position.y + (w.activity === "sleeping_in_bed" ? 0.55 : 1.02) + Math.sin(elapsedMs * 0.005) * 0.04,
            w.group.position.z
          );
          simPlumbob.rotation.y += dt * 2.8;
        }
      });

      updateDialogFollowCamera();
      renderer.render(scene, camera);
    }

    return {
      rebuildBuilding,
      rebuildWalkers,
      startSkyDescent,
      zoomIn,
      zoomOut,
      resetZoom,
      setWallsVisible,
      setRoofVisible,
      updateLightingAndWeather,
      handleResize,
      updateFrame
    };
  }

  global.KosScene3D = {
    createSceneController
  };
})(window);
