/// <reference lib="webworker" />
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from "workbox-precaching";
import { clientsClaim } from "workbox-core";
import { NavigationRoute, registerRoute } from "workbox-routing";
import { NetworkOnly } from "workbox-strategies";

declare let self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<import("workbox-build").ManifestEntry | string>;
};

self.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    void self.skipWaiting();
  }
});

// API nunca deve ser cacheada.
registerRoute(({ url }) => url.pathname.startsWith("/api/"), new NetworkOnly());

// SPA navigation fallback (equivalente ao navigateFallback do generateSW).
registerRoute(new NavigationRoute(createHandlerBoundToURL("/index.html"), {
  denylist: [/^\/api\//],
}));

interface PushPayload {
  title?: string;
  body?: string;
  icon?: string;
  badge?: string;
  tag?: string;
  url?: string;
  renotify?: boolean;
  requireInteraction?: boolean;
  silent?: boolean;
  timestamp?: number;
  vibrate?: number[];
  actions?: Array<{ action: string; title: string; icon?: string }>;
  data?: Record<string, unknown>;
}

function resolveUrl(target?: string): string {
  const fallback = "/configuracoes";
  if (!target) return new URL(fallback, self.location.origin).toString();
  try {
    const url = new URL(target, self.location.origin);
    if (url.origin !== self.location.origin) return new URL(fallback, self.location.origin).toString();
    return url.toString();
  } catch {
    return new URL(fallback, self.location.origin).toString();
  }
}

self.addEventListener("push", (event: PushEvent) => {
  let payload: PushPayload = {};
  if (event.data) {
    try {
      payload = event.data.json() as PushPayload;
    } catch {
      try {
        payload = { body: event.data.text() };
      } catch {
        payload = {};
      }
    }
  }

  const title = payload.title || "Finance";
  const options: NotificationOptions & { vibrate?: number[]; renotify?: boolean; actions?: Array<{ action: string; title: string; icon?: string }> } = {
    body: payload.body || "Você tem uma novidade no Finance.",
    icon: payload.icon || "/pwa-icons/icon-192x192.svg",
    badge: payload.badge || "/pwa-icons/icon-96x96.svg",
    tag: payload.tag || "finance-push",
    renotify: payload.renotify ?? false,
    requireInteraction: payload.requireInteraction ?? false,
    silent: payload.silent ?? false,
    data: {
      url: resolveUrl(payload.url),
      ...(payload.data ?? {}),
    },
  };

  if (payload.vibrate && payload.vibrate.length > 0) {
    options.vibrate = payload.vibrate;
  } else {
    options.vibrate = [120, 60, 120];
  }
  if (payload.actions && payload.actions.length > 0) {
    options.actions = payload.actions;
  }

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event: NotificationEvent) => {
  event.notification.close();
  const data = (event.notification.data ?? {}) as { url?: string };
  const targetUrl = resolveUrl(data.url);

  event.waitUntil(
    (async () => {
      const allClients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const client of allClients) {
        const windowClient = client as WindowClient;
        if (windowClient.url === targetUrl || windowClient.url.startsWith(self.location.origin)) {
          try {
            await windowClient.focus();
            if ("navigate" in windowClient && windowClient.url !== targetUrl) {
              await windowClient.navigate(targetUrl);
            }
            return;
          } catch {
            // fallback to openWindow
          }
        }
      }
      await self.clients.openWindow(targetUrl);
    })(),
  );
});

self.addEventListener("pushsubscriptionchange", ((event: ExtendableEvent & { oldSubscription?: PushSubscription | null; newSubscription?: PushSubscription | null }) => {
  event.waitUntil(
    (async () => {
      try {
        const oldEndpoint = event.oldSubscription?.endpoint;
        const newSub =
          event.newSubscription ?? (await self.registration.pushManager.getSubscription());
        if (!newSub) return;
        const json = newSub.toJSON();
        await fetch("/api/v1/push/subscriptions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            endpoint: newSub.endpoint,
            keys: { p256dh: json.keys?.p256dh, auth: json.keys?.auth },
            oldEndpoint,
            userAgent: self.navigator.userAgent,
          }),
        });
      } catch {
        // best-effort
      }
    })(),
  );
}) as EventListener);
