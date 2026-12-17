// Speichert das Login-Token verschlüsselt (Android Keystore / iOS Keychain).
// Im Web gibt es keinen SecureStore, dort wird auf AsyncStorage zurückgegriffen.
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BackendUrl } from '../constants';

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
}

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
