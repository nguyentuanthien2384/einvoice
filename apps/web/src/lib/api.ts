import { ApiResponse, LoginResponse } from './types';

export const API_BASE = (process.env.NEXT_PUBLIC_API_URL || '/api/v1').replace(/\/+$/, '');
export const SWAGGER_URL = process.env.NEXT_PUBLIC_SWAGGER_URL || 'http://localhost:3300/api/v1/docs';

const ACCESS_TOKEN_KEY = 'ei_accessToken';
const REFRESH_TOKEN_KEY = 'ei_refreshToken';
let sessionVersion = 0;

export function getTokens(): { accessToken: string; refreshToken: string } {
  if (typeof window === 'undefined') {
    return { accessToken: '', refreshToken: '' };
  }
  return {
    accessToken: window.localStorage.getItem(ACCESS_TOKEN_KEY) || '',
    refreshToken: window.localStorage.getItem(REFRESH_TOKEN_KEY) || '',
  };
}

export function setTokens(accessToken: string, refreshToken: string): void {
  sessionVersion++;
  refreshInProgress = undefined;
  storeTokens(accessToken, refreshToken);
}

function storeTokens(accessToken: string, refreshToken: string): void {
  if (typeof window === 'undefined') {
    return;
  }
  if (accessToken) {
    window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  } else {
    window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  }
  if (refreshToken) {
    window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  } else {
    window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  }
}

export function clearTokens(): void {
  setTokens('', '');
}

async function parseErrorMessage(res: Response): Promise<string> {
  const payload = (await res.json().catch(() => ({}))) as Partial<ApiResponse<unknown>>;
  const rawMessage = payload?.message || payload?.error || `HTTP ${res.status}`;
  return Array.isArray(rawMessage) ? rawMessage.join(', ') : String(rawMessage);
}

let refreshInProgress: Promise<boolean> | undefined;

async function tryRefreshToken(): Promise<boolean> {
  const version = sessionVersion;
  const { refreshToken } = getTokens();
  if (!refreshToken) {
    return false;
  }
  const res = await fetch(`${API_BASE}/authorizer/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  if (!res.ok) {
    return false;
  }
  const json = (await res.json()) as ApiResponse<LoginResponse>;
  if (!json?.data?.accessToken || version !== sessionVersion || getTokens().refreshToken !== refreshToken) {
    return false;
  }
  storeTokens(json.data.accessToken, json.data.refreshToken || refreshToken);
  return true;
}

export async function apiFetch<T>(
  path: string,
  options?: RequestInit,
  onUnauthorized?: () => void,
  isRetry = false,
): Promise<ApiResponse<T>> {
  const version = sessionVersion;
  const { accessToken } = getTokens();
  const headers = new Headers(options?.headers || {});
  if (options?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401 && accessToken && version === sessionVersion && !path.startsWith('/authorizer/')) {
    const current = getTokens();
    if (!isRetry && current.refreshToken) {
      if (current.accessToken === accessToken) {
        refreshInProgress ??= tryRefreshToken().finally(() => {
          if (version === sessionVersion) refreshInProgress = undefined;
        });
        await refreshInProgress;
      }
      const nextToken = getTokens().accessToken;
      if (version === sessionVersion && nextToken && nextToken !== accessToken) {
        return apiFetch<T>(path, options, onUnauthorized, true);
      }
    }
    if (version === sessionVersion && getTokens().accessToken === accessToken) {
      clearTokens();
      onUnauthorized?.();
    }
    throw new Error('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
  }

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }

  return (await res.json()) as ApiResponse<T>;
}

export async function publicFetch<T>(path: string, options?: RequestInit): Promise<ApiResponse<T>> {
  const headers = new Headers(options?.headers || {});
  if (options?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }

  return (await res.json()) as ApiResponse<T>;
}

export function formatMoney(value?: number): string {
  const num = Number(value || 0);
  return `$${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatDate(value?: string | Date): string {
  if (!value) {
    return '—';
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('vi-VN');
}

export function formatDateTime(value?: string | Date): string {
  if (!value) {
    return '—';
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('vi-VN');
}
