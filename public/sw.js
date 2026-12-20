// Keeps the site's files on the visitor's device (2026-12-02, speed plan step 1).
// The build writes /sw-files.json: every file's address with a fingerprint of its contents. A file kept here is served
// with no request at all while its fingerprint is the newest one, and fetched again the moment it changes, so a return
// visit never asks the server about a picture it already has and never shows an old one.
// Pages (HTML) always come from the network. /assets/* is left to the browser: those names already carry a hash.
// Switch it off for everyone: publish sw-files.json as {"off":true}; the worker then empties its store and passes every
// request straight to the network.
const STORE = 'site-files-v1';
const LIST = '/sw-files.json';
let list = null;   // { '/images/x.webp': 'fingerprint', ... } as last read
let fresh = null;  // the read started by the newest page load

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function keptList() {
  if (list) return list;
  const kept = await (await caches.open(STORE)).match(LIST);
  try { list = kept ? (await kept.json()).files || {} : {}; } catch { list = {}; }
  return list;
}

async function newestList() {
  try {
    const answer = await fetch(LIST, { cache: 'no-cache' });
    let data = null;
    if (answer.ok) { try { data = await answer.clone().json(); } catch { /* a dev server answers with a page here: not a list */ } }
    if (data && data.off) { await caches.delete(STORE); return (list = {}); }
    if (data && data.files) {
      const store = await caches.open(STORE);
      await store.put(LIST, answer);
      list = data.files;
      sweep(store, list).catch(() => {});
      return list;
    }
    if (answer.ok) { await caches.delete(STORE); return (list = {}); }
  } catch { /* offline or the server is slow: go on with the kept list */ }
  return keptList();
}

// Drop every kept copy whose fingerprint is no longer the newest one.
async function sweep(store, files) {
  for (const key of await store.keys()) {
    const at = new URL(key.url);
    if (at.pathname === LIST) continue;
    if (files[at.pathname] !== at.searchParams.get('fp')) await store.delete(key);
  }
}

const keyFor = (path, fp) => `${path}?fp=${fp}`;

async function serve(event, path) {
  try {
    const files = await Promise.race([fresh || keptList(), wait(2000).then(keptList)]);
    const fp = files[path];
    if (!fp) return fetch(event.request);
    const store = await caches.open(STORE);
    const hit = await store.match(keyFor(path, fp));
    if (hit) return hit;
    const answer = await fetch(event.request);
    if (answer.status === 200 && answer.type === 'basic') {
      const copy = answer.clone();
      event.waitUntil(store.put(keyFor(path, fp), copy).catch(() => {}));
    }
    return answer;
  } catch {
    return fetch(event.request);
  }
}

self.addEventListener('install', () => self.skipWaiting());
// No clients.claim(): the visit that installs the worker is left to the network; the worker answers from the next page load.
self.addEventListener('activate', (event) => { fresh = newestList(); event.waitUntil(fresh); });

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const at = new URL(request.url);
  if (at.origin !== self.location.origin) return;
  if (request.mode === 'navigate') { fresh = newestList(); return; }
  if (at.search || request.headers.has('range')) return;
  if (at.pathname === LIST || at.pathname === '/sw.js' || at.pathname.startsWith('/assets/') || at.pathname.startsWith('/cdn-cgi/') || at.pathname.startsWith('/_m/')) return;
  event.respondWith(serve(event, at.pathname));
});

// The page hands over what it has already loaded, so the next visit is served from here. Copies come from the browser's
// own cache only ('only-if-cached'): this never downloads anything.
self.addEventListener('message', (event) => {
  const names = event.data && event.data.fill;
  if (!Array.isArray(names)) return;
  event.waitUntil((async () => {
    const files = await (fresh || keptList());
    const store = await caches.open(STORE);
    for (const name of names) {
      try {
        const at = new URL(name);
        const fp = at.origin === self.location.origin && !at.search && files[at.pathname];
        if (!fp || await store.match(keyFor(at.pathname, fp))) continue;
        const answer = await fetch(at.pathname, { cache: 'only-if-cached', mode: 'same-origin' });
        if (answer.status === 200) await store.put(keyFor(at.pathname, fp), answer);
      } catch { /* not in the browser's cache: leave it for the next real request */ }
    }
  })());
});
