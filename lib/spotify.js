// Spotify-Anbindung: Anmeldung (OAuth mit PKCE, ohne Server-Geheimnis),
// Suche und Steuerung der Wiedergabe über die Spotify Web API.
//
// Voraussetzungen:
// - eine App im Spotify-Entwicklerportal, deren Client-ID in app.json unter
//   expo.extra.spotifyClientId steht, mit der Redirect-URI dorroo://spotify-auth
// - Spotify Premium (die Web API steuert die Wiedergabe nur mit Premium)
// - die Spotify-App auf dem Handy: Sie spielt die Musik, Dorroo steuert sie.
import { Linking, Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as WebBrowser from 'expo-web-browser';
import { AuthRequest, exchangeCodeAsync, refreshAsync } from 'expo-auth-session';
import appConfig from '../app.json';

WebBrowser.maybeCompleteAuthSession();

export const SPOTIFY_CLIENT_ID = appConfig?.expo?.extra?.spotifyClientId ?? '';
export const SPOTIFY_REDIRECT_URI = 'dorroo://spotify-auth';
const SCOPES = ['user-read-playback-state', 'user-modify-playback-state'];
const DISCOVERY = {
    authorizationEndpoint: 'https://accounts.spotify.com/authorize',
    tokenEndpoint: 'https://accounts.spotify.com/api/token',
};
const API = 'https://api.spotify.com/v1';
const AUTH_KEY = 'spotify-auth';

export const isSpotifyConfigured = () => !!SPOTIFY_CLIENT_ID;

// --- Token speichern -------------------------------------------------------
const store = {
    get: () => (Platform.OS === 'web' ? AsyncStorage.getItem(AUTH_KEY) : SecureStore.getItemAsync(AUTH_KEY)),
    set: (v) => (Platform.OS === 'web' ? AsyncStorage.setItem(AUTH_KEY, v) : SecureStore.setItemAsync(AUTH_KEY, v)),
    remove: () => (Platform.OS === 'web' ? AsyncStorage.removeItem(AUTH_KEY) : SecureStore.deleteItemAsync(AUTH_KEY)),
};

let cached; // undefined = noch nicht geladen, null = nicht verbunden
const listeners = new Set();

const loadAuth = async () => {
    if (cached !== undefined) return cached;
    try {
        const raw = await store.get();
        cached = raw ? JSON.parse(raw) : null;
    } catch {
        cached = null;
    }
    return cached;
};

const saveAuth = async (auth) => {
    cached = auth;
    if (auth) await store.set(JSON.stringify(auth));
    else await store.remove();
    listeners.forEach((fn) => fn(!!auth));
};

/** Meldet Änderungen am Verbindungsstatus (true = verbunden). */
export const onSpotifyConnectionChange = (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
};

export const isSpotifyConnected = async () => !!(await loadAuth());

const fromTokenResponse = (res, previous) => ({
    accessToken: res.accessToken,
    // Spotify schickt nicht bei jeder Erneuerung ein neues Refresh-Token.
    refreshToken: res.refreshToken ?? previous?.refreshToken,
    expiresAt: Date.now() + ((res.expiresIn ?? 3600) - 60) * 1000,
});

/** Öffnet die Spotify-Anmeldung. Gibt true zurück, wenn verbunden. */
export const connectSpotify = async () => {
    if (!isSpotifyConfigured()) throw new Error('not-configured');
    const request = new AuthRequest({
        clientId: SPOTIFY_CLIENT_ID,
        scopes: SCOPES,
        redirectUri: SPOTIFY_REDIRECT_URI,
        usePKCE: true,
    });
    const result = await request.promptAsync(DISCOVERY);
    if (result.type !== 'success' || !result.params?.code) return false;
    const tokens = await exchangeCodeAsync(
        {
            clientId: SPOTIFY_CLIENT_ID,
            code: result.params.code,
            redirectUri: SPOTIFY_REDIRECT_URI,
            extraParams: { code_verifier: request.codeVerifier },
        },
        DISCOVERY
    );
    await saveAuth(fromTokenResponse(tokens));
    return true;
};

export const disconnectSpotify = () => saveAuth(null);

let refreshing = null;
const getAccessToken = async (forceRefresh = false) => {
    const auth = await loadAuth();
    if (!auth) return null;
    if (!forceRefresh && auth.expiresAt > Date.now()) return auth.accessToken;
    if (!auth.refreshToken) {
        await saveAuth(null);
        return null;
    }
    if (!refreshing) {
        refreshing = refreshAsync({ clientId: SPOTIFY_CLIENT_ID, refreshToken: auth.refreshToken }, DISCOVERY)
            .then((res) => saveAuth(fromTokenResponse(res, auth)).then(() => cached.accessToken))
            .catch(async (err) => {
                // Zugriff entzogen: abmelden. Netzwerkfehler: angemeldet bleiben.
                if (/invalid_grant|invalid_client/i.test(String(err?.message ?? err))) await saveAuth(null);
                throw err;
            })
            .finally(() => {
                refreshing = null;
            });
    }
    return refreshing;
};

export class SpotifyError extends Error {
    constructor(status, reason) {
        super(`Spotify ${status} ${reason ?? ''}`);
        this.status = status;
        this.reason = reason;
    }
}

const spotifyFetch = async (path, { method = 'GET', body } = {}, retried = false) => {
    const token = await getAccessToken();
    if (!token) throw new SpotifyError(401, 'NOT_CONNECTED');
    const response = await fetch(`${API}${path}`, {
        method,
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (response.status === 401 && !retried) {
        await getAccessToken(true);
        return spotifyFetch(path, { method, body }, true);
    }
    const text = await response.text();
    let data = null;
    if (text) {
        try {
            data = JSON.parse(text);
        } catch {
            data = text;
        }
    }
    if (!response.ok) throw new SpotifyError(response.status, data?.error?.reason ?? data?.error?.message);
    return data;
};

// --- Links und Titel -------------------------------------------------------
const TYPES = ['track', 'playlist', 'album', 'artist'];
export const TYPE_LABELS = { track: 'Lied', playlist: 'Playlist', album: 'Album', artist: 'Künstler' };

/** Macht aus einem geteilten Link (open.spotify.com/…) oder einer URI eine URI. */
export const parseSpotifyLink = (text) => {
    const value = (text ?? '').trim();
    let m = value.match(/^spotify:(track|playlist|album|artist):([A-Za-z0-9]{22})$/);
    if (m) return `spotify:${m[1]}:${m[2]}`;
    m = value.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:user\/[^/]+\/)?(track|playlist|album|artist)\/([A-Za-z0-9]{22})/i);
    if (m) return `spotify:${m[1].toLowerCase()}:${m[2]}`;
    return null;
};

export const spotifyType = (uri) => (uri ?? '').split(':')[1] ?? '';

const toItem = (type, raw) => {
    if (!raw?.uri) return null;
    const images = raw.images ?? raw.album?.images ?? [];
    const by =
        type === 'track' || type === 'album'
            ? (raw.artists ?? []).map((a) => a.name).join(', ')
            : type === 'playlist'
                ? raw.owner?.display_name ?? ''
                : '';
    return {
        uri: raw.uri,
        type,
        name: raw.name,
        subtitle: [TYPE_LABELS[type], by].filter(Boolean).join(' · '),
        image: images[images.length - 1]?.url ?? images[0]?.url ?? null,
        // So steht es später an der Routine: "Name · Lied von X"
        title: `${raw.name}${by ? ` · ${by}` : ''}`.slice(0, 200),
    };
};

/** Suche nach Liedern, Playlists und Alben (je höchstens 5). */
export const searchSpotify = async (query) => {
    const q = encodeURIComponent(query.trim());
    const data = await spotifyFetch(`/search?q=${q}&type=track,playlist,album&limit=5`);
    const items = [];
    for (const type of ['track', 'playlist', 'album']) {
        for (const raw of data?.[`${type}s`]?.items ?? []) {
            const item = toItem(type, raw);
            if (item) items.push(item);
        }
    }
    return items;
};

/** Titel zu einer URI, z. B. nach dem Einfügen eines Links. */
export const describeSpotifyUri = async (uri) => {
    const [, type, id] = uri.split(':');
    if (!TYPES.includes(type)) return null;
    const fields = type === 'playlist' ? '?fields=uri,name,images,owner(display_name)' : '';
    const raw = await spotifyFetch(`/${type}s/${id}${fields}`);
    return toItem(type, raw);
};

// --- Wiedergabe ------------------------------------------------------------
const pickDevice = (devices) =>
    devices.find((d) => d.is_active && !d.is_restricted) ??
    devices.find((d) => d.type === 'Smartphone' && !d.is_restricted) ??
    devices.find((d) => !d.is_restricted) ??
    null;

/**
 * Spielt ein Lied, eine Playlist oder ein Album ab.
 * Ergebnis: 'playing' | 'no-device' | 'premium' | 'not-connected' | 'error'
 * Läuft genau diese Musik schon, wird sie nicht neu gestartet.
 */
export const playSpotify = async (uri) => {
    try {
        const state = await spotifyFetch('/me/player').catch(() => null);
        const current = state?.context?.uri ?? state?.item?.uri;
        if (state?.is_playing && current === uri) return 'playing';

        const { devices = [] } = (await spotifyFetch('/me/player/devices')) ?? {};
        const device = pickDevice(devices);
        if (!device) return 'no-device';
        const body = spotifyType(uri) === 'track' ? { uris: [uri] } : { context_uri: uri };
        await spotifyFetch(`/me/player/play?device_id=${encodeURIComponent(device.id)}`, { method: 'PUT', body });
        return 'playing';
    } catch (err) {
        return playbackError(err);
    }
};

const playbackError = (err) => {
    if (err?.reason === 'NOT_CONNECTED') return 'not-connected';
    if (err?.reason === 'PREMIUM_REQUIRED' || (err?.status === 403 && /premium/i.test(err?.reason ?? ''))) return 'premium';
    if (err?.status === 404) return 'no-device';
    console.warn('[spotify]', err?.message ?? err);
    return 'error';
};

export const pauseSpotify = async () => {
    try {
        await spotifyFetch('/me/player/pause', { method: 'PUT' });
        return 'paused';
    } catch (err) {
        // Schon pausiert oder kein Gerät: nichts zu tun.
        return playbackError(err);
    }
};

export const resumeSpotify = async () => {
    try {
        await spotifyFetch('/me/player/play', { method: 'PUT' });
        return 'playing';
    } catch (err) {
        return playbackError(err);
    }
};

/** Öffnet die Spotify-App (bei einer URI direkt dort), damit sie als Gerät auftaucht. */
export const openSpotifyApp = async (uri) => {
    try {
        await Linking.openURL(uri || 'spotify:');
        return true;
    } catch {
        return false;
    }
};
