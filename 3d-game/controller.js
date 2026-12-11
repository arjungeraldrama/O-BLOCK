const AXIS_DEADZONE = 0.15;
const BUTTON = Object.freeze({
    A: 0,
    B: 1,
    X: 2,
    Y: 3,
    RB: 5,
    RT: 7,
    VIEW: 8,
    R3: 11
});

const KEY_DIRECTIONS = Object.freeze({
    KeyW: [0, -1],
    ArrowUp: [0, -1],
    KeyS: [0, 1],
    ArrowDown: [0, 1],
    KeyA: [-1, 0],
    ArrowLeft: [-1, 0],
    KeyD: [1, 0],
    ArrowRight: [1, 0]
});

const RECEIVER_BUTTONS = Object.freeze({
    X: BUTTON.X,
    Y: BUTTON.Y,
    B: BUTTON.B,
    RB: BUTTON.RB
});

function applyDeadzone(value, deadzone = AXIS_DEADZONE) {
    if (Math.abs(value) <= deadzone) return 0;
    return Math.sign(value) * (Math.abs(value) - deadzone) / (1 - deadzone);
}

function buttonPressed(pad, index) {
    const button = pad?.buttons?.[index];
    return Boolean(button && (button.pressed || button.value > 0.5));
}

export class Controller {
    constructor({ onStatus = () => {}, onAction = () => {}, onReceiver = () => {} } = {}) {
        this.onStatus = onStatus;
        this.onAction = onAction;
        this.onReceiver = onReceiver;
        this.gamepad = null;
        this.previousButtons = new Map();
        this.keys = new Set();
        this.keyboardMove = { x: 0, z: 0 };
        this.enabled = true;

        this.handleKeyDown = this.handleKeyDown.bind(this);
        this.handleKeyUp = this.handleKeyUp.bind(this);
        this.handleBlur = this.handleBlur.bind(this);
        this.handleGamepadConnection = this.handleGamepadConnection.bind(this);

        window.addEventListener("keydown", this.handleKeyDown);
        window.addEventListener("keyup", this.handleKeyUp);
        window.addEventListener("blur", this.handleBlur);
        window.addEventListener("gamepadconnected", this.handleGamepadConnection);
        window.addEventListener("gamepaddisconnected", this.handleGamepadConnection);
    }

    handleKeyDown(event) {
        if (event.code === "Space" || event.code === "ShiftLeft" || event.code === "ShiftRight" ||
            KEY_DIRECTIONS[event.code]) {
            event.preventDefault();
        }
        if (this.keys.has(event.code)) return;
        this.keys.add(event.code);
        if (event.code === "Space") this.onAction({ action: "A", pressed: true, source: "keyboard" });
        if (event.code === "ShiftLeft" || event.code === "ShiftRight") {
            this.onAction({ action: "RT", pressed: true, source: "keyboard" });
        }
        const receiver = this.receiverForKey(event.code);
        if (receiver) this.onReceiver({ receiver, pressed: true, source: "keyboard" });
    }

    handleKeyUp(event) {
        this.keys.delete(event.code);
        if (event.code === "Space") this.onAction({ action: "A", pressed: false, source: "keyboard" });
        if (event.code === "ShiftLeft" || event.code === "ShiftRight") {
            this.onAction({ action: "RT", pressed: false, source: "keyboard" });
        }
        const receiver = this.receiverForKey(event.code);
        if (receiver) this.onReceiver({ receiver, pressed: false, source: "keyboard" });
    }

    receiverForKey(code) {
        const keys = { KeyJ: "X", KeyI: "Y", KeyK: "B", KeyL: "RB" };
        return keys[code] || null;
    }

    handleBlur() {
        for (const name of ["A", "RT"]) {
            if (this.previousButtons.get(name)) this.onAction({ action: name, pressed: false, source: "window" });
        }
        for (const name of Object.keys(RECEIVER_BUTTONS)) {
            if (this.previousButtons.get(name)) this.onReceiver({ receiver: name, pressed: false, source: "window" });
        }
        this.keys.clear();
        this.keyboardMove = { x: 0, z: 0 };
        this.previousButtons.clear();
        this.gamepad = null;
        this.onStatus({ connected: false, id: "" });
    }

    handleGamepadConnection() {
        this.gamepad = null;
    }

    readGamepad() {
        if (!navigator.getGamepads) return null;
        const pads = navigator.getGamepads();
        let fallback = null;
        for (const pad of pads) {
            if (!pad?.connected) continue;
            if (!fallback) fallback = pad;
            if (/xbox|elite/i.test(pad.id || "")) return pad;
        }
        return fallback;
    }

    setButtonState(name, pressed, index, pad) {
        const wasPressed = this.previousButtons.get(name) || false;
        if (pressed !== wasPressed) {
            this.previousButtons.set(name, pressed);
            if (name in RECEIVER_BUTTONS) {
                this.onReceiver({ receiver: name, pressed, value: pad.buttons[index]?.value ?? (pressed ? 1 : 0), source: "gamepad" });
            } else {
                this.onAction({ action: name, pressed, value: pad.buttons[index]?.value ?? (pressed ? 1 : 0), source: "gamepad" });
            }
        }
    }

    update() {
        if (!this.enabled) return { move: { x: 0, z: 0 }, look: { x: 0, y: 0 }, sprint: false, scramble: false };

        const pad = this.readGamepad();
        if (pad?.index !== this.gamepad?.index || pad?.id !== this.gamepad?.id) {
            this.gamepad = pad;
            this.previousButtons.clear();
            this.onStatus({ connected: Boolean(pad), id: pad?.id || "" });
        }

        const padMove = pad
            ? { x: applyDeadzone(pad.axes?.[0] || 0), z: applyDeadzone(pad.axes?.[1] || 0) }
            : { x: 0, z: 0 };
        const padLook = pad
            ? { x: applyDeadzone(pad.axes?.[2] || 0), y: applyDeadzone(pad.axes?.[3] || 0) }
            : { x: 0, y: 0 };

        const keyX = Number(this.keys.has("KeyD") || this.keys.has("ArrowRight")) -
            Number(this.keys.has("KeyA") || this.keys.has("ArrowLeft"));
        const keyZ = Number(this.keys.has("KeyS") || this.keys.has("ArrowDown")) -
            Number(this.keys.has("KeyW") || this.keys.has("ArrowUp"));
        this.keyboardMove = { x: keyX, z: keyZ };

        if (pad) {
            this.setButtonState("A", buttonPressed(pad, BUTTON.A), BUTTON.A, pad);
            this.setButtonState("RT", buttonPressed(pad, BUTTON.RT), BUTTON.RT, pad);
            for (const [name, index] of Object.entries(RECEIVER_BUTTONS)) {
                this.setButtonState(name, buttonPressed(pad, index), index, pad);
            }
            this.previousButtons.set("R3", buttonPressed(pad, BUTTON.R3));
        } else {
            for (const name of ["A", "RT", "X", "Y", "B", "RB"]) {
                if (this.previousButtons.get(name)) {
                    if (name in RECEIVER_BUTTONS) this.onReceiver({ receiver: name, pressed: false, source: "gamepad" });
                    else this.onAction({ action: name, pressed: false, source: "gamepad" });
                }
                this.previousButtons.set(name, false);
            }
            this.previousButtons.set("R3", false);
        }

        const scramble = buttonPressed(pad, BUTTON.R3);
        const move = pad && (Math.abs(padMove.x) > 0 || Math.abs(padMove.z) > 0)
            ? padMove
            : this.keyboardMove;

        return {
            move,
            look: padLook,
            juke: padLook,
            sprint: buttonPressed(pad, BUTTON.RT) || this.keys.has("ShiftLeft") || this.keys.has("ShiftRight"),
            scramble,
            connected: Boolean(pad),
            gamepadId: pad?.id || ""
        };
    }

    dispose() {
        this.enabled = false;
        window.removeEventListener("keydown", this.handleKeyDown);
        window.removeEventListener("keyup", this.handleKeyUp);
        window.removeEventListener("blur", this.handleBlur);
        window.removeEventListener("gamepadconnected", this.handleGamepadConnection);
        window.removeEventListener("gamepaddisconnected", this.handleGamepadConnection);
    }
}

export { AXIS_DEADZONE, BUTTON };
