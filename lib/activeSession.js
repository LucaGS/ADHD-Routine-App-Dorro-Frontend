import AsyncStorage from '@react-native-async-storage/async-storage';

// Merkt sich die laufende Routine auf dem Gerät. So geht es nach dem
// Wechsel in eine andere App oder nach einem kompletten Neustart genau
// dort weiter, wo man war. Die Uhr steckt als Zeitstempel drin, damit die
// Zeit, in der die App zu war, korrekt mitzählt.
const KEY = 'active-session';
const MAX_AGE_MS = 12 * 60 * 60 * 1000; // ältere Sessions gelten als vergessen

export const loadActiveSession = async () => {
    try {
        const raw = await AsyncStorage.getItem(KEY);
        if (!raw) return null;
        const session = JSON.parse(raw);
        if (!session?.routineId || !Array.isArray(session.activities) || session.activities.length === 0) {
            await clearActiveSession();
            return null;
        }
        if (Date.now() - (session.savedAt ?? 0) > MAX_AGE_MS) {
            await clearActiveSession();
            return null;
        }
        return session;
    } catch {
        return null;
    }
};

export const saveActiveSession = (session) =>
    AsyncStorage.setItem(KEY, JSON.stringify({ ...session, savedAt: Date.now() })).catch(() => {});

export const clearActiveSession = () => AsyncStorage.removeItem(KEY).catch(() => {});

// Parameter, mit denen der Session-Screen eine gespeicherte Session öffnet.
export const sessionRouteParams = (session) => ({
    routineId: session.routineId,
    routineName: session.routineName,
    routine: session.routine,
    resume: true,
});
