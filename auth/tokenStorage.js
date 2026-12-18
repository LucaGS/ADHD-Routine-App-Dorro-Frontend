// Speichert das Login-Token verschlüsselt (Android Keystore / iOS Keychain).
// Im Web gibt es keinen SecureStore, dort wird auf AsyncStorage zurückgegriffen.
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BackendUrl } from '../constants';
import { clearAllLocalNotifications } from '../lib/notifications';

const TOKEN_KEY = 'token';
const useSecureStore = Platform.OS !== 'web';

export async function getToken() {
  if (!useSecureStore) {
    return AsyncStorage.getItem(TOKEN_KEY);
  }
  const token = await SecureStore.getItemAsync(TOKEN_KEY);
  if (token) {
    return token;
  }
  // Einmalige Migration: altes Token aus AsyncStorage übernehmen und dort löschen
  const legacy = await AsyncStorage.getItem(TOKEN_KEY);
  if (legacy) {
    await SecureStore.setItemAsync(TOKEN_KEY, legacy);
    await AsyncStorage.removeItem(TOKEN_KEY);
  }
  return legacy;
}

export async function setToken(token) {
  if (!useSecureStore) {
    return AsyncStorage.setItem(TOKEN_KEY, token);
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
  await AsyncStorage.removeItem(TOKEN_KEY);
}

export async function removeToken() {
  if (useSecureStore) {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  }
  await AsyncStorage.removeItem(TOKEN_KEY);
  // Zwischengespeicherte Routinen gehören zum abgemeldeten Konto.
  await AsyncStorage.removeItem('routines-cache');
  // Eine laufende Routine gehört ebenfalls zum abgemeldeten Konto.
  await AsyncStorage.removeItem('active-session');
  // Erinnerungen und Schritt-Meldungen des alten Kontos nicht weiter zeigen.
  await clearAllLocalNotifications();
}

// Holt einen frischen Token, damit man angemeldet bleibt, solange man die
// App regelmäßig öffnet. Ergebnis: 'ok', 'expired' (Login ungültig, Token
// wurde gelöscht) oder 'unknown' (offline, Server schläft, ältere Server-Version).
export async function refreshToken() {
  const token = await getToken();
  if (!token) return 'expired';
  try {
    const response = await fetch(`${BackendUrl}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (response.status === 401) {
      await removeToken();
      return 'expired';
    }
    if (!response.ok) return 'unknown';
    const data = await response.json();
    if (data?.token) await setToken(data.token);
    return 'ok';
  } catch {
    return 'unknown';
  }
}

// Ist der Token abgelaufen oder wurde auf einem anderen Gerät abgemeldet,
// antwortet der Server mit 401 (ältere Server-Versionen mit 403).
export const isAuthError = (status) => status === 401 || status === 403;

// Meldet am Server ab (entwertet alle Tokens dieses Kontos) und löscht das Token lokal.
// Schlägt der Server-Aufruf fehl (z. B. offline), wird trotzdem lokal abgemeldet.
export async function logout() {
  const token = await getToken();
  if (token) {
    try {
      await fetch(`${BackendUrl}/api/v1/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch (error) {
      console.warn('Server-Logout fehlgeschlagen');
    }
  }
  await removeToken();
}
