"use strict";

const CACHE_NAME = "o-block-retrobowl-v1";
const APP_SHELL = [
    "./index.html",
    "./service-worker.js",
    "./html5game/RetroBowl.js",
    "./html5game/coee.c",
    "./html5game/code.css",
    "./html5game/uph_poki.js",
    "./html5game/splash.png",
    "./html5game/RetroBowl_texture_0.png",
    "./html5game/RetroBowl_texture_1.png",
    "./html5game/Achievements.txt",
    "./html5game/Charities.txt",
    "./html5game/Colleges.txt",
    "./html5game/LanguageUS.txt",
    "./html5game/Names_F0.txt",
    "./html5game/Names_F1.txt",
    "./html5game/Names_L.txt",
    "./html5game/PlayerRecords.txt",
    "./html5game/RetroBowlHOF.txt",
    "./html5game/Schedule17.txt",
    "./html5game/Teams.txt",
    "./html5game/uniforms_default.txt",
    "./html5game/snd_audible.ogg",
    "./html5game/snd_audience_dis.ogg",
    "./html5game/snd_audience_fg.ogg",
    "./html5game/snd_beep.ogg",
    "./html5game/snd_beep2.ogg",
    "./html5game/snd_bounce.ogg",
    "./html5game/snd_click.ogg",
    "./html5game/snd_kick.ogg",
    "./html5game/snd_oof1.ogg",
    "./html5game/snd_oof2.ogg",
    "./html5game/snd_oof3.ogg",
    "./html5game/snd_post.ogg",
    "./html5game/snd_purchase.ogg",
    "./html5game/snd_tackle.ogg",
    "./html5game/snd_throw.ogg",
    "./html5game/snd_timeout.ogg"
];

self.addEventListener("install", (event) => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME);
        await cache.addAll(APP_SHELL);
        await self.skipWaiting();
    })());
});

self.addEventListener("activate", (event) => {
    event.waitUntil((async () => {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames
            .filter((name) => name.startsWith("o-block-retrobowl-") && name !== CACHE_NAME)
            .map((name) => caches.delete(name)));
        await self.clients.claim();
    })());
});

self.addEventListener("fetch", (event) => {
    const request = event.request;
    const isHeadRequest = request.method === "HEAD";
    if (request.method !== "GET" && !isHeadRequest) return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    event.respondWith((async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = request.method === "GET"
            ? await cache.match(request, { ignoreSearch: true })
            : undefined;

        if (cached && request.mode !== "navigate") return cached;

        try {
            const response = await fetch(request);
            if (response.ok && response.type !== "opaque") {
                await cache.put(request, response.clone()).catch((error) => {
                    console.warn("Could not cache offline resource:", request.url, error);
                });
            }
            return response;
        } catch (error) {
            const fallback = cached || (request.mode === "navigate"
                ? await cache.match("./index.html")
                : undefined);
            if (fallback) return fallback;
            if (isHeadRequest) return new Response(null, { status: 404 });
            throw error;
        }
    })());
});
