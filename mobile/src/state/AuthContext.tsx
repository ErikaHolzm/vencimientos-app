import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authApi, type AccountUser } from '../api';
import { clearNotifications } from '../lib/notifications';
import { pendingVerification } from '../lib/pendingVerification';
import { tokenStorage } from '../lib/storage';

type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

interface AuthValue {
  status: AuthStatus;
  token: string | null;
  /** Datos de la cuenta. Puede ser null un momento al abrir la app (se piden al servidor). */
  user: AccountUser | null;
  login: (email: string, password: string) => Promise<void>;
  /** Crea la cuenta; no abre sesión hasta confirmar el email con verifyEmail. */
  register: (name: string, email: string, password: string) => Promise<void>;
  verifyEmail: (email: string, code: string) => Promise<void>;
  resetPassword: (email: string, code: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  deleteAccount: (password: string) => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

/** Guarda la sesión. El token va en un almacén seguro (ver lib/storage.ts), no en almacenamiento común. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AccountUser | null>(null);

  useEffect(() => {
    tokenStorage
      .get()
      .then((saved) => {
        setToken(saved);
        setStatus(saved ? 'signedIn' : 'signedOut');
      })
      .catch(() => setStatus('signedOut'));
  }, []);

  // Con una sesión guardada solo tenemos el token: los datos de la cuenta se piden aparte.
  // Si falla (sin conexión, token vencido) no pasa nada: la app funciona sin el nombre.
  useEffect(() => {
    if (!token || user) return;
    let cancelled = false;
    authApi
      .me(token)
      .then((me) => !cancelled && setUser(me))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [token, user]);

  const startSession = useCallback(async (newToken: string, account: AccountUser) => {
    await tokenStorage.set(newToken);
    setUser(account);
    setToken(newToken);
    setStatus('signedIn');
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await authApi.login(email, password);
      await startSession(res.token, res.user);
    },
    [startSession],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      await authApi.register(name, email, password);
    },
    [],
  );

  const verifyEmail = useCallback(
    async (email: string, code: string) => {
      const res = await authApi.verifyEmail(email, code);
      await pendingVerification.clear();
      await startSession(res.token, res.user);
    },
    [startSession],
  );

  const resetPassword = useCallback(
    async (email: string, code: string, newPassword: string) => {
      const res = await authApi.resetPassword(email, code, newPassword);
      await pendingVerification.clear(); // recuperar la contraseña también confirma el email
      await startSession(res.token, res.user);
    },
    [startSession],
  );

  /** Borra la sesión de este dispositivo (token guardado y avisos programados). */
  const clearSession = useCallback(async () => {
    await tokenStorage.clear().catch(() => undefined);
    await clearNotifications().catch(() => undefined);
    setToken(null);
    setUser(null);
    setStatus('signedOut');
  }, []);

  const logout = useCallback(async () => {
    // Se cierra primero acá (no depende de la red) y se avisa al servidor para que invalide el token.
    // Si no hay conexión o el token ya venció, da igual: igual se sale.
    const current = token;
    await clearSession();
    if (current) void authApi.logout(current).catch(() => undefined);
  }, [token, clearSession]);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (!token) throw new Error('Sesión no iniciada');
      const res = await authApi.changePassword(token, currentPassword, newPassword);
      await startSession(res.token, res.user); // el token anterior ya no sirve: se guarda el nuevo
    },
    [token, startSession],
  );

  const deleteAccount = useCallback(
    async (password: string) => {
      if (!token) throw new Error('Sesión no iniciada');
      await authApi.deleteAccount(token, password);
      await clearSession();
    },
    [token, clearSession],
  );

  const value = useMemo(
    () => ({ status, token, user, login, register, verifyEmail, resetPassword, logout, changePassword, deleteAccount }),
    [status, token, user, login, register, verifyEmail, resetPassword, logout, changePassword, deleteAccount],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return ctx;
}
