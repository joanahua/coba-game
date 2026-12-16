(function (global) {
  "use strict";

  const ROOM_WIDTH = 2.45;
  const ROOM_DEPTH = 2.35;
  const FLOOR_HEIGHT = 2.15;

  function createSceneController(container, gameState, onSelectRoom) {
    if (!global.THREE) {
      throw new Error("Three.js is required to initialize KOS SIMULATOR 3D.");
    }

    const THREE = global.THREE;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x93c5fd);

    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      240
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    container.appendChild(renderer.domElement);

    // Lighting setup
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x4d7c0f, 0.95);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.45);
    sunLight.position.set(10, 18, 12);
    sunLight.castShadow = true;
    scene.add(sunLight);

    // Ground & front road
    const ground = new THREE.Mesh(
      new THREE.BoxGeometry(30, 0.6, 24),
      new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.85 })
    );
    ground.position.set(0, -0.3, 0.8);
    ground.receiveShadow = true;
    scene.add(ground);

    const road = new THREE.Mesh(
      new THREE.BoxGeometry(30, 0.08, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 })
    );
    road.position.set(0, 0.04, 5.6);
    road.receiveShadow = true;
    scene.add(road);

    // Building groups
    const buildingGroup = new THREE.Group();
    const wallsGroup = new THREE.Group();
    const roofGroup = new THREE.Group();
    scene.add(buildingGroup);
    scene.add(wallsGroup);
    scene.add(roofGroup);

    // Selection Plumbob
    const plumbob = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.3, 0),
      new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: 0x15803d,
        emissiveIntensity: 0.45
      })
    );
    plumbob.scale.set(0.85, 1.45, 0.85);
    scene.add(plumbob);

    // Sky clouds
    const clouds = [];
    for (let i = 0; i < 6; i += 1) {
      const cloud = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.95 + (i % 3) * 0.2, 1),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 })
      );
      cloud.position.set(-5 + i * 2.1, 13 + (i % 2) * 2.2, -2 + (i % 3) * 1.5);
      scene.add(cloud);
      clouds.push(cloud);
    }

    // Rain streaks for Rainy weather
    const rainCount = 120;
    const rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i += 1) {
      rainPositions[i * 3] = (Math.random() - 0.5) * 20;
      rainPositions[i * 3 + 1] = Math.random() * 14;
      rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 14 + 1;
    }
    const rainGeometry = new THREE.BufferGeometry();
    rainGeometry.setAttribute("position", new THREE.BufferAttribute(rainPositions, 3));
    const rainPoints = new THREE.Points(
      rainGeometry,
      new THREE.PointsMaterial({ color: 0xe0f2fe, size: 0.14, transparent: true, opacity: 0.75 })
    );
    rainPoints.visible = false;
    scene.add(rainPoints);

    let roomHitMeshes = [];
    const roomWorldMap = new Map();
    const walkers = [];

    function getRoomWorldPosition(room) {
      const totalWidth = gameState.colsPerFloor * ROOM_WIDTH;
      return {
        x: -totalWidth / 2 + (room.col + 0.5) * ROOM_WIDTH,
        y: room.floor * FLOOR_HEIGHT + 0.12,
        z: 0.2
      };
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

      const totalWidth = gameState.colsPerFloor * ROOM_WIDTH + 0.5;
      const totalDepth = ROOM_DEPTH + 0.9;

      const wallMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 });
      const partitionMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });
      const slabMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.75 });
      const roofMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.65 });
      const doorMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.7 });
      const deskMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75 });

      for (let floor = 0; floor < gameState.floors; floor += 1) {
        const floorY = floor * FLOOR_HEIGHT;
        const wallHeight = FLOOR_HEIGHT - 0.22;

        // Floor slab
        const slab = new THREE.Mesh(
          new THREE.BoxGeometry(totalWidth, 0.22, totalDepth),
          slabMat
        );
        slab.position.set(0, floorY + 0.11, 0.2);
        slab.castShadow = true;
        slab.receiveShadow = true;
        buildingGroup.add(slab);

        // Rear wall
        const backWall = new THREE.Mesh(
          new THREE.BoxGeometry(totalWidth, wallHeight, 0.18),
          wallMat
        );
        backWall.position.set(0, floorY + 0.22 + wallHeight / 2, 0.2 - ROOM_DEPTH / 2);
        backWall.castShadow = true;
        backWall.receiveShadow = true;
        wallsGroup.add(backWall);

        // Left & right side walls
        const leftWall = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, wallHeight, ROOM_DEPTH),
          wallMat
        );
        leftWall.position.set(-totalWidth / 2 + 0.09, floorY + 0.22 + wallHeight / 2, 0.2);
        leftWall.castShadow = true;
        wallsGroup.add(leftWall);

        const rightWall = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, wallHeight, ROOM_DEPTH),
          wallMat
        );
        rightWall.position.set(totalWidth / 2 - 0.09, floorY + 0.22 + wallHeight / 2, 0.2);
        rightWall.castShadow = true;
        wallsGroup.add(rightWall);

        // Partition walls between rooms
        for (let col = 0; col <= gameState.colsPerFloor; col += 1) {
          const px = -totalWidth / 2 + 0.25 + col * ROOM_WIDTH;
          const divWall = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, wallHeight - 0.02, ROOM_DEPTH - 0.1),
            partitionMat
          );
          divWall.position.set(px, floorY + 0.22 + (wallHeight - 0.02) / 2, 0.2);
          divWall.castShadow = true;
          wallsGroup.add(divWall);
        }

        // Enclosed rooms with front doorway & furniture
        for (let col = 0; col < gameState.colsPerFloor; col += 1) {
          const room = gameState.rooms.find((r) => r.floor === floor && r.col === col);
          if (!room) continue;

          const pos = getRoomWorldPosition(room);
          roomWorldMap.set(room.id, pos);

          const isSelected = room.id === gameState.selectedRoomId;
          const floorColor = isSelected ? 0x86efac : (room.condition < 50 ? 0xfecaca : 0xfef3c7);

          const floorMesh = new THREE.Mesh(
            new THREE.BoxGeometry(ROOM_WIDTH - 0.22, 0.06, ROOM_DEPTH - 0.24),
            new THREE.MeshStandardMaterial({ color: floorColor })
          );
          floorMesh.position.set(pos.x, pos.y + 0.03, pos.z);
          floorMesh.receiveShadow = true;
          floorMesh.userData.roomId = room.id;
          buildingGroup.add(floorMesh);
          roomHitMeshes.push(floorMesh);

          const frontZ = pos.z + ROOM_DEPTH / 2 - 0.08;
          const doorWidth = 0.65;
          const sideWidth = Math.max(0.2, (ROOM_WIDTH - 0.18 - doorWidth) / 2);

          const frontLeft = new THREE.Mesh(
            new THREE.BoxGeometry(sideWidth, wallHeight - 0.02, 0.14),
            partitionMat
          );
          frontLeft.position.set(
            pos.x - doorWidth / 2 - sideWidth / 2,
            pos.y + (wallHeight - 0.02) / 2,
            frontZ
          );
          frontLeft.castShadow = true;
          wallsGroup.add(frontLeft);

          const frontRight = new THREE.Mesh(
            new THREE.BoxGeometry(sideWidth, wallHeight - 0.02, 0.14),
            partitionMat
          );
          frontRight.position.set(
            pos.x + doorWidth / 2 + sideWidth / 2,
            pos.y + (wallHeight - 0.02) / 2,
            frontZ
          );
          frontRight.castShadow = true;
          wallsGroup.add(frontRight);

          const lintel = new THREE.Mesh(
            new THREE.BoxGeometry(doorWidth, 0.42, 0.14),
            partitionMat
          );
          lintel.position.set(pos.x, pos.y + (wallHeight - 0.02) - 0.21, frontZ);
          lintel.castShadow = true;
          wallsGroup.add(lintel);

          const door = new THREE.Mesh(
            new THREE.BoxGeometry(doorWidth - 0.06, wallHeight - 0.46, 0.08),
            doorMat
          );
          door.position.set(pos.x, pos.y + (wallHeight - 0.46) / 2, frontZ);
          door.castShadow = true;
          wallsGroup.add(door);

          // Bed & study desk inside room
          const bed = new THREE.Mesh(
            new THREE.BoxGeometry(0.95, 0.26, 1.1),
            new THREE.MeshStandardMaterial({ color: room.level >= 2 ? 0x0284c7 : 0x64748b })
          );
          bed.position.set(pos.x - 0.48, pos.y + 0.16, pos.z - 0.25);
          bed.castShadow = true;
          buildingGroup.add(bed);

          const desk = new THREE.Mesh(
            new THREE.BoxGeometry(0.58, 0.36, 0.46),
            deskMat
          );
          desk.position.set(pos.x + 0.56, pos.y + 0.21, pos.z - 0.52);
          desk.castShadow = true;
          buildingGroup.add(desk);
        }
      }

      // Roof above top floor
      const topY = gameState.floors * FLOOR_HEIGHT + 0.12;
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(totalWidth + 0.25, 0.26, totalDepth + 0.2),
        roofMat
      );
      roof.position.set(0, topY + 0.13, 0.2);
      roof.castShadow = true;
      roofGroup.add(roof);

      wallsGroup.visible = gameState.showWalls;
      roofGroup.visible = gameState.showRoof;
    }

    function rebuildWalkers() {
      walkers.forEach((w) => scene.remove(w.group));
      walkers.length = 0;

      gameState.rooms.forEach((room) => {
        if (!room.tenant) return;
        const pos = getRoomWorldPosition(room);
        const group = new THREE.Group();

        const body = new THREE.Mesh(
          new THREE.CylinderGeometry(0.15, 0.17, 0.48, 10),
          new THREE.MeshStandardMaterial({ color: room.tenant.color })
        );
        body.position.y = 0.24;
        body.castShadow = true;
        group.add(body);

        const head = new THREE.Mesh(
          new THREE.SphereGeometry(0.15, 12, 12),
          new THREE.MeshStandardMaterial({ color: 0xfde68a })
        );
        head.position.y = 0.62;
        head.castShadow = true;
        group.add(head);

        group.position.set(pos.x, pos.y, pos.z + 0.15);
        scene.add(group);

        walkers.push({
          room,
          group,
          tx: pos.x,
          tz: pos.z + 0.15,
          phase: Math.random() * 6,
          wait: 0.6 + Math.random() * 1.2
        });
      });
    }

    // Camera zoom-only controller (no orbit behind the house)
    let zoomFactor = 1.0;
    let isDescending = false;
    let descentProgress = 0;
    const skyStartPos = new THREE.Vector3(0, 26, 15);

    function getTargetCameraPosition() {
      const yCenter = (gameState.floors - 1) * FLOOR_HEIGHT * 0.5 + 0.8;
      const distance = (11.5 + (gameState.floors - 1) * 2.2 + (gameState.colsPerFloor - 3) * 1.8) / zoomFactor;
      return new THREE.Vector3(0, yCenter + distance * 0.55, distance * 0.88);
    }

    function getCameraLookTarget() {
      return new THREE.Vector3(0, (gameState.floors - 1) * FLOOR_HEIGHT * 0.45 + 0.7, 0.4);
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

    // Room raycast selection
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    container.addEventListener("click", (e) => {
      const rect = container.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(roomHitMeshes);
      if (hits.length > 0 && hits[0].object.userData.roomId) {
        if (typeof onSelectRoom === "function") {
          onSelectRoom(hits[0].object.userData.roomId);
        }
      }
    });

    // WIB clock & sunlight/weather
    function getWibTime() {
      try {
        const parts = new Intl.DateTimeFormat("en-GB", {
          timeZone: "Asia/Jakarta",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false
        }).formatToParts(new Date());
        const hour = Number(parts.find((p) => p.type === "hour").value);
        const minute = Number(parts.find((p) => p.type === "minute").value);
        return {
          hour,
          minute,
          formatted: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")} WIB`
        };
      } catch (_) {
        const now = new Date();
        const hour = now.getHours();
        const minute = now.getMinutes();
        return {
          hour,
          minute,
          formatted: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")} WIB`
        };
      }
    }

    function updateLightingAndWeather() {
      const wib = getWibTime();
      const isRainy = gameState.weather === "Rainy";
      const isNight = wib.hour >= 18 || wib.hour < 5;
      const isEvening = wib.hour >= 15 && wib.hour < 18;

      rainPoints.visible = isRainy;

      if (isRainy) {
        scene.background = new THREE.Color(0x64748b);
        sunLight.intensity = 0.65;
        sunLight.color.setHex(0xcbd5e1);
      } else if (isNight) {
        scene.background = new THREE.Color(0x1e293b);
        sunLight.intensity = 0.5;
        sunLight.color.setHex(0x93c5fd);
      } else if (isEvening) {
        scene.background = new THREE.Color(0xfdba74);
        sunLight.intensity = 1.05;
        sunLight.color.setHex(0xffedd5);
      } else {
        scene.background = new THREE.Color(0x7dd3fc);
        sunLight.intensity = 1.45;
        sunLight.color.setHex(0xfffbeb);
      }

      return wib;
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

    function updateFrame(dt, elapsedMs) {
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
        cloud.position.x += dt * (0.28 + idx * 0.04);
        if (cloud.position.x > 8.5) {
          cloud.position.x = -8.5;
        }
      });

      if (rainPoints.visible) {
        const attr = rainGeometry.getAttribute("position");
        for (let i = 0; i < rainCount; i += 1) {
          let y = attr.getY(i) - dt * 11;
          if (y < 0.1) y = 14;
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

      walkers.forEach((w) => {
        const base = getRoomWorldPosition(w.room);
        const dx = w.tx - w.group.position.x;
        const dz = w.tz - w.group.position.z;
        const dist = Math.hypot(dx, dz);

        if (dist > 0.04) {
          const step = Math.min(dist, 1.1 * dt);
          w.group.position.x += (dx / dist) * step;
          w.group.position.z += (dz / dist) * step;
          w.phase += dt * 10;
          w.group.position.y = base.y + Math.abs(Math.sin(w.phase)) * 0.05;
        } else {
          w.group.position.y = base.y;
          w.wait -= dt;
          if (w.wait <= 0) {
            w.tx = base.x + (Math.random() * 1.1 - 0.55);
            w.tz = base.z + (Math.random() * 0.9 - 0.45);
            w.wait = 1.0 + Math.random() * 1.6;
          }
        }
      });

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
