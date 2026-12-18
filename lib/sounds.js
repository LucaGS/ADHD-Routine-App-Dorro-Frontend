import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';

// Mitgelieferte Töne. `file` ist der Dateiname, unter dem der Ton auch als
// Benachrichtigungston eingebaut wird (app.json -> expo-notifications.sounds).
// Android erlaubt dort nur Kleinbuchstaben, Ziffern und Unterstriche.
export const SOUNDS = [
    { id: 'klassik', label: 'Klassik', file: 'klassik.wav', source: require('../assets/sounds/klassik.wav') },
    { id: 'glocke', label: 'Glocke', file: 'glocke.wav', source: require('../assets/sounds/glocke.wav') },
    { id: 'gong', label: 'Gong', file: 'gong.wav', source: require('../assets/sounds/gong.wav') },
    { id: 'pling', label: 'Pling', file: 'pling.wav', source: require('../assets/sounds/pling.wav') },
    { id: 'erfolg', label: 'Erfolg', file: 'erfolg.wav', source: require('../assets/sounds/erfolg.wav') },
    { id: 'windspiel', label: 'Windspiel', file: 'windspiel.wav', source: require('../assets/sounds/windspiel.wav') },
    { id: 'wecker', label: 'Wecker', file: 'wecker.wav', source: require('../assets/sounds/wecker.wav') },
    // Entspannt, aber gut zu hören
    { id: 'klangschale', label: 'Klangschale', file: 'klangschale.wav', source: require('../assets/sounds/klangschale.wav') },
    { id: 'kalimba', label: 'Kalimba', file: 'kalimba.wav', source: require('../assets/sounds/kalimba.wav') },
    { id: 'tropfen', label: 'Tropfen', file: 'tropfen.wav', source: require('../assets/sounds/tropfen.wav') },
    { id: 'harfe', label: 'Harfe', file: 'harfe.wav', source: require('../assets/sounds/harfe.wav') },
    { id: 'vibraphon', label: 'Vibraphon', file: 'vibraphon.wav', source: require('../assets/sounds/vibraphon.wav') },
    { id: 'roehrenglocke', label: 'Röhrenglocke', file: 'roehrenglocke.wav', source: require('../assets/sounds/roehrenglocke.wav') },
    { id: 'echo', label: 'Echo', file: 'echo.wav', source: require('../assets/sounds/echo.wav') },
];

export const NO_SOUND = 'none';
export const SOUND_OPTIONS = [...SOUNDS, { id: NO_SOUND, label: 'Kein Ton' }];

export const getSound = (id) => SOUNDS.find((s) => s.id === id) ?? null;

// Pro Aktivität: Zeitpunkt des Zwischentons in Prozent der Dauer.
export const DEFAULT_CUE_PERCENT = 75;
export const MIN_CUE_PERCENT = 5;
export const MAX_CUE_PERCENT = 95;
export const cueFraction = (step) => {
    const pct = Number(step?.cuePercent);
    if (!Number.isFinite(pct) || pct <= 0) return DEFAULT_CUE_PERCENT / 100;
    return Math.min(MAX_CUE_PERCENT, Math.max(MIN_CUE_PERCENT, pct)) / 100;
};

// Ton einer Aktivität; ohne eigene Wahl (oder unbekannt) gilt die Einstellung.
export const resolveSoundId = (stepSound, fallback) =>
    stepSound && SOUND_OPTIONS.some((s) => s.id === stepSound) ? stepSound : fallback;
export const soundLabel = (id) => SOUND_OPTIONS.find((s) => s.id === id)?.label ?? SOUNDS[0].label;

// Früher gab es nur einen Schalter an/aus für beide Momente.
const LEGACY_KEY = 'settings.sound';
export const END_SOUND_KEY = 'settings.sound.end';
export const HALFWAY_SOUND_KEY = 'settings.sound.halfway';
const DEFAULTS = { [END_SOUND_KEY]: 'klassik', [HALFWAY_SOUND_KEY]: 'klassik' };

const readSetting = async (key) => {
    const stored = await AsyncStorage.getItem(key);
    if (stored && SOUND_OPTIONS.some((s) => s.id === stored)) return stored;
    const legacy = await AsyncStorage.getItem(LEGACY_KEY);
    return legacy === 'off' ? NO_SOUND : DEFAULTS[key];
};

// Läuft ein Schritt über die Zeit, erinnert die App alle 5 Minuten erneut
// (höchstens dreimal). Standard: an.
export const OVERTIME_NUDGE_KEY = 'settings.overtime-nudge';
export const OVERTIME_NUDGE_MINUTES = 5;
export const OVERTIME_NUDGE_COUNT = 3;

export const loadSoundSettings = async () => {
    const [end, halfway, nudge] = await Promise.all([
        readSetting(END_SOUND_KEY),
        readSetting(HALFWAY_SOUND_KEY),
        AsyncStorage.getItem(OVERTIME_NUDGE_KEY).catch(() => null),
    ]);
    return { end, halfway, nudge: nudge !== 'off' };
};

export const saveOvertimeNudge = (enabled) => AsyncStorage.setItem(OVERTIME_NUDGE_KEY, enabled ? 'on' : 'off');

export const saveSoundSetting = (key, id) => AsyncStorage.setItem(key, id);

let audioModeSet = false;
const ensureAudioMode = async () => {
    if (audioModeSet) return;
    audioModeSet = true;
    try {
        // Auch hörbar, wenn das iPhone auf lautlos steht; andere Musik wird
        // nur kurz leiser statt angehalten.
        await setAudioModeAsync({
            playsInSilentMode: true,
            interruptionMode: 'duckOthers',
            shouldPlayInBackground: false,
            allowsRecording: false,
        });
    } catch (err) {
        console.error('Audio-Modus konnte nicht gesetzt werden:', err);
    }
};

// Lädt einen Ton zum wiederholten Abspielen; null bei "Kein Ton".
// Rückgabe: { replayAsync, unloadAsync }, damit Aufrufer nichts über die
// Audio-Bibliothek wissen müssen.
export const loadSound = async (id) => {
    const entry = getSound(id);
    if (!entry) return null;
    await ensureAudioMode();
    const player = createAudioPlayer(entry.source);
    let released = false;
    return {
        player,
        replayAsync: async () => {
            if (released) return;
            await player.seekTo(0);
            player.play();
        },
        unloadAsync: async () => {
            if (released) return;
            released = true;
            player.remove();
        },
    };
};

// Vorhören in den Einstellungen: immer nur ein Ton gleichzeitig.
// Gibt false zurück, wenn der Ton nicht abgespielt werden konnte.
let preview = null;
export const playPreview = async (id) => {
    try {
        const old = preview;
        preview = null;
        await old?.unloadAsync();
        const sound = await loadSound(id);
        if (!sound) return true;
        preview = sound;
        const sub = sound.player.addListener('playbackStatusUpdate', (status) => {
            if (status.didJustFinish && preview === sound) {
                sub.remove();
                preview = null;
                sound.unloadAsync();
            }
        });
        sound.player.play();
        return true;
    } catch (err) {
        console.error('Vorhören fehlgeschlagen:', err);
        return false;
    }
};

export const stopPreview = async () => {
    const old = preview;
    preview = null;
    try {
        await old?.unloadAsync();
    } catch {
        // schon entladen
    }
};
