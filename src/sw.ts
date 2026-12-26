/// <reference lib="webworker" />
// The service worker: keeps the whole game on the device so it opens and plays with no connection.
//
// - Files are saved one by one and never twice: a download that is cut off carries on where it stopped,
//   and an update only fetches what changed.
// - A new version waits until the page asks for it (see updates.ts), so nothing is swapped mid-game.
// - Music is kept separately, as it is heard (game/music.ts).
declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: Array<{ url: string; revision: string | null }> };

const CACHE = 'ow-files-v1';
const OLD = /^workbox-precache|^google-fonts-cache$|^gstatic-fonts-cache$/;

const files = new Map<string, { url: string; key: string; hashed: boolean; old: string }>();
for (const { url, revision } of self.__WB_MANIFEST) {
  const full = new URL(url, self.registration.scope).href;
  const tag = (name: string) => (revision ? `${full}?${name}=${revision}` : full);
  files.set(full, { url: full, key: tag('v'), hashed: !revision, old: tag('__WB_REVISION__') });
}
const INDEX = new URL('index.html', self.registration.scope).href;

let saved = 0;
const tell = async () => {
  for (const c of await self.clients.matchAll({ includeUncontrolled: true, type: 'window' })) {
    c.postMessage({ type: 'SAVED', saved, total: files.size });
  }
};

async function fetchFile(url: string, hashed: boolean): Promise<Response> {
  for (let go = 0; ; go++) {
    try {
      const r = await fetch(url, { cache: hashed ? 'default' : 'no-cache', credentials: 'same-origin' });
      // a host that answers every address with its home page must not be saved as a picture or a sound
      const page = (r.headers.get('content-type') ?? '').includes('text/html');
      if (!r.ok || (page && url !== INDEX)) throw new Error(`${r.status} ${url}`);
      // a redirected answer may not be used to open a page
      return r.redirected ? new Response(await r.blob(), { headers: r.headers }) : r;
    } catch (e) {
      if (go === 2) throw e;
      await new Promise((ok) => setTimeout(ok, 800 * (go + 1)));
    }
  }
}

async function saveAll() {
  const cache = await caches.open(CACHE);
  const have = new Set((await cache.keys()).map((r) => r.url));
  const left = [...files.values()].filter((f) => !have.has(f.key));
  saved = files.size - left.length;
  await tell();
  let failed: unknown = null;
  const one = async () => {
    for (let f = left.shift(); f; f = left.shift()) {
      try {
        await cache.put(f.key, (await caches.match(f.old)) ?? (await fetchFile(f.url, f.hashed)));
        saved++;
        if (saved % 8 === 0) await tell();
      } catch (e) {
        failed ??= e;
      }
    }
  };
  await Promise.all([one(), one(), one(), one()]);
  await tell();
  // what did arrive stays saved, and the next try fetches only the rest
  if (failed) throw failed;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      // the worker this one replaces had pages that cannot ask for the swap
      const replacesOld = (await caches.keys()).some((n) => n.startsWith('workbox-precache'));
      await saveAll();
      // not awaited: it only settles once this install is over
      if (replacesOld) void self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([...files.values()].map((f) => f.key));
      const cache = await caches.open(CACHE);
      for (const r of await cache.keys()) if (!keep.has(r.url)) await cache.delete(r);
      for (const n of await caches.keys()) if (OLD.test(n)) await caches.delete(n);
      await self.clients.claim();
    })(),
  );
});

async function answer(request: Request, file: { url: string; key: string; hashed: boolean }): Promise<Response> {
  const cache = await caches.open(CACHE);
  const kept = await cache.match(file.key);
  if (kept) return kept;
  // the phone cleared some of its storage: fetch it again and keep it
  try {
    const r = await fetchFile(file.url, file.hashed);
    await cache.put(file.key, r.clone()).catch(() => undefined);
    return r;
  } catch {
    return fetch(request);
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const isPage = request.mode === 'navigate' && !/\.[a-z0-9]+$/i.test(url.pathname);
  const file = files.get(isPage ? INDEX : url.origin + url.pathname);
  if (file) event.respondWith(answer(request, file));
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') void self.skipWaiting();
  if (event.data?.type === 'STATUS') {
    event.waitUntil(
      (async () => {
        const have = new Set((await (await caches.open(CACHE)).keys()).map((r) => r.url));
        saved = [...files.values()].filter((f) => have.has(f.key)).length;
        event.source?.postMessage({ type: 'SAVED', saved, total: files.size });
      })(),
    );
  }
});
