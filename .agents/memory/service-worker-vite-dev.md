---
name: Service worker and Vite development
description: Preventing stale Vite modules and React runtime failures caused by a development service worker.
---

Do not register the app service worker in Vite development. If an older service worker may already be installed, remove that app registration and its cache while loading the fresh HTML. In production, cache only content-hashed build assets and keep navigation network-first.

**Why:** A cache-first service worker that captures all same-origin requests can serve old transformed modules at stable `/src/...` URLs after dependency or lockfile changes. Restarting Vite does not clear that browser-side cache, and stale React modules can surface as hook-dispatcher errors.

**How to apply:** When adding or changing a PWA service worker, detect the Vite dev client, unregister only this app's worker and caches in development, and verify production assets remain cached with versioned cache names.
