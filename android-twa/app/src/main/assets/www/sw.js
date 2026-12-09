/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "59a8f34c3c33485dd8eabc0f4308dbd6"
  }, {
    "url": "pwa-512x512.png",
    "revision": "22017d164a736347af54f1ab02e22b8c"
  }, {
    "url": "pwa-192x192.png",
    "revision": "7f6022d8249aaa446b6f05026006f8c1"
  }, {
    "url": "index.html",
    "revision": "c1eee115ca6ba4bcdca09451f796a9d2"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "0aece254e4203a1f1c4d24a6c6808ce9"
  }, {
    "url": "src/assets/images/keepsake_vinyl_golden_1796490181576.jpg",
    "revision": "e5fa7977c8bf02f487da39804f63c775"
  }, {
    "url": "src/assets/images/keepsake_nocturne_sky_1795534034349.jpg",
    "revision": "b81923055d7badce948f5c362a3808ce"
  }, {
    "url": "src/assets/images/keepsake_kyoto_sakura_1796490181112.jpg",
    "revision": "821a9af874e6b3799428e7efd26ff394"
  }, {
    "url": "src/assets/images/keepsake_coastal_film_1795534034689.jpg",
    "revision": "155cdea885eb00ff80ac0bb4cf120cd6"
  }, {
    "url": "src/assets/images/keepsake_cafe_paris_1796490180984.jpg",
    "revision": "f53aec854e0af92a55796b33361031d7"
  }, {
    "url": "src/assets/images/keepsake_botanical_press_1795534034142.jpg",
    "revision": "a167503c14bf1cd1c44476ca945acc47"
  }, {
    "url": "src/assets/images/keepsake_autumn_library_1796490181875.jpg",
    "revision": "09c64842e089c5afd988f179112086d8"
  }, {
    "url": "assets/workbox-window.prod.es5-Bd17z0YL.js",
    "revision": null
  }, {
    "url": "assets/index-CdWqJ_2q.js",
    "revision": null
  }, {
    "url": "assets/index-BK6_vadS.css",
    "revision": null
  }, {
    "url": "assets/aistudio/teamhuman-profile__2__3306441f.jpg",
    "revision": null
  }, {
    "url": "assets/aistudio/image_f02b527c.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_246134ee.png",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "0aece254e4203a1f1c4d24a6c6808ce9"
  }, {
    "url": "pwa-192x192.png",
    "revision": "7f6022d8249aaa446b6f05026006f8c1"
  }, {
    "url": "pwa-512x512.png",
    "revision": "22017d164a736347af54f1ab02e22b8c"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "59a8f34c3c33485dd8eabc0f4308dbd6"
  }, {
    "url": "manifest.webmanifest",
    "revision": "5ffe1b68ab883fe690d5686524473383"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html"), {
    denylist: [/^\/api\//, /^\/downloads\//, /^\/\.well-known\//]
  }));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 15,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 30,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
