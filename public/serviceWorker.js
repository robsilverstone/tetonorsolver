const CACHE_NAME = "tetonor";
const PAGE = "./";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.add(PAGE)));
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode === "navigate") {
    const download = downloadPage(event.request);
    event.respondWith(openPage(download));
    // Without a connection the download fails, and the saved page carries on being used.
    event.waitUntil(download.catch(() => {}));
  }
});

/** Opens the saved page straight away. Any newer version is saved for the next visit. */
async function openPage(download) {
  const savedPage = await caches.match(PAGE);
  return savedPage ?? download;
}

async function downloadPage(request) {
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(PAGE, response.clone());
  }
  return response;
}
