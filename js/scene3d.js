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
    scene.background = new THREE.Color(0x7dd3fc);
    scene.fog = new THREE.FogExp2(0xbae6fd, 0.018);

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

    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x4d7c0f, 1.05);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.65);
    sunLight.position.set(11, 19, 13);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 55;
    const d = 14;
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

      const ground = new THREE.Mesh(new THREE.BoxGeometry(36, 0.6, 28), lawnMat);
      ground.position.set(0, -0.3, 1.2);
      ground.receiveShadow = true;
      yardGroup.add(ground);

      const gardenBedLeft = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 1.7), lushLawnMat);
      gardenBedLeft.position.set(-4.6, 0.04, 3.3);
      gardenBedLeft.receiveShadow = true;
      yardGroup.add(gardenBedLeft);

      const gardenBedRight = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 1.7), lushLawnMat);
      gardenBedRight.position.set(4.6, 0.04, 3.3);
      gardenBedRight.receiveShadow = true;
      yardGroup.add(gardenBedRight);

      for (let i = 0; i < 4; i += 1) {
        const stone = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.05, 0.45), stoneMat);
        stone.position.set(0, 0.025, 2.2 + i * 0.72);
        stone.receiveShadow = true;
        yardGroup.add(stone);
      }

      for (let i = 0; i < 16; i += 1) {
        const isLeft = i < 8;
        const bx = isLeft ? -6.0 + (i % 4) * 0.9 : 3.3 + (i % 4) * 0.9;
        const bz = 2.8 + Math.floor((i % 8) / 4) * 0.95;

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
        [-6.9, 0.5, 1.15],
        [6.9, 0.4, 1.25],
        [-7.2, -2.2, 1.05],
        [7.2, -2.0, 1.1]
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

      for (let x = -7.5; x <= 7.5; x += 0.9) {
        if (Math.abs(x) < 0.8) continue;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.65, 0.1), fenceMat);
        post.position.set(x, 0.325, 4.35);
        post.castShadow = true;
        yardGroup.add(post);
      }
      const railLeft = new THREE.Mesh(new THREE.BoxGeometry(6.7, 0.08, 0.06), fenceMat);
      railLeft.position.set(-4.15, 0.45, 4.35);
      railLeft.castShadow = true;
      yardGroup.add(railLeft);

      const railRight = new THREE.Mesh(new THREE.BoxGeometry(6.7, 0.08, 0.06), fenceMat);
      railRight.position.set(4.15, 0.45, 4.35);
      railRight.castShadow = true;
      yardGroup.add(railRight);

      const road = new THREE.Mesh(new THREE.BoxGeometry(36, 0.08, 2.5), roadMat);
      road.position.set(0, 0.04, 6.2);
      road.receiveShadow = true;
      yardGroup.add(road);

      for (let lx = -14; lx <= 14; lx += 2.4) {
        const dash = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.09, 0.1), roadLineMat);
        dash.position.set(lx, 0.045, 6.2);
        yardGroup.add(dash);
      }
    }

    buildYardAndSurroundings();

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
      cloudGroup.position.set(-6 + i * 2.2, 13.5 + (i % 2) * 2.2, -3 + (i % 3) * 1.4);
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

    function getOutsideSpot(role, index) {
      const spread = ((index % 5) - 2) * 1.55;
      if (role === "Kerja") {
        // Area kerja / jalan depan kanan
        return { x: 2.2 + spread * 0.7, y: 0.08, z: 4.95, lookX: 5.0, lookZ: 5.5 };
      }
      if (role === "Kuliah") {
        // Area kuliah / jalan depan kiri
        return { x: -2.2 + spread * 0.7, y: 0.08, z: 4.95, lookX: -5.0, lookZ: 5.5 };
      }
      // Main / santai di halaman & sekitar taman
      return { x: spread * 0.9, y: 0.08, z: 3.55, lookX: 0, lookZ: 5.5 };
    }

    function getActivitySpot(basePos, spotType) {
      if (spotType === "desk") {
        return { x: basePos.x + 0.56, y: basePos.y, z: basePos.z - 0.12, lookX: basePos.x + 0.56, lookZ: basePos.z - 0.52 };
      }
      if (spotType === "bed") {
        return { x: basePos.x - 0.48, y: basePos.y, z: basePos.z + 0.44, lookX: basePos.x - 0.48, lookZ: basePos.z - 0.25 };
      }
      return {
        x: basePos.x + (Math.random() * 0.45 - 0.225),
        y: basePos.y,
        z: basePos.z + 0.28 + (Math.random() * 0.3 - 0.15),
        lookX: basePos.x,
        lookZ: basePos.z + 1.0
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

      const wallMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.45,
        transparent: true,
        opacity: 0.36,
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
        opacity: 0.48,
        depthWrite: false
      });
      const frameMat = new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.45,
        transparent: true,
        opacity: 0.32,
        depthWrite: false
      });

      const slabMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 });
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

      for (let floor = 0; floor < gameState.floors; floor += 1) {
        const floorY = floor * FLOOR_HEIGHT;
        const wallHeight = FLOOR_HEIGHT - 0.22;

        const slab = new THREE.Mesh(new THREE.BoxGeometry(totalWidth, 0.22, totalDepth), slabMat);
        slab.position.set(0, floorY + 0.11, 0.2);
        slab.castShadow = true;
        slab.receiveShadow = true;
        buildingGroup.add(slab);

        const backWall = new THREE.Mesh(new THREE.BoxGeometry(totalWidth, wallHeight, 0.18), wallMat);
        backWall.position.set(0, floorY + 0.22 + wallHeight / 2, 0.2 - ROOM_DEPTH / 2);
        wallsGroup.add(backWall);

        const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, wallHeight, ROOM_DEPTH), wallMat);
        leftWall.position.set(-totalWidth / 2 + 0.09, floorY + 0.22 + wallHeight / 2, 0.2);
        wallsGroup.add(leftWall);

        const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, wallHeight, ROOM_DEPTH), wallMat);
        rightWall.position.set(totalWidth / 2 - 0.09, floorY + 0.22 + wallHeight / 2, 0.2);
        wallsGroup.add(rightWall);

        for (let col = 0; col <= gameState.colsPerFloor; col += 1) {
          const px = -totalWidth / 2 + 0.25 + col * ROOM_WIDTH;
          const divWall = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, wallHeight - 0.02, ROOM_DEPTH - 0.1),
            partitionMat
          );
          divWall.position.set(px, floorY + 0.22 + (wallHeight - 0.02) / 2, 0.2);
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
            new THREE.BoxGeometry(ROOM_WIDTH - 0.22, 0.06, ROOM_DEPTH - 0.24),
            new THREE.MeshStandardMaterial({ color: floorColor, roughness: 0.65 })
          );
          floorMesh.position.set(pos.x, pos.y + 0.03, pos.z);
          floorMesh.receiveShadow = true;
          floorMesh.userData.roomId = room.id;
          buildingGroup.add(floorMesh);
          roomHitMeshes.push(floorMesh);

          const rug = new THREE.Mesh(
            new THREE.BoxGeometry(1.15, 0.02, 0.85),
            new THREE.MeshStandardMaterial({ color: room.level >= 2 ? 0x38bdf8 : 0xfbbf24, roughness: 0.9 })
          );
          rug.position.set(pos.x + 0.05, pos.y + 0.07, pos.z + 0.35);
          rug.receiveShadow = true;
          buildingGroup.add(rug);

          const frontZ = pos.z + ROOM_DEPTH / 2 - 0.08;
          const doorWidth = 0.65;
          const sideWidth = Math.max(0.2, (ROOM_WIDTH - 0.18 - doorWidth) / 2);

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

          const door = new THREE.Mesh(
            new THREE.BoxGeometry(doorWidth - 0.06, wallHeight - 0.46, 0.08),
            doorMat
          );
          door.position.set(pos.x, pos.y + (wallHeight - 0.46) / 2, frontZ);
          wallsGroup.add(door);

          const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.14, 1.12), bedFrameMat);
          bedFrame.position.set(pos.x - 0.48, pos.y + 0.1, pos.z - 0.25);
          bedFrame.castShadow = true;
          buildingGroup.add(bedFrame);

          const mattress = new THREE.Mesh(
            new THREE.BoxGeometry(0.92, 0.14, 1.04),
            new THREE.MeshStandardMaterial({ color: room.level >= 2 ? 0x0284c7 : 0x64748b, roughness: 0.78 })
          );
          mattress.position.set(pos.x - 0.48, pos.y + 0.22, pos.z - 0.25);
          mattress.castShadow = true;
          buildingGroup.add(mattress);

          const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.24), pillowMat);
          pillow.position.set(pos.x - 0.48, pos.y + 0.32, pos.z - 0.62);
          pillow.castShadow = true;
          buildingGroup.add(pillow);

          const desk = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.34, 0.48), deskMat);
          desk.position.set(pos.x + 0.56, pos.y + 0.2, pos.z - 0.52);
          desk.castShadow = true;
          buildingGroup.add(desk);

          const laptopBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.18), laptopMat);
          laptopBase.position.set(pos.x + 0.56, pos.y + 0.382, pos.z - 0.48);
          laptopBase.castShadow = true;
          buildingGroup.add(laptopBase);

          const laptopScreen = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.02), screenGlowMat);
          laptopScreen.position.set(pos.x + 0.56, pos.y + 0.45, pos.z - 0.56);
          laptopScreen.rotation.x = -0.22;
          buildingGroup.add(laptopScreen);
        }
      }

      const topY = gameState.floors * FLOOR_HEIGHT + 0.12;
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(totalWidth + 0.28, 0.26, totalDepth + 0.24),
        roofMat
      );
      roof.position.set(0, topY + 0.13, 0.2);
      roof.castShadow = true;
      roofGroup.add(roof);

      const roofTrim = new THREE.Mesh(
        new THREE.BoxGeometry(totalWidth + 0.36, 0.07, totalDepth + 0.32),
        roofTrimMat
      );
      roofTrim.position.set(0, topY + 0.03, 0.2);
      roofGroup.add(roofTrim);

      wallsGroup.visible = gameState.showWalls;
      roofGroup.visible = gameState.showRoof;
    }

    function createSimsCharacter(shirtHex, index) {
      const group = new THREE.Group();

      const skinTones = [0xfde68a, 0xfcd34d, 0xd97706, 0xfef3c7];
      const hairColors = [0x1e293b, 0x451a03, 0x7c2d12, 0x334155];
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

      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.18), shirtMat);
      torso.position.y = 0.38;
      torso.castShadow = true;
      group.add(torso);

      const headGroup = new THREE.Group();
      headGroup.position.set(0, 0.66, 0);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.23, 0.23), skinMat);
      head.castShadow = true;
      headGroup.add(head);

      const hair = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.085, 0.25), hairMat);
      hair.position.y = 0.125;
      hair.castShadow = true;
      headGroup.add(hair);

      const leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.02), eyeMat);
      leftEye.position.set(-0.055, 0.01, 0.12);
      headGroup.add(leftEye);

      const rightEye = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.02), eyeMat);
      rightEye.position.set(0.055, 0.01, 0.12);
      headGroup.add(rightEye);

      group.add(headGroup);

      const armGeo = new THREE.BoxGeometry(0.08, 0.28, 0.08);
      const leftArm = new THREE.Mesh(armGeo, shirtMat);
      leftArm.position.set(-0.2, 0.4, 0);
      leftArm.castShadow = true;
      group.add(leftArm);

      const rightArm = new THREE.Mesh(armGeo, shirtMat);
      rightArm.position.set(0.2, 0.4, 0);
      rightArm.castShadow = true;
      group.add(rightArm);

      const legGeo = new THREE.BoxGeometry(0.1, 0.2, 0.1);
      const leftLeg = new THREE.Mesh(legGeo, pantsMat);
      leftLeg.position.set(-0.08, 0.11, 0);
      leftLeg.castShadow = true;
      group.add(leftLeg);

      const rightLeg = new THREE.Mesh(legGeo, pantsMat);
      rightLeg.position.set(0.08, 0.11, 0);
      rightLeg.castShadow = true;
      group.add(rightLeg);

      const shoeGeo = new THREE.BoxGeometry(0.105, 0.05, 0.14);
      const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
      leftShoe.position.set(-0.08, 0.025, 0.02);
      group.add(leftShoe);

      const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
      rightShoe.position.set(0.08, 0.025, 0.02);
      group.add(rightShoe);

      return { group, headGroup, leftArm, rightArm, leftLeg, rightLeg };
    }

    function rebuildWalkers() {
      walkers.forEach((w) => scene.remove(w.group));
      walkers.length = 0;

      let simIndex = 0;
      gameState.rooms.forEach((room) => {
        if (!room.tenant) return;
        const pos = getRoomWorldPosition(room);
        const charParts = createSimsCharacter(room.tenant.color, simIndex);
        const startSpot = getActivitySpot(pos, "idle");

        charParts.group.position.set(startSpot.x, startSpot.y, startSpot.z);
        scene.add(charParts.group);

        walkers.push({
          room,
          index: simIndex,
          ...charParts,
          activity: "idle_looking",
          nextActivity: "desk",
          tx: startSpot.x,
          ty: startSpot.y,
          tz: startSpot.z,
          lookX: startSpot.lookX,
          lookZ: startSpot.lookZ,
          phase: Math.random() * 6,
          timer: 1.0 + Math.random() * 1.3
        });

        simIndex += 1;
      });

      simPlumbob.visible = walkers.length > 0;
    }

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
      return new THREE.Vector3(0, (gameState.floors - 1) * FLOOR_HEIGHT * 0.45 + 0.7, 0.5);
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
      const hits = raycaster.intersectObjects(roomHitMeshes);
      if (hits.length > 0 && hits[0].object.userData.roomId) {
        if (typeof onSelectRoom === "function") {
          onSelectRoom(hits[0].object.userData.roomId);
        }
      }
    });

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
        scene.fog.color.setHex(0x64748b);
        sunLight.intensity = 0.72;
        sunLight.color.setHex(0xcbd5e1);
      } else if (isNight) {
        scene.background = new THREE.Color(0x1e293b);
        scene.fog.color.setHex(0x1e293b);
        sunLight.intensity = 0.55;
        sunLight.color.setHex(0x93c5fd);
      } else if (isEvening) {
        scene.background = new THREE.Color(0xfdba74);
        scene.fog.color.setHex(0xfdba74);
        sunLight.intensity = 1.15;
        sunLight.color.setHex(0xffedd5);
      } else {
        scene.background = new THREE.Color(0x7dd3fc);
        scene.fog.color.setHex(0xbae6fd);
        sunLight.intensity = 1.65;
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

    function chooseNextActivity(w, basePos) {
      const isOutsideNow = w.activity.startsWith("outside_") || w.activity === "returning_home";
      if (isOutsideNow) {
        // Balik menyang kamar sawise kerja/kuliah/main
        const spot = getActivitySpot(basePos, "idle");
        w.nextActivity = "idle_looking";
        w.tx = spot.x;
        w.ty = spot.y;
        w.tz = spot.z;
        w.lookX = spot.lookX;
        w.lookZ = spot.lookZ;
        w.activity = "walking_to_spot";
        return;
      }

      const roll = Math.random();
      if (roll < 0.35) {
        // Keluar kos untuk kerja, kuliah, atau main sesuai role penghuni
        const role = (w.room.tenant && w.room.tenant.role) || "Main";
        const outSpot = getOutsideSpot(role, w.index);
        w.tx = outSpot.x;
        w.ty = outSpot.y;
        w.tz = outSpot.z;
        w.lookX = outSpot.lookX;
        w.lookZ = outSpot.lookZ;

        if (role === "Kerja") w.nextActivity = "outside_work";
        else if (role === "Kuliah") w.nextActivity = "outside_study";
        else w.nextActivity = "outside_hangout";

        w.activity = "walking_to_spot";
      } else if (roll < 0.62) {
        w.nextActivity = "working_at_desk";
        const spot = getActivitySpot(basePos, "desk");
        w.tx = spot.x;
        w.ty = spot.y;
        w.tz = spot.z;
        w.lookX = spot.lookX;
        w.lookZ = spot.lookZ;
        w.activity = "walking_to_spot";
      } else if (roll < 0.84) {
        w.nextActivity = "resting_on_bed";
        const spot = getActivitySpot(basePos, "bed");
        w.tx = spot.x;
        w.ty = spot.y;
        w.tz = spot.z;
        w.lookX = spot.lookX;
        w.lookZ = spot.lookZ;
        w.activity = "walking_to_spot";
      } else {
        w.nextActivity = "idle_looking";
        const spot = getActivitySpot(basePos, "idle");
        w.tx = spot.x;
        w.ty = spot.y;
        w.tz = spot.z;
        w.lookX = spot.lookX;
        w.lookZ = spot.lookZ;
        w.activity = "walking_to_spot";
      }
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
        if (cloud.position.x > 9.5) {
          cloud.position.x = -9.5;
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

      walkers.forEach((w, idx) => {
        const base = getRoomWorldPosition(w.room);

        if (w.activity === "walking_to_spot") {
          const dx = w.tx - w.group.position.x;
          const dy = w.ty - w.group.position.y;
          const dz = w.tz - w.group.position.z;
          const distXZ = Math.hypot(dx, dz);

          if (distXZ > 0.05 || Math.abs(dy) > 0.05) {
            const speed = 1.65;
            const step = Math.min(Math.hypot(dx, dy, dz), speed * dt);
            const totalDist = Math.max(0.0001, Math.hypot(dx, dy, dz));
            w.group.position.x += (dx / totalDist) * step;
            w.group.position.y += (dy / totalDist) * step;
            w.group.position.z += (dz / totalDist) * step;

            if (distXZ > 0.01) {
              w.group.rotation.y = Math.atan2(dx, dz);
            }

            w.phase += dt * 12;
            const swing = Math.sin(w.phase) * 0.58;
            w.leftLeg.rotation.x = swing;
            w.rightLeg.rotation.x = -swing;
            w.leftArm.rotation.x = -swing * 0.78;
            w.rightArm.rotation.x = swing * 0.78;
            w.headGroup.rotation.x = 0;
            w.headGroup.rotation.y = 0;
          } else {
            w.group.position.set(w.tx, w.ty, w.tz);
            w.group.rotation.y = Math.atan2(w.lookX - w.group.position.x, w.lookZ - w.group.position.z);
            w.activity = w.nextActivity;
            // Waktu aktivitas dipercepat supaya pergantian kerja/kuliah/main terasa hidup
            w.timer = 1.8 + Math.random() * 2.0;
          }
        } else if (w.activity === "working_at_desk" || w.activity === "outside_work") {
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
        } else if (w.activity === "outside_study") {
          w.phase += dt * 9;
          w.leftLeg.rotation.x = 0;
          w.rightLeg.rotation.x = 0;
          w.headGroup.rotation.x = 0.2;
          w.headGroup.rotation.y = 0;
          w.leftArm.rotation.x = -0.65;
          w.rightArm.rotation.x = -0.55 + Math.sin(w.phase) * 0.12;

          w.timer -= dt;
          if (w.timer <= 0) {
            chooseNextActivity(w, base);
          }
        } else if (w.activity === "outside_hangout") {
          w.phase += dt * 6;
          w.leftLeg.rotation.x = 0;
          w.rightLeg.rotation.x = 0;
          w.leftArm.rotation.x = Math.sin(w.phase) * 0.25;
          w.rightArm.rotation.x = -Math.sin(w.phase) * 0.25;
          w.headGroup.rotation.x = -0.05;
          w.headGroup.rotation.y = Math.sin(w.phase * 0.6) * 0.45;

          w.timer -= dt;
          if (w.timer <= 0) {
            chooseNextActivity(w, base);
          }
        } else if (w.activity === "resting_on_bed") {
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
          simPlumbob.visible = true;
          simPlumbob.position.set(
            w.group.position.x,
            w.group.position.y + 1.04 + Math.sin(elapsedMs * 0.005) * 0.04,
            w.group.position.z
          );
          simPlumbob.rotation.y += dt * 2.8;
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
