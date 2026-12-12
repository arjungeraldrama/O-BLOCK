"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const serviceWorkerSource = fs.readFileSync(path.join(root, "service-worker.js"), "utf8");

function createServiceWorkerHarness({ fetchRequest = async () => {
    throw new Error("offline");
} } = {}) {
    const listeners = Object.create(null);
    const cachedPage = { source: "cached app shell" };
    const cache = {
        addedAssets: [],
        async addAll(assets) {
            this.addedAssets = assets;
        },
        async match(request) {
            return request === "./index.html" ? cachedPage : undefined;
        },
        async put() {}
    };
    const context = {
        URL,
        Response,
        console: { warn() {} },
        fetch: fetchRequest,
        caches: {
            async open() { return cache; },
            async keys() { return []; },
            async delete() { return true; }
        },
        self: {
            location: { origin: "https://game.example" },
            clients: { async claim() {} },
            async skipWaiting() {},
            addEventListener(type, listener) {
                listeners[type] = listener;
            }
        }
    };
    vm.runInNewContext(serviceWorkerSource, context, { filename: "service-worker.js" });
    return { listeners, cache, cachedPage };
}

test("install precaches every local game asset", async () => {
    const harness = createServiceWorkerHarness();
    let installPromise;
    harness.listeners.install({ waitUntil(promise) { installPromise = promise; } });
    await installPromise;

    assert.ok(harness.cache.addedAssets.includes("./index.html"));
    assert.ok(harness.cache.addedAssets.includes("./html5game/RetroBowl.js"));
    assert.ok(harness.cache.addedAssets.includes("./html5game/RetroBowl_texture_0.png"));
    for (const asset of harness.cache.addedAssets) {
        assert.ok(fs.existsSync(path.join(root, asset.replace(/^\.\//, ""))), asset);
    }
});

test("offline navigation falls back to the cached game page", async () => {
    const harness = createServiceWorkerHarness();
    let responsePromise;
    harness.listeners.fetch({
        request: {
            method: "GET",
            mode: "navigate",
            url: "https://game.example/O-BLOCK/"
        },
        respondWith(promise) { responsePromise = promise; },
        waitUntil() {}
    });

    assert.equal(await responsePromise, harness.cachedPage);
});

test("offline HEAD probes for optional save files return not found", async () => {
    const harness = createServiceWorkerHarness();
    let responsePromise;
    harness.listeners.fetch({
        request: {
            method: "HEAD",
            mode: "cors",
            url: "https://game.example/html5game/savedata.ini"
        },
        respondWith(promise) { responsePromise = promise; },
        waitUntil() {}
    });

    const response = await responsePromise;
    assert.equal(response.status, 404);
});
