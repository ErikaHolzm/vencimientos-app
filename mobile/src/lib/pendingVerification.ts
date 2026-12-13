import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Recuerda que hay un email esperando su código de confirmación. Sin esto, si la persona sale a
 * buscar el código (a Gmail, a otra pestaña) y el navegador recarga la página, vuelve al inicio
 * sin forma visible de escribir el código.
 *
 * En la web se usa localStorage (sobrevive a que el navegador del celular descarte la pestaña).
 * Solo se guarda el email, no el código ni la contraseña.
 */
const KEY = 'vencimientos.pendingVerification';

/** El código vence a los 15 minutos; después de 30 ya no tiene sentido volver a esa pantalla. */
export const PENDING_TTL_MS = 30 * 60 * 1000;

interface Pending {
  email: string;
  savedAt: number;
}

/** Devuelve el email si el dato guardado es válido y reciente; si no, null. */
export function parsePending(raw: string | null, now: number): string | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<Pending>;
    if (typeof data.email !== 'string' || typeof data.savedAt !== 'number') return null;
    if (now - data.savedAt > PENDING_TTL_MS || data.savedAt > now) return null;
    return data.email;
  } catch {
    return null;
  }
}

const read = async (): Promise<string | null> => {
  if (Platform.OS !== 'web') return SecureStore.getItemAsync(KEY);
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

export const pendingVerification = {
  async get(): Promise<string | null> {
    return parsePending(await read().catch(() => null), Date.now());
  },
  async set(email: string): Promise<void> {
    const value = JSON.stringify({ email, savedAt: Date.now() } satisfies Pending);
    try {
      if (Platform.OS === 'web') window.localStorage.setItem(KEY, value);
      else await SecureStore.setItemAsync(KEY, value);
    } catch {
      // sin almacenamiento: solo se pierde la ayuda para volver a la pantalla del código
    }
  },
  async clear(): Promise<void> {
    try {
      if (Platform.OS === 'web') window.localStorage.removeItem(KEY);
      else await SecureStore.deleteItemAsync(KEY);
    } catch {
      // nada que borrar
    }
  },
};
