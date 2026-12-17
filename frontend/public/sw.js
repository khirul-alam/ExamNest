/* frontend/public/sw.js
 * ExamNest-এর service worker: static অ্যাসেট অফলাইনে কাজ করে,
 * API কখনো ক্যাশ করা হয় না (নতুন ডাটা সর্বদা সার্ভার থেকে)।
 * ⚠️ public/-এর ফাইল Next.js transpile করে না — ব্রাউজার এটাকে pure JS হিসেবে চলে,
 * তাই কোনো TypeScript annotation বসবে না।
 */

var VERSION = "examnest-v1";
var STATIC_CACHE = VERSION + "-static";

var CORE_ASSETS = ["/", "/manifest.json", "/icons/icon.svg"];

// অ্যাসেটটা ক্যাশে করা উচিত কিনা: একই অরিজিনের static ফাইল হ্যাঁ, /api না।
function isCacheable(url) {
  if (url.origin !== self.location.origin) return false;
  if (url.pathname.indexOf("/api/") === 0) return false; // API সবসময় লাইভ
  return true;
}

// install: কোর রুটস আগে থেকে ক্যাশ
self.addEventListener("install", function (event) {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then(function (cache) {
        return cache.addAll(CORE_ASSETS);
      })
      .catch(function () {
        /* কোর অ্যাসেট ক্যাশে না হলেও নিষ্ক্রিয়ভাবে চলবে */
      })
  );
  self.skipWaiting();
});

// activate: পুরনো ভার্সনের ক্যাশ মুছে দাও
self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches
      .keys()
      .then(function (keys) {
        return Promise.all(
          keys
            .filter(function (key) {
              return key !== STATIC_CACHE;
            })
            .map(function (key) {
              return caches.delete(key);
            })
        );
      })
      .then(function () {
        return self.clients.claim();
      })
  );
});

// fetch: স্ট্যাটিকে ক্যাশ-ফার্স্ট, বাকি (আর /api) নেটওয়ার্ক-ফার্স্ট
self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;

  var url = new URL(request.url);

  if (url.pathname.indexOf("/api/") === 0) return; // API: ক্যাশে ছোঁয়া নেই
  if (!isCacheable(url)) return;

  event.respondWith(
    (function () {
      return caches
        .match(request)
        .then(function (cached) {
          if (cached) return cached;
          return fetch(request).then(function (response) {
            if (response.ok) {
              return caches
                .open(STATIC_CACHE)
                .then(function (cache) {
                  cache.put(request, response.clone());
                  return response;
                });
            }
            return response;
          });
        })
        .catch(function () {
          return caches.match("/"); // সব না পেলে হোম পেজ ফলব্যাক
        });
    })()
  );
});
