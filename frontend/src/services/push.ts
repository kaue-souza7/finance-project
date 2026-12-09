import { api } from "@/services/api";
import type {
  PushPreferences,
  PushSubscriptionPayload,
  PushTestResponse,
  VapidPublicKeyResponse,
} from "@/types/push";

export type PushSupportReason =
  | "supported"
  | "no-window"
  | "insecure-context"
  | "no-service-worker"
  | "no-push-manager"
  | "no-notification";

export interface PushSupportStatus {
  supported: boolean;
  reason: PushSupportReason;
}

export function getPushSupport(): PushSupportStatus {
  if (typeof window === "undefined") return { supported: false, reason: "no-window" };
  if (!window.isSecureContext) return { supported: false, reason: "insecure-context" };
  if (!("serviceWorker" in navigator)) {
    return { supported: false, reason: "no-service-worker" };
  }
  if (!("PushManager" in window)) return { supported: false, reason: "no-push-manager" };
  if (!("Notification" in window)) return { supported: false, reason: "no-notification" };
  return { supported: true, reason: "supported" };
}

export function isStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const displayModeStandalone = window.matchMedia("(display-mode: standalone)").matches;
  return iosStandalone || displayModeStandalone;
}

export function isIosDevice(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const iOS = /iPad|iPhone|iPod/.test(ua);
  const iPadDesktop = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  return iOS || iPadDesktop;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

function arrayBufferToBase64Url(buffer: ArrayBuffer | null): string {
  if (!buffer) return "";
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window
    .btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

export async function getServiceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration("/");
    if (existing) return existing;
    return await navigator.serviceWorker.ready;
  } catch {
    return null;
  }
}

export async function getCurrentSubscription(): Promise<PushSubscription | null> {
  const reg = await getServiceWorkerRegistration();
  if (!reg) return null;
  try {
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function fetchVapidPublicKey(): Promise<string> {
  const res = await api.get<VapidPublicKeyResponse>("/push/vapid-public-key");
  if (!res.publicKey) {
    throw new Error("Chave de push não configurada no servidor.");
  }
  return res.publicKey;
}

export function subscriptionToPayload(sub: PushSubscription): PushSubscriptionPayload {
  const json = sub.toJSON();
  const p256dh = json.keys?.p256dh ?? arrayBufferToBase64Url(sub.getKey("p256dh"));
  const auth = json.keys?.auth ?? arrayBufferToBase64Url(sub.getKey("auth"));
  return {
    endpoint: sub.endpoint,
    keys: { p256dh, auth },
    userAgent: navigator.userAgent,
  };
}

export async function subscribeToPush(): Promise<PushSubscription> {
  const reg = await getServiceWorkerRegistration();
  if (!reg) {
    throw new Error("Service Worker não está ativo neste navegador.");
  }
  const publicKey = await fetchVapidPublicKey();
  const applicationServerKey = urlBase64ToUint8Array(publicKey) as unknown as BufferSource;

  const existing = await reg.pushManager.getSubscription();
  let oldEndpoint: string | undefined;
  if (existing) {
    // Recria a inscrição para garantir que ela foi gerada com a chave VAPID atual.
    // Reaproveitar uma inscrição antiga pode causar 403 BadJwtToken no envio.
    oldEndpoint = existing.endpoint;
    try {
      await existing.unsubscribe();
    } catch {
      // segue para tentar criar uma nova inscrição
    }
  }

  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey,
  });
  const payload = subscriptionToPayload(sub);
  if (oldEndpoint && oldEndpoint !== sub.endpoint) {
    payload.oldEndpoint = oldEndpoint;
  }
  await api.post("/push/subscriptions", payload);
  return sub;
}

export async function unsubscribeFromPush(): Promise<void> {
  const sub = await getCurrentSubscription();
  if (sub) {
    const endpoint = sub.endpoint;
    try {
      await sub.unsubscribe();
    } catch {
      // continue to inform backend
    }
    try {
      await api.delete("/push/subscriptions", { endpoint } as never);
    } catch {
      // best-effort: local unsubscribe already done
    }
  }
}

export async function removeSubscriptionOnServer(endpoint: string): Promise<void> {
  await api.delete("/push/subscriptions", { endpoint } as never);
}

export async function getPushPreferences(): Promise<PushPreferences> {
  return api.get<PushPreferences>("/push/preferences");
}

export async function updatePushPreferences(
  prefs: Partial<PushPreferences>,
): Promise<PushPreferences> {
  return api.put<PushPreferences>("/push/preferences", prefs);
}

export async function sendPushTest(): Promise<PushTestResponse> {
  return api.post<PushTestResponse>("/push/test");
}

export async function syncSubscriptionWithServer(): Promise<PushSubscription | null> {
  const sub = await getCurrentSubscription();
  if (!sub) return null;
  try {
    await api.post("/push/subscriptions", subscriptionToPayload(sub));
  } catch {
    // silent: server may be unavailable
  }
  return sub;
}
