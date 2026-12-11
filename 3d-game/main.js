import { Controller } from "./controller.js";
import { createStadium } from "./stadium.js";

const viewport = document.querySelector("#viewport");
const loading = document.querySelector("#loading");
let THREE;
try {
    THREE = await import("https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js");
} catch (primaryError) {
    try {
        THREE = await import("https://unpkg.com/three@0.169.0/build/three.module.js");
    } catch (fallbackError) {
        loading.textContent = "THREE.JS CDNS UNAVAILABLE · CHECK YOUR INTERNET CONNECTION";
        throw new AggregateError([primaryError, fallbackError], "Three.js could not load from either CDN.");
    }
}

const controllerStatus = document.querySelector("#controller-status");
const playCall = document.querySelector("#play-call");
const downDistance = document.querySelector("#down-distance");
const clockLabel = document.querySelector("#game-clock");
const receiverHud = document.querySelector("#receiver-hud");
const homeScoreLabel = document.querySelector("#home-score");
const awayScoreLabel = document.querySelector("#away-score");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x17232c);
scene.fog = new THREE.Fog(0x17232c, 95, 190);

const camera = new THREE.PerspectiveCamera(54, 1, 0.1, 260);
let renderer;
try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
} catch (error) {
    loading.textContent = "WEBGL IS UNAVAILABLE IN THIS BROWSER";
    throw error;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
viewport.appendChild(renderer.domElement);

const stadium = createStadium(THREE, scene);
const game = {
    timeRemaining: 180,
    quarter: 1,
    down: 1,
    yardsToGo: 10,
    ballOn: 48,
    lineX: -2,
    firstDownX: 8,
    playCount: 0,
    playActive: false,
    homeScore: 0,
    awayScore: 0,
    passTarget: null,
    pursuitDefender: 0
};

function makePlayer(teamColor, pantsColor, name) {
    const root = new THREE.Group();
    root.name = name;

    const jersey = new THREE.MeshStandardMaterial({ color: teamColor, roughness: 0.58 });
    const pants = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.7 });
    const helmet = new THREE.MeshStandardMaterial({ color: 0xe6e9ed, metalness: 0.12, roughness: 0.3 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x17212b, metalness: 0.22, roughness: 0.36 });
    const skin = new THREE.MeshStandardMaterial({ color: 0x8e5739, roughness: 0.8 });

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.48, 0.72, 5, 10), jersey);
    torso.position.y = 1.43;
    torso.castShadow = true;
    root.add(torso);

    const shoulderPads = new THREE.Mesh(new THREE.SphereGeometry(0.58, 14, 10), jersey);
    shoulderPads.scale.set(1, 0.62, 0.82);
    shoulderPads.position.y = 1.82;
    shoulderPads.castShadow = true;
    root.add(shoulderPads);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.31, 16, 12), skin);
    head.position.set(0.05, 2.07, 0);
    head.castShadow = true;
    root.add(head);

    const helmetShell = new THREE.Mesh(new THREE.SphereGeometry(0.41, 18, 14), helmet);
    helmetShell.scale.set(1.05, 0.86, 1.05);
    helmetShell.position.set(0.04, 2.15, 0);
    helmetShell.castShadow = true;
    root.add(helmetShell);

    const faceMask = new THREE.Group();
    const bars = [
        [[0.27, 2.12, -0.28], [0.55, 2.02, -0.28]],
        [[0.27, 2.12, 0.28], [0.55, 2.02, 0.28]],
        [[0.52, 2.02, -0.28], [0.52, 1.88, 0.28]],
        [[0.38, 2.0, -0.28], [0.38, 1.89, 0.28]],
        [[0.38, 1.89, -0.28], [0.53, 1.89, -0.28]],
        [[0.38, 1.89, 0.28], [0.53, 1.89, 0.28]]
    ];
    bars.forEach(([start, end]) => {
        const from = new THREE.Vector3(...start);
        const to = new THREE.Vector3(...end);
        const mesh = new THREE.Mesh(
            new THREE.CylinderGeometry(0.025, 0.025, from.distanceTo(to), 6),
            dark
        );
        mesh.position.copy(from).add(to).multiplyScalar(0.5);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
        faceMask.add(mesh);
    });
    root.add(faceMask);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.055, 0.55), dark);
    visor.position.set(0.39, 2.15, 0);
    root.add(visor);

    const arms = [-1, 1].map((side) => {
        const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.55, 4, 8), jersey);
        arm.position.set(0, 1.42, side * 0.55);
        arm.rotation.x = side * -0.18;
        arm.castShadow = true;
        root.add(arm);
        return arm;
    });

    const legs = [-1, 1].map((side) => {
        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.64, 4, 8), pants);
        leg.position.set(0, 0.58, side * 0.22);
        leg.castShadow = true;
        root.add(leg);
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.28), dark);
        shoe.position.set(0.14, 0.12, side * 0.22);
        shoe.castShadow = true;
        root.add(shoe);
        return leg;
    });

    const numberPlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.018, 0.24, 0.3),
        new THREE.MeshStandardMaterial({ color: 0xf6f5e9, roughness: 0.75 })
    );
    numberPlate.position.set(-0.02, 1.43, -0.472);
    root.add(numberPlate);

    return { root, arms, legs };
}

const quarterback = makePlayer(0x1d5ca8, 0xe5e8ed, "Quarterback");
quarterback.root.position.set(-2, 0, 0);
scene.add(quarterback.root);

const ballMaterial = new THREE.MeshStandardMaterial({
    color: 0x8d431f,
    roughness: 0.72,
    leather: true
});
const football = new THREE.Group();
const ballBody = new THREE.Mesh(new THREE.SphereGeometry(0.29, 18, 12), ballMaterial);
ballBody.scale.set(1.4, 0.82, 0.8);
ballBody.castShadow = true;
football.add(ballBody);
const laces = new THREE.Mesh(
    new THREE.BoxGeometry(0.025, 0.025, 0.22),
    new THREE.MeshStandardMaterial({ color: 0xf5ebd7, roughness: 0.7 })
);
laces.position.set(0.1, 0.19, 0);
football.add(laces);
for (let i = 0; i < 4; i++) {
    const lace = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.022, 0.025),
        new THREE.MeshStandardMaterial({ color: 0xf5ebd7, roughness: 0.7 })
    );
    lace.position.set(0.1, 0.205, -0.075 + i * 0.05);
    football.add(lace);
}
football.position.set(-1.75, 1.62, -0.58);
quarterback.root.add(football);

const receiverPositions = {
    X: new THREE.Vector3(22, 0, -9),
    Y: new THREE.Vector3(34, 0, -2),
    B: new THREE.Vector3(21, 0, 10),
    RB: new THREE.Vector3(13, 0, 4)
};
const receiverMarkers = {};
const receiverActors = {};
const receiverBases = {};

Object.entries(receiverPositions).forEach(([name, position], index) => {
    const markerMaterial = new THREE.MeshBasicMaterial({
        color: [0x168bd2, 0xd8a31c, 0xd84444, 0x329c5a][index],
        transparent: true,
        opacity: 0.38,
        side: THREE.DoubleSide
    });
    const marker = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 32), markerMaterial);
    marker.rotation.x = -Math.PI / 2;
    marker.position.set(position.x, 0.065, position.z);
    scene.add(marker);

    const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 12, 8),
        new THREE.MeshStandardMaterial({ color: markerMaterial.color, emissive: markerMaterial.color, emissiveIntensity: 0.5 })
    );
    beacon.position.set(position.x, 1.1, position.z);
    scene.add(beacon);
    receiverMarkers[name] = { marker, beacon };

    const actor = makePlayer(0x1d5ca8, 0xe5e8ed, `Receiver ${name}`);
    actor.root.position.copy(position);
    scene.add(actor.root);
    receiverActors[name] = actor;
    receiverBases[name] = position.clone();
});

const defenderStarts = [
    [5, -17], [9, -10], [12, -3], [12, 4], [8, 11], [4, 18]
];
const defenders = defenderStarts.map(([x, z], index) => {
    const defender = makePlayer(0x9b392c, 0xe5e8ed, `Defender ${index + 1}`);
    defender.root.position.set(x, 0, z);
    scene.add(defender.root);
    return defender;
});

const trajectory = {
    active: false,
    elapsed: 0,
    duration: 1,
    start: new THREE.Vector3(),
    end: new THREE.Vector3(),
    receiver: null
};

let selectedReceiver = "X";
let heading = 0;
let cameraYaw = 0;
let cameraPitch = 0.2;
let sprinting = false;
let scramble = false;
let runMode = "";
let elapsed = 0;
let playMessageUntil = 0;

function setPlayCall(label, detail = "OFFENSE") {
    playCall.innerHTML = `<span class="play-icon">▶</span><span>${detail}</span><strong>${label}</strong>`;
    playMessageUntil = elapsed + 2.4;
}

function selectReceiver(name) {
    selectedReceiver = name;
    receiverHud.querySelectorAll("[data-receiver]").forEach((badge) => {
        badge.classList.toggle("active", badge.dataset.receiver === name);
    });
}

function launchPass(name) {
    if (trajectory.active || !receiverPositions[name]) return;
    const target = receiverPositions[name] || receiverPositions[selectedReceiver];
    game.playActive = true;
    game.passTarget = name;
    football.removeFromParent();
    scene.add(football);
    quarterback.root.updateMatrixWorld(true);
    football.position.copy(quarterback.root.localToWorld(new THREE.Vector3(0.45, 1.65, -0.48)));
    trajectory.start.copy(football.position);
    trajectory.end.set(target.x, 1.25, target.z);
    trajectory.receiver = name;
    trajectory.elapsed = 0;
    trajectory.duration = THREE.MathUtils.clamp(0.72 + trajectory.start.distanceTo(trajectory.end) * 0.018, 0.9, 1.7);
    trajectory.active = true;
    game.pursuitDefender = defenders.reduce((closest, defender, index) => {
        const defenderDistance = defender.root.position.distanceTo(target);
        const closestDistance = defenders[closest].root.position.distanceTo(target);
        return defenderDistance < closestDistance ? index : closest;
    }, 0);
    setPlayCall(`PASS IN THE AIR · ${name}`, "PASS");
    receiverMarkers[name].marker.material.opacity = 0.9;
}

function onAction({ action, pressed }) {
    if (action === "RT") {
        sprinting = pressed;
        return;
    }
    if (action === "A" && pressed) launchPass(selectedReceiver);
}

function onReceiver({ receiver, pressed }) {
    if (pressed) {
        selectReceiver(receiver);
        launchPass(receiver);
    }
}

function onControllerStatus({ connected, id }) {
    controllerStatus.classList.toggle("connected", connected);
    controllerStatus.querySelector("span:last-child").textContent = connected
        ? (/xbox|elite/i.test(id) ? "Xbox Elite connected" : "Controller connected")
        : "Controller disconnected";
}

const controls = new Controller({
    onStatus: onControllerStatus,
    onAction,
    onReceiver
});

function updateClock(dt) {
    game.timeRemaining = Math.max(0, game.timeRemaining - dt);
    const minutes = Math.floor(game.timeRemaining / 60).toString();
    const seconds = Math.floor(game.timeRemaining % 60).toString().padStart(2, "0");
    clockLabel.innerHTML = `Q${game.quarter}&nbsp; ${minutes}:${seconds}`;
    if (game.playActive && !trajectory.active) {
        game.ballOn = THREE.MathUtils.clamp(Math.round(quarterback.root.position.x + 50), 1, 99);
        game.yardsToGo = Math.max(1, Math.ceil(game.firstDownX - quarterback.root.position.x));
    }
    downDistance.textContent = `${["1ST", "2ND", "3RD", "4TH"][game.down - 1]} & ${game.yardsToGo} · BALL ON ${game.ballOn}`;
    if (game.timeRemaining <= 0) {
        game.quarter = Math.min(4, game.quarter + 1);
        game.timeRemaining = 180;
    }
}

function resetFormation() {
    game.playActive = false;
    game.passTarget = null;
    trajectory.active = false;
    trajectory.receiver = null;
    football.removeFromParent();
    quarterback.root.add(football);
    football.position.set(-1.75, 1.62, -0.58);
    quarterback.root.position.set(game.lineX, 0, 0);
    quarterback.root.rotation.y = 0;
    heading = 0;
    Object.entries(receiverBases).forEach(([name, position]) => {
        receiverPositions[name].copy(position);
        receiverActors[name].root.position.copy(position);
        receiverActors[name].root.rotation.y = 0;
        receiverMarkers[name].marker.position.set(position.x, 0.065, position.z);
        receiverMarkers[name].marker.material.opacity = 0.38;
        receiverMarkers[name].beacon.position.set(position.x, 1.1, position.z);
    });
    defenders.forEach((defender, index) => {
        defender.root.position.set(defenderStarts[index][0], 0, defenderStarts[index][1]);
        defender.root.rotation.y = 0;
    });
}

function finishPlay(result, yards = 0) {
    if (!game.playActive) return;

    if (result === "TOUCHDOWN") {
        game.homeScore += 7;
        homeScoreLabel.textContent = String(game.homeScore);
        game.ballOn = 25;
        game.lineX = -25;
        game.down = 1;
        game.yardsToGo = 10;
        game.firstDownX = -15;
        setPlayCall("TOUCHDOWN · HOME +7", "SCORE");
        resetFormation();
        return;
    }

    const spot = THREE.MathUtils.clamp(Math.round(game.lineX + yards + 50), 1, 99);
    game.ballOn = spot;
    game.lineX = spot - 50;

    if (result !== "INCOMPLETE" && yards >= game.yardsToGo) {
        game.down = 1;
        game.yardsToGo = 10;
        game.firstDownX = Math.min(50, game.lineX + 10);
        setPlayCall(`FIRST DOWN · +${yards} YDS`, "COMPLETE");
    } else {
        game.down += 1;
        game.yardsToGo = Math.max(1, game.yardsToGo - (result === "INCOMPLETE" ? 0 : yards));
        game.firstDownX = game.lineX + game.yardsToGo;
        setPlayCall(
            result === "INCOMPLETE" ? "PASS INCOMPLETE" : `${result} · ${yards >= 0 ? "+" : ""}${yards} YDS`,
            result === "INCOMPLETE" ? "INCOMPLETE" : "PLAY END"
        );
        if (game.down > 4) {
            game.down = 1;
            game.yardsToGo = 10;
            game.ballOn = 50;
            game.lineX = 0;
            game.firstDownX = 10;
            setPlayCall("TURNOVER ON DOWNS", "POSSESSION");
        }
    }

    game.playCount += 1;
    resetFormation();
}

function updateQuarterback(dt, input) {
    const moveX = input.move.x;
    const moveZ = input.move.z;
    const jukeX = input.juke?.x || 0;
    const jukeZ = input.juke?.y || 0;
    if (!trajectory.active && Math.hypot(moveX, moveZ) > 0.02) game.playActive = true;
    const activeJukeX = game.playActive ? jukeX * 0.45 : 0;
    const activeJukeZ = game.playActive ? jukeZ * 0.45 : 0;
    const magnitude = Math.min(1, Math.hypot(moveX, moveZ, activeJukeX, activeJukeZ));
    const speed = (input.scramble ? 8.5 : 6.2) * (sprinting ? 1.35 : 1);
    if (magnitude > 0.02 && !trajectory.active) {
        const driveX = moveX + activeJukeX;
        const driveZ = moveZ + activeJukeZ;
        const normalizer = Math.max(1, Math.hypot(driveX, driveZ));
        quarterback.root.position.x += driveX / normalizer * speed * dt;
        quarterback.root.position.z += driveZ / normalizer * speed * dt;
        heading = Math.atan2(driveZ, driveX);
        quarterback.root.rotation.y = -heading;
    }

    quarterback.root.position.x = THREE.MathUtils.clamp(quarterback.root.position.x, -58, 58);
    quarterback.root.position.z = THREE.MathUtils.clamp(quarterback.root.position.z, -stadium.halfWidth + 3, stadium.halfWidth - 3);
    if (game.playActive && !trajectory.active && quarterback.root.position.x >= 50) {
        finishPlay("TOUCHDOWN");
    }

    const stride = magnitude > 0.02 ? Math.sin(elapsed * (sprinting ? 17 : 12)) * magnitude * 0.48 : 0;
    quarterback.legs[0].rotation.z = stride;
    quarterback.legs[1].rotation.z = -stride;
    quarterback.arms[0].rotation.z = -stride * 0.55;
    quarterback.arms[1].rotation.z = stride * 0.55;
    football.rotation.x = magnitude > 0.02 ? Math.sin(elapsed * 8) * 0.07 : 0;

    cameraYaw = THREE.MathUtils.clamp(cameraYaw + input.look.x * dt * 1.8, -1.05, 1.05);
    cameraPitch = THREE.MathUtils.clamp(cameraPitch - input.look.y * dt, -0.12, 0.62);
    const viewAngle = heading + cameraYaw;
    const followDistance = 9.5;
    const desiredPosition = new THREE.Vector3(
        quarterback.root.position.x - Math.cos(viewAngle) * followDistance,
        4.2 + cameraPitch * 3,
        quarterback.root.position.z - Math.sin(viewAngle) * followDistance
    );
    camera.position.lerp(desiredPosition, 1 - Math.exp(-5.5 * dt));
    const lookTarget = new THREE.Vector3(
        quarterback.root.position.x + Math.cos(heading) * 5,
        1.65,
        quarterback.root.position.z + Math.sin(heading) * 5
    );
    camera.lookAt(lookTarget);

    scramble = input.scramble;
    const nextRunMode = scramble ? "scramble" : (sprinting && magnitude > 0.02 ? "sprint" : "");
    if (nextRunMode !== runMode) {
        runMode = nextRunMode;
        if (runMode === "scramble") setPlayCall("QB SCRAMBLE", "RUN");
        else if (runMode === "sprint") setPlayCall("BREAKING OUTSIDE", "RUN");
    }
}

function updatePass(dt) {
    if (!trajectory.active) {
        if (football.parent !== quarterback.root) {
            football.removeFromParent();
            quarterback.root.add(football);
            football.position.set(-1.75, 1.62, -0.58);
        }
        return;
    }

    trajectory.elapsed += dt;
    const t = Math.min(1, trajectory.elapsed / trajectory.duration);
    football.position.lerpVectors(trajectory.start, trajectory.end, t);
    football.position.y += Math.sin(t * Math.PI) * 5.2;
    football.rotation.z -= dt * 15;
    football.rotation.x += dt * 8;

    if (t >= 1) {
        const target = receiverPositions[trajectory.receiver];
        const nearestDefenderDistance = Math.min(...defenders.map((defender) =>
            defender.root.position.distanceTo(target)
        ));
        if (nearestDefenderDistance < 3.2) {
            finishPlay("INCOMPLETE");
            return;
        }

        const yards = Math.max(0, Math.round(target.x - game.lineX));
        quarterback.root.position.set(target.x, 0, target.z);
        finishPlay(target.x >= 50 ? "TOUCHDOWN" : "COMPLETE", yards);
    }
}

function updateReceivers(dt) {
    if (!game.playActive) return;
    Object.entries(receiverPositions).forEach(([name, position], index) => {
        if (position.x < 46) position.x = Math.min(46, position.x + dt * (2.1 + index * 0.18));
        const route = Math.sin(elapsed * 1.1 + index * 1.7) * dt * 0.8;
        position.z = THREE.MathUtils.clamp(position.z + route, -stadium.halfWidth + 3, stadium.halfWidth - 3);
        receiverActors[name].root.position.copy(position);
        receiverActors[name].root.rotation.y = 0;
        const stride = Math.sin(elapsed * 13 + index) * 0.25;
        receiverActors[name].legs[0].rotation.z = stride;
        receiverActors[name].legs[1].rotation.z = -stride;
        receiverMarkers[name].marker.position.set(position.x, 0.065, position.z);
        receiverMarkers[name].beacon.position.set(position.x, 1.1, position.z);
    });
}

function updateDefense(dt) {
    if (!game.playActive) return;
    defenders.forEach((defender, index) => {
        if (!game.playActive) return;
        if (trajectory.active && index !== game.pursuitDefender) return;
        const target = trajectory.active && trajectory.receiver
            ? receiverPositions[trajectory.receiver]
            : quarterback.root.position;
        const deltaX = target.x - defender.root.position.x;
        const deltaZ = target.z - defender.root.position.z;
        const distance = Math.hypot(deltaX, deltaZ);

        if (distance > 1.25) {
            const speed = trajectory.active ? 4.2 : 3.7;
            defender.root.position.x += deltaX / distance * speed * dt;
            defender.root.position.z += deltaZ / distance * speed * dt;
            defender.root.rotation.y = -Math.atan2(deltaZ, deltaX);
        } else if (!trajectory.active) {
            finishPlay("TACKLED", Math.max(0, Math.round(quarterback.root.position.x - game.lineX)));
        }

        const stride = Math.sin(elapsed * 14 + index * 0.7) * 0.22;
        defender.legs[0].rotation.z = stride;
        defender.legs[1].rotation.z = -stride;
    });
}

function resize() {
    const width = viewport.clientWidth;
    const height = viewport.clientHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
}

window.addEventListener("resize", resize);
resize();
selectReceiver(selectedReceiver);
camera.position.set(-11, 5, 0);
camera.lookAt(4, 1.6, 0);

let lastFrame = 0;
function frame(time) {
    requestAnimationFrame(frame);
    const dt = Math.min(Math.max((time - lastFrame) / 1000, 0), 1 / 30);
    lastFrame = time;
    elapsed += dt;

    const input = controls.update();
    sprinting = input.sprint;
    updateQuarterback(dt, input);
    updateReceivers(dt);
    updateDefense(dt);
    updatePass(dt);
    updateClock(dt);

    Object.values(receiverMarkers).forEach(({ marker, beacon }) => {
        marker.rotation.z += dt * 0.22;
        beacon.position.y = 1.05 + Math.sin(elapsed * 2.2 + beacon.position.x) * 0.12;
    });

    if (elapsed > playMessageUntil && !trajectory.active && !scramble && !sprinting) {
        playCall.innerHTML = '<span class="play-icon">▶</span><span>OFFENSE</span><strong>READY FOR THE SNAP</strong>';
    }

    renderer.render(scene, camera);
    if (!loading.classList.contains("hidden")) {
        loading.classList.add("hidden");
        window.setTimeout(() => loading.remove(), 450);
    }
}

requestAnimationFrame(frame);

window.addEventListener("beforeunload", () => controls.dispose(), { once: true });
