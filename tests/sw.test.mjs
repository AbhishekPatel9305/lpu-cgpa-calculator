import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const base = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const swCode = fs.readFileSync(path.join(base, "..", "sw.js"), "utf8");

function makeHarness(fetchImpl) {
  const listeners = {};
  const store = new Map();
  const cacheObj = {
    async addAll(list) { store.set("__precache__", list); },
    async put(key, res) { store.set(key, res); },
    async match(key) { return store.get(key) || null; },
  };
  const context = {
    URL,
    Promise,
    self: {
      location: { origin: "https://lpu-cgpa-calculator-nu.vercel.app" },
      skipWaiting: () => {},
      clients: { claim: () => {} },
      addEventListener: (type, fn) => { listeners[type] = fn; },
    },
    caches: {
      open: async () => cacheObj,
      keys: async () => [],
      delete: async () => true,
      match: async (req) => store.get(req) || null,
    },
    fetch: fetchImpl,
  };
  vm.createContext(context);
  vm.runInContext(swCode, context);
  return { listeners, store };
}

function fakeResponse({ status = 200, type = "basic", contentType = "text/html; charset=utf-8", body = "ok" } = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    type,
    body,
    headers: { get: (k) => (k.toLowerCase() === "content-type" ? contentType : null) },
    clone() { return fakeResponse({ status, type, contentType, body }); },
  };
}

async function dispatchFetch(harness, req) {
  let promise;
  harness.listeners.fetch({
    request: req,
    respondWith: (p) => { promise = p; },
  });
  return promise;
}

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

await test("Caches 200 OK HTML response for / and /index.html", async () => {
  const h = makeHarness(async () => fakeResponse({ status: 200, body: "real-index" }));
  await dispatchFetch(h, {
    method: "GET",
    url: "https://lpu-cgpa-calculator-nu.vercel.app/",
    mode: "navigate",
    destination: "document",
  });
  assert.equal(h.store.get("./index.html")?.body, "real-index");

  const h2 = makeHarness(async () => fakeResponse({ status: 200, body: "real-index-2" }));
  await dispatchFetch(h2, {
    method: "GET",
    url: "https://lpu-cgpa-calculator-nu.vercel.app/index.html",
    mode: "navigate",
    destination: "document",
  });
  assert.equal(h2.store.get("./index.html")?.body, "real-index-2");
});

await test("Does NOT cache 404 or 500 error pages into ./index.html", async () => {
  for (const status of [404, 500, 502]) {
    const h = makeHarness(async () => fakeResponse({ status, body: `error-${status}` }));
    await dispatchFetch(h, {
      method: "GET",
      url: "https://lpu-cgpa-calculator-nu.vercel.app/",
      mode: "navigate",
      destination: "document",
    });
    assert.equal(h.store.has("./index.html"), false, `status=${status} must not be cached`);
  }
});

await test("Does NOT cache non-index paths or non-HTML responses into ./index.html", async () => {
  const h1 = makeHarness(async () => fakeResponse({ status: 200, body: "some-other-page" }));
  await dispatchFetch(h1, {
    method: "GET",
    url: "https://lpu-cgpa-calculator-nu.vercel.app/unknown-route",
    mode: "navigate",
    destination: "document",
  });
  assert.equal(h1.store.has("./index.html"), false);

  const h2 = makeHarness(async () => fakeResponse({ status: 200, contentType: "application/json", body: "{}" }));
  await dispatchFetch(h2, {
    method: "GET",
    url: "https://lpu-cgpa-calculator-nu.vercel.app/",
    mode: "navigate",
    destination: "document",
  });
  assert.equal(h2.store.has("./index.html"), false);
});

await test("Falls back to cached ./index.html when network throws offline", async () => {
  const h = makeHarness(async () => { throw new Error("offline"); });
  h.store.set("./index.html", fakeResponse({ status: 200, body: "cached-shell" }));
  const res = await dispatchFetch(h, {
    method: "GET",
    url: "https://lpu-cgpa-calculator-nu.vercel.app/",
    mode: "navigate",
    destination: "document",
  });
  assert.equal(res.body, "cached-shell");
});

console.log(`\nALL ${passed} SW TEST SUITES PASSED!`);
