/**
 * Typed HTTP client for AtlasGG Auth, SSO, MFA, Recovery, Cloud Sync, and Security Posture APIs.
 * Automatically caches and attaches double-submit `x-csrf-token` headers on mutating requests.
 */

export type SsoProviderId = 'google' | 'github' | 'discord';

export interface SsoProviderInfo {
  id: SsoProviderId;
  name: string;
  configured: boolean;
}

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  mfaEnabled: boolean;
  hasPassword: boolean;
  role: string;
  createdAt: string;
  updatedAt: string;
}

export interface MfaStatus {
  enabled: boolean;
  recoveryCodesRemaining: number;
}

export interface SessionInfo {
  id: string;
  userAgent: string | null;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  current: boolean;
}

export interface AuditLogInfo {
  id: string;
  event: string;
  severity: 'info' | 'warn' | 'critical' | string;
  userAgent: string | null;
  metadata: unknown;
  createdAt: string;
}

export interface LinkedProviderInfo {
  provider: string;
  email: string | null;
  linkedAt: string;
}

export interface MeResponse {
  user: AuthUser;
  mfa: MfaStatus;
  sessions: SessionInfo[];
  auditLogs: AuditLogInfo[];
  linkedProviders: LinkedProviderInfo[];
  ssoProviders: SsoProviderInfo[];
}

export interface SecurityPosture {
  framework: string;
  passwordKdf: string;
  mfa: string;
  sso: SsoProviderInfo[];
  recovery: string;
  csrf: string;
  rateLimit: string;
  headers: string[];
}

export interface RegisterResponse {
  user: AuthUser;
  recoveryCodes: string[];
  csrfToken: string;
}

export type LoginResponse =
  | { mfaRequired: true; userId: string }
  | { mfaRequired?: false; user: AuthUser; csrfToken: string };

export interface MfaSetupResponse {
  secret: string;
  otpAuthUri: string;
}

export interface MfaVerifyResponse {
  enabled: true;
  recoveryCodes: string[];
}

export interface SyncPullResponse {
  data: unknown;
  version: number;
  updatedAt: string | null;
}

export interface SyncPushResponse {
  ok: true;
  version: number;
  updatedAt: string;
}

export class AuthApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly reasons?: string[];

  constructor(status: number, code: string, message: string, reasons?: string[]) {
    super(message);
    this.name = 'AuthApiError';
    this.status = status;
    this.code = code;
    this.reasons = reasons;
  }
}

let cachedCsrfToken: string | null = null;
let csrfInFlight: Promise<string> | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isJsonResponse(response: Response): boolean {
  const ct = response.headers.get('content-type') ?? '';
  return ct.includes('application/json');
}

function extractApiError(status: number, payload: unknown): AuthApiError {
  if (isRecord(payload)) {
    const code = typeof payload.error === 'string' ? payload.error : `HTTP_${status}`;
    const message =
      typeof payload.message === 'string'
        ? payload.message
        : `Request failed with status ${status}.`;
    const reasons = Array.isArray(payload.reasons)
      ? payload.reasons.filter((item): item is string => typeof item === 'string')
      : undefined;
    return new AuthApiError(status, code, message, reasons);
  }
  return new AuthApiError(status, `HTTP_${status}`, `Request failed with status ${status}.`);
}

export function setCachedCsrfToken(token: string | null): void {
  cachedCsrfToken = token;
}

export function clearCsrfCache(): void {
  cachedCsrfToken = null;
}

export async function fetchCsrfToken(forceRefresh = false): Promise<string> {
  if (!forceRefresh && cachedCsrfToken) {
    return cachedCsrfToken;
  }
  if (!forceRefresh && csrfInFlight) {
    return csrfInFlight;
  }

  const run = async (): Promise<string> => {
    let response: Response;
    try {
      response = await fetch('/api/auth/csrf', {
        method: 'GET',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });
    } catch {
      throw new AuthApiError(0, 'API_UNAVAILABLE', 'Authentication API is currently unreachable.');
    }

    if (!isJsonResponse(response)) {
      throw new AuthApiError(
        response.status,
        'API_UNAVAILABLE',
        'Authentication API is not available in this environment.'
      );
    }

    const payload: unknown = await response.json();
    if (!response.ok) {
      throw extractApiError(response.status, payload);
    }

    if (!isRecord(payload) || typeof payload.csrfToken !== 'string') {
      throw new AuthApiError(500, 'INVALID_CSRF_RESPONSE', 'Invalid CSRF response from server.');
    }

    cachedCsrfToken = payload.csrfToken;
    return payload.csrfToken;
  };

  csrfInFlight = run().finally(() => {
    csrfInFlight = null;
  });

  return csrfInFlight;
}

interface RequestOptions {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  skipCsrf?: boolean;
}

async function requestJson<T>(
  path: string,
  options: RequestOptions,
  hasRetriedCsrf = false
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  const isMutating = options.method !== 'GET';
  if (isMutating && !options.skipCsrf) {
    const token = await fetchCsrfToken(hasRetriedCsrf);
    headers['x-csrf-token'] = token;
  }

  let encodedBody: string | undefined;
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    encodedBody = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method,
      credentials: 'same-origin',
      headers,
      body: encodedBody,
    });
  } catch {
    throw new AuthApiError(0, 'API_UNAVAILABLE', 'Network error while reaching AtlasGG API.');
  }

  if (!isJsonResponse(response)) {
    throw new AuthApiError(
      response.status,
      'API_UNAVAILABLE',
      'AtlasGG API is not available in this environment.'
    );
  }

  const payload: unknown = await response.json();

  if (!response.ok) {
    const apiError = extractApiError(response.status, payload);
    if (
      isMutating &&
      !options.skipCsrf &&
      !hasRetriedCsrf &&
      apiError.status === 403 &&
      apiError.code === 'CSRF_INVALID'
    ) {
      cachedCsrfToken = null;
      return requestJson<T>(path, options, true);
    }
    throw apiError;
  }

  if (isRecord(payload) && typeof payload.csrfToken === 'string') {
    cachedCsrfToken = payload.csrfToken;
  }

  return payload as T;
}

export const authClient = {
  fetchCsrfToken,

  async getMe(): Promise<MeResponse> {
    return requestJson<MeResponse>('/api/auth/me', { method: 'GET' });
  },

  async register(input: {
    email: string;
    password: string;
    displayName: string;
  }): Promise<RegisterResponse> {
    return requestJson<RegisterResponse>('/api/auth/register', {
      method: 'POST',
      body: input,
    });
  },

  async login(input: {
    email: string;
    password: string;
    totpCode?: string;
    recoveryCode?: string;
  }): Promise<LoginResponse> {
    return requestJson<LoginResponse>('/api/auth/login', {
      method: 'POST',
      body: input,
    });
  },

  async logout(): Promise<void> {
    await requestJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
    clearCsrfCache();
  },

  async logoutAll(): Promise<void> {
    await requestJson<{ ok: boolean }>('/api/auth/logout-all', { method: 'POST' });
    clearCsrfCache();
  },

  async forgotPassword(email: string): Promise<{ ok: boolean; message: string }> {
    return requestJson<{ ok: boolean; message: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: { email },
    });
  },

  async resetPasswordWithToken(
    token: string,
    newPassword: string
  ): Promise<{ ok: boolean; message: string }> {
    return requestJson<{ ok: boolean; message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: { token, newPassword },
    });
  },

  async resetPasswordWithRecoveryCode(
    email: string,
    recoveryCode: string,
    newPassword: string
  ): Promise<{ ok: boolean; message: string }> {
    return requestJson<{ ok: boolean; message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: { email, recoveryCode, newPassword },
    });
  },

  async setupMfa(): Promise<MfaSetupResponse> {
    return requestJson<MfaSetupResponse>('/api/auth/mfa/setup', { method: 'POST' });
  },

  async verifyMfa(code: string): Promise<MfaVerifyResponse> {
    return requestJson<MfaVerifyResponse>('/api/auth/mfa/verify', {
      method: 'POST',
      body: { code },
    });
  },

  async disableMfa(params: {
    password?: string;
    totpCode?: string;
  }): Promise<{ enabled: false }> {
    return requestJson<{ enabled: false }>('/api/auth/mfa/disable', {
      method: 'POST',
      body: params,
    });
  },

  async getSsoProviders(): Promise<{ providers: SsoProviderInfo[] }> {
    return requestJson<{ providers: SsoProviderInfo[] }>('/api/auth/sso/providers', {
      method: 'GET',
    });
  },

  async getSecurityPosture(): Promise<SecurityPosture> {
    return requestJson<SecurityPosture>('/api/security/posture', { method: 'GET' });
  },

  async pullSync(): Promise<SyncPullResponse> {
    return requestJson<SyncPullResponse>('/api/sync', { method: 'GET' });
  },

  async pushSync(data: unknown): Promise<SyncPushResponse> {
    return requestJson<SyncPushResponse>('/api/sync', {
      method: 'PUT',
      body: { data },
    });
  },
};
