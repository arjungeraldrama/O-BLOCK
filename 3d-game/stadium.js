const FIELD_LENGTH = 120;
const FIELD_WIDTH = 53.33;
const HALF_LENGTH = FIELD_LENGTH / 2;
const HALF_WIDTH = FIELD_WIDTH / 2;

function box(THREE, width, height, depth, material, x, y, z) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    return mesh;
}

function addGoalpost(THREE, scene, x, direction, material) {
    const pole = new THREE.Group();
    pole.position.set(x, 0, 0);
    scene.add(pole);

    const upright = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 8.5, 10), material);
    upright.position.set(0, 4.25, 0);
    upright.castShadow = true;
    pole.add(upright);

    const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 11, 10), material);
    crossbar.rotation.x = Math.PI / 2;
    crossbar.position.set(0, 3.2, 0);
    crossbar.castShadow = true;
    pole.add(crossbar);

    [-1, 1].forEach((side) => {
        const prong = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 7.5, 10), material);
        prong.position.set(0, 6.95, side * 4.8);
        prong.castShadow = true;
        pole.add(prong);
    });

    const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.4, 8), material);
    brace.rotation.z = direction * Math.PI / 5;
    brace.position.set(-direction * 0.7, 1.9, 0);
    pole.add(brace);
}

function addYardNumbers(THREE, scene, lineX, number, material) {
    if (number === 0 || number === 50) return;
    const text = `${number}`;
    [-1, 1].forEach((side) => {
        const geometry = new THREE.PlaneGeometry(2.4, 2.4);
        const canvas = document.createElement("canvas");
        canvas.width = 128;
        canvas.height = 128;
        const context = canvas.getContext("2d");
        context.clearRect(0, 0, 128, 128);
        context.fillStyle = "#f4f4e8";
        context.font = "900 82px Arial";
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(text, 64, 64);
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        const numberMaterial = new THREE.MeshBasicMaterial({
            map: texture,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide
        });
        const numberMesh = new THREE.Mesh(geometry, numberMaterial);
        numberMesh.rotation.x = -Math.PI / 2;
        numberMesh.position.set(lineX + (lineX > 0 ? -2.6 : 2.6), 0.025, side * 18);
        if (lineX < 0) numberMesh.rotation.z = Math.PI;
        scene.add(numberMesh);
    });
}

function addHashMark(THREE, scene, x, z, material) {
    const mark = box(THREE, 0.16, 0.018, 0.9, material, x, 0.025, z);
    scene.add(mark);
}

function createStands(THREE, scene, materials) {
    const { concrete, seatBlue, seatRed, rail } = materials;
    const tierCount = 5;
    for (let tier = 0; tier < tierCount; tier++) {
        const height = 1.7 + tier * 0.75;
        const depth = 6.5 + tier * 1.5;
        const length = FIELD_LENGTH + 16 + tier * 3;
        const row = box(THREE, length, 1.6, depth, concrete, 0, height, HALF_WIDTH + 8 + depth / 2);
        scene.add(row);
        const farRow = row.clone();
        farRow.position.z = -(HALF_WIDTH + 8 + depth / 2);
        scene.add(farRow);

        const endLength = FIELD_WIDTH + 19 + tier * 3;
        [-1, 1].forEach((side) => {
            const end = box(THREE, depth, 1.6, endLength, concrete, side * (HALF_LENGTH + 8 + depth / 2), height, 0);
            scene.add(end);
        });

        const seatCount = Math.max(12, Math.floor(length / 3));
        for (let seat = 0; seat < seatCount; seat++) {
            const x = -length / 2 + (seat + 0.5) * length / seatCount;
            const color = (seat + tier) % 7 === 0 ? seatRed : seatBlue;
            [-1, 1].forEach((side) => {
                const block = box(THREE, 1.1, 0.45, 0.9, color, x, height + 1, side * (HALF_WIDTH + 8 + depth * 0.35));
                scene.add(block);
            });
        }

        const frontRail = box(THREE, length, 0.12, 0.12, rail, 0, height + 1.1, HALF_WIDTH + 8);
        const farRail = frontRail.clone();
        farRail.position.z = -(HALF_WIDTH + 8);
        scene.add(frontRail, farRail);
    }
}

export function createStadium(THREE, scene) {
    const materials = {
        turf: new THREE.MeshStandardMaterial({ color: 0x287a46, roughness: 0.92 }),
        turfLight: new THREE.MeshStandardMaterial({ color: 0x32844b, roughness: 0.9 }),
        endAway: new THREE.MeshStandardMaterial({ color: 0x174b72, roughness: 0.85 }),
        endHome: new THREE.MeshStandardMaterial({ color: 0x792f25, roughness: 0.85 }),
        line: new THREE.MeshStandardMaterial({ color: 0xe9eee3, roughness: 0.82 }),
        goal: new THREE.MeshStandardMaterial({ color: 0xffc928, metalness: 0.14, roughness: 0.42 }),
        concrete: new THREE.MeshStandardMaterial({ color: 0x263542, roughness: 0.86 }),
        seatBlue: new THREE.MeshStandardMaterial({ color: 0x317294, roughness: 0.65 }),
        seatRed: new THREE.MeshStandardMaterial({ color: 0xb44a35, roughness: 0.65 }),
        rail: new THREE.MeshStandardMaterial({ color: 0x87939b, metalness: 0.55, roughness: 0.42 })
    };

    const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(FIELD_LENGTH + 14, FIELD_WIDTH + 14),
        new THREE.MeshStandardMaterial({ color: 0x18251f, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.15;
    ground.receiveShadow = true;
    scene.add(ground);

    const turf = new THREE.Mesh(new THREE.PlaneGeometry(FIELD_LENGTH, FIELD_WIDTH), materials.turf);
    turf.rotation.x = -Math.PI / 2;
    turf.receiveShadow = true;
    scene.add(turf);

    const stripeWidth = 5;
    for (let stripe = 0; stripe < 24; stripe++) {
        if (stripe % 2 === 0) continue;
        const stripeMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(stripeWidth, FIELD_WIDTH),
            new THREE.MeshBasicMaterial({ color: 0x3c8b50, transparent: true, opacity: 0.34 })
        );
        stripeMesh.rotation.x = -Math.PI / 2;
        stripeMesh.position.set(-HALF_LENGTH + stripe * stripeWidth + stripeWidth / 2, 0.008, 0);
        scene.add(stripeMesh);
    }

    [-1, 1].forEach((side) => {
        const endZone = new THREE.Mesh(
            new THREE.PlaneGeometry(10, FIELD_WIDTH),
            side < 0 ? materials.endAway : materials.endHome
        );
        endZone.rotation.x = -Math.PI / 2;
        endZone.position.set(side * 55, 0.018, 0);
        scene.add(endZone);
    });

    for (let yard = 0; yard <= 100; yard += 10) {
        const x = -50 + yard;
        const yardLine = box(THREE, yard === 50 ? 0.34 : 0.22, 0.025, FIELD_WIDTH, materials.line, x, 0.028, 0);
        yardLine.material = yardLine.material.clone();
        yardLine.material.transparent = true;
        yardLine.material.opacity = yard === 50 ? 0.98 : 0.83;
        scene.add(yardLine);
        addYardNumbers(THREE, scene, x, Math.min(yard, 100 - yard), materials.line);
    }

    [-50, 50].forEach((x) => {
        scene.add(box(THREE, 0.45, 0.035, FIELD_WIDTH, materials.line, x, 0.035, 0));
    });

    [-1, 1].forEach((side) => {
        const sideline = box(THREE, FIELD_LENGTH, 0.025, 0.25, materials.line, 0, 0.03, side * HALF_WIDTH);
        scene.add(sideline);
        for (let yard = 0; yard <= 100; yard += 5) {
            const x = -50 + yard;
            addHashMark(THREE, scene, x, side * 20, materials.line);
        }
    });

    for (let yard = 0; yard <= 100; yard += 1) {
        const x = -50 + yard;
        addHashMark(THREE, scene, x, -4.4, materials.line);
        addHashMark(THREE, scene, x, 4.4, materials.line);
    }

    const endStripe = box(THREE, 0.4, 0.035, FIELD_WIDTH, materials.line, -60, 0.04, 0);
    const otherEndStripe = endStripe.clone();
    otherEndStripe.position.x = 60;
    scene.add(endStripe, otherEndStripe);

    addGoalpost(THREE, scene, -61.5, -1, materials.goal);
    addGoalpost(THREE, scene, 61.5, 1, materials.goal);

    createStands(THREE, scene, materials);

    const ambient = new THREE.HemisphereLight(0xdce9ff, 0x35402f, 1.7);
    scene.add(ambient);
    const keyLight = new THREE.DirectionalLight(0xfff1d3, 3.2);
    keyLight.position.set(-24, 48, 20);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.left = -90;
    keyLight.shadow.camera.right = 90;
    keyLight.shadow.camera.top = 80;
    keyLight.shadow.camera.bottom = -80;
    keyLight.shadow.bias = -0.00015;
    scene.add(keyLight);

    const fill = new THREE.DirectionalLight(0x9ac8ff, 0.9);
    fill.position.set(40, 30, -35);
    scene.add(fill);

    for (let i = 0; i < 4; i++) {
        const mast = new THREE.Mesh(
            new THREE.CylinderGeometry(0.14, 0.28, 25, 8),
            new THREE.MeshStandardMaterial({ color: 0x505c63, metalness: 0.6, roughness: 0.5 })
        );
        mast.position.set(i % 2 ? -69 : 69, 12.5, i < 2 ? -31 : 31);
        scene.add(mast);
        const flood = new THREE.SpotLight(0xe4efff, 520, 100, Math.PI / 4, 0.7, 1);
        flood.position.set(mast.position.x, 25.2, mast.position.z);
        flood.target.position.set(0, 0, 0);
        flood.castShadow = i === 0;
        flood.angle = 0.58;
        flood.penumbra = 0.6;
        scene.add(flood, flood.target);
    }

    return {
        length: FIELD_LENGTH,
        width: FIELD_WIDTH,
        halfLength: HALF_LENGTH,
        halfWidth: HALF_WIDTH,
        materials
    };
}
