import { create } from 'zustand';
import {
  type AuditLogInfo,
  AuthApiError,
  authClient,
  type AuthUser,
  type LinkedProviderInfo,
  type MfaSetupResponse,
  type MfaStatus,
  type SecurityPosture,
  type SessionInfo,
  type SsoProviderInfo,
} from '@/services/auth-client';
import { useMapStore } from '@/store/useMapStore';

export type AuthModalMode =
  | 'login'
  | 'register'
  | 'mfa'
  | 'forgot'
  | 'reset'
  | 'recovery-codes';

export type SecurityModalTab = 'posture' | 'cvss' | 'account';
export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

export interface SsoBannerState {
  status: 'ok' | 'error';
  reason?: string;
}

const DEFAULT_SSO_PROVIDERS: readonly SsoProviderInfo[] = [
  { id: 'google', name: 'Google', configured: false },
  { id: 'github', name: 'GitHub', configured: false },
  { id: 'discord', name: 'Discord', configured: false },
];

export function getUserInitials(user: AuthUser | null): string {
  if (!user) return '';
  const source = user.displayName.trim() || user.email.split('@')[0] || 'U';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    const first = parts[0]?.[0] ?? '';
    const second = parts[1]?.[0] ?? '';
    return `${first}${second}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export interface AuthStoreState {
  user: AuthUser | null;
  mfa: MfaStatus;
  sessions: SessionInfo[];
  auditLogs: AuditLogInfo[];
  linkedProviders: LinkedProviderInfo[];
  ssoProviders: SsoProviderInfo[];
  posture: SecurityPosture | null;
  apiAvailable: boolean;

  loading: boolean;
  initialized: boolean;

  syncStatus: SyncStatus;
  lastSyncAt: string | null;
  syncVersion: number;
  syncError: string | null;

  authModalOpen: boolean;
  authModalMode: AuthModalMode;
  resetTokenFromUrl: string | null;
  pendingRecoveryCodes: string[];
  recoveryCodesOrigin: 'register' | 'mfa';

  securityModalOpen: boolean;
  securityModalTab: SecurityModalTab;

  ssoBanner: SsoBannerState | null;

  bootstrap: () => Promise<void>;
  refreshMe: () => Promise<void>;
  fetchProviders: () => Promise<void>;
  fetchPosture: () => Promise<void>;

  openAuthModal: (mode?: AuthModalMode, resetToken?: string | null) => void;
  closeAuthModal: () => void;
  setAuthModalMode: (mode: AuthModalMode) => void;
  showRecoveryCodes: (codes: string[], origin: 'register' | 'mfa') => void;
  clearPendingRecoveryCodes: () => void;

  openSecurityModal: (tab?: SecurityModalTab) => void;
  closeSecurityModal: () => void;
  setSecurityModalTab: (tab: SecurityModalTab) => void;

  setSsoBanner: (banner: SsoBannerState | null) => void;

  login: (input: {
    email: string;
    password: string;
    totpCode?: string;
    recoveryCode?: string;
  }) => Promise<{ mfaRequired: boolean }>;
  register: (input: {
    email: string;
    password: string;
    displayName: string;
  }) => Promise<string[]>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  forgotPassword: (email: string) => Promise<string>;
  resetPasswordWithToken: (token: string, newPassword: string) => Promise<string>;
  resetPasswordWithRecoveryCode: (
    email: string,
    recoveryCode: string,
    newPassword: string
  ) => Promise<string>;

  setupMfa: () => Promise<MfaSetupResponse>;
  verifyMfa: (code: string) => Promise<string[]>;
  disableMfa: (params: { password?: string; totpCode?: string }) => Promise<void>;

  pushCloudSync: () => Promise<{ version: number; updatedAt: string }>;
  pullCloudSync: () => Promise<{ hasData: boolean; imported: boolean; version: number }>;
}

const EMPTY_MFA: MfaStatus = { enabled: false, recoveryCodesRemaining: 0 };

function isApiUnavailable(error: unknown): boolean {
  return error instanceof AuthApiError && error.code === 'API_UNAVAILABLE';
}

export const useAuthStore = create<AuthStoreState>()((set, get) => ({
  user: null,
  mfa: EMPTY_MFA,
  sessions: [],
  auditLogs: [],
  linkedProviders: [],
  ssoProviders: [...DEFAULT_SSO_PROVIDERS],
  posture: null,
  apiAvailable: true,

  loading: false,
  initialized: false,

  syncStatus: 'idle',
  lastSyncAt: null,
  syncVersion: 0,
  syncError: null,

  authModalOpen: false,
  authModalMode: 'login',
  resetTokenFromUrl: null,
  pendingRecoveryCodes: [],
  recoveryCodesOrigin: 'register',

  securityModalOpen: false,
  securityModalTab: 'posture',

  ssoBanner: null,

  bootstrap: async () => {
    if (get().initialized || get().loading) return;
    set({ loading: true });

    try {
      await Promise.all([get().refreshMe(), get().fetchProviders(), get().fetchPosture()]);
    } finally {
      set({ loading: false, initialized: true });
    }
  },

  refreshMe: async () => {
    try {
      const me = await authClient.getMe();
      set({
        user: me.user,
        mfa: me.mfa,
        sessions: me.sessions,
        auditLogs: me.auditLogs,
        linkedProviders: me.linkedProviders,
        ssoProviders: me.ssoProviders.length > 0 ? me.ssoProviders : [...DEFAULT_SSO_PROVIDERS],
        apiAvailable: true,
      });
    } catch (error) {
      if (isApiUnavailable(error)) {
        set({
          user: null,
          mfa: EMPTY_MFA,
          sessions: [],
          auditLogs: [],
          linkedProviders: [],
          apiAvailable: false,
        });
        return;
      }
      // 401 guest is expected — silently clear user state
      set({
        user: null,
        mfa: EMPTY_MFA,
        sessions: [],
        auditLogs: [],
        linkedProviders: [],
        apiAvailable: true,
      });
    }
  },

  fetchProviders: async () => {
    try {
      const result = await authClient.getSsoProviders();
      if (result.providers.length > 0) {
        set({ ssoProviders: result.providers, apiAvailable: true });
      }
    } catch (error) {
      if (isApiUnavailable(error)) {
        set({ apiAvailable: false });
      }
    }
  },

  fetchPosture: async () => {
    try {
      const posture = await authClient.getSecurityPosture();
      set({ posture, apiAvailable: true });
      if (posture.sso.length > 0) {
        set({ ssoProviders: posture.sso });
      }
    } catch (error) {
      if (isApiUnavailable(error)) {
        set({ apiAvailable: false });
      }
    }
  },

  openAuthModal: (mode = 'login', resetToken) => {
    set((state) => ({
      authModalOpen: true,
      authModalMode: mode,
      resetTokenFromUrl: resetToken !== undefined ? resetToken : state.resetTokenFromUrl,
      securityModalOpen: false,
    }));
  },

  closeAuthModal: () => {
    set({ authModalOpen: false });
  },

  setAuthModalMode: (authModalMode) => set({ authModalMode }),

  showRecoveryCodes: (codes, origin) => {
    set({
      pendingRecoveryCodes: codes,
      recoveryCodesOrigin: origin,
      authModalOpen: true,
      authModalMode: 'recovery-codes',
      securityModalOpen: false,
    });
  },

  clearPendingRecoveryCodes: () => {
    set({ pendingRecoveryCodes: [], authModalOpen: false, authModalMode: 'login' });
  },

  openSecurityModal: (tab = 'posture') => {
    set({
      securityModalOpen: true,
      securityModalTab: tab,
      authModalOpen: false,
    });
    void get().fetchPosture();
    if (get().user) {
      void get().refreshMe();
    }
  },

  closeSecurityModal: () => set({ securityModalOpen: false }),

  setSecurityModalTab: (securityModalTab) => set({ securityModalTab }),

  setSsoBanner: (ssoBanner) => set({ ssoBanner }),

  login: async (input) => {
    const result = await authClient.login(input);
    if ('mfaRequired' in result && result.mfaRequired) {
      return { mfaRequired: true };
    }
    await get().refreshMe();
    set({ authModalOpen: false, syncError: null });
    return { mfaRequired: false };
  },

  register: async (input) => {
    const result = await authClient.register(input);
    await get().refreshMe();
    set({
      pendingRecoveryCodes: result.recoveryCodes,
      recoveryCodesOrigin: 'register',
      authModalMode: 'recovery-codes',
      syncError: null,
    });
    return result.recoveryCodes;
  },

  logout: async () => {
    try {
      await authClient.logout();
    } finally {
      set({
        user: null,
        mfa: EMPTY_MFA,
        sessions: [],
        auditLogs: [],
        linkedProviders: [],
        syncStatus: 'idle',
        lastSyncAt: null,
        syncVersion: 0,
        syncError: null,
      });
    }
  },

  logoutAll: async () => {
    try {
      await authClient.logoutAll();
    } finally {
      set({
        user: null,
        mfa: EMPTY_MFA,
        sessions: [],
        auditLogs: [],
        linkedProviders: [],
        syncStatus: 'idle',
        lastSyncAt: null,
        syncVersion: 0,
        syncError: null,
      });
    }
  },

  forgotPassword: async (email) => {
    const res = await authClient.forgotPassword(email);
    return res.message;
  },

  resetPasswordWithToken: async (token, newPassword) => {
    const res = await authClient.resetPasswordWithToken(token, newPassword);
    set({
      user: null,
      mfa: EMPTY_MFA,
      sessions: [],
      auditLogs: [],
      linkedProviders: [],
      resetTokenFromUrl: null,
    });
    return res.message;
  },

  resetPasswordWithRecoveryCode: async (email, recoveryCode, newPassword) => {
    const res = await authClient.resetPasswordWithRecoveryCode(
      email,
      recoveryCode,
      newPassword
    );
    set({
      user: null,
      mfa: EMPTY_MFA,
      sessions: [],
      auditLogs: [],
      linkedProviders: [],
    });
    return res.message;
  },

  setupMfa: async () => {
    return authClient.setupMfa();
  },

  verifyMfa: async (code) => {
    const result = await authClient.verifyMfa(code);
    await get().refreshMe();
    return result.recoveryCodes;
  },

  disableMfa: async (params) => {
    await authClient.disableMfa(params);
    await get().refreshMe();
  },

  pushCloudSync: async () => {
    set({ syncStatus: 'syncing', syncError: null });
    try {
      const jsonText = useMapStore.getState().exportBackupJson();
      const parsed: unknown = JSON.parse(jsonText);
      const res = await authClient.pushSync(parsed);
      set({
        syncStatus: 'synced',
        syncVersion: res.version,
        lastSyncAt: res.updatedAt,
        syncError: null,
      });
      await get().refreshMe();
      return { version: res.version, updatedAt: res.updatedAt };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to push cloud sync.';
      set({ syncStatus: 'error', syncError: message });
      throw error;
    }
  },

  pullCloudSync: async () => {
    set({ syncStatus: 'syncing', syncError: null });
    try {
      const res = await authClient.pullSync();
      if (!res.data) {
        set({
          syncStatus: 'idle',
          syncVersion: res.version,
          lastSyncAt: res.updatedAt,
          syncError: null,
        });
        return { hasData: false, imported: false, version: res.version };
      }

      const serialized =
        typeof res.data === 'string' ? res.data : JSON.stringify(res.data);
      const imported = useMapStore.getState().importBackupJson(serialized);
      set({
        syncStatus: imported ? 'synced' : 'error',
        syncVersion: res.version,
        lastSyncAt: res.updatedAt,
        syncError: imported ? null : 'Cloud backup format could not be validated.',
      });
      return { hasData: true, imported, version: res.version };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to pull cloud sync.';
      set({ syncStatus: 'error', syncError: message });
      throw error;
    }
  },
}));
