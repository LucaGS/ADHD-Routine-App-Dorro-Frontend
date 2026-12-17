import AsyncStorage from '@react-native-async-storage/async-storage';
import { Audio } from 'expo-av';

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
];

export const NO_SOUND = 'none';
export const SOUND_OPTIONS = [...SOUNDS, { id: NO_SOUND, label: 'Kein Ton' }];

export const getSound = (id) => SOUNDS.find((s) => s.id === id) ?? null;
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

export const loadSoundSettings = async () => {
    const [end, halfway] = await Promise.all([readSetting(END_SOUND_KEY), readSetting(HALFWAY_SOUND_KEY)]);
    return { end, halfway };
};

export const saveSoundSetting = (key, id) => AsyncStorage.setItem(key, id);

let audioModeSet = false;
const ensureAudioMode = async () => {
    if (audioModeSet) return;
    audioModeSet = true;
    try {
        // Auch hörbar, wenn das iPhone auf lautlos steht; andere Musik wird
        // nur kurz leiser statt angehalten.
        await Audio.setAudioModeAsync({
            playsInSilentModeIOS: true,
            shouldDuckAndroid: true,
            staysActiveInBackground: false,
        });
    } catch (err) {
        console.error('Audio-Modus konnte nicht gesetzt werden:', err);
    }
};

// Lädt einen Ton zum wiederholten Abspielen; null bei "Kein Ton".
export const loadSound = async (id) => {
    const entry = getSound(id);
    if (!entry) return null;
    await ensureAudioMode();
    const { sound } = await Audio.Sound.createAsync(entry.source);
    return sound;
};

// Vorhören in den Einstellungen: immer nur ein Ton gleichzeitig.
let preview = null;
export const playPreview = async (id) => {
    try {
        const old = preview;
        preview = null;
        await old?.unloadAsync();
        const sound = await loadSound(id);
        if (!sound) return;
        preview = sound;
        sound.setOnPlaybackStatusUpdate((status) => {
            if (status.didJustFinish && preview === sound) {
                preview = null;
                sound.unloadAsync();
            }
        });
        await sound.playAsync();
    } catch (err) {
        console.error('Vorhören fehlgeschlagen:', err);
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
