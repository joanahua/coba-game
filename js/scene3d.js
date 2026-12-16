(function (global) {
  "use strict";

  const ROOM_WIDTH = 2.45;
  const ROOM_DEPTH = 2.35;
  const CORRIDOR_DEPTH = 1.05;
  const BALCONY_DEPTH = 0.72;
  const FLOOR_HEIGHT = 2.25;
  const SIM_MINUTES_PER_REAL_SECOND = 24;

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
      const puff2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 1
