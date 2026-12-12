"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const inlineScripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)]
    .map((match) => match[1])
    .filter((script) => script.trim());
const controllerScript = inlineScripts.at(-1);

class FakeElement {
    constructor(id) {
        this.id = id;
        this.listeners = Object.create(null);
        this.children = [];
        this.attributes = Object.create(null);
        this.style = Object.create(null);
        this.classNames = new Set();
        this.classList = {
            add: (name) => this.classNames.add(name),
            remove: (name) => this.classNames.delete(name),
            contains: (name) => this.classNames.has(name),
            toggle: (name, force) => {
                const enabled = force === undefined ? !this.classNames.has(name) : force;
                if (enabled) this.classNames.add(name);
                else this.classNames.delete(name);
                return enabled;
            }
        };
        this.value = "";
        this.textContent = "";
        this.hidden = false;
        this.title = "";
    }

    addEventListener(type, listener) {
        (this.listeners[type] ||= []).push(listener);
    }

    dispatchEvent(event) {
        event.target = this;
        for (const listener of this.listeners[event.type] || []) listener.call(this, event);
        return true;
    }

    appendChild(child) {
        this.children.push(child);
        return child;
    }

    setAttribute(name, value) {
        this.attributes[name] = String(value);
    }

    setPointerCapture() {}
    hasPointerCapture() { return false; }

    getBoundingClientRect() {
        if (this.id === "canvas") {
            return { left: 0, top: 0, right: 853, bottom: 480, width: 853, height: 480 };
        }
        return {
            left: Number.parseFloat(this.style.left) || 0,
            top: Number.parseFloat(this.style.top) || 0,
            right: (Number.parseFloat(this.style.left) || 0) + 42,
            bottom: (Number.parseFloat(this.style.top) || 0) + 42,
            width: 42,
            height: 42
        };
    }
}

function createHarness({ pad = null, savedSettings = null, missingHook = null } = {}) {
    const elements = new Map();
    const canvasEvents = [];
    const windowListeners = Object.create(null);
    const documentListeners = Object.create(null);
    const animationFrames = [];
    const storage = new Map();
    let now = 0;
    let currentPad = null;

    for (const id of [
        "canvas",
        "controller-cursor",
        "receiver-overlay",
        "controller-status",
        "controller-compatibility",
        "controller-audio",
        "controller-fullscreen",
        "controller-required",
        "controller-sensitivity-input",
        "controller-sensitivity-value",
        "controller-hint"
    ]) {
        elements.set(id, new FakeElement(id));
    }
    elements.get("controller-required").classList.add("visible");
    elements.get("controller-sensitivity-input").value = "1";
    if (savedSettings) storage.set("retroBowlControllerSettings", JSON.stringify(savedSettings));

    const buttons = Array.from({ length: 19 }, () => ({ pressed: false, value: 0 }));
    const gamepad = pad || {
        connected: true,
        id: "Xbox Elite test pad",
        axes: [0, 0, 0, 0],
        buttons
    };
    currentPad = gamepad;
    if (!gamepad.buttons) gamepad.buttons = buttons;
    if (!gamepad.axes) gamepad.axes = [0, 0, 0, 0];

    const document = {
        hidden: false,
        fullscreenElement: null,
        getElementById: (id) => elements.get(id),
        createElement: (tag) => new FakeElement(tag),
        addEventListener(type, listener) {
            (documentListeners[type] ||= []).push(listener);
        }
    };
    document.documentElement = new FakeElement("html");
    document.documentElement.requestFullscreen = () => {
        document.fullscreenElement = document.documentElement;
        (documentListeners.fullscreenchange || []).forEach((listener) => listener());
        return Promise.resolve();
    };
    document.exitFullscreen = () => {
        document.fullscreenElement = null;
        (documentListeners.fullscreenchange || []).forEach((listener) => listener());
        return Promise.resolve();
    };
    const navigator = {
        getGamepads: () => currentPad ? [currentPad] : []
    };
    const context = {
        document,
        navigator,
        performance: { now: () => now },
        localStorage: {
            getItem: (key) => storage.get(key) ?? null,
            setItem: (key, value) => storage.set(key, String(value))
        },
        requestAnimationFrame: (callback) => animationFrames.push(callback),
        MouseEvent: class {
            constructor(type, properties) {
                this.type = type;
                Object.assign(this, properties);
            }
        },
        KeyboardEvent: class {
            constructor(type, properties) {
                this.type = type;
                Object.assign(this, properties);
            }
        },
        console: { warn() {}, error() {} },
        Object,
        Number,
        Math,
        Boolean,
        String,
        Array,
        JSON
    };
    context.window = context;
    context.global = { _d01: 123 };
    context.addEventListener = (type, listener) => {
        (windowListeners[type] ||= []).push(listener);
    };
    context.dispatchEvent = (event) => {
        for (const listener of windowListeners[event.type] || []) listener.call(context, event);
        return true;
    };
    context.g_WebAudioContext = null;
    elements.get("canvas").dispatchEvent = (event) => {
        canvasEvents.push(event);
        return true;
    };

    context._c11 = (padIndex, buttonCode) => {
        const index = buttonCode - 32769;
        const button = gamepad.buttons[index];
        return Boolean(button && button.pressed);
    };
    context._I01 = context._c11;
    context._AB1 = (padIndex, axisCode) => gamepad.axes[axisCode - 32785] || 0;
    if (missingHook) context[missingHook] = undefined;

    vm.runInNewContext(controllerScript, context, { filename: "index.html controller bridge" });

    return {
        context,
        elements,
        canvasEvents,
        gamepad,
        storage,
        setButton(index, pressed) {
            gamepad.buttons[index].pressed = pressed;
            gamepad.buttons[index].value = pressed ? 1 : 0;
        },
        setAxis(index, value) {
            gamepad.axes[index] = value;
        },
        frame(milliseconds = 16) {
            now += milliseconds;
            const callback = animationFrames.shift();
            assert.ok(callback, "controller animation frame was scheduled");
            callback(now);
        },
        setPad(value) {
            currentPad = value;
        }
    };
}

test("fullscreen control enters and exits fullscreen", async () => {
    const harness = createHarness();
    const button = harness.elements.get("controller-fullscreen");
    assert.equal(button.hidden, false);
    assert.equal(button.textContent, "Enter fullscreen");

    button.dispatchEvent({ type: "click" });
    await Promise.resolve();
    assert.equal(button.textContent, "Exit fullscreen");
    assert.equal(button.attributes["aria-pressed"], "true");

    button.dispatchEvent({ type: "click" });
    await Promise.resolve();
    assert.equal(button.textContent, "Enter fullscreen");
    assert.equal(button.attributes["aria-pressed"], "false");
});

test("View shows draggable receiver targets and RT sends a right-click bullet pass", () => {
    const harness = createHarness();
    harness.frame();

    harness.setButton(8, true);
    harness.frame();
    assert.equal(harness.elements.get("receiver-overlay").classList.contains("visible"), true);
    assert.deepEqual(
        harness.elements.get("receiver-overlay").children.map((badge) => badge.textContent),
        ["X", "Y", "B", "RB"]
    );

    harness.setButton(8, false);
    harness.frame();
    harness.setButton(2, true);
    harness.frame();
    const cursor = harness.elements.get("controller-cursor");
    assert.ok(Math.abs(Number.parseFloat(cursor.style.left) - 255.9) < 0.001);
    assert.ok(harness.canvasEvents.some((event) => event.type === "mousedown" && event.button === 0));
    assert.equal(harness.context._I01(0, 32771), 0);
    harness.setButton(7, true);
    harness.frame();

    const rightDownIndex = harness.canvasEvents.findIndex((event) =>
        event.type === "mousedown" && event.button === 2);
    assert.notEqual(rightDownIndex, -1);
    assert.equal(harness.canvasEvents.some((event) =>
        event.type === "mouseup" && event.button === 2), false);
    harness.frame(64);
    const rightUpIndex = harness.canvasEvents.findIndex((event) =>
        event.type === "mouseup" && event.button === 2);
    assert.ok(rightUpIndex > rightDownIndex);

    harness.setButton(2, false);
    harness.setButton(7, false);
    harness.frame();
    const badge = harness.elements.get("receiver-overlay").children[0];
    badge.dispatchEvent({
        type: "pointerdown",
        button: 0,
        pointerId: 1,
        preventDefault() {},
        stopPropagation() {}
    });
    badge.dispatchEvent({ type: "pointermove", clientX: 200, clientY: 150 });
    badge.dispatchEvent({ type: "pointerup", pointerId: 1 });
    const saved = JSON.parse(harness.storage.get("retroBowlControllerSettings"));
    assert.ok(saved.receivers.find((receiver) => receiver.id === "X").x > 0.2);
    harness.setButton(8, true);
    harness.frame();
    assert.equal(harness.elements.get("receiver-overlay").classList.contains("visible"), false);
});

test("RT maps to a frame-held right click during manual pass aiming", () => {
    const harness = createHarness();
    harness.frame();
    harness.setButton(0, true);
    harness.frame();
    harness.setButton(7, true);
    harness.frame();

    assert.ok(harness.canvasEvents.some((event) => event.type === "mousedown" && event.button === 2));
    assert.equal(harness.canvasEvents.some((event) => event.type === "mouseup" && event.button === 2), false);
    harness.frame(64);
    assert.ok(harness.canvasEvents.some((event) => event.type === "mouseup" && event.button === 2));
});

test("LT sends a screen pass at the aimed cursor position only during an active play", () => {
    const harness = createHarness();
    harness.frame();
    harness.setAxis(0, 0.6);
    harness.frame(100);
    harness.setAxis(0, 0);
    harness.frame();
    const cursor = harness.elements.get("controller-cursor");
    const targetX = Number.parseFloat(cursor.style.left);
    const targetY = Number.parseFloat(cursor.style.top);

    harness.setButton(6, true);
    harness.frame();
    assert.ok(harness.canvasEvents.some((event) =>
        event.type === "mousedown" && event.button === 0 &&
        event.clientX === targetX && event.clientY === targetY));
    harness.frame();
    assert.ok(harness.canvasEvents.some((event) =>
        event.type === "mouseup" && event.button === 0 &&
        event.clientX === targetX && event.clientY === targetY));
    assert.ok(harness.canvasEvents.some((event) =>
        event.type === "click" && event.clientX === targetX && event.clientY === targetY));

    const clicksBeforeInactivePlay = harness.canvasEvents.filter((event) => event.type === "click").length;
    harness.setButton(6, false);
    harness.context.global._d01 = -1;
    harness.frame();
    harness.setButton(6, true);
    harness.frame();
    harness.frame();
    assert.equal(
        harness.canvasEvents.filter((event) => event.type === "click").length,
        clicksBeforeInactivePlay
    );
});

test("RB hands off, X maps to the dive axis, and right-stick movement does not dive", () => {
    const harness = createHarness();
    const keyEvents = [];
    harness.context.addEventListener("keydown", (event) => keyEvents.push(event.key));
    harness.frame();

    harness.setButton(5, true);
    harness.frame();
    harness.setButton(5, false);
    harness.frame();
    assert.ok(harness.canvasEvents.some((event) => event.type === "mousedown" && event.button === 0));

    harness.setAxis(3, 0.8);
    harness.context.global._d01 = -1;
    assert.equal(harness.context._AB1(0, 32788), 0.8);
    harness.context.global._d01 = 123;
    harness.frame();
    assert.equal(harness.context._AB1(0, 32788), 0);
    assert.equal(keyEvents.includes("ArrowDown"), false);

    harness.setButton(11, true);
    harness.frame();
    assert.equal(keyEvents.includes("ArrowDown"), false);
    harness.setButton(11, false);
    harness.setAxis(3, 0);
    harness.setButton(2, true);
    harness.frame();
    assert.equal(harness.context._AB1(0, 32788), 1);
    assert.equal(harness.context._c11(0, 32771), 0);
    assert.equal(harness.context._I01(0, 32771), 0);
    assert.equal(keyEvents.includes("ArrowDown"), false);
});

test("missing GameMaker input hooks produce a visible compatibility warning", () => {
    const harness = createHarness({ missingHook: "_AB1" });
    harness.frame();
    const warning = harness.elements.get("controller-compatibility");
    assert.equal(warning.hidden, false);
    assert.match(warning.textContent, /_AB1/);
});

test("receiver badge positions are restored from local storage", () => {
    const harness = createHarness({
        savedSettings: {
            sensitivity: 1.4,
            receivers: [{ id: "X", x: 0.2, y: 0.6 }]
        }
    });
    harness.frame();
    harness.setButton(8, true);
    harness.frame();
    harness.setButton(8, false);
    harness.frame();
    const badge = harness.elements.get("receiver-overlay").children[0];
    assert.ok(Math.abs(Number.parseFloat(badge.style.left) - 170.6) < 0.001);
    assert.equal(Number.parseFloat(badge.style.top), 288);
});

test("stick deadzone filters drift and D-pad dispatches menu keys", () => {
    const harness = createHarness();
    const keyEvents = [];
    harness.context.addEventListener("keydown", (event) => keyEvents.push(event.key));
    harness.frame();

    const cursor = harness.elements.get("controller-cursor");
    const initialX = Number.parseFloat(cursor.style.left);
    harness.setAxis(0, 0.1);
    harness.frame();
    assert.equal(Number.parseFloat(cursor.style.left), initialX);

    harness.setAxis(0, 0);
    harness.setButton(12, true);
    harness.frame();
    assert.ok(keyEvents.includes("ArrowUp"));
});

test("disconnect and focus loss release held mouse and keyboard inputs", () => {
    const harness = createHarness();
    const keyEvents = [];
    harness.context.addEventListener("keydown", (event) => keyEvents.push(event.type + ":" + event.key));
    harness.context.addEventListener("keyup", (event) => keyEvents.push(event.type + ":" + event.key));
    harness.frame();

    harness.setAxis(2, 0.8);
    harness.setButton(0, true);
    harness.frame();
    assert.ok(harness.canvasEvents.some((event) => event.type === "mousedown" && event.button === 0));
    assert.ok(keyEvents.includes("keydown:ArrowRight"));

    harness.setButton(7, true);
    harness.frame();
    assert.ok(harness.canvasEvents.some((event) => event.type === "mousedown" && event.button === 2));
    assert.equal(harness.canvasEvents.some((event) => event.type === "mouseup" && event.button === 2), false);
    harness.setPad(null);
    harness.frame();
    assert.ok(harness.canvasEvents.some((event) => event.type === "mouseup" && event.button === 0));
    assert.ok(harness.canvasEvents.some((event) => event.type === "mouseup" && event.button === 2));
    assert.ok(keyEvents.includes("keyup:ArrowRight"));

    harness.setPad(harness.gamepad);
    harness.frame();
    harness.setAxis(2, 0.8);
    harness.frame();
    harness.context.dispatchEvent({ type: "blur" });
    assert.ok(keyEvents.filter((event) => event === "keyup:ArrowRight").length >= 2);
});
