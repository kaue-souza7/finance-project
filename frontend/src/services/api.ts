import { getErrorMessage } from "@/utils/error";
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setTokens,
} from "./tokenStorage";

const BASE_URL = import.meta.env.VITE_API_URL ?? "/api/v1";

type TokenResponse = {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
};

const CREDENTIAL_PATHS = new Set([
  "/auth/login",
  "/auth/register",
  "/auth/forgot-password",
  "/auth/reset-password",
]);

const NO_REFRESH_PATHS = new Set(["/auth/refresh", "/auth/logout"]);

let refreshPromise: Promise<boolean> | null = null;

export class ApiError extends Error {
  status: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "ApiError";
    this.status = statusCode;
  }
}

function isCredentialPath(path: string): boolean {
  return CREDENTIAL_PATHS.has(path) || path.startsWith("/auth/webauthn/");
}

function extractDetail(data: Record<string, unknown> | null): string | null {
  const detail = data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const joined = (detail as Array<Record<string, unknown>>)
      .map((e) => String(e.msg ?? ""))
      .filter(Boolean)
      .join("; ");
    return joined || null;
  }
  return null;
}

async function readErrorDetail(res: Response): Promise<string | null> {
  const text = await res.text();
  if (!text) return null;
  try {
    return extractDetail(JSON.parse(text) as Record<string, unknown>);
  } catch {
    return null;
  }
}

function redirectToLogin(): void {
  const returnTo = `${window.location.pathname}${window.location.search}`;
  const suffix =
    returnTo && returnTo !== "/login"
      ? `?returnTo=${encodeURIComponent(returnTo)}`
      : "";
  window.location.href = `/login${suffix}`;
}

async function refreshAccessToken(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;

  const promise = (async () => {
    const refreshToken = getRefreshToken();
    if (!refreshToken) return false;

    try {
      const res = await fetch(`${BASE_URL}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
        signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) return false;

      const data = (await res.json()) as TokenResponse;
      setTokens(data.access_token, data.refresh_token);
      return true;
    } catch {
      return false;
    }
  })();

  refreshPromise = promise;
  void promise.finally(() => {
    if (refreshPromise === promise) {
      refreshPromise = null;
    }
  });

  return promise;
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  retryOnUnauthorized = true,
): Promise<T> {
  const isFormData = body instanceof FormData;
  const headers: Record<string, string> = {};
  if (!isFormData) {
    headers["Content-Type"] = "application/json";
  }

  const token = getAccessToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: isFormData ? body : body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(30_000),
    });
  } catch (err) {
    console.error("[api] network", method, path, err);
    throw new Error(getErrorMessage(err));
  }

  if (res.status === 401) {
    // Login/cadastro/reset: o 401 é credencial inválida, não sessão expirada.
    if (isCredentialPath(path)) {
      const detail = await readErrorDetail(res);
      throw new Error(detail ?? "E-mail ou senha inválidos");
    }

    const isAuthEndpoint = path.startsWith("/auth/");
    // /auth/me também é uma rota autenticada: se o access token expirou,
    // tenta renovar antes de encerrar a sessão do usuário.
    if (!NO_REFRESH_PATHS.has(path) && retryOnUnauthorized) {
      const refreshed = await refreshAccessToken();
      if (refreshed) {
        return request<T>(method, path, body, false);
      }
    }

    clearTokens();
    if (!isAuthEndpoint) {
      redirectToLogin();
    }
    throw new Error("Sessão expirada — faça login novamente");
  }

  if (res.status === 204) return undefined as T;

  if (res.status === 405) {
    console.error("[api] method not allowed", method, path);
  }

  if (res.status === 429) {
    throw new Error("Muitas tentativas. Aguarde alguns minutos e tente novamente.");
  }

  if (res.status >= 500) {
    console.error("[api] server", method, path, res.status);
    throw new Error(
      "Serviço temporariamente indisponível. Tente novamente em instantes.",
    );
  }

  const text = await res.text();
  let data: Record<string, unknown> | null = null;
  if (text) {
    try { data = JSON.parse(text); } catch { data = null; }
  }

  if (!res.ok) {
    const detail = extractDetail(data);
    if (detail) throw new ApiError(detail, res.status);
    throw new ApiError(`HTTP ${res.status}`, res.status);
  }

  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body),
  put: <T>(path: string, body?: unknown) => request<T>("PUT", path, body),
  patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, body),
  delete: <T = void>(path: string, body?: unknown) => request<T>("DELETE", path, body),
};
